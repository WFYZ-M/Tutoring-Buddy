import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import type { SyncSnapshot } from '../src/shared/types'
import { TutorDatabase } from '../src/main/db'
import { ensureTutorDeskDirs } from '../src/main/paths'
import {
  collectAttachmentPaths,
  sanitizeSnapshotForUpload,
  syncWithWebDav,
  testWebDavConnection,
  type SyncFetch
} from '../src/main/sync/webdavSync'
import {
  syncWithSupabase,
  testSupabaseConnection
} from '../src/main/sync/supabaseSync'

interface RecordedCall {
  method: string
  url: string
  body: string
}

function bodyText(body: BodyInit | null | undefined): string {
  if (typeof body === 'string') return body
  if (body instanceof Uint8Array) return Buffer.from(body).toString('utf8')
  return ''
}

function makeRecorder(respond: (url: string, method: string) => Response | Promise<Response>): { fetchImpl: SyncFetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = []
  const fetchImpl: SyncFetch = async (input, init) => {
    const url = String(input)
    const method = (init?.method ?? 'GET').toUpperCase()
    calls.push({ method, url, body: bodyText(init?.body) })
    return respond(url, method)
  }
  return { fetchImpl, calls }
}

function withDatabase(run: (db: TutorDatabase, dataRoot: string) => Promise<void> | void): () => Promise<void> {
  return async () => {
    const tempBase = mkdtempSync(join(tmpdir(), 'tutordesk-sync-test-'))
    const dataRoot = join(tempBase, 'TutorDesk')
    const info = ensureTutorDeskDirs(dataRoot)
    const db = new TutorDatabase(info.dbPath, info.dataRootPath)
    try {
      db.saveApiProfile({
        name: 'Production',
        base_url: 'https://api.example.com/v1',
        model_name: 'example-model',
        api_key: 'sk-live-should-never-upload'
      })
      await run(db, dataRoot)
    } finally {
      db.close()
      rmSync(tempBase, { recursive: true, force: true })
    }
  }
}

function minimalRemoteSnapshot(overrides: Partial<SyncSnapshot>): SyncSnapshot {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    deviceId: 'remote-device',
    students: [],
    lessons: [],
    assessments: [],
    materials: [],
    weakness_reports: [],
    ledger_entries: [],
    tutor_resume: null,
    student_quick_notes: [],
    prep_notes: [],
    ...overrides
  }
}

test('sanitizeSnapshotForUpload strips API keys and sync credentials recursively', () => {
  const snapshot = {
    ...minimalRemoteSnapshot({}),
    api_profiles: [{ api_key: 'sk-live-should-never-upload' }],
    students: [{ sync_uuid: 's1', password: 'hunter2', nested: { anonKey: 'anon-secret', keep: 'ok' } }]
  } as unknown as SyncSnapshot
  const cleaned = sanitizeSnapshotForUpload(snapshot)
  const serialized = JSON.stringify(cleaned)
  assert.ok(!('api_profiles' in cleaned))
  assert.ok(!serialized.includes('sk-live-should-never-upload'))
  assert.ok(!serialized.includes('hunter2'))
  assert.ok(!serialized.includes('anon-secret'))
  assert.ok(serialized.includes('"keep":"ok"'))
})

test('collectAttachmentPaths ignores path traversal and non-files entries', () => {
  const tempBase = mkdtempSync(join(tmpdir(), 'tutordesk-sync-paths-'))
  try {
    const snapshot = minimalRemoteSnapshot({
      materials: [
        { sync_uuid: 'm1', relative_path: '../../etc/passwd', deleted_at: null } as never,
        { sync_uuid: 'm2', relative_path: 'files/安全资料.pdf', deleted_at: null } as never,
        { sync_uuid: 'm3', relative_path: 'files/deleted.pdf', deleted_at: '2026-01-01' } as never
      ],
      ledger_entries: [{ sync_uuid: 'l1', attachment_path: '/abs/outside.pdf', deleted_at: null } as never]
    })
    const paths = collectAttachmentPaths(tempBase, snapshot)
    assert.deepEqual(paths, ['files/安全资料.pdf'])
  } finally {
    rmSync(tempBase, { recursive: true, force: true })
  }
})

