export type NavViewId =
  | 'overview'
  | 'students'
  | 'schedule'
  | 'mistakes'
  | 'library'
  | 'editor'
  | 'resume'
  | 'api'
  | 'settings'

export type AppLocale = 'zh' | 'en'
export type TeachingMode = 'offline' | 'online'
export type QuadrantId = 'profile' | 'teaching' | 'finance' | 'reminders'

export type ThemeId =
  | 'h01'
  | 'h02'
  | 'h03'
  | 'h04'
  | 'h05'
  | 'h06'
  | 'h07'
  | 'h08'
  | 'h09'
  | 'k01'
  | 'morandi_mix'
  | 'm01'
  | 'm02'
  | 'm03'
  | 'm04'
  | 'm05'
  | 'm06'
  | 'm07'
  | 'm08'
  | 'm09'
  | 'warm'
  | 'prism'
  | 'd01' | 'd02' | 'd03'
  | 'c01' | 'c02' | 'c03' | 'c04' | 'c05' | 'c06' | 'c07' | 'c08' | 'c09'

export type BuddyRole = 'turtle' | 'piggy'
export type BuddyMode = BuddyRole | 'off'
export type SplashStyle = 'folio' | 'tiles' | 'buddy' | 'aperture' | 'off'
export type BuddyEdge = 'left' | 'right' | 'top' | 'bottom'
export interface BuddyAnchor { edge: BuddyEdge; ratio: number }
export type BuddyAppearance = 'cutout' | 'badge'
export type BuddyMotionLevel = 'lively' | 'gentle' | 'still'
export type BuddyChattiness = 'chatty' | 'balanced' | 'events' | 'silent'
export type BuddyDoubleClickAction = 'pet' | 'note' | 'pomodoro' | 'cycle' | 'treat' | 'chase' | 'trick' | 'fortune'
export type BuddyAccessory = 'none' | 'grad_cap' | 'glasses' | 'bow' | 'star' | 'crown' | 'coffee'
export interface BuddyFreePosition { xRatio: number; yRatio: number }
export interface BuddyNicknames {
  turtle: string
  piggy: string
}
export interface BuddyChatInput {
  prompt: string
  role: BuddyRole
  nickname?: string
  locale?: AppLocale
  activeView?: NavViewId
  studentId?: number | null
}
export interface BuddyChatResult {
  reply: string
  expression: BuddyEventType
  source: 'ai' | 'local'
  modelUsed?: string
}
export type SettingsSectionId = 'appearance' | 'buddy' | 'api' | 'sync' | 'data' | 'about'
export type TeachingTabId = 'scores' | 'calendar' | 'weakness' | 'materials'
export type BuddyEventType = 'idle' | 'standing' | 'thunder_thinking' | 'thinking' | 'money' | 'celebrate' | 'cheer' | 'commute' | 'archive' | 'paper_gen' | 'resume' | 'grading' | 'remind' | 'sleep'
export type BuddyEventPriority = 'low' | 'normal' | 'high'
export interface BuddyEventInput { type: BuddyEventType; message?: string; secondMessage?: string; durationMs?: number; priority?: BuddyEventPriority; sticky?: boolean }
export interface BuddyEventState extends BuddyEventInput { id: number; timestamp: number }

export type LessonStatus = 'scheduled' | 'completed' | 'canceled'
export type MaterialCategory = 'handout' | 'exam' | 'homework' | 'mistake' | 'weakness_source'
export type MasteryStatus = 'unmastered' | 'reviewing' | 'mastered'
export type LedgerEntryType = 'income' | 'expense'
export type WeaknessSourceType = 'manual' | 'ai'
export type SyncMode = 'none' | 'webdav' | 'supabase'

export interface WebDavConfig {
  url: string
  username: string
  encryptedPassword: string
  remotePath: string
}

export interface SupabaseConfig {
  url: string
  anonKey: string
  bucketName: string
}

