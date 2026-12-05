import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { SyncRunResult, SyncSnapshot, SyncTestResult } from '@shared/types'
import { planSnapshotMerge } from '@shared/types'
import type { TutorDatabase } from '../db'
import { listPublicLibraryFiles } from '../files'
import { resolveInsideDataRoot } from '../paths'

export type SyncFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

/** Minimal database surface the sync engines rely on (keeps tests free of Electron). */
export type SyncEngineDatabase = Pick<
  TutorDatabase,
  'getSettings' | 'getDecryptedSyncSecrets' | 'exportSyncSnapshot' | 'mergeSyncSnapshot' | 'updateSettings'
>

const PROPFIND_BODY = `<?xml version="1.0" encoding="utf-8" ?><D:propfind xmlns:D="DAV:"><D:prop><D:resourcetype/><D:getcontentlength/><D:getlastmodified/></D:prop></D:propfind>`
const DEFAULT_TIMEOUT_MS = 10_000
const FORBIDDEN_SNAPSHOT_KEYS = new Set([
  'api_key',
  'apiKey',
  'api_profiles',
  'apiProfiles',
  'password',
  'webdavPassword',
  'encryptedPassword',
  'anonKey',
  'supabaseKey',
  'syncSecrets'
])

/** Split a WebDAV remote folder into safe, non-empty path segments. */
export function normalizeRemotePath(remotePath: string): string[] {
  return (remotePath || '/TutorDeskSync')
    .split('/')
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map((segment) => {
      const decoded = decodeURIComponent(segment)
      if (decoded === '.' || decoded === '..' || decoded.includes('\\')) {
        throw new Error('WebDAV 远程目录不合法')
      }
      return decoded
    })
}

export function buildWebDavUrl(baseUrl: string, segments: string[]): string {
  const base = baseUrl.trim().replace(/\/+$/, '')
  const suffix = segments.map((segment) => encodeURIComponent(segment)).join('/')
  return suffix ? `${base}/${suffix}` : base
}

export function syncAuthorization(username: string, password: string): string {
  return `Basic ${Buffer.from(`${username}:${password}`, 'utf8').toString('base64')}`
}

/**
 * Strip anything that must never leave the machine before a snapshot is uploaded.
 * The database already excludes API profiles and encrypted secrets; this is a second,
 * defense-in-depth pass that also removes stray credential fields from older snapshots.
 */
export function sanitizeSnapshotForUpload(snapshot: SyncSnapshot): SyncSnapshot {
  const deepStrip = (value: unknown, key?: string): unknown => {
    if (Array.isArray(value)) return value.map((entry) => deepStrip(entry))
    if (value && typeof value === 'object') {
      const result: Record<string, unknown> = {}
      for (const [entryKey, entryValue] of Object.entries(value as Record<string, unknown>)) {
        if (FORBIDDEN_SNAPSHOT_KEYS.has(entryKey)) continue
        result[entryKey] = deepStrip(entryValue, entryKey)
      }
      return result
    }
    return value
  }
  return deepStrip(snapshot) as SyncSnapshot
}

/** Portable `files/...` paths referenced by live material, ledger and public-library records. */
export function collectAttachmentPaths(dataRootPath: string, snapshot: SyncSnapshot): string[] {
  const paths = new Set<string>()
  const add = (value: string | null | undefined): void => {
    const clean = (value ?? '').replace(/\\/g, '/').replace(/^\/+/, '')
    if (!clean) return
    const parts = clean.split('/')
    if (!clean.startsWith('files/') || parts.some((part) => !part || part === '.' || part === '..')) return
    paths.add(clean)
  }
  for (const material of snapshot.materials) {
    if (!material.deleted_at) add(material.relative_path)
  }
  for (const entry of snapshot.ledger_entries) {
    if (!entry.deleted_at) add(entry.attachment_path)
  }
  try {
    for (const file of listPublicLibraryFiles(dataRootPath)) add(file.relative_path)
  } catch {
    // A missing public library folder must never abort a sync.
  }
  return [...paths]
}

/** Persist a pre-merge snapshot locally so a conflict can always be recovered without the cloud copy. */
export function writeConflictBackup(dataRootPath: string, snapshot: SyncSnapshot, stamp: string): string {
  const dir = join(dataRootPath, 'data', 'sync-conflicts')
  mkdirSync(dir, { recursive: true })
  const device = (snapshot.deviceId || 'device').replace(/[^a-zA-Z0-9_-]/g, '_')
  const filePath = join(dir, `conflict-${stamp}-${device}.json`)
  writeFileSync(filePath, JSON.stringify(sanitizeSnapshotForUpload(snapshot), null, 2), 'utf8')
  return filePath
}

export function conflictStamp(now: Date = new Date()): string {
  return now.toISOString().replace(/[:.]/g, '-')
}

