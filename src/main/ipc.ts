import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import type {
  BootstrapData,
  BuddyChatInput,
  BuddyChatResult,
  CreateAssessmentInput,
  CreateLedgerEntryInput,
  CreateLessonInput,
  CreateStudentInput,
  DataRootInfo,
  Material,
  MaterialCategory,
  SaveApiProfileInput,
  SaveResumeInput,
  SaveSyncCredentialsInput,
  SyncMode,
  SyncRunResult,
  SyncSnapshot,
  SyncTestResult,
  SaveWeaknessReportInput,
  UiSettings,
  UpdateCheckResult,
  UpdateStudentInput,
  UploadedFilePayload
} from '@shared/types'
import { TutorDatabase } from './db'
import {
  copyFilesToPublicLibrary,
  copyFilesToStudentFolder,
  deletePublicLibraryFile,
  listPublicLibraryFiles,
  removeRelativeFileIfExists,
  renamePublicLibraryFile,
  writeUploadedFilesToStudentFolder
} from './files'
import { chatWithBuddyWithAi, generatePersonaWithAi, generateWeaknessWithAi, testOpenAiConnection } from './llm'
import { ensureTutorDeskDirs, resolveInsideDataRoot, saveCustomDataRootPath } from './paths'
import { syncWithWebDav, testWebDavConnection } from './sync/webdavSync'
import { syncWithSupabase, testSupabaseConnection } from './sync/supabaseSync'
import { checkForGitHubRelease, scheduleStartupUpdateCheck } from './updateChecker'

export interface AppRuntimeContext {
  getDb(): TutorDatabase
  getDataRoot(): DataRootInfo
  switchDataRoot(nextRootPath: string): DataRootInfo
}

const SYNC_INITIAL_DELAY_MS = 5_000
const SYNC_INTERVAL_MS = 15 * 60_000
let syncInitialTimer: ReturnType<typeof setTimeout> | null = null
let syncIntervalTimer: ReturnType<typeof setInterval> | null = null
let syncInFlight = false

function unrefTimer(timer: ReturnType<typeof setTimeout> | ReturnType<typeof setInterval> | null): void {
  ;(timer as unknown as { unref?: () => void } | null)?.unref?.()
}

/** Safely clear both the delayed first run and the recurring interval (never double-schedules). */
export function stopSyncScheduler(): void {
  if (syncInitialTimer) clearTimeout(syncInitialTimer)
  if (syncIntervalTimer) clearInterval(syncIntervalTimer)
  syncInitialTimer = null
  syncIntervalTimer = null
}

async function performSync(ctx: AppRuntimeContext, mode: SyncMode): Promise<SyncRunResult> {
  const db = ctx.getDb()
  const dataRootPath = ctx.getDataRoot().dataRootPath
  if (mode === 'webdav') return syncWithWebDav(db, dataRootPath)
  if (mode === 'supabase') return syncWithSupabase(db, dataRootPath)
  return {
    ok: false,
    mode,
    syncedAt: new Date().toISOString(),
    inserted: 0,
    updated: 0,
    conflicts: 0,
    filesUploaded: 0,
    filesDownloaded: 0,
    message: '尚未启用云同步'
  }
}

function runScheduledSync(ctx: AppRuntimeContext): void {
  if (syncInFlight) return
  let mode: SyncMode
  try {
    mode = ctx.getDb().getSettings().syncMode
  } catch {
    return
  }
  if (mode === 'none') return
  syncInFlight = true
  void performSync(ctx, mode)
    .catch(() => {
      // Engines already persist lastSyncStatus; a failed background sync must stay silent.
    })
    .finally(() => {
      syncInFlight = false
    })
}

/** Start (or restart) background sync for the active mode. Safe to call repeatedly. */
export function restartSyncScheduler(ctx: AppRuntimeContext): void {
  stopSyncScheduler()
  let mode: SyncMode
  try {
    mode = ctx.getDb().getSettings().syncMode
  } catch {
    return
  }
  if (mode === 'none') return
  syncInitialTimer = setTimeout(() => runScheduledSync(ctx), SYNC_INITIAL_DELAY_MS)
  syncIntervalTimer = setInterval(() => runScheduledSync(ctx), SYNC_INTERVAL_MS)
  unrefTimer(syncInitialTimer)
  unrefTimer(syncIntervalTimer)
}

