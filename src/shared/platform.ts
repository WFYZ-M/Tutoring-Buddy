import type {
  ApiProfile, Assessment, BackupExportResult, BackupImportResult, BootstrapData, CreateAssessmentInput,
  CreateLedgerEntryInput, CreateLessonInput, CreateStudentInput, DataRootInfo, LedgerEntry,
  Lesson, LessonWithStudent, Material, MaterialCategory, MaterialWithStudent, PrepNoteItem,
  PublicLibraryFile, QuickNote, SaveApiProfileInput, SaveResumeInput, SaveSyncCredentialsInput,
  SaveWeaknessReportInput, Student, StudentDetailBundle, SyncCredentialsStatus, SyncRunResult, SyncTestResult,
  TutorBuddyApi, TutorResumeDto, UiSettings, UpdateCheckResult, UpdateStudentInput, WeaknessReportDto, SyncSnapshot
} from './types'
import { planSnapshotMerge } from './types'

export type AppPlatform = 'electron' | 'capacitor' | 'pwa'

/* ------------------------------------------------------------------ */
/* GitHub Releases check (browser / PWA / Capacitor adapter)           */
/* Kept in sync with src/main/updateChecker.ts (WFYZ-M/Tutoring-Buddy).*/
/* ------------------------------------------------------------------ */

const UPDATE_OWNER: string = 'WFYZ-M'
const UPDATE_REPO: string = 'Tutoring-Buddy'
const UPDATE_TIMEOUT_MS = 5000
const UPDATE_CURRENT_VERSION = '1.3.0.1'

