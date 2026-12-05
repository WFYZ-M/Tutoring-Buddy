import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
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