export interface UiSettings {
  theme: ThemeId
  uiScale: number // 0.85 ~ 1.25
  sidebarWidth: number // 170 ~ 340
  sidebarCollapsed: boolean
  locale: AppLocale
  slotOrder: QuadrantId[]
  showPaletteBar: boolean
  hideMoney: boolean
  activeStudentId: number | null
  showOrnaments: boolean
  splashStyle: SplashStyle
  buddyMode: BuddyMode
  buddySize: number // 48 ~ 152 (px)
  buddyAppearance: BuddyAppearance
  buddyOpacity: number // 0.45 ~ 1.0
  buddyMotion: BuddyMotionLevel
  buddyChattiness: BuddyChattiness
  buddyHoverStand: boolean
  buddyPeekEnabled: boolean
  buddySnapEnabled: boolean
  buddyPositionLocked: boolean
  buddyEventReaction: boolean
  buddyNapEnabled: boolean
  buddyStrollEnabled: boolean
  buddySoundEnabled: boolean
  buddyDoubleClickAction: BuddyDoubleClickAction
  buddyAccessory: BuddyAccessory
  buddyNicknames: BuddyNicknames
  buddyAnchor: BuddyAnchor
  buddyFreePos: BuddyFreePosition | null
  buddySnoozeUntil: number | null
  buddyBondXp: number
  buddyPetCount: number
  syncMode: SyncMode
  webdavConfig: WebDavConfig
  supabaseConfig: SupabaseConfig
  lastSyncAt: string | null
  lastSyncStatus: string | null
  autoCheckUpdates: boolean
  ignoredReleaseTag: string | null
}

export interface SyncMetadata {
  sync_uuid?: string
  updated_at?: string
  deleted_at?: string | null
}

export interface ReminderItem {
  id: string
  text: string
  done: boolean
}

export interface QuickNote extends SyncMetadata {
  id: string
  student_id: number
  tag: string
  content: string
  created_at: string
}

export interface Student extends SyncMetadata {
  id: number
  student_code: string
  name: string
  age: number | null
  gender: string
  grade: string
  electives: string
  subject: string
  parent_contact: string
  address: string
  commute_route: string
  teaching_mode: TeachingMode
  online_platform: string
  student_persona: string
  parent_persona: string
  personal_memo: string
  reminders_json: string
  hourly_rate: number
  status: string
  created_at: string
  updated_at: string
}

export interface CreateStudentInput {
  student_code?: string
  name: string
  age?: number | null
  gender?: string
  grade?: string
  electives?: string
  subject?: string
  parent_contact?: string
  address?: string
  commute_route?: string
  teaching_mode?: TeachingMode
  online_platform?: string
  student_persona?: string
  parent_persona?: string
  personal_memo?: string
  reminders_json?: string
  hourly_rate?: number
}

export type UpdateStudentInput = Partial<Omit<Student, 'id' | 'created_at' | keyof SyncMetadata>>

export interface Lesson extends SyncMetadata {
  id: number
  student_id: number
  lesson_datetime: string
  duration_hours: number
  chapter: string
  homework_status: string
  status: LessonStatus
  summary: string | null
  created_at: string
}

export interface LessonWithStudent extends Lesson {
  student_name: string
  student_code: string
  student_grade: string
  student_subject: string
}

export interface CreateLessonInput {
  student_id: number
  lesson_datetime: string
  duration_hours: number
  chapter: string
  homework_status?: string
  status?: LessonStatus
  summary?: string
  feeAmount?: number
}

export interface Assessment extends SyncMetadata {
  id: number
  student_id: number
  exam_date: string
  exam_name: string
  subject: string
  score: number
  full_score: number
  weak_points: string | null
  created_at: string
}

export interface CreateAssessmentInput {
  student_id: number
  exam_date?: string
  exam_name: string
  subject?: string
  score: number
  full_score?: number
  weak_points?: string
}

