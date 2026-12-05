import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { SyncRunResult, SyncSnapshot, SyncTestResult } from '@shared/types'
import { planSnapshotMerge, syncTables } from '@shared/types'
import type { TutorDatabase } from '../db'
import { resolveInsideDataRoot } from '../paths'
import {
  collectAttachmentPaths,
  conflictStamp,
  emptySyncResult,
  sanitizeSnapshotForUpload,
  writeConflictBackup,
  type SyncFetch
} from './webdavSync'

export type SyncEngineDatabase = Pick<
  TutorDatabase,
  'getSettings' | 'getDecryptedSyncSecrets' | 'exportSyncSnapshot' | 'mergeSyncSnapshot' | 'updateSettings'
>

const DEFAULT_TIMEOUT_MS = 10_000
const REMOTE_TABLES = [...syncTables, 'prep_notes'] as const
type RemoteTable = typeof REMOTE_TABLES[number]
type Row = Record<string, unknown>

/** Project URL without a trailing slash or a mistaken `/rest/v1` suffix. */
export function normalizeSupabaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/i, '')
}

function supabaseHeaders(key: string, extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    ...extra
  }
}

async function timedFetch(fetchImpl: SyncFetch, url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error('Supabase 请求超时')), timeoutMs)
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function restGet(fetchImpl: SyncFetch, base: string, table: string, key: string, timeoutMs: number): Promise<Row[]> {
  const response = await timedFetch(fetchImpl, `${base}/rest/v1/${table}?select=*`, {
    method: 'GET',
    headers: supabaseHeaders(key)
  }, timeoutMs)
  if (!response.ok) throw new Error(`读取 Supabase 表 ${table} 失败（HTTP ${response.status}）`)
  const payload = await response.json()
  return Array.isArray(payload) ? payload as Row[] : []
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value)
}

function nullableText(value: unknown): string | null {
  return value == null ? null : String(value)
}

function jsonArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

function asNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

/** Convert a Supabase row into the snapshot shape understood by `planSnapshotMerge`. */
function fromRemoteRow(table: RemoteTable, row: Row): Row {
  const base: Row = { ...row }
  delete base.user_id
  if (table === 'students') return { ...base, id: 0 }
  if (table === 'tutor_resume') return { ...base, id: 1, subjects: jsonArray(base.subjects), highlights: jsonArray(base.highlights) }
  if (table === 'student_quick_notes') {
    return { ...base, id: text(base.id) || `qn_${text(base.sync_uuid)}`, student_id: 0, student_sync_uuid: nullableText(base.student_sync_uuid) }
  }
  if (table === 'prep_notes') {
    return {
      id: text(base.id),
      title: text(base.title),
      content: text(base.content),
      studentId: 0,
      student_sync_uuid: nullableText(base.student_sync_uuid),
      updatedAt: text(base.updated_at) || text(base.updatedAt)
    }
  }
  const child: Row = {
    ...base,
    id: 0,
    student_id: 0,
    student_sync_uuid: nullableText(base.student_sync_uuid)
  }
  if ('lesson_id' in base || ['lessons', 'materials', 'ledger_entries'].includes(table)) {
    child.lesson_id = 0
    child.lesson_sync_uuid = nullableText(base.lesson_sync_uuid)
  }
  if (table === 'weakness_reports') child.tags = jsonArray(base.tags)
  return child
}

function buildRemoteSnapshot(rows: Record<RemoteTable, Row[]>): SyncSnapshot {
  const resumeRow = [...rows.tutor_resume]
    .sort((left, right) => text(right.updated_at).localeCompare(text(left.updated_at)))[0] ?? null
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    deviceId: 'supabase',
    students: rows.students.map((row) => fromRemoteRow('students', row)) as unknown as SyncSnapshot['students'],
    lessons: rows.lessons.map((row) => fromRemoteRow('lessons', row)) as unknown as SyncSnapshot['lessons'],
    assessments: rows.assessments.map((row) => fromRemoteRow('assessments', row)) as unknown as SyncSnapshot['assessments'],
    materials: rows.materials.map((row) => fromRemoteRow('materials', row)) as unknown as SyncSnapshot['materials'],
    weakness_reports: rows.weakness_reports.map((row) => fromRemoteRow('weakness_reports', row)) as unknown as SyncSnapshot['weakness_reports'],
    ledger_entries: rows.ledger_entries.map((row) => fromRemoteRow('ledger_entries', row)) as unknown as SyncSnapshot['ledger_entries'],
    tutor_resume: resumeRow ? fromRemoteRow('tutor_resume', resumeRow) as unknown as SyncSnapshot['tutor_resume'] : null,
    student_quick_notes: rows.student_quick_notes.map((row) => fromRemoteRow('student_quick_notes', row)) as unknown as SyncSnapshot['student_quick_notes'],
    prep_notes: rows.prep_notes.map((row) => fromRemoteRow('prep_notes', row)) as unknown as SyncSnapshot['prep_notes']
  }
}