test('testWebDavConnection reports latency for a successful PROPFIND', async () => {
  const { fetchImpl } = makeRecorder((url) =>
    url.includes('/TutorDeskSync') ? new Response(null, { status: 207 }) : new Response(null, { status: 404 })
  )
  const result = await testWebDavConnection('https://dav.example.com/dav/', 'tutor@example.com', 'secret', '/TutorDeskSync', fetchImpl)
  assert.equal(result.ok, true)
  assert.ok((result.latencyMs ?? -1) >= 0)
})

test('testWebDavConnection reports authentication failures', async () => {
  const { fetchImpl } = makeRecorder(() => new Response(null, { status: 401 }))
  const result = await testWebDavConnection('https://dav.example.com/dav/', 'tutor@example.com', 'bad', '/TutorDeskSync', fetchImpl)
  assert.equal(result.ok, false)
  assert.match(result.message, /认证失败/)
})

test(
  'syncWithWebDav merges remote rows, keeps a conflict copy and uploads a sanitized snapshot',
  withDatabase(async (db, dataRoot) => {
    db.saveSyncConfig({
      syncMode: 'webdav',
      webdav: {
        url: 'https://dav.example.com/dav/',
        username: 'tutor@example.com',
        password: 'webdav-secret-password',
        remotePath: '/TutorDeskSync'
      }
    })

    const localStudent = db.listStudents()[0]
    const remoteOldStudent = { ...localStudent, name: '远端过期的旧名字', updated_at: '2000-01-01T00:00:00.000Z' }
    const remoteNewStudent = {
      ...localStudent,
      id: 0,
      sync_uuid: crypto.randomUUID(),
      student_code: 'S900',
      name: '远端新增学生',
      created_at: '2026-01-01 10:00:00',
      updated_at: '2026-01-02T10:00:00.000Z'
    }
    const remoteSnapshot = minimalRemoteSnapshot({ students: [remoteOldStudent as never, remoteNewStudent as never] })

    // A material whose file only exists remotely exercises the download branch.
    db.insertMaterialRecord({
      student_id: localStudent.id,
      lesson_id: null,
      title: 'remote-only.pdf',
      category: 'handout',
      relative_path: 'files/S001_张小明/remote-only.pdf',
      note: null
    })

    const { fetchImpl, calls } = makeRecorder((url, method) => {
      if (method === 'MKCOL') return new Response(null, { status: 201 })
      if (method === 'PROPFIND') {
        return new Response(null, { status: url.endsWith('/TutorDeskSync') ? 207 : 404 })
      }
      if (method === 'HEAD') return new Response(null, { status: 404 })
      if (method === 'GET' && url.endsWith('/TutorDeskSync/snapshot.json')) {
        return new Response(JSON.stringify(remoteSnapshot), { status: 200 })
      }
      if (method === 'GET') {
        return new Response(Buffer.from('remote-only-bytes'), { status: 200 })
      }
      if (method === 'PUT') return new Response(null, { status: 201 })
      return new Response(null, { status: 404 })
    })

    const result = await syncWithWebDav(db, dataRoot, { fetchImpl })
    assert.equal(result.ok, true, result.message)
    assert.equal(result.mode, 'webdav')
    assert.equal(result.inserted, 1)
    assert.ok(result.conflicts >= 1)
    assert.ok(result.filesUploaded >= 1)
    assert.equal(result.filesDownloaded, 1)

    // Conflict copy is written remotely before the merge.
    const conflictUpload = calls.find((call) => call.method === 'PUT' && call.url.includes('/conflicts/'))
    assert.ok(conflictUpload, 'expected a conflict snapshot upload')
    assert.equal(result.conflictBackupPath, conflictUpload!.url.split('/TutorDeskSync/')[1])

    // The newer local row wins; the remote new row is inserted.
    const students = db.listStudents()
    assert.equal(students.find((student) => student.sync_uuid === localStudent.sync_uuid)?.name, localStudent.name)
    assert.ok(students.some((student) => student.name === '远端新增学生'))

    // The downloaded attachment now exists locally.
    assert.ok(existsSync(join(dataRoot, 'files', 'S001_张小明', 'remote-only.pdf')))
    assert.equal(readFileSync(join(dataRoot, 'files', 'S001_张小明', 'remote-only.pdf'), 'utf8'), 'remote-only-bytes')

    // Uploaded snapshot is sanitized and carries the merged state.
    const snapshotPut = [...calls].reverse().find((call) => call.method === 'PUT' && call.url.endsWith('/snapshot.json'))
    assert.ok(snapshotPut)
    const uploaded = JSON.parse(snapshotPut!.body) as SyncSnapshot
    assert.ok(!('api_profiles' in uploaded))
    assert.ok(!snapshotPut!.body.includes('sk-live-should-never-upload'))
    assert.ok(!snapshotPut!.body.includes('webdav-secret-password'))
    assert.ok(uploaded.students.some((student) => student.name === '远端新增学生'))

    const settings = db.getSettings()
    assert.ok(settings.lastSyncAt)
    assert.match(settings.lastSyncStatus ?? '', /同步成功/)
  })
)