export interface Material extends SyncMetadata {
  id: number
  student_id: number
  lesson_id: number | null
  title: string
  category: MaterialCategory
  relative_path: string
  note: string | null
  mastery_status: MasteryStatus
  created_at: string
}

export interface MaterialWithStudent extends Material {
  student_name: string
  student_code: string
  student_grade: string
  student_subject: string
}

export interface WeaknessReportDto extends SyncMetadata {
  id: number
  student_id: number
  source_type: WeaknessSourceType
  model_used: string | null
  tags: string[]
  content: string
  created_at: string
}

export interface SaveWeaknessReportInput {
  student_id: number
  source_type?: WeaknessSourceType
  model_used?: string | null
  tags: string[]
  content: string
}

export interface LedgerEntry extends SyncMetadata {
  id: number
  student_id: number
  lesson_id: number | null
  entry_date: string
  entry_type: LedgerEntryType
  category: string
  amount: number
  note: string | null
  attachment_path: string | null
  created_at: string
}

export interface LedgerEntryWithStudent extends LedgerEntry {
  student_name: string
  student_code: string
}

export interface CreateLedgerEntryInput {
  student_id: number
  lesson_id?: number | null
  entry_date?: string
  entry_type: LedgerEntryType
  category: string
  amount: number
  note?: string
  attachment_path?: string
}

export interface LedgerSummary {
  income: number
  expense: number
  net: number
}

export interface StudentDetailBundle {
  student: Student
  lessons: Lesson[]
  assessments: Assessment[]
  materials: Material[]
  weaknessReports: WeaknessReportDto[]
  latestWeakness: WeaknessReportDto | null
  ledgerEntries: LedgerEntry[]
  ledgerSummary: LedgerSummary
  quickNotes: QuickNote[]
}

export interface TutorResumeDto extends SyncMetadata {
  id: number
  display_name: string
  tagline: string
  education: string
  subjects: string[]
  highlights: string[]
  updated_at: string
}

export interface SaveResumeInput {
  display_name: string
  tagline: string
  education: string
  subjects: string[]
  highlights: string[]
}

export interface ApiProfile {
  id: number
  name: string
  base_url: string
  model_name: string
  api_key: string
  is_active: number
  created_at: string
}

export interface SaveApiProfileInput {
  id?: number
  name: string
  base_url: string
  model_name: string
  api_key: string
  is_active?: boolean
}

export interface PublicLibraryFile {
  name: string
  relative_path: string
  category: string
  sizeBytes: number
  updatedAt: string
}

export interface PrepNoteItem {
  id: string
  title: string
  studentId: number | null
  content: string
  updatedAt: string
}

export interface DataRootInfo {
  dataRootPath: string
  dbPath: string
  filesRootPath: string
}

export interface BootstrapData {
  dataRoot: DataRootInfo
  settings: UiSettings
  students: Student[]
  activeStudentBundle: StudentDetailBundle | null
  resume: TutorResumeDto
  apiProfiles: ApiProfile[]
}

export interface UploadedFilePayload {
  name: string
  base64: string
}

export const syncTables = ['students', 'lessons', 'assessments', 'materials', 'weakness_reports', 'ledger_entries', 'tutor_resume', 'student_quick_notes'] as const
export type SyncTable = typeof syncTables[number]

interface SnapshotReferences {
  student_sync_uuid?: string | null
  lesson_sync_uuid?: string | null
}

export interface SyncSnapshot {
  version: number
  exportedAt: string
  deviceId: string
  students: Student[]
  lessons: Array<Lesson & SnapshotReferences>
  assessments: Array<Assessment & SnapshotReferences>
  materials: Array<Material & SnapshotReferences>
  weakness_reports: Array<WeaknessReportDto & SnapshotReferences>
  ledger_entries: Array<LedgerEntry & SnapshotReferences>
  tutor_resume: TutorResumeDto | null
  student_quick_notes: Array<QuickNote & SnapshotReferences>
  prep_notes: Array<PrepNoteItem & SnapshotReferences>
}