/** Injected by electron.vite.config.ts from package.json (`build.buildVersion || version`). */
declare const __TB_BUILD_VERSION__: string | undefined

let resolvedAppVersion: string | null = null

function readPackageJsonVersion(dir: string): { buildVersion?: string; version?: string } | null {
  try {
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
      version?: unknown
      build?: { buildVersion?: unknown }
    }
    return {
      buildVersion: typeof pkg.build?.buildVersion === 'string' ? pkg.build.buildVersion.trim() : undefined,
      version: typeof pkg.version === 'string' ? pkg.version.trim() : undefined
    }
  } catch {
    return null
  }
}

/**
 * Four-segment release version (e.g. 1.2.0.1) shown in Settings › About and compared against GitHub tags.
 * Order: package.json `build.buildVersion` → compile-time constant → package.json `version` → app.getVersion().
 * electron-builder strips the `build` block from the packaged package.json, so the compile-time constant
 * keeps the installed app on 1.2.0.1 instead of falling back to the 3-segment semver (which would flag itself as outdated).
 */
function resolveAppVersion(): string {
  if (resolvedAppVersion) return resolvedAppVersion
  const dirs: string[] = []
  let packaged = false
  try {
    packaged = app.isPackaged
    dirs.push(app.getAppPath())
  } catch {
    // app path is unavailable outside Electron; fall through to cwd.
  }
  // Dev runs may start from the repo root; a packaged app must never pick up an unrelated cwd package.json.
  if (!packaged) dirs.push(process.cwd())
  const packages = dirs.map(readPackageJsonVersion).filter((pkg): pkg is NonNullable<typeof pkg> => pkg !== null)
  const compiled = typeof __TB_BUILD_VERSION__ === 'string' ? __TB_BUILD_VERSION__.trim() : ''
  let fallback = ''
  try {
    fallback = app.getVersion()
  } catch {
    fallback = ''
  }
  resolvedAppVersion =
    packages.find((pkg) => pkg.buildVersion)?.buildVersion ||
    compiled ||
    packages.find((pkg) => pkg.version)?.version ||
    fallback ||
    '0.0.0'
  return resolvedAppVersion
}

/** Smoke/audit automation must never reach GitHub: manual checks resolve as offline, background ones stay silent. */
const offlineAutomationFetch = (async () => {
  throw new TypeError('Network disabled during automated smoke/audit runs')
}) as unknown as typeof fetch

function isAutomationRun(): boolean {
  return Boolean(process.env['TB_SMOKE_TEST'] || process.env['TB_AUDIT_SHOTS_DIR'])
}