const COLUMNS: Record<RemoteTable, string[]> = {
  students: ['sync_uuid', 'updated_at', 'deleted_at', 'student_code', 'name', 'age', 'gender', 'grade', 'electives', 'subject',
    'parent_contact', 'address', 'commute_route', 'teaching_mode', 'online_platform', 'student_persona', 'parent_persona',
    'personal_memo', 'reminders_json', 'hourly_rate', 'status', 'created_at'],
  lessons: ['sync_uuid', 'updated_at', 'deleted_at', 'student_sync_uuid', 'lesson_datetime', 'duration_hours', 'chapter',
    'homework_status', 'status', 'summary', 'created_at'],
  assessments: ['sync_uuid', 'updated_at', 'deleted_at', 'student_sync_uuid', 'exam_date', 'exam_name', 'subject', 'score',
    'full_score', 'weak_points', 'created_at'],
  materials: ['sync_uuid', 'updated_at', 'deleted_at', 'student_sync_uuid', 'lesson_sync_uuid', 'title', 'category',
    'relative_path', 'note', 'mastery_status', 'created_at'],
  weakness_reports: ['sync_uuid', 'updated_at', 'deleted_at', 'student_sync_uuid', 'source_type', 'model_used', 'tags',
    'content', 'created_at'],
  ledger_entries: ['sync_uuid', 'updated_at', 'deleted_at', 'student_sync_uuid', 'lesson_sync_uuid', 'entry_date',
    'entry_type', 'category', 'amount', 'note', 'attachment_path', 'created_at'],
  tutor_resume: ['sync_uuid', 'updated_at', 'deleted_at', 'display_name', 'tagline', 'education', 'subjects', 'highlights'],
  student_quick_notes: ['sync_uuid', 'updated_at', 'deleted_at', 'id', 'student_sync_uuid', 'tag', 'content', 'created_at'],
  prep_notes: ['id', 'title', 'student_sync_uuid', 'content', 'updated_at']
}

function rowsForTable(snapshot: SyncSnapshot, table: RemoteTable): Row[] {
  const raw = table === 'tutor_resume'
    ? (snapshot.tutor_resume ? [snapshot.tutor_resume as unknown as Row] : [])
    : snapshot[table] as unknown as Row[]
  return raw.map((row) => {
    const payload: Row = {}
    for (const column of COLUMNS[table]) {
      const value = row[column]
      payload[column] = value === undefined ? null : value
    }
    if (table === 'prep_notes') {
      const student = row.studentId == null
        ? undefined
        : snapshot.students.find((entry) => entry.id === row.studentId)
      payload.updated_at = row.updatedAt ?? row.updated_at ?? null
      payload.student_sync_uuid = row.student_sync_uuid ?? student?.sync_uuid ?? null
    }
    return payload
  })
}

async function upsertTable(fetchImpl: SyncFetch, base: string, table: RemoteTable, key: string, rows: Row[], timeoutMs: number): Promise<void> {
  if (rows.length === 0) return
  const conflictKey = table === 'prep_notes' ? 'id' : 'sync_uuid'
  const response = await timedFetch(fetchImpl, `${base}/rest/v1/${table}?on_conflict=${conflictKey}`, {
    method: 'POST',
    headers: supabaseHeaders(key, {
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal'
    }),
    body: JSON.stringify(rows)
  }, timeoutMs)
  if (![200, 201, 204].includes(response.status)) {
    const detail = await response.text().catch(() => '')
    throw new Error(`写入 Supabase 表 ${table} 失败（HTTP ${response.status}）${detail ? `：${detail.slice(0, 200)}` : ''}`)
  }
}