type SnapshotRow = Student | Lesson | Assessment | Material | WeaknessReportDto | LedgerEntry | TutorResumeDto | QuickNote | PrepNoteItem
export type SnapshotChange = { table: SyncTable | 'prep_notes'; row: SnapshotRow; exists: boolean }

export function snapshotTime(value: string | undefined): number {
  const time = Date.parse((value ?? '').replace(' ', 'T'))
  if (!Number.isFinite(time)) throw new Error('Invalid snapshot timestamp')
  return time
}

// Resolve relationships before applying changes. Device-local numeric IDs never identify remote parents.
export function planSnapshotMerge(local: SyncSnapshot, incoming: SyncSnapshot) {
  if (incoming?.version !== 1) throw new Error('Unsupported snapshot version')
  let conflicts = 0
  const changes: SnapshotChange[] = []
  const students = new Map(local.students.map(row => [row.sync_uuid, row.id]))
  const lessons = new Map(local.lessons.map(row => [row.sync_uuid, row.id]))
  const studentCodes = new Map(local.students.map(row => [row.student_code, row.sync_uuid]))
  const remoteStudents = new Map(incoming.students.map(row => [row.id, row.sync_uuid]))
  const remoteLessons = new Map(incoming.lessons.map(row => [row.id, row.sync_uuid]))
  function parent(id: number | null, uuid: string | null | undefined, kind: 'student' | 'lesson') {
    if (id === null && !uuid) return null
    const identity = uuid ?? (kind === 'student' ? remoteStudents : remoteLessons).get(id!)
    const localId = identity && (kind === 'student' ? students : lessons).get(identity)
    if (typeof localId === 'number') return localId
    if (kind === 'lesson') return null
    throw new Error('Snapshot references an unknown student')
  }
  for (const table of syncTables) {
    const source = table === 'tutor_resume' ? (incoming.tutor_resume ? [incoming.tutor_resume] : []) : incoming[table]
    const destination = table === 'tutor_resume' ? (local.tutor_resume ? [local.tutor_resume] : []) : local[table]
    if (!Array.isArray(source)) throw new Error('Missing snapshot table ' + table)
    const byUuid = new Map(destination.map(row => [row.sync_uuid, row] as const))
    const ids = new Set(destination.map(row => row.id))
    const seen = new Set<string>()
    let nextId = destination.reduce((max, row) => typeof row.id === 'number' ? Math.max(max, row.id) : max, 0)
    for (const sourceRow of source) {
      const uuid = sourceRow.sync_uuid
      if (typeof uuid !== 'string' || !uuid || seen.has(uuid)) throw new Error('Invalid sync identity in ' + table)
      seen.add(uuid)
      const current = table === 'tutor_resume' ? local.tutor_resume : byUuid.get(uuid)
      const row = { ...sourceRow }
      if ('student_id' in row) row.student_id = parent(row.student_id, row.student_sync_uuid, 'student')!
      if ('lesson_id' in row) row.lesson_id = parent(row.lesson_id, row.lesson_sync_uuid, 'lesson')
      if (current) row.id = current.id
      else if (table === 'tutor_resume') row.id = 1
      else if (table === 'student_quick_notes') {
        if (typeof row.id !== 'string' || !row.id || ids.has(row.id)) row.id = 'qn_' + crypto.randomUUID()
      } else row.id = ++nextId
      ids.add(row.id)
      if (table === 'students') students.set(uuid, Number(row.id))
      if (table === 'lessons') lessons.set(uuid, Number(row.id))
      if ('student_code' in row) {
        const owner = studentCodes.get(row.student_code)
        if (owner && owner !== uuid) {
          const base = row.student_code + '-' + uuid
          row.student_code = base
          let suffix = 1
          while (studentCodes.has(row.student_code) && studentCodes.get(row.student_code) !== uuid) row.student_code = base + '-' + suffix++
        }
      }
      const time = snapshotTime(row.updated_at)
      if (current && time <= snapshotTime(current.updated_at)) {
        if (time < snapshotTime(current.updated_at) || Object.entries(row).some(([key, value]) =>
          key !== 'student_sync_uuid' && key !== 'lesson_sync_uuid' &&
          JSON.stringify(value) !== JSON.stringify(Reflect.get(current, key)))) conflicts++
        continue
      }
      if ('student_code' in row) studentCodes.set(row.student_code, uuid)
      changes.push({ table, row, exists: Boolean(current) })
    }
  }
  if (!Array.isArray(incoming.prep_notes)) throw new Error('Missing prep notes')
  const notes = new Map(local.prep_notes.map(note => [note.id, note]))
  for (const note of incoming.prep_notes) {
    if (!note.id || typeof note.title !== 'string' || typeof note.content !== 'string') throw new Error('Invalid prep note')
    const current = notes.get(note.id)
    const time = snapshotTime(note.updatedAt)
    if (current && time <= snapshotTime(current.updatedAt)) continue
    const studentId = note.studentId === null || (!note.student_sync_uuid && !remoteStudents.has(note.studentId))
      ? null : parent(note.studentId, note.student_sync_uuid, 'student')
    const row = { id: note.id, title: note.title, studentId, content: note.content, updatedAt: note.updatedAt }
    changes.push({ table: 'prep_notes', row, exists: Boolean(current) })
    notes.set(row.id, row)
  }
  const updated = changes.filter(change => change.exists).length
  return { changes, inserted: changes.length - updated, updated, conflicts }
}