test(
  'syncWithWebDav records failures without throwing when credentials are missing',
  withDatabase(async (db) => {
    const result = await syncWithWebDav(db, 'ignored', {
      fetchImpl: async () => {
        throw new Error('should not be called')
      }
    })
    assert.equal(result.ok, false)
    assert.match(db.getSettings().lastSyncStatus ?? '', /配置不完整/)
  })
)

test('testSupabaseConnection verifies both REST and the private bucket', async () => {
  const { fetchImpl } = makeRecorder((url, method) => {
    if (url.includes('/rest/v1/students')) return new Response('[]', { status: 200 })
    if (url.includes('/storage/v1/object/list/')) return new Response('[]', { status: 200 })
    return new Response(null, { status: method === 'GET' ? 404 : 200 })
  })
  const result = await testSupabaseConnection('https://demo.supabase.co', 'anon-key', 'tutor-files', fetchImpl)
  assert.equal(result.ok, true, result.message)
})

test('testSupabaseConnection surfaces a missing schema', async () => {
  const { fetchImpl } = makeRecorder(() => new Response(null, { status: 404 }))
  const result = await testSupabaseConnection('https://demo.supabase.co', 'anon-key', 'tutor-files', fetchImpl)
  assert.equal(result.ok, false)
  assert.match(result.message, /schema\.sql/)
})

test(
  'syncWithSupabase pulls, merges, keeps a local conflict copy and upserts a sanitized snapshot',
  withDatabase(async (db, dataRoot) => {
    db.saveSyncConfig({
      syncMode: 'supabase',
      supabase: { url: 'https://demo.supabase.co', anonKey: 'supabase-secret-key', bucketName: 'tutor-files' }
    })
    const localStudent = db.listStudents()[0]
    const remoteOldStudent = {
      ...localStudent,
      user_id: 'user-1',
      name: '远端过期的旧名字',
      updated_at: '2000-01-01T00:00:00.000Z'
    }
    const remoteNewStudent = {
      ...localStudent,
      user_id: 'user-1',
      sync_uuid: crypto.randomUUID(),
      student_code: 'S901',
      name: 'Supabase 新学生',
      created_at: '2026-01-01 10:00:00',
      updated_at: '2026-01-02T10:00:00.000Z'
    }
    const remoteRows: Record<string, Array<Record<string, unknown>>> = {
      students: [remoteOldStudent, remoteNewStudent],
      lessons: [],
      assessments: [],
      materials: [],
      weakness_reports: [],
      ledger_entries: [],
      tutor_resume: [],
      student_quick_notes: [],
      prep_notes: []
    }

    db.insertMaterialRecord({
      student_id: localStudent.id,
      lesson_id: null,
      title: 'supabase-remote-only.pdf',
      category: 'handout',
      relative_path: 'files/S001_张小明/supabase-remote-only.pdf',
      note: null
    })

    const { fetchImpl, calls } = makeRecorder((url, method) => {
      if (url.includes('/rest/v1/')) {
        if (method === 'GET') {
          const table = /\/rest\/v1\/([^?]+)/.exec(url)?.[1] ?? ''
          if (url.includes('select=sync_uuid')) return new Response('[]', { status: 200 })
          return new Response(JSON.stringify(remoteRows[table] ?? []), { status: 200 })
        }
        return new Response(null, { status: 201 })
      }
      if (url.includes('/storage/v1/object/list/')) return new Response('[]', { status: 200 })
      if (url.includes('/storage/v1/object/')) {
        if (method === 'HEAD') return new Response(null, { status: 404 })
        if (method === 'GET') return new Response(Buffer.from('supabase-remote-bytes'), { status: 200 })
        if (method === 'POST') return new Response(null, { status: 201 })
      }
      return new Response(null, { status: 404 })
    })

    const result = await syncWithSupabase(db, dataRoot, { fetchImpl })
    assert.equal(result.ok, true, result.message)
    assert.equal(result.inserted, 1)
    assert.ok(result.conflicts >= 1)
    assert.ok(result.conflictBackupPath && existsSync(result.conflictBackupPath))
    assert.equal(result.filesDownloaded, 1)

    const students = db.listStudents()
    assert.equal(students.find((student) => student.sync_uuid === localStudent.sync_uuid)?.name, localStudent.name)
    assert.ok(students.some((student) => student.name === 'Supabase 新学生'))
    assert.ok(existsSync(join(dataRoot, 'files', 'S001_张小明', 'supabase-remote-only.pdf')))

    const studentUpsert = calls.find((call) => call.method === 'POST' && call.url.includes('/rest/v1/students?on_conflict=sync_uuid'))
    assert.ok(studentUpsert, 'expected a students upsert')
    const payload = JSON.parse(studentUpsert!.body) as Array<Record<string, unknown>>
    assert.equal(payload.length, students.length)
    assert.ok(payload.every((row) => typeof row.sync_uuid === 'string' && !('id' in row)))
    assert.ok(payload.some((row) => row.name === 'Supabase 新学生'))
    assert.ok(!studentUpsert!.body.includes('sk-live-should-never-upload'))
    assert.ok(!studentUpsert!.body.includes('supabase-secret-key'))

    // Every REST upsert is free of local-only identifiers / credentials.
    for (const call of calls.filter((entry) => entry.method === 'POST' && entry.url.includes('/rest/v1/'))) {
      assert.ok(!call.body.includes('sk-live-should-never-upload'))
      assert.ok(!call.body.includes('supabase-secret-key'))
    }
    assert.match(db.getSettings().lastSyncStatus ?? '', /同步成功/)
  })
)