export function emptySyncResult(mode: SyncRunResult['mode'], ok: boolean, message: string, syncedAt = new Date().toISOString()): SyncRunResult {
  return {
    ok,
    mode,
    syncedAt,
    inserted: 0,
    updated: 0,
    conflicts: 0,
    filesUploaded: 0,
    filesDownloaded: 0,
    message
  }
}

interface DavOptions {
  fetchImpl: SyncFetch
  baseUrl: string
  username: string
  password: string
  timeoutMs: number
}

async function davRequest(options: DavOptions, method: string, segments: string[], body?: BodyInit, extraHeaders?: Record<string, string>): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error('WebDAV 请求超时')), options.timeoutMs)
  try {
    return await options.fetchImpl(buildWebDavUrl(options.baseUrl, segments), {
      method,
      headers: {
        Authorization: syncAuthorization(options.username, options.password),
        ...extraHeaders
      },
      body,
      signal: controller.signal
    })
  } finally {
    clearTimeout(timer)
  }
}

async function ensureRemoteDir(options: DavOptions, segments: string[]): Promise<void> {
  for (let depth = 1; depth <= segments.length; depth += 1) {
    const response = await davRequest(options, 'MKCOL', segments.slice(0, depth))
    // 201 created, 405 already exists, 301/302 redirect to the canonical folder URL.
    if (![200, 201, 301, 302, 405].includes(response.status)) {
      throw new Error(`无法创建远程目录（HTTP ${response.status}）`)
    }
  }
}

async function remoteFileExists(options: DavOptions, segments: string[]): Promise<boolean> {
  const head = await davRequest(options, 'HEAD', segments)
  if (head.status === 200) return true
  if (head.status !== 404 && head.status !== 405 && head.status !== 501) return head.status < 400
  const propfind = await davRequest(options, 'PROPFIND', segments, PROPFIND_BODY, { Depth: '0', 'Content-Type': 'application/xml; charset=utf-8' })
  return propfind.status === 207 || propfind.status === 200
}

async function putJson(options: DavOptions, segments: string[], snapshot: SyncSnapshot): Promise<void> {
  const response = await davRequest(options, 'PUT', segments, JSON.stringify(sanitizeSnapshotForUpload(snapshot)), {
    'Content-Type': 'application/json; charset=utf-8'
  })
  if (![200, 201, 204].includes(response.status)) {
    throw new Error(`上传快照失败（HTTP ${response.status}）`)
  }
}

function normalizeAttachmentPath(relativePath: string): string | null {
  const clean = relativePath.replace(/\\/g, '/').replace(/^\/+/, '')
  const parts = clean.split('/')
  if (!clean.startsWith('files/') || parts.some((part) => !part || part === '.' || part === '..')) return null
  return clean
}

async function syncAttachments(options: DavOptions, remoteRoot: string[], dataRootPath: string, snapshot: SyncSnapshot): Promise<{ uploaded: number; downloaded: number }> {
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
    const remoteSegments = [...remoteRoot, ...clean.split('/')]
    if (existsSync(absolutePath) && statSync(absolutePath).isFile()) {
      if (!(await remoteFileExists(options, remoteSegments))) {
        const response = await davRequest(options, 'PUT', remoteSegments, readFileSync(absolutePath), {
          'Content-Type': 'application/octet-stream'
        })
        if (![200, 201, 204].includes(response.status)) {
          throw new Error(`上传附件失败：${clean}（HTTP ${response.status}）`)
        }
        uploaded += 1
      }
    } else {
      const response = await davRequest(options, 'GET', remoteSegments)
      if (response.status === 200) {
        mkdirSync(join(absolutePath, '..'), { recursive: true })
        writeFileSync(absolutePath, Buffer.from(await response.arrayBuffer()))
        downloaded += 1
      }
    }
  }
  return { uploaded, downloaded }
}

/** Probe the configured WebDAV folder with a `Depth: 0` PROPFIND (10 s timeout). */
export async function testWebDavConnection(
  url: string,
  username: string,
  password: string,
  remotePath: string,
  fetchImpl: SyncFetch = fetch
): Promise<SyncTestResult> {
  const started = Date.now()
  if (!url.trim()) return { ok: false, message: '请填写 WebDAV 服务器地址' }
  if (!username.trim() || !password) return { ok: false, message: '请填写 WebDAV 用户名与密码' }
  let segments: string[]
  try {
    segments = normalizeRemotePath(remotePath)
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) }
  }
  const options: DavOptions = { fetchImpl, baseUrl: url, username: username.trim(), password, timeoutMs: DEFAULT_TIMEOUT_MS }
  try {
    const response = await davRequest(options, 'PROPFIND', segments, PROPFIND_BODY, {
      Depth: '0',
      'Content-Type': 'application/xml; charset=utf-8'
    })
    const latencyMs = Date.now() - started
    if (response.status === 207 || response.status === 200) {
      return { ok: true, message: 'WebDAV 连接成功', latencyMs }
    }
    if (response.status === 401 || response.status === 403) {
      return { ok: false, message: '认证失败，请检查用户名与密码（或应用专用密码）', latencyMs }
    }
    if (response.status === 404) {
      return { ok: false, message: '远程目录不存在，保存配置后首次同步会自动创建', latencyMs }
    }
    return { ok: false, message: `WebDAV 返回 HTTP ${response.status}`, latencyMs }
  } catch (error) {
    return {
      ok: false,
      message: `无法连接 WebDAV：${error instanceof Error ? error.message : String(error)}`,
      latencyMs: Date.now() - started
    }
  }
}