export interface BackupExportResult {
  ok: boolean
  canceled?: boolean
  filePath?: string
  recordCount?: number
  error?: string
}

export interface BackupImportResult {
  ok: boolean
  canceled?: boolean
  importedCount?: number
  mergedCount?: number
  error?: string
}

export interface SaveSyncCredentialsInput {
  syncMode?: SyncMode
  webdav?: { url: string; username: string; password?: string; remotePath: string }
  supabase?: { url: string; anonKey?: string; bucketName: string }
}

export interface SyncCredentialsStatus {
  hasWebdavPassword: boolean
  hasSupabaseKey: boolean
}

export interface SyncTestResult {
  ok: boolean
  message: string
  latencyMs?: number
}

export interface SyncRunResult {
  ok: boolean
  mode: SyncMode
  syncedAt: string
  inserted: number
  updated: number
  conflicts: number
  filesUploaded: number
  filesDownloaded: number
  conflictBackupPath?: string
  message: string
}

export type UpdateCheckStatus = 'idle' | 'checking' | 'up-to-date' | 'update-available' | 'error'

export interface UpdateCheckResult {
  status: UpdateCheckStatus
  currentVersion: string
  latestVersion?: string
  releaseTag?: string
  releaseName?: string
  releaseNotes?: string
  releaseUrl?: string
  publishedAt?: string
  checkedAt: string
  ignored?: boolean
  error?: string
}

export interface TutorBuddyApi {
  getAppVersion(): Promise<string>
  checkForUpdates(options?: { manual?: boolean }): Promise<UpdateCheckResult>
  openExternalUrl(url: string): Promise<{ ok: boolean; error?: string }>
  getBootstrap(): Promise<BootstrapData>
  updateSettings(patch: Partial<UiSettings>): Promise<UiSettings>
  exportLocalBackup(): Promise<BackupExportResult>
  importLocalBackup(): Promise<BackupImportResult>
  saveSyncConfig(input: SaveSyncCredentialsInput): Promise<UiSettings>
  getSyncCredentialsStatus(): Promise<SyncCredentialsStatus>
  testSyncConnection(input?: SaveSyncCredentialsInput): Promise<SyncTestResult>
  runSyncNow(): Promise<SyncRunResult>
  getDataRootInfo(): Promise<DataRootInfo>
  chooseDataRootDir(): Promise<{ changed: boolean; dataRoot: DataRootInfo }>
  openInExplorer(relativePath?: string): Promise<{ ok: boolean; error?: string }>