// ---------------------------------------------------------------------------
// Step 3 integration coverage: soft delete, LWW conflicts, offline, mode switching
// ---------------------------------------------------------------------------

function openDevice(tempBase: string, name: string): { db: TutorDatabase; dataRoot: string } {
  const info = ensureTutorDeskDirs(join(tempBase, name))
  return { db: new TutorDatabase(info.dbPath, info.dataRootPath), dataRoot: info.dataRootPath }
}

function cleanupTemp(tempBase: string): void {
  try {
    rmSync(tempBase, { recursive: true, force: true })
  } catch {
    // Windows may briefly hold SQLite handles; temp cleanup is best-effort.
  }
}

const WEBDAV_CONFIG = {
  syncMode: 'webdav' as const,
  webdav: { url: 'https://dav.example.com/dav/', username: 'tutor@example.com', password: 'webdav-secret-password', remotePath: '/TutorDeskSync' }
}

/** A tiny in-memory WebDAV server so two devices can share the same remote state. */
function makeMemoryDav(): { fetchImpl: SyncFetch; store: Map<string, Buffer> } {
  const store = new Map<string, Buffer>()
  const fetchImpl: SyncFetch = async (input, init) => {
    const url = String(input).replace(/\/+$/, '')
    const method = (init?.method ?? 'GET').toUpperCase()
    if (method === 'MKCOL') return new Response(null, { status: store.has(url) ? 405 : 201 })
    if (method === 'PUT') {
      const body = init?.body
      store.set(url, typeof body === 'string' ? Buffer.from(body, 'utf8') : Buffer.from(body as Uint8Array))
      return new Response(null, { status: 201 })
    }
    if (method === 'GET') {
      const value = store.get(url)
      return value ? new Response(new Uint8Array(value), { status: 200 }) : new Response(null, { status: 404 })
    }
    if (method === 'HEAD' || method === 'PROPFIND') return new Response(null, { status: store.has(url) ? 200 : 404 })
    return new Response(null, { status: 404 })
  }
  return { fetchImpl, store }
}

const tick = (ms = 15): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