function storageUrl(base: string, bucket: string, relativePath: string): string {
  const encoded = relativePath.split('/').filter(Boolean).map((segment) => encodeURIComponent(segment)).join('/')
  return `${base}/storage/v1/object/${encodeURIComponent(bucket)}/${encoded}`
}

function normalizeAttachmentPath(relativePath: string): string | null {
  const clean = relativePath.replace(/\\/g, '/').replace(/^\/+/, '')
  const parts = clean.split('/')
  if (!clean.startsWith('files/') || parts.some((part) => !part || part === '.' || part === '..')) return null
  return clean
}

async function storageExists(fetchImpl: SyncFetch, url: string, key: string, timeoutMs: number): Promise<boolean> {
  const response = await timedFetch(fetchImpl, url, { method: 'HEAD', headers: supabaseHeaders(key) }, timeoutMs)
  if (response.status === 200) return true
  if (response.status === 404 || response.status === 400) return false
  // Some deployments reject HEAD; fall back to uploading with upsert semantics.
  return false
}

async function syncAttachments(
  fetchImpl: SyncFetch,
  base: string,
  bucket: string,
  key: string,
  timeoutMs: number,
  dataRootPath: string,
  snapshot: SyncSnapshot
): Promise<{ uploaded: number; downloaded: number }> {
  let uploaded = 0
  let downloaded = 0
  for (const relativePath of collectAttachmentPaths(dataRootPath, snapshot)) {
    const clean = normalizeAttachmentPath(relativePath)
    if (!clean) continue
    let absolutePath: string
    try {
      absolutePath = resolveInsideDataRoot(dataRootPath, clean)
    } catch {
      continue
    }
    const url = storageUrl(base, bucket, clean)
    if (existsSync(absolutePath) && statSync(absolutePath).isFile()) {
      if (await storageExists(fetchImpl, url, key, timeoutMs)) continue
      const response = await timedFetch(fetchImpl, url, {
        method: 'POST',
        headers: supabaseHeaders(key, { 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }),
        body: readFileSync(absolutePath)
      }, timeoutMs)
      if (![200, 201, 204].includes(response.status)) {
        throw new Error(`上传附件至 Supabase 失败：${clean}（HTTP ${response.status}）`)
      }
      uploaded += 1
    } else {
      const response = await timedFetch(fetchImpl, url, { method: 'GET', headers: supabaseHeaders(key) }, timeoutMs)
      if (response.status === 200) {
        mkdirSync(join(absolutePath, '..'), { recursive: true })
        writeFileSync(absolutePath, Buffer.from(await response.arrayBuffer()))
        downloaded += 1
      }
    }
  }
  return { uploaded, downloaded }
}