/**
 * Bidirectional WebDAV sync:
 * download remote snapshot → keep a conflict copy → merge into SQLite → upload merged snapshot → sync attachments.
 */
export async function syncWithWebDav(
  db: SyncEngineDatabase,
  dataRootPath: string,
  options: { fetchImpl?: SyncFetch; timeoutMs?: number; now?: Date } = {}
): Promise<SyncRunResult> {
  const now = options.now ?? new Date()
  const syncedAt = now.toISOString()
  const settings = db.getSettings()
  const config = settings.webdavConfig
  const secrets = db.getDecryptedSyncSecrets()
  if (!config.url.trim() || !config.username.trim() || !secrets.webdavPassword) {
    const message = 'WebDAV 同步配置不完整，请先填写服务器地址、用户名与密码'
    db.updateSettings({ lastSyncStatus: message })
    return emptySyncResult('webdav', false, message, syncedAt)
  }

  const fetchImpl = options.fetchImpl ?? fetch
  const dav: DavOptions = {
    fetchImpl,
    baseUrl: config.url,
    username: config.username.trim(),
    password: secrets.webdavPassword,
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  }

  try {
    const remoteRoot = normalizeRemotePath(config.remotePath)
    await ensureRemoteDir(dav, remoteRoot)
    await ensureRemoteDir(dav, [...remoteRoot, 'files'])

    const snapshotSegments = [...remoteRoot, 'snapshot.json']
    const download = await davRequest(dav, 'GET', snapshotSegments)
    let remoteSnapshot: SyncSnapshot | null = null
    if (download.status === 200) {
      remoteSnapshot = (await download.json()) as SyncSnapshot
    } else if (download.status !== 404) {
      throw new Error(`下载远端快照失败（HTTP ${download.status}）`)
    }

    let inserted = 0
    let updated = 0
    let conflicts = 0
    let conflictBackupPath: string | undefined

    if (remoteSnapshot) {
      const preMerge = db.exportSyncSnapshot(true)
      const plan = planSnapshotMerge(preMerge, remoteSnapshot)
      conflicts = plan.conflicts
      if (conflicts > 0) {
        const stamp = conflictStamp(now)
        const conflictSegments = [...remoteRoot, 'conflicts', `conflict-${stamp}-${String(preMerge.deviceId || 'device').replace(/[^a-zA-Z0-9_-]/g, '_')}.json`]
        await ensureRemoteDir(dav, [...remoteRoot, 'conflicts'])
        await putJson(dav, conflictSegments, preMerge)
        try {
          writeConflictBackup(dataRootPath, preMerge, stamp)
        } catch {
          // Local backup is best-effort; the remote conflict copy is authoritative.
        }
        conflictBackupPath = conflictSegments.slice(remoteRoot.length).join('/')
      }
      const counts = db.mergeSyncSnapshot(remoteSnapshot)
      inserted = counts.inserted
      updated = counts.updated
      conflicts = Math.max(conflicts, counts.conflicts)
    }

    const merged = db.exportSyncSnapshot(true)
    await putJson(dav, snapshotSegments, merged)

    const files = await syncAttachments(dav, remoteRoot, dataRootPath, merged)
    const message = `同步成功：新增 ${inserted}，更新 ${updated}，冲突 ${conflicts}，附件 ↑${files.uploaded} ↓${files.downloaded}`
    db.updateSettings({ lastSyncAt: syncedAt, lastSyncStatus: message })
    return {
      ok: true,
      mode: 'webdav',
      syncedAt,
      inserted,
      updated,
      conflicts,
      filesUploaded: files.uploaded,
      filesDownloaded: files.downloaded,
      conflictBackupPath,
      message
    }
  } catch (error) {
    const message = `WebDAV 同步失败：${error instanceof Error ? error.message : String(error)}`
    try {
      db.updateSettings({ lastSyncAt: syncedAt, lastSyncStatus: message })
    } catch {
      // Never mask the original failure with a settings write error.
    }
    return emptySyncResult('webdav', false, message, syncedAt)
  }
}