test('soft-deleted rows propagate through WebDAV and stay invisible on both devices', async () => {
  const tempBase = mkdtempSync(join(tmpdir(), 'tutordesk-sync-softdelete-'))
  const deviceA = openDevice(tempBase, 'DeviceA')
  const deviceB = openDevice(tempBase, 'DeviceB')
  try {
    deviceA.db.saveSyncConfig(WEBDAV_CONFIG)
    deviceB.db.saveSyncConfig(WEBDAV_CONFIG)
    const { fetchImpl, store } = makeMemoryDav()

    const created = deviceA.db.createStudent({ name: '跨端删除测试', grade: '高一', electives: '' }).student
    const uuid = created.sync_uuid
    assert.ok(uuid)

    const firstA = await syncWithWebDav(deviceA.db, deviceA.dataRoot, { fetchImpl })
    assert.equal(firstA.ok, true, firstA.message)
    const firstB = await syncWithWebDav(deviceB.db, deviceB.dataRoot, { fetchImpl })
    assert.equal(firstB.ok, true, firstB.message)
    assert.ok(deviceB.db.listStudents().some((student) => student.sync_uuid === uuid), 'device B must receive the new student')

    await tick()
    deviceA.db.deleteStudent(created.id)
    assert.ok(!deviceA.db.listStudents().some((student) => student.sync_uuid === uuid))
    const secondA = await syncWithWebDav(deviceA.db, deviceA.dataRoot, { fetchImpl })
    assert.equal(secondA.ok, true, secondA.message)

    // The remote snapshot keeps a tombstone instead of silently dropping the row.
    const remoteKey = [...store.keys()].find((key) => key.endsWith('/TutorDeskSync/snapshot.json'))
    assert.ok(remoteKey)
    const remote = JSON.parse(store.get(remoteKey!)!.toString('utf8')) as SyncSnapshot
    const tombstone = remote.students.find((student) => student.sync_uuid === uuid)
    assert.ok(tombstone?.deleted_at, 'remote snapshot must carry deleted_at')

    const secondB = await syncWithWebDav(deviceB.db, deviceB.dataRoot, { fetchImpl })
    assert.equal(secondB.ok, true, secondB.message)
    assert.ok(!deviceB.db.listStudents().some((student) => student.sync_uuid === uuid), 'device B must hide the deleted student')
    assert.ok(!deviceA.db.listStudents().some((student) => student.sync_uuid === uuid))
    assert.ok(!deviceB.db.exportSyncSnapshot().students.some((student) => student.sync_uuid === uuid))
    assert.ok(deviceB.db.exportSyncSnapshot(true).students.some((student) => student.sync_uuid === uuid && student.deleted_at))
  } finally {
    deviceA.db.close()
    deviceB.db.close()
    cleanupTemp(tempBase)
  }
})

test(
  'WebDAV LWW: newer remote edits win, same-timestamp divergent edits keep local and leave a conflict backup',
  withDatabase(async (db, dataRoot) => {
    db.saveSyncConfig(WEBDAV_CONFIG)
    const [first, second] = db.listStudents()
    assert.ok(first && second, 'demo seed provides at least two students')
    const remoteNewer = { ...first, name: '远端更新后的名字', updated_at: '2999-01-01T00:00:00.000Z' }
    const remoteTie = { ...second, name: '同一时间戳的远端改名' }
    const remoteSnapshot = minimalRemoteSnapshot({ students: [remoteNewer as never, remoteTie as never] })

    const { fetchImpl, calls } = makeRecorder((url, method) => {
      if (method === 'MKCOL') return new Response(null, { status: 201 })
      if (method === 'GET' && url.endsWith('/TutorDeskSync/snapshot.json')) return new Response(JSON.stringify(remoteSnapshot), { status: 200 })
      if (method === 'PUT') return new Response(null, { status: 201 })
      if (method === 'HEAD') return new Response(null, { status: 200 })
      return new Response(null, { status: 404 })
    })

    const result = await syncWithWebDav(db, dataRoot, { fetchImpl })
    assert.equal(result.ok, true, result.message)
    assert.ok(result.updated >= 1)
    assert.ok(result.conflicts >= 1)

    const students = db.listStudents()
    assert.equal(students.find((student) => student.sync_uuid === first.sync_uuid)?.name, '远端更新后的名字')
    assert.equal(students.find((student) => student.sync_uuid === second.sync_uuid)?.name, second.name)

    // Remote conflict copy + local conflict copy both preserve the pre-merge local state.
    const conflictUpload = calls.find((call) => call.method === 'PUT' && call.url.includes('/conflicts/'))
    assert.ok(conflictUpload)
    const remoteBackup = JSON.parse(conflictUpload!.body) as SyncSnapshot
    assert.equal(remoteBackup.students.find((student) => student.sync_uuid === first.sync_uuid)?.name, first.name)
    assert.ok(!conflictUpload!.body.includes('sk-live-should-never-upload'))

    const localDir = join(dataRoot, 'data', 'sync-conflicts')
    const localFiles = existsSync(localDir) ? readdirSync(localDir).filter((name) => name.endsWith('.json')) : []
    assert.equal(localFiles.length, 1)
    const localBackup = JSON.parse(readFileSync(join(localDir, localFiles[0]), 'utf8')) as SyncSnapshot
    assert.equal(localBackup.students.find((student) => student.sync_uuid === second.sync_uuid)?.name, second.name)
  })
)