function compareVersionStrings(a: string, b: string): number {
  const parse = (value: string): number[] => {
    const main = value.trim().replace(/^v/i, '').split(/[-+]/, 1)[0] ?? ''
    const match = /^\d+(?:\.\d+)*/.exec(main)
    return match ? match[0].split('.').map((part) => Number.parseInt(part, 10)) : []
  }
  const left = parse(a)
  const right = parse(b)
  const length = Math.max(left.length, right.length)
  for (let i = 0; i < length; i += 1) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

function browserUpdateMessages(locale: 'zh' | 'en') {
  return locale === 'en'
    ? {
        notConfigured: 'The update channel is not configured yet; it will activate once a public release is published.',
        network: 'Unable to reach the update server. Check your connection and try again.',
        invalid: 'The update server returned an unrecognised response. Please try again later.'
      }
    : {
        notConfigured: '更新通道尚未配置，正式版本发布后将自动生效。',
        network: '暂时无法连接更新服务器，请检查网络后重试。',
        invalid: '更新服务器返回了无法识别的数据，请稍后重试。'
      }
}

type BrowserDb = { transaction(name: string, mode: IDBTransactionMode): IDBTransaction; close(): void }

export interface PlatformBridge {
  platform: AppPlatform
  request(url: RequestInfo | URL, init?: RequestInit): Promise<Response>
  readFile(path: string): Promise<Uint8Array | null>
  writeFile(path: string, data: Uint8Array): Promise<void>
  deleteFile(path: string): Promise<void>
  db: { get<T>(store: string, key: IDBValidKey): Promise<T | undefined>; all<T>(store: string): Promise<T[]>; put<T>(store: string, value: T): Promise<void>; delete(store: string, key: IDBValidKey): Promise<void> }
}

export function detectPlatform(): AppPlatform {
  if (typeof window !== 'undefined' && window.tutorApi && !('__webPlatformAdapter' in window.tutorApi)) return 'electron'
  if (typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent)) return 'electron'
  const capacitor = (globalThis as typeof globalThis & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
  return capacitor?.isNativePlatform?.() ? 'capacitor' : 'pwa'
}

function openDb(): Promise<BrowserDb> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('tutoring-buddy', 1)
    request.onupgradeneeded = () => {
      const db = request.result
      for (const name of ['students', 'lessons', 'assessments', 'materials', 'weakness_reports', 'ledger_entries', 'tutor_resume', 'api_profiles', 'student_quick_notes', 'prep_notes', 'ui_settings', 'public_files']) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export function createPlatformBridge(): PlatformBridge {
  const platform = detectPlatform()
  let dbPromise: Promise<BrowserDb> | null = null
  const getDb = (): Promise<BrowserDb> => dbPromise ??= openDb()
  const storage = (globalThis as typeof globalThis & { Capacitor?: { Plugins?: { Filesystem?: { readFile(input: unknown): Promise<{ data: string }>; writeFile(input: unknown): Promise<unknown>; deleteFile(input: unknown): Promise<unknown> } } } }).Capacitor?.Plugins?.Filesystem
  return {
    platform,
    request: async (url, init) => {
      const http = (globalThis as typeof globalThis & { Capacitor?: { Plugins?: { CapacitorHttp?: { request(input: unknown): Promise<{ status: number; data: unknown; headers?: Record<string, string> }> } } } }).Capacitor?.Plugins?.CapacitorHttp
      if (platform === 'capacitor' && http) {
        const response = await http.request({ url: String(url), method: init?.method ?? 'GET', headers: init?.headers, data: init?.body })
        return new Response(typeof response.data === 'string' ? response.data : JSON.stringify(response.data), { status: response.status, headers: response.headers })
      }
      return fetch(url, init)
    },
    readFile: async (path) => {
      if (storage && platform === 'capacitor') {
        const result = await storage.readFile({ path })
        return Uint8Array.from(atob(result.data), (char) => char.charCodeAt(0))
      }
      if (navigator.storage?.getDirectory) {
        const root = await navigator.storage.getDirectory()
        const file = await root.getFileHandle(path)
        return new Uint8Array(await (await file.getFile()).arrayBuffer())
      }
      return null
    },
    writeFile: async (path, data) => {
      if (storage && platform === 'capacitor') {
        let binary = ''
        data.forEach((byte) => { binary += String.fromCharCode(byte) })
        await storage.writeFile({ path, data: btoa(binary), recursive: true })
        return
      }
      if (navigator.storage?.getDirectory) {
        const root = await navigator.storage.getDirectory()
        const handle = await root.getFileHandle(path, { create: true })
        const writable = await handle.createWritable()
        await writable.write(data.slice().buffer as ArrayBuffer)
        await writable.close()
      }
    },
    deleteFile: async (path) => {
      if (storage && platform === 'capacitor') await storage.deleteFile({ path })
      else if (navigator.storage?.getDirectory) (await navigator.storage.getDirectory()).removeEntry(path)
    },
    db: {
      get: async <T>(store: string, key: IDBValidKey) => requestResult((await getDb()).transaction(store, 'readonly').objectStore(store).get(key)) as Promise<T | undefined>,
      all: async <T>(store: string) => requestResult((await getDb()).transaction(store, 'readonly').objectStore(store).getAll()) as Promise<T[]>,
      put: async <T>(store: string, value: T) => requestResult((await getDb()).transaction(store, 'readwrite').objectStore(store).put(value as object)).then(() => undefined),
      delete: async (store: string, key: IDBValidKey) => requestResult((await getDb()).transaction(store, 'readwrite').objectStore(store).delete(key)).then(() => undefined)
    }
  }
}

const emptySettings: UiSettings = {
  theme: 'h09', uiScale: 1, sidebarWidth: 208, sidebarCollapsed: false, locale: 'zh',
  slotOrder: ['profile', 'teaching', 'finance', 'reminders'], showPaletteBar: false, hideMoney: false,
  activeStudentId: null, showOrnaments: true, splashStyle: 'folio', buddyMode: 'turtle', buddySize: 84,
  buddyAppearance: 'cutout', buddyOpacity: 0.96, buddyMotion: 'lively', buddyChattiness: 'balanced',
  buddyHoverStand: true, buddyPeekEnabled: true, buddySnapEnabled: false, buddyPositionLocked: false,
  buddyEventReaction: true, buddyNapEnabled: true, buddyStrollEnabled: true, buddySoundEnabled: true,
  buddyDoubleClickAction: 'pet', buddyAccessory: 'none', buddyNicknames: { turtle: '', piggy: '' },
  buddyAnchor: { edge: 'right', ratio: 0.85 }, buddyFreePos: null, buddySnoozeUntil: null,
  buddyBondXp: 0, buddyPetCount: 0,
  syncMode: 'none', webdavConfig: { url: '', username: '', encryptedPassword: '', remotePath: '/TutorDeskSync' },
  supabaseConfig: { url: '', anonKey: '', bucketName: 'tutor-files' }, lastSyncAt: null,
  lastSyncStatus: null, autoCheckUpdates: true, ignoredReleaseTag: null
}

export function createWebPlatformTutorApi(): TutorBuddyApi {
  const bridge = createPlatformBridge()
  const now = (): string => new Date().toISOString()
  const studentDefaults = async (): Promise<Student[]> => bridge.db.all<Student>('students')
  const settings = async (): Promise<UiSettings> => {
    const merged = {
      ...emptySettings,
      ...((await bridge.db.get<{ id: string; value: Partial<UiSettings> }>('ui_settings', 'settings'))?.value ?? {})
    }
    if ((merged.buddyMode as string) === 'duo') merged.buddyMode = 'turtle'
    if (!['folio', 'tiles', 'buddy', 'aperture', 'off'].includes(merged.splashStyle as string)) merged.splashStyle = 'folio'
    return merged
  }
  const saveSetting = async (value: UiSettings): Promise<void> => bridge.db.put('ui_settings', { id: 'settings', value })
  const exportSnapshot = async (): Promise<SyncSnapshot> => ({
    version: 1, exportedAt: now(), deviceId: 'browser-local',
    students: await bridge.db.all<Student>('students'), lessons: await bridge.db.all<Lesson>('lessons'),
    assessments: await bridge.db.all<Assessment>('assessments'), materials: await bridge.db.all<Material>('materials'),
    weakness_reports: await bridge.db.all<WeaknessReportDto>('weakness_reports'), ledger_entries: await bridge.db.all<LedgerEntry>('ledger_entries'),
    tutor_resume: await bridge.db.get<TutorResumeDto>('tutor_resume', 1) ?? null,
    student_quick_notes: await bridge.db.all<QuickNote>('student_quick_notes'), prep_notes: await bridge.db.all<PrepNoteItem>('prep_notes')
  })
  const students = async (): Promise<Student[]> => (await studentDefaults()).filter((student) => !student.deleted_at)
  const detail = async (id: number): Promise<StudentDetailBundle> => {
    const student = (await students()).find((item) => item.id === id)
    if (!student) throw new Error('Student not found')
    const [lessons, assessments, materials, weaknesses, ledgerEntries, quickNotes] = await Promise.all([
      bridge.db.all<Lesson>('lessons'), bridge.db.all<Assessment>('assessments'), bridge.db.all<Material>('materials'),
      bridge.db.all<WeaknessReportDto>('weakness_reports'), bridge.db.all<LedgerEntry>('ledger_entries'), bridge.db.all<QuickNote>('student_quick_notes')
    ])
    const ledger = ledgerEntries.filter((entry) => entry.student_id === id && !entry.deleted_at)
    const weaknessReports = weaknesses.filter((entry) => entry.student_id === id && !entry.deleted_at)
    return {
      student, lessons: lessons.filter((entry) => entry.student_id === id && !entry.deleted_at),
      assessments: assessments.filter((entry) => entry.student_id === id && !entry.deleted_at),
      materials: materials.filter((entry) => entry.student_id === id && !entry.deleted_at), weaknessReports,
      latestWeakness: weaknessReports[0] ?? null, ledgerEntries: ledger,
      ledgerSummary: { income: ledger.filter((entry) => entry.entry_type === 'income').reduce((sum, entry) => sum + entry.amount, 0), expense: ledger.filter((entry) => entry.entry_type === 'expense').reduce((sum, entry) => sum + entry.amount, 0), net: 0 },
      quickNotes: quickNotes.filter((entry) => entry.student_id === id && !entry.deleted_at)
    }
  }
  const getResume = async (): Promise<TutorResumeDto> => await bridge.db.get<TutorResumeDto>('tutor_resume', 1) ?? { id: 1, display_name: '', tagline: '', education: '', subjects: [], highlights: [], updated_at: now() }
  const nextId = async (store: string): Promise<number> => Math.max(0, ...(await bridge.db.all<{ id: number }>(store)).map((row) => Number(row.id))) + 1
  const saveRow = async <T extends { id: number | string; sync_uuid?: string; updated_at?: string; deleted_at?: string | null }>(store: string, row: T): Promise<T> => {
    const value = { ...row, sync_uuid: row.sync_uuid ?? crypto.randomUUID(), updated_at: now(), deleted_at: row.deleted_at ?? null }
    await bridge.db.put(store, value)
    return value
  }
  const api: TutorBuddyApi & { __webPlatformAdapter: true } = {
    __webPlatformAdapter: true,
    getAppVersion: async () => UPDATE_CURRENT_VERSION,
    checkForUpdates: async (options?: { manual?: boolean }): Promise<UpdateCheckResult> => {
      const currentVersion = UPDATE_CURRENT_VERSION
      const checkedAt = (): string => new Date().toISOString()
      const messages = browserUpdateMessages((await settings()).locale === 'en' ? 'en' : 'zh')
      const errorResult = (error: string): UpdateCheckResult => ({ status: 'error', currentVersion, checkedAt: checkedAt(), error })

      if (UPDATE_OWNER.includes('PLACEHOLDER') || UPDATE_REPO.includes('PLACEHOLDER')) {
        return options?.manual
          ? errorResult(messages.notConfigured)
          : { status: 'up-to-date', currentVersion, checkedAt: checkedAt() }
      }

      try {
        const response = await bridge.request(
          `https://api.github.com/repos/${encodeURIComponent(UPDATE_OWNER)}/${encodeURIComponent(UPDATE_REPO)}/releases/latest`,
          {
            method: 'GET',
            headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Tutoring-Buddy' },
            signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
              ? AbortSignal.timeout(UPDATE_TIMEOUT_MS)
              : undefined
          }
        )
        if (!response.ok) return errorResult(messages.network)
        const payload = (await response.json()) as Record<string, unknown>
        const tag = typeof payload?.tag_name === 'string' ? payload.tag_name.trim() : ''
        if (!tag) return errorResult(messages.invalid)
        const hasUpdate = compareVersionStrings(tag, currentVersion) > 0
        return {
          status: hasUpdate ? 'update-available' : 'up-to-date',
          currentVersion,
          latestVersion: tag.replace(/^v/i, ''),
          releaseTag: tag,
          releaseName: typeof payload.name === 'string' ? payload.name : undefined,
          releaseNotes: typeof payload.body === 'string' ? payload.body : undefined,
          releaseUrl: typeof payload.html_url === 'string' ? payload.html_url : undefined,
          publishedAt: typeof payload.published_at === 'string' ? payload.published_at : undefined,
          checkedAt: checkedAt()
        }
      } catch {
        return errorResult(messages.network)
      }
    },
    openExternalUrl: async (url: string) => {
      try {
        const parsed = new URL(url, window.location.href)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return { ok: false, error: '仅允许打开 http/https 链接 / Only http(s) links can be opened' }
        }
        window.open(parsed.toString(), '_blank', 'noopener,noreferrer')
        return { ok: true }
      } catch {
        return { ok: false, error: '无效的链接地址 / Invalid link' }
      }
    },
    getBootstrap: async (): Promise<BootstrapData> => ({ dataRoot: { dataRootPath: 'browser://local', dbPath: 'indexeddb://tutoring-buddy', filesRootPath: 'opfs://files' }, settings: await settings(), students: await students(), activeStudentBundle: null, resume: await getResume(), apiProfiles: await bridge.db.all<ApiProfile>('api_profiles') }),
    updateSettings: async (patch) => { const next = { ...(await settings()), ...patch }; await saveSetting(next); return next },
    exportLocalBackup: async (): Promise<BackupExportResult> => {
      try {
        const snapshot = await exportSnapshot()
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = 'tutoring-buddy-backup.json'
        anchor.click()
        URL.revokeObjectURL(url)
        return { ok: true, recordCount: snapshot.students.length + snapshot.lessons.length + snapshot.assessments.length + snapshot.materials.length + snapshot.weakness_reports.length + snapshot.ledger_entries.length + snapshot.student_quick_notes.length + snapshot.prep_notes.length + Number(Boolean(snapshot.tutor_resume)) }
      } catch (error) { return { ok: false, error: error instanceof Error ? error.message : String(error) } }
    },
    importLocalBackup: async (): Promise<BackupImportResult> => {
      try {
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = 'application/json,.json'
        const file = await new Promise<File | null>(resolve => { input.onchange = () => resolve(input.files?.[0] ?? null); input.click() })
        if (!file) return { ok: false, canceled: true }
        const incoming = JSON.parse(await file.text()) as SyncSnapshot
        const plan = planSnapshotMerge(await exportSnapshot(), incoming)
        for (const change of plan.changes) {
          if (change.table === 'tutor_resume') await bridge.db.put('tutor_resume', change.row)
          else await bridge.db.put(change.table, change.row)
        }
        return { ok: true, importedCount: plan.inserted, mergedCount: plan.updated }
      } catch (error) { return { ok: false, error: error instanceof Error ? error.message : String(error) } }
    },
    saveSyncConfig: async (input: SaveSyncCredentialsInput) => {
      const current = await settings()
      const updated = { ...current, syncMode: input.syncMode ?? current.syncMode,
        webdavConfig: input.webdav ? { ...current.webdavConfig, url: input.webdav.url, username: input.webdav.username, remotePath: input.webdav.remotePath, encryptedPassword: input.webdav.password || current.webdavConfig.encryptedPassword } : current.webdavConfig,
        supabaseConfig: input.supabase ? { ...current.supabaseConfig, url: input.supabase.url, bucketName: input.supabase.bucketName, anonKey: input.supabase.anonKey || current.supabaseConfig.anonKey } : current.supabaseConfig }
      await saveSetting(updated)
      return updated
    },
    getSyncCredentialsStatus: async (): Promise<SyncCredentialsStatus> => { const saved = await settings(); return { hasWebdavPassword: Boolean(saved.webdavConfig.encryptedPassword), hasSupabaseKey: Boolean(saved.supabaseConfig.anonKey) } },
    testSyncConnection: async (): Promise<SyncTestResult> => ({ ok: false, message: '云同步连接测试仅支持桌面版，浏览器版数据保存在本机。' }),
    runSyncNow: async (): Promise<SyncRunResult> => ({ ok: false, mode: (await settings()).syncMode, syncedAt: now(), inserted: 0, updated: 0, conflicts: 0, filesUploaded: 0, filesDownloaded: 0, message: '云同步仅支持桌面版，浏览器版数据保存在本机。' }),
    getDataRootInfo: async (): Promise<DataRootInfo> => ({ dataRootPath: 'browser://local', dbPath: 'indexeddb://tutoring-buddy', filesRootPath: 'opfs://files' }),
    chooseDataRootDir: async () => ({ changed: false, dataRoot: await api.getDataRootInfo() }), openInExplorer: async () => ({ ok: false }),
    listStudents: students, getStudentDetail: detail,
    createStudent: async (input: CreateStudentInput) => {
      const all = await studentDefaults(); const id = Math.max(0, ...all.map((item) => item.id)) + 1
      const student: Student = { id, student_code: input.student_code ?? `S${String(id).padStart(3, '0')}`, name: input.name, age: input.age ?? null, gender: input.gender ?? '', grade: input.grade ?? '', electives: input.electives ?? '', subject: input.subject ?? '', parent_contact: input.parent_contact ?? '', address: input.address ?? '', commute_route: input.commute_route ?? '', teaching_mode: input.teaching_mode ?? 'offline', online_platform: input.online_platform ?? '', student_persona: input.student_persona ?? '', parent_persona: input.parent_persona ?? '', personal_memo: input.personal_memo ?? '', reminders_json: input.reminders_json ?? '[]', hourly_rate: input.hourly_rate ?? 0, status: 'active', created_at: now(), updated_at: now(), sync_uuid: crypto.randomUUID(), deleted_at: null }
      await bridge.db.put('students', student); return detail(id)
    },
    updateStudent: async (id: number, patch: UpdateStudentInput) => { const current = (await students()).find((item) => item.id === id); if (!current) throw new Error('Student not found'); const next = { ...current, ...patch, updated_at: now() }; await bridge.db.put('students', next); return next },
    deleteStudent: async (id) => { const updatedAt = now(); for (const store of ['students', 'lessons', 'assessments', 'materials', 'weakness_reports', 'ledger_entries', 'student_quick_notes']) { const rows = await bridge.db.all<Record<string, unknown>>(store); for (const row of rows) if ((store === 'students' && row.id === id) || row.student_id === id) await bridge.db.put(store, { ...row, deleted_at: updatedAt, updated_at: updatedAt }) } },
    listAllLessons: async (): Promise<LessonWithStudent[]> => {
      const [lessons, studentList] = await Promise.all([bridge.db.all<Lesson>('lessons'), students()])
      return lessons.filter((lesson) => !lesson.deleted_at).map((lesson) => {
        const student = studentList.find((item) => item.id === lesson.student_id)
        return { ...lesson, student_name: student?.name ?? '', student_code: student?.student_code ?? '', student_grade: student?.grade ?? '', student_subject: student?.subject ?? '' }
      })
    },
    createLesson: async (input: CreateLessonInput) => {
      const lesson: Lesson = await saveRow('lessons', { id: await nextId('lessons'), student_id: input.student_id, lesson_datetime: input.lesson_datetime, duration_hours: input.duration_hours, chapter: input.chapter, homework_status: input.homework_status ?? 'completed', status: input.status ?? (input.feeAmount ? 'completed' : 'scheduled'), summary: input.summary ?? null, created_at: now() })
      const ledgerEntry = input.feeAmount ? await api.createLedgerEntry({ student_id: input.student_id, lesson_id: lesson.id, entry_date: input.lesson_datetime.slice(0, 10), entry_type: 'income', category: 'lesson fee', amount: input.feeAmount, note: input.chapter }) : undefined
      return { lesson, ledgerEntry }
    },
    updateLesson: async (id, patch) => { const current = await bridge.db.get<Lesson>('lessons', id); if (!current || current.deleted_at) throw new Error('Lesson not found'); return saveRow('lessons', { ...current, ...patch }) },
    deleteLesson: async (id) => { const row = await bridge.db.get<Lesson>('lessons', id); if (row) await bridge.db.put('lessons', { ...row, deleted_at: now(), updated_at: now() }) },
    createAssessment: async (input: CreateAssessmentInput) => saveRow('assessments', { id: await nextId('assessments'), student_id: input.student_id, exam_date: input.exam_date ?? now().slice(0, 10), exam_name: input.exam_name, subject: input.subject ?? '', score: input.score, full_score: input.full_score ?? 150, weak_points: input.weak_points ?? null, created_at: now() }),
    deleteAssessment: async (id) => { const row = await bridge.db.get<Assessment>('assessments', id); if (row) await bridge.db.put('assessments', { ...row, deleted_at: now(), updated_at: now() }) },
    listAllMaterials: async (category?: MaterialCategory): Promise<MaterialWithStudent[]> => {
      const [materials, studentList] = await Promise.all([bridge.db.all<Material>('materials'), students()])
      return materials.filter((item) => !item.deleted_at && (!category || item.category === category)).map((item) => { const student = studentList.find((entry) => entry.id === item.student_id); return { ...item, student_name: student?.name ?? '', student_code: student?.student_code ?? '', student_grade: student?.grade ?? '', student_subject: student?.subject ?? '' } })
    },
    pickAndArchiveStudentFiles: async () => [],
    archiveUploadedStudentFiles: async (input) => Promise.all(input.files.map(async (file) => {
      const relativePath = `files/${input.studentId}/${file.name}`
      await bridge.writeFile(relativePath, Uint8Array.from(atob(file.base64), (char) => char.charCodeAt(0)))
      return saveRow('materials', { id: await nextId('materials'), student_id: input.studentId, lesson_id: input.lessonId ?? null, title: file.name, category: input.category, relative_path: relativePath, note: input.note ?? null, mastery_status: 'unmastered' as const, created_at: now() })
    })),
    updateMaterial: async (id, patch) => { const current = await bridge.db.get<Material>('materials', id); if (!current || current.deleted_at) throw new Error('Material not found'); return saveRow('materials', { ...current, ...patch }) },
    deleteMaterial: async (id) => { const row = await bridge.db.get<Material>('materials', id); if (row) await bridge.db.put('materials', { ...row, deleted_at: now(), updated_at: now() }) },
    openRelativeFile: async (path) => ({ ok: Boolean(await bridge.readFile(path)) }),
    saveWeaknessReport: async (input: SaveWeaknessReportInput) => saveRow('weakness_reports', { id: await nextId('weakness_reports'), student_id: input.student_id, source_type: input.source_type ?? 'manual', model_used: input.model_used ?? null, tags: input.tags, content: input.content, created_at: now() }),
    listAllLedgerEntries: async () => {
      const [entries, studentList] = await Promise.all([bridge.db.all<LedgerEntry>('ledger_entries'), students()])
      return entries.filter((entry) => !entry.deleted_at).map((entry) => { const student = studentList.find((item) => item.id === entry.student_id); return { ...entry, student_name: student?.name ?? '', student_code: student?.student_code ?? '' } })
    },
    createLedgerEntry: async (input: CreateLedgerEntryInput) => saveRow('ledger_entries', { id: await nextId('ledger_entries'), student_id: input.student_id, lesson_id: input.lesson_id ?? null, entry_date: input.entry_date ?? now().slice(0, 10), entry_type: input.entry_type, category: input.category, amount: input.amount, note: input.note ?? null, attachment_path: input.attachment_path ?? null, created_at: now() }),
    deleteLedgerEntry: async (id) => { const row = await bridge.db.get<LedgerEntry>('ledger_entries', id); if (row) await bridge.db.put('ledger_entries', { ...row, deleted_at: now(), updated_at: now() }) },
    getResume, saveResume: async (input: SaveResumeInput) => { const next: TutorResumeDto = { id: 1, ...input, updated_at: now() }; await bridge.db.put('tutor_resume', next); return next },
    listApiProfiles: async () => bridge.db.all<ApiProfile>('api_profiles'), saveApiProfile: async (input: SaveApiProfileInput) => { const id = input.id ?? Date.now(); const value = { ...input, id, is_active: input.is_active ? 1 : 0, created_at: now() } as ApiProfile; await bridge.db.put('api_profiles', value); return api.listApiProfiles() }, setActiveApiProfile: async (id) => { const list = await api.listApiProfiles(); for (const p of list) await bridge.db.put('api_profiles', { ...p, is_active: p.id === id ? 1 : 0 }); return api.listApiProfiles() }, deleteApiProfile: async (id) => { await bridge.db.delete('api_profiles', id); return api.listApiProfiles() }, testApiConnection: async () => ({ ok: false, message: 'Connection testing is unavailable in the browser adapter.' }), generateAiPersona: async () => { throw new Error('AI features are unavailable in the browser adapter.') }, generateAiWeaknessReport: async () => { throw new Error('AI features are unavailable in the browser adapter.') }, chatWithBuddy: async () => ({ reply: '', expression: 'cheer', source: 'local' }),
    listPublicFiles: async () => bridge.db.all<PublicLibraryFile>('public_files'), pickAndAddPublicFiles: async () => [], renamePublicFile: async () => [], deletePublicFile: async () => [],
    listPrepNotes: async () => bridge.db.all<PrepNoteItem>('prep_notes'), savePrepNote: async (input) => { const item = { ...input, id: input.id ?? `note_${Date.now()}`, studentId: input.studentId ?? null, updatedAt: now() }; await bridge.db.put('prep_notes', item); return item }, deletePrepNote: async (id) => bridge.db.delete('prep_notes', id),
    listQuickNotes: async (id) => (await bridge.db.all<QuickNote>('student_quick_notes')).filter((note) => note.student_id === id && !note.deleted_at), createQuickNote: async (input) => { const note: QuickNote = { id: `qn_${crypto.randomUUID()}`, ...input, tag: input.tag ?? '', created_at: now(), sync_uuid: crypto.randomUUID(), updated_at: now(), deleted_at: null }; await bridge.db.put('student_quick_notes', note); return note }, deleteQuickNote: async (id) => { const row = await bridge.db.get<QuickNote>('student_quick_notes', id); if (row) await bridge.db.put('student_quick_notes', { ...row, deleted_at: now(), updated_at: now() }) }
  }
  return api
}

export function ensurePlatformApi(): void {
  if (typeof window !== 'undefined' && !window.tutorApi) window.tutorApi = createWebPlatformTutorApi()
}

ensurePlatformApi()