/** Verify the REST endpoint and that the private storage bucket is readable (10 s timeout). */
export async function testSupabaseConnection(
  url: string,
  anonKey: string,
  bucketName: string,
  fetchImpl: SyncFetch = fetch
): Promise<SyncTestResult> {
  const started = Date.now()
  const base = normalizeSupabaseUrl(url)
  if (!base) return { ok: false, message: '请填写 Supabase Project URL' }
  if (!anonKey.trim()) return { ok: false, message: '请填写 Supabase Anon / Access Key' }
  const bucket = bucketName.trim() || 'tutor-files'
  try {
    const rest = await timedFetch(fetchImpl, `${base}/rest/v1/students?select=sync_uuid&limit=1`, {
      method: 'GET',
      headers: supabaseHeaders(anonKey.trim())
    }, DEFAULT_TIMEOUT_MS)
    if (rest.status === 401 || rest.status === 403) {
      return { ok: false, message: 'Supabase 认证失败，请检查 Anon / Access Key', latencyMs: Date.now() - started }
    }
    if (rest.status === 404) {
      return { ok: false, message: '未找到数据表，请先在 SQL Editor 执行 supabase/schema.sql', latencyMs: Date.now() - started }
    }
    if (!rest.ok) return { ok: false, message: `Supabase REST 返回 HTTP ${rest.status}`, latencyMs: Date.now() - started }

    const storage = await timedFetch(fetchImpl, `${base}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
      method: 'POST',
      headers: supabaseHeaders(anonKey.trim(), { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ prefix: '', limit: 1 })
    }, DEFAULT_TIMEOUT_MS)
    if (!storage.ok) {
      return {
        ok: false,
        message: `存储桶 ${bucket} 不可读（HTTP ${storage.status}），请确认已创建私有桶并配置存储策略`,
        latencyMs: Date.now() - started
      }
    }
    return { ok: true, message: 'Supabase 连接成功（数据表与存储桶均可访问）', latencyMs: Date.now() - started }
  } catch (error) {
    return {
      ok: false,
      message: `无法连接 Supabase：${error instanceof Error ? error.message : String(error)}`,
      latencyMs: Date.now() - started
    }
  }
}

/**
 * Bidirectional Supabase sync:
 * pull every table → back up local conflicts → merge into SQLite → upsert the merged snapshot → sync storage objects.
 */
export async function syncWithSupabase(
  db: SyncEngineDatabase,
  dataRootPath: string,
  options: { fetchImpl?: SyncFetch; timeoutMs?: number; now?: Date } = {}
): Promise<SyncRunResult> {
  const now = options.now ?? new Date()
  const syncedAt = now.toISOString()
  const settings = db.getSettings()
  const config = settings.supabaseConfig
  const secrets = db.getDecryptedSyncSecrets()
  if (!normalizeSupabaseUrl(config.url) || !secrets.supabaseKey) {
    const message = 'Supabase 同步配置不完整，请先填写 Project URL 与 Anon / Access Key'
    db.updateSettings({ lastSyncStatus: message })
    return emptySyncResult('supabase', false, message, syncedAt)
  }

  const base = normalizeSupabaseUrl(config.url)
  const key = secrets.supabaseKey
  const bucket = config.bucketName.trim() || 'tutor-files'
  const fetchImpl = options.fetchImpl ?? fetch
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS

  try {
    const rows = {} as Record<RemoteTable, Row[]>
    for (const table of REMOTE_TABLES) {
      rows[table] = await restGet(fetchImpl, base, table, key, timeoutMs)
    }
    const remoteSnapshot = buildRemoteSnapshot(rows)

    const preMerge = db.exportSyncSnapshot(true)
    const plan = planSnapshotMerge(preMerge, remoteSnapshot)
    let conflictBackupPath: string | undefined
    if (plan.conflicts > 0) {
      try {
        conflictBackupPath = writeConflictBackup(dataRootPath, preMerge, conflictStamp(now))
      } catch {
        // Never block a sync just because the local conflict copy cannot be written.
      }
    }

    const counts = db.mergeSyncSnapshot(remoteSnapshot)
    const merged = db.exportSyncSnapshot(true)
    const safeSnapshot = sanitizeSnapshotForUpload(merged)

    for (const table of REMOTE_TABLES) {
      await upsertTable(fetchImpl, base, table, key, rowsForTable(safeSnapshot, table), timeoutMs)
    }

    const files = await syncAttachments(fetchImpl, base, bucket, key, timeoutMs, dataRootPath, safeSnapshot)
    const conflicts = Math.max(plan.conflicts, counts.conflicts)
    const message = `同步成功：新增 ${counts.inserted}，更新 ${counts.updated}，冲突 ${conflicts}，附件 ↑${files.uploaded} ↓${files.downloaded}`
    db.updateSettings({ lastSyncAt: syncedAt, lastSyncStatus: message })
    return {
      ok: true,
      mode: 'supabase',
      syncedAt,
      inserted: counts.inserted,
      updated: counts.updated,
      conflicts,
      filesUploaded: files.uploaded,
      filesDownloaded: files.downloaded,
      conflictBackupPath,
      message
    }
  } catch (error) {
    const message = `Supabase 同步失败：${error instanceof Error ? error.message : String(error)}`
    try {
      db.updateSettings({ lastSyncAt: syncedAt, lastSyncStatus: message })
    } catch {
      // Never mask the original failure with a settings write error.
    }
    return emptySyncResult('supabase', false, message, syncedAt)
  }
}