  listStudents(): Promise<Student[]>
  getStudentDetail(studentId: number): Promise<StudentDetailBundle>
  createStudent(input: CreateStudentInput): Promise<StudentDetailBundle>
  updateStudent(studentId: number, patch: UpdateStudentInput): Promise<Student>
  deleteStudent(studentId: number): Promise<void>

  listAllLessons(): Promise<LessonWithStudent[]>
  createLesson(input: CreateLessonInput): Promise<{ lesson: Lesson; ledgerEntry?: LedgerEntry }>
  updateLesson(
    lessonId: number,
    patch: Partial<Pick<Lesson, 'lesson_datetime' | 'duration_hours' | 'chapter' | 'homework_status' | 'status' | 'summary'>>
  ): Promise<Lesson>
  deleteLesson(lessonId: number): Promise<void>

  createAssessment(input: CreateAssessmentInput): Promise<Assessment>
  deleteAssessment(assessmentId: number): Promise<void>

  listAllMaterials(categoryFilter?: MaterialCategory): Promise<MaterialWithStudent[]>
  pickAndArchiveStudentFiles(input: {
    studentId: number
    category: MaterialCategory
    note?: string
    lessonId?: number
  }): Promise<Material[]>
  archiveUploadedStudentFiles(input: {
    studentId: number
    category: MaterialCategory
    files: UploadedFilePayload[]
    note?: string
    lessonId?: number
  }): Promise<Material[]>
  updateMaterial(
    materialId: number,
    patch: Partial<Pick<Material, 'title' | 'category' | 'note' | 'mastery_status'>>
  ): Promise<Material>
  deleteMaterial(materialId: number, removeDiskFile?: boolean): Promise<void>
  openRelativeFile(relativePath: string): Promise<{ ok: boolean; error?: string }>

  saveWeaknessReport(input: SaveWeaknessReportInput): Promise<WeaknessReportDto>

  listAllLedgerEntries(): Promise<LedgerEntryWithStudent[]>
  createLedgerEntry(input: CreateLedgerEntryInput): Promise<LedgerEntry>
  deleteLedgerEntry(entryId: number): Promise<void>

  getResume(): Promise<TutorResumeDto>
  saveResume(input: SaveResumeInput): Promise<TutorResumeDto>

  listApiProfiles(): Promise<ApiProfile[]>
  saveApiProfile(input: SaveApiProfileInput): Promise<ApiProfile[]>
  setActiveApiProfile(profileId: number): Promise<ApiProfile[]>
  deleteApiProfile(profileId: number): Promise<ApiProfile[]>
  testApiConnection(input?: {
    base_url: string
    model_name: string
    api_key: string
  }): Promise<{ ok: boolean; message: string; model?: string; latencyMs?: number }>

  generateAiPersona(studentId: number): Promise<{
    student: Student
    model_used: string
  }>
  generateAiWeaknessReport(studentId: number): Promise<WeaknessReportDto>
  chatWithBuddy(input: BuddyChatInput): Promise<BuddyChatResult>

  listPublicFiles(): Promise<PublicLibraryFile[]>
  pickAndAddPublicFiles(category?: string): Promise<PublicLibraryFile[]>
  renamePublicFile(relativePath: string, newName: string): Promise<PublicLibraryFile[]>
  deletePublicFile(relativePath: string): Promise<PublicLibraryFile[]>
  listPrepNotes(): Promise<PrepNoteItem[]>
  savePrepNote(input: { id?: string; title: string; studentId?: number | null; content: string }): Promise<PrepNoteItem>
  deletePrepNote(id: string): Promise<void>

  listQuickNotes(studentId: number): Promise<QuickNote[]>
  createQuickNote(input: { student_id: number; tag?: string; content: string }): Promise<QuickNote>
  deleteQuickNote(noteId: string): Promise<void>
}