test(
  'Supabase applies remote tombstones, uploads local tombstones and keeps a conflict backup',
  withDatabase(async (db, dataRoot) => {
    db.saveSyncConfig({ syncMode: 'supabase', supabase: { url: 'https://demo.supabase.co', anonKey: 'supabase-secret-key', bucketName: 'tutor-files' } })
    const [first, second, third] = db.listStudents()
    assert.ok(first && second && third, 'demo seed provides at least three students')

    db.deleteStudent(second.id)
    const remoteDeleted = { ...first, user_id: 'user-1', deleted_at: '2999-01-01T00:00:00.000Z', updated_at: '2999-01-01T00:00:00.000Z' }
    const remoteOlder = { ...third, user_id: 'user-1', name: '远端过期名字', updated_at: '2000-01-01T00:00:00.000Z' }
    const remoteRows: Record<string, unknown[]> = { students: [remoteDeleted, remoteOlder] }

    const { fetchImpl, calls } = makeRecorder((url, method) => {
      if (url.includes('/rest/v1/')) {
        if (method === 'GET') {
          const table = /\/rest\/v1\/([^?]+)/.exec(url)?.[1] ?? ''
          return new Response(JSON.stringify(remoteRows[table] ?? []), { status: 200 })
        }
        return new Response(null, { status: 201 })
      }
      if (url.includes('/storage/v1/object/list/')) return new Response('[]', { status: 200 })
      if (method === 'HEAD') return new Response(null, { status: 200 })
      return new Response(null, { status: 201 })
    })

    const result = await syncWithSupabase(db, dataRoot, { fetchImpl })
    assert.equal(result.ok, true, result.message)
    assert.ok(result.conflicts >= 1)
    assert.ok(result.conflictBackupPath && existsSync(result.conflictBackupPath))
    const backup = JSON.parse(readFileSync(result.conflictBackupPath!, 'utf8')) as SyncSnapshot
    assert.equal(backup.students.find((student) => student.sync_uuid === third.sync_uuid)?.name, third.name)

    const visible = db.listStudents()
    assert.ok(!visible.some((student) => student.sync_uuid === first.sync_uuid), 'remote tombstone hides the local row')
    assert.ok(!visible.some((student) => student.sync_uuid === second.sync_uuid), 'local deletion stays hidden')
    assert.equal(visible.find((student) => student.sync_uuid === third.sync_uuid)?.name, third.name, 'older remote edit loses')

    const upsert = calls.find((call) => call.method === 'POST' && call.url.includes('/rest/v1/students?on_conflict=sync_uuid'))
    assert.ok(upsert)
    const payload = JSON.parse(upsert!.body) as Array<{ sync_uuid: string; deleted_at: string | null }>
    assert.ok(payload.find((row) => row.sync_uuid === second.sync_uuid)?.deleted_at, 'local tombstone is uploaded')
    assert.ok(payload.find((row) => row.sync_uuid === first.sync_uuid)?.deleted_at, 'remote tombstone is preserved')
  })
)

async function captureConsoleErrors(run: () => Promise<void>): Promise<unknown[][]> {
  const original = console.error
  const logged: unknown[][] = []
  console.error = (...args: unknown[]) => {
    logged.push(args)
  }
  try {
    await run()
  } finally {
    console.error = original
  }
  return logged
}