export function registerTutorIpc(ctx: AppRuntimeContext): void {
  ipcMain.handle('tb:getAppVersion', (): string => resolveAppVersion())
  ipcMain.handle(
    'tb:checkForUpdates',
    async (_e, options?: { manual?: boolean }): Promise<UpdateCheckResult> => {
      const settings = ctx.getDb().getSettings()
      const automation = isAutomationRun()
      if (automation && !options?.manual) {
        return { status: 'up-to-date', currentVersion: resolveAppVersion(), checkedAt: new Date().toISOString() }
      }
      const result = await checkForGitHubRelease({
        currentVersion: resolveAppVersion(),
        manual: options?.manual === true,
        locale: settings.locale,
        ...(automation ? { fetchImpl: offlineAutomationFetch } : {})
      })
      if (!options?.manual && result.releaseTag && result.releaseTag === settings.ignoredReleaseTag) {
        return { ...result, ignored: true }
      }
      return result
    }
  )
  ipcMain.handle('tb:openExternalUrl', async (_e, url: string) => {
    try {
      const parsed = new URL(String(url))
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, error: '仅允许打开 http/https 链接 / Only http(s) links can be opened' }
      }
      await shell.openExternal(parsed.toString())
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })
  ipcMain.handle('tb:getBootstrap', (): BootstrapData => {
    const db = ctx.getDb()
    const settings = db.getSettings()
    const students = db.listStudents()
    let activeId = settings.activeStudentId
    if (!activeId || !students.some((s) => s.id === activeId)) {
      activeId = students[0]?.id ?? null
      if (activeId !== settings.activeStudentId) {
        db.updateSettings({ activeStudentId: activeId })
      }
    }
    const activeStudentBundle = activeId ? db.getStudentDetail(activeId) : null

    return {
      dataRoot: ctx.getDataRoot(),
      settings: db.getSettings(),
      students,
      activeStudentBundle,
      resume: db.getResume(),
      apiProfiles: db.listApiProfiles()
    }
  })

  ipcMain.handle('tb:updateSettings', (_e, patch: Partial<UiSettings>) => {
    const settings = ctx.getDb().updateSettings(patch)
    if (patch.syncMode !== undefined) restartSyncScheduler(ctx)
    return settings
  })
  ipcMain.handle('tb:saveSyncConfig', (_e, input: SaveSyncCredentialsInput) => {
    const settings = ctx.getDb().saveSyncConfig(input)
    restartSyncScheduler(ctx)
    return settings
  })
  ipcMain.handle('tb:getSyncCredentialsStatus', () => ctx.getDb().getSyncCredentialsStatus())
  ipcMain.handle('tb:testSyncConnection', async (_e, input?: SaveSyncCredentialsInput): Promise<SyncTestResult> => {
    const db = ctx.getDb()
    const settings = db.getSettings()
    const secrets = db.getDecryptedSyncSecrets()
    const mode: SyncMode = input?.syncMode ?? settings.syncMode
    if (mode === 'webdav' || (mode === 'none' && input?.webdav)) {
      return testWebDavConnection(
        input?.webdav?.url ?? settings.webdavConfig.url,
        input?.webdav?.username ?? settings.webdavConfig.username,
        input?.webdav?.password || secrets.webdavPassword,
        input?.webdav?.remotePath ?? settings.webdavConfig.remotePath
      )
    }
    if (mode === 'supabase' || (mode === 'none' && input?.supabase)) {
      return testSupabaseConnection(
        input?.supabase?.url ?? settings.supabaseConfig.url,
        input?.supabase?.anonKey || secrets.supabaseKey,
        input?.supabase?.bucketName ?? settings.supabaseConfig.bucketName
      )
    }
    return { ok: false, message: '请先选择一种云同步方式并填写配置' }
  })
  ipcMain.handle('tb:runSyncNow', async (): Promise<SyncRunResult> => {
    const mode = ctx.getDb().getSettings().syncMode
    if (mode === 'none') {
      return {
        ok: false,
        mode,
        syncedAt: new Date().toISOString(),
        inserted: 0,
        updated: 0,
        conflicts: 0,
        filesUploaded: 0,
        filesDownloaded: 0,
        message: '尚未启用云同步'
      }
    }
    if (syncInFlight) {
      return {
        ok: false,
        mode,
        syncedAt: new Date().toISOString(),
        inserted: 0,
        updated: 0,
        conflicts: 0,
        filesUploaded: 0,
        filesDownloaded: 0,
        message: '同步正在进行中，请稍候'
      }
    }
    syncInFlight = true
    try {
      return await performSync(ctx, mode)
    } finally {
      syncInFlight = false
    }
  })
  ipcMain.handle('tb:exportLocalBackup', async () => {
    const result = await dialog.showSaveDialog({ defaultPath: 'tutoring-buddy-backup.json', filters: [{ name: 'Tutoring Buddy Backup', extensions: ['json'] }] })
    if (result.canceled || !result.filePath) return { ok: false, canceled: true }
    const snapshot = ctx.getDb().exportSyncSnapshot(true)
    writeFileSync(result.filePath, JSON.stringify(snapshot, null, 2), 'utf8')
    const recordCount = snapshot.students.length + snapshot.lessons.length + snapshot.assessments.length + snapshot.materials.length + snapshot.weakness_reports.length + snapshot.ledger_entries.length + snapshot.student_quick_notes.length + snapshot.prep_notes.length + (snapshot.tutor_resume ? 1 : 0)
    return { ok: true, filePath: result.filePath, recordCount }
  })
  ipcMain.handle('tb:importLocalBackup', async () => {
    const result = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'Tutoring Buddy Backup', extensions: ['json'] }] })
    if (result.canceled || !result.filePaths[0]) return { ok: false, canceled: true }
    try {
      const snapshot = JSON.parse(readFileSync(result.filePaths[0], 'utf8')) as SyncSnapshot
      if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.students)) throw new Error('Invalid backup file')
      const counts = ctx.getDb().mergeSyncSnapshot(snapshot)
      return { ok: true, importedCount: counts.inserted, mergedCount: counts.updated }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    }
  })

  ipcMain.handle('tb:getDataRootInfo', () => {
    return ctx.getDataRoot()
  })

  ipcMain.handle('tb:chooseDataRootDir', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const result = await dialog.showOpenDialog(win ?? undefined!, {
      title: '选择 TutorDesk 本地数据存储目录',
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || !result.filePaths[0]) {
      return { changed: false, dataRoot: ctx.getDataRoot() }
    }
    const selected = result.filePaths[0]
    const targetRoot =
      basename(selected).toLowerCase() === 'tutordesk' ? selected : `${selected}\\TutorDesk`
    saveCustomDataRootPath(app.getPath('userData'), targetRoot)
    const nextDataRoot = ctx.switchDataRoot(targetRoot)
    return { changed: true, dataRoot: nextDataRoot }
  })

  ipcMain.handle('tb:openInExplorer', async (_e, relativePath?: string) => {
    try {
      const root = ctx.getDataRoot().dataRootPath
      const target = relativePath ? resolveInsideDataRoot(root, relativePath) : root
      if (!existsSync(target)) {
        return { ok: false, error: `路径不存在：${target}` }
      }
      if (statSync(target).isFile()) {
        shell.showItemInFolder(target)
        return { ok: true }
      }
      const err = await shell.openPath(target)
      return err ? { ok: false, error: err } : { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('tb:listStudents', () => ctx.getDb().listStudents())
  ipcMain.handle('tb:getStudentDetail', (_e, studentId: number) => ctx.getDb().getStudentDetail(studentId))
  ipcMain.handle('tb:createStudent', (_e, input: CreateStudentInput) => {
    const bundle = ctx.getDb().createStudent(input)
    ctx.getDb().updateSettings({ activeStudentId: bundle.student.id })
    return bundle
  })
  ipcMain.handle('tb:updateStudent', (_e, studentId: number, patch: UpdateStudentInput) =>
    ctx.getDb().updateStudent(studentId, patch)
  )
  ipcMain.handle('tb:deleteStudent', (_e, studentId: number) => {
    ctx.getDb().deleteStudent(studentId)
  })

  ipcMain.handle('tb:listAllLessons', () => ctx.getDb().listAllLessons())
  ipcMain.handle('tb:createLesson', (_e, input: CreateLessonInput) => ctx.getDb().createLesson(input))
  ipcMain.handle(
    'tb:updateLesson',
    (
      _e,
      lessonId: number,
      patch: Partial<{
        lesson_datetime: string
        duration_hours: number
        chapter: string
        homework_status: string
        status: 'scheduled' | 'completed' | 'canceled'
        summary: string | null
      }>
    ) => ctx.getDb().updateLesson(lessonId, patch)
  )
  ipcMain.handle('tb:deleteLesson', (_e, lessonId: number) => ctx.getDb().deleteLesson(lessonId))

  ipcMain.handle('tb:createAssessment', (_e, input: CreateAssessmentInput) =>
    ctx.getDb().createAssessment(input)
  )
  ipcMain.handle('tb:deleteAssessment', (_e, assessmentId: number) =>
    ctx.getDb().deleteAssessment(assessmentId)
  )

  ipcMain.handle('tb:listAllMaterials', (_e, categoryFilter?: MaterialCategory) =>
    ctx.getDb().listAllMaterials(categoryFilter)
  )

  ipcMain.handle(
    'tb:pickAndArchiveStudentFiles',
    async (
      event,
      input: { studentId: number; category: MaterialCategory; note?: string; lessonId?: number }
    ): Promise<Material[]> => {
      const db = ctx.getDb()
      const student = db.getStudent(input.studentId)
      if (!student) throw new Error('学生不存在')

      const win = BrowserWindow.fromWebContents(event.sender)
      const res = await dialog.showOpenDialog(win ?? undefined!, {
        title: `选择归档至 ${student.student_code}_${student.name} 的本地文件`,
        properties: ['openFile', 'multiSelections']
      })
      if (res.canceled || res.filePaths.length === 0) return []

      const copied = copyFilesToStudentFolder(ctx.getDataRoot().dataRootPath, student, res.filePaths)
      return copied.map((item) =>
        db.insertMaterialRecord({
          student_id: student.id,
          lesson_id: input.lessonId ?? null,
          title: item.title,
          category: input.category,
          relative_path: item.relativePath,
          note: input.note ?? null
        })
      )
    }
  )

  ipcMain.handle(
    'tb:archiveUploadedStudentFiles',
    (
      _e,
      input: {
        studentId: number
        category: MaterialCategory
        files: UploadedFilePayload[]
        note?: string
        lessonId?: number
      }
    ): Material[] => {
      const db = ctx.getDb()
      const student = db.getStudent(input.studentId)
      if (!student) throw new Error('学生不存在')

      const written = writeUploadedFilesToStudentFolder(
        ctx.getDataRoot().dataRootPath,
        student,
        input.files
      )
      return written.map((item) =>
        db.insertMaterialRecord({
          student_id: student.id,
          lesson_id: input.lessonId ?? null,
          title: item.title,
          category: input.category,
          relative_path: item.relativePath,
          note: input.note ?? null
        })
      )
    }
  )

  ipcMain.handle(
    'tb:updateMaterial',
    (
      _e,
      materialId: number,
      patch: Partial<Pick<Material, 'title' | 'category' | 'note' | 'mastery_status'>>
    ) => ctx.getDb().updateMaterial(materialId, patch)
  )

  ipcMain.handle('tb:deleteMaterial', (_e, materialId: number, removeDiskFile = false) => {
    const removed = ctx.getDb().deleteMaterial(materialId)
    if (removed && removeDiskFile) {
      removeRelativeFileIfExists(ctx.getDataRoot().dataRootPath, removed.relative_path)
    }
  })

  ipcMain.handle('tb:openRelativeFile', async (_e, relativePath: string) => {
    try {
      const abs = resolveInsideDataRoot(ctx.getDataRoot().dataRootPath, relativePath)
      if (!existsSync(abs)) {
        return { ok: false, error: `本地文件不存在：${relativePath}` }
      }
      const err = await shell.openPath(abs)
      return err ? { ok: false, error: err } : { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('tb:saveWeaknessReport', (_e, input: SaveWeaknessReportInput) =>
    ctx.getDb().saveWeaknessReport(input)
  )

  ipcMain.handle('tb:listAllLedgerEntries', () => ctx.getDb().listAllLedgerEntries())
  ipcMain.handle('tb:createLedgerEntry', (_e, input: CreateLedgerEntryInput) =>
    ctx.getDb().createLedgerEntry(input)
  )
  ipcMain.handle('tb:deleteLedgerEntry', (_e, entryId: number) =>
    ctx.getDb().deleteLedgerEntry(entryId)
  )

  ipcMain.handle('tb:getResume', () => ctx.getDb().getResume())
  ipcMain.handle('tb:saveResume', (_e, input: SaveResumeInput) => ctx.getDb().saveResume(input))

  ipcMain.handle('tb:listApiProfiles', () => ctx.getDb().listApiProfiles())
  ipcMain.handle('tb:saveApiProfile', (_e, input: SaveApiProfileInput) =>
    ctx.getDb().saveApiProfile(input)
  )
  ipcMain.handle('tb:setActiveApiProfile', (_e, profileId: number) =>
    ctx.getDb().setActiveApiProfile(profileId)
  )
  ipcMain.handle('tb:deleteApiProfile', (_e, profileId: number) =>
    ctx.getDb().deleteApiProfile(profileId)
  )
  ipcMain.handle(
    'tb:testApiConnection',
    async (_e, input?: { base_url: string; model_name: string; api_key: string }) => {
      const target = input || ctx.getDb().getActiveApiProfile()
      if (!target) {
        return { ok: false, message: '尚未配置任何 API 预设' }
      }
      return testOpenAiConnection(target)
    }
  )

  ipcMain.handle('tb:generateAiPersona', async (_e, studentId: number) => {
    const db = ctx.getDb()
    const bundle = db.getStudentDetail(studentId)
    const profile = db.getActiveApiProfile()
    const generated = await generatePersonaWithAi(bundle, profile)
    const updated = db.updateStudent(studentId, {
      student_persona: generated.student_persona,
      parent_persona: generated.parent_persona
    })
    return { student: updated, model_used: generated.model_used }
  })

  ipcMain.handle('tb:generateAiWeaknessReport', async (_e, studentId: number) => {
    const db = ctx.getDb()
    const bundle = db.getStudentDetail(studentId)
    const profile = db.getActiveApiProfile()
    const generated = await generateWeaknessWithAi(ctx.getDataRoot().dataRootPath, bundle, profile)
    return db.saveWeaknessReport({
      student_id: studentId,
      source_type: 'ai',
      model_used: generated.model_used,
      tags: generated.tags,
      content: generated.content
    })
  })

  ipcMain.handle('tb:chatWithBuddy', async (_e, input: BuddyChatInput): Promise<BuddyChatResult> => {
    const db = ctx.getDb()
    const bundle = typeof input.studentId === 'number' ? db.getStudentDetail(input.studentId) : null
    const profile = db.getActiveApiProfile()
    const aiReply = await chatWithBuddyWithAi(input, bundle, profile)
    if (aiReply) return aiReply
    return {
      reply: '',
      expression: 'cheer',
      source: 'local'
    }
  })

  ipcMain.handle('tb:listPublicFiles', () => listPublicLibraryFiles(ctx.getDataRoot().dataRootPath))
  ipcMain.handle('tb:pickAndAddPublicFiles', async (event, category?: string) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const res = await dialog.showOpenDialog(win ?? undefined!, {
      title: '添加文件至公共资料库',
      properties: ['openFile', 'multiSelections']
    })
    if (res.canceled || res.filePaths.length === 0) {
      return listPublicLibraryFiles(ctx.getDataRoot().dataRootPath)
    }
    return copyFilesToPublicLibrary(ctx.getDataRoot().dataRootPath, res.filePaths, category)
  })
  ipcMain.handle('tb:renamePublicFile', (_e, relativePath: string, newName: string) =>
    renamePublicLibraryFile(ctx.getDataRoot().dataRootPath, relativePath, newName)
  )
  ipcMain.handle('tb:deletePublicFile', (_e, relativePath: string) =>
    deletePublicLibraryFile(ctx.getDataRoot().dataRootPath, relativePath)
  )

  ipcMain.handle('tb:listPrepNotes', () => ctx.getDb().listPrepNotes())
  ipcMain.handle(
    'tb:savePrepNote',
    (_e, input: { id?: string; title: string; studentId?: number | null; content: string }) =>
      ctx.getDb().savePrepNote(input)
  )
  ipcMain.handle('tb:deletePrepNote', (_e, id: string) => ctx.getDb().deletePrepNote(id))

  ipcMain.handle('tb:listQuickNotes', (_e, studentId: number) =>
    ctx.getDb().listQuickNotes(studentId)
  )
  ipcMain.handle(
    'tb:createQuickNote',
    (_e, input: { student_id: number; tag?: string; content: string }) =>
      ctx.getDb().createQuickNote(input)
  )
  ipcMain.handle('tb:deleteQuickNote', (_e, noteId: string) =>
    ctx.getDb().deleteQuickNote(noteId)
  )

  // Start the background scheduler for the persisted mode (no-op when sync is off).
  restartSyncScheduler(ctx)

  // Silent release check ~3s after startup: skipped in smoke/audit automation and when the user opted out.
  scheduleStartupUpdateCheck({
    currentVersion: resolveAppVersion(),
    autoCheckUpdates: ctx.getDb().getSettings().autoCheckUpdates,
    locale: ctx.getDb().getSettings().locale,
    isSmokeTest: Boolean(process.env['TB_SMOKE_TEST']),
    isAudit: Boolean(process.env['TB_AUDIT_SHOTS_DIR'])
  })
}

export { ensureTutorDeskDirs }