const offlineFetch: SyncFetch = async () => {
  throw new TypeError('fetch failed')
}

/** Never resolves on its own: only the engine's AbortController can end the request. */
const hangingFetch: SyncFetch = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason ?? new Error('aborted')))
  })

test(
  'offline WebDAV degrades to { ok: false } without throwing or logging',
  withDatabase(async (db, dataRoot) => {
    db.saveSyncConfig(WEBDAV_CONFIG)
    const before = db.listStudents().length
    const logged = await captureConsoleErrors(async () => {
      const offline = await syncWithWebDav(db, dataRoot, { fetchImpl: offlineFetch })
      assert.equal(offline.ok, false)
      assert.equal(offline.mode, 'webdav')
      assert.match(offline.message, /同步失败/)

      const timedOut = await syncWithWebDav(db, dataRoot, { fetchImpl: hangingFetch, timeoutMs: 20 })
      assert.equal(timedOut.ok, false)
      assert.match(timedOut.message, /超时/)

      const probe = await testWebDavConnection('https://dav.example.com/dav/', 'tutor@example.com', 'secret', '/TutorDeskSync', offlineFetch)
      assert.equal(probe.ok, false)
    })
    assert.equal(logged.length, 0)
    assert.equal(db.listStudents().length, before, 'local data is untouched by a failed sync')
    assert.match(db.getSettings().lastSyncStatus ?? '', /同步失败/)
  })
)

test(
  'offline Supabase degrades to { ok: false } without throwing or logging',
  withDatabase(async (db, dataRoot) => {
    db.saveSyncConfig({ syncMode: 'supabase', supabase: { url: 'https://demo.supabase.co', anonKey: 'anon', bucketName: 'tutor-files' } })
    const before = db.listStudents().length
    const logged = await captureConsoleErrors(async () => {
      const offline = await syncWithSupabase(db, dataRoot, { fetchImpl: offlineFetch })
      assert.equal(offline.ok, false)
      assert.equal(offline.mode, 'supabase')
      assert.match(offline.message, /同步失败/)

      const timedOut = await syncWithSupabase(db, dataRoot, { fetchImpl: hangingFetch, timeoutMs: 20 })
      assert.equal(timedOut.ok, false)
      assert.match(timedOut.message, /超时/)

      const probe = await testSupabaseConnection('https://demo.supabase.co', 'anon', 'tutor-files', offlineFetch)
      assert.equal(probe.ok, false)
    })
    assert.equal(logged.length, 0)
    assert.equal(db.listStudents().length, before)
  })
)

test(
  'sync mode switches none / webdav / supabase exclusively and keeps both credential sets',
  withDatabase(async (db) => {
    assert.equal(db.getSettings().syncMode, 'none')
    db.saveSyncConfig(WEBDAV_CONFIG)
    assert.equal(db.getSettings().syncMode, 'webdav')

    db.saveSyncConfig({ syncMode: 'supabase', supabase: { url: 'https://demo.supabase.co', anonKey: 'supabase-secret-key', bucketName: 'tutor-files' } })
    let settings = db.getSettings()
    assert.equal(settings.syncMode, 'supabase')
    assert.equal(settings.webdavConfig.url, WEBDAV_CONFIG.webdav.url, 'switching mode never drops the other config')
    assert.deepEqual(db.getSyncCredentialsStatus(), { hasWebdavPassword: true, hasSupabaseKey: true })

    db.updateSettings({ syncMode: 'none' })
    assert.equal(db.getSettings().syncMode, 'none')

    // Re-enable WebDAV without re-typing the password: the stored secret is reused.
    db.saveSyncConfig({ syncMode: 'webdav', webdav: { ...WEBDAV_CONFIG.webdav, password: '' } })
    settings = db.getSettings()
    assert.equal(settings.syncMode, 'webdav')
    assert.equal(db.getDecryptedSyncSecrets().webdavPassword, 'webdav-secret-password')
    assert.equal(db.getDecryptedSyncSecrets().supabaseKey, 'supabase-secret-key')

    db.saveSyncConfig({ syncMode: 'none' })
    assert.equal(db.getSettings().syncMode, 'none')
    assert.deepEqual(db.getSyncCredentialsStatus(), { hasWebdavPassword: true, hasSupabaseKey: true })
  })
)
