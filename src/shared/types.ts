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

export type BuddyMode = 'turtle' | 'piggy' | 'duo' | 'off'
export type BuddyEdge = 'left' | 'right' | 'top' | 'bottom'
export interface BuddyAnchor { edge: BuddyEdge; ratio: number }
export type SettingsSectionId = 'appearance' | 'buddy' | 'api' | 'sync' | 'data' | 'about'
export type TeachingTabId = 'scores' | 'calendar' | 'weakness' | 'materials'
export type BuddyEventType = 'idle' | 'standing' | 'thunder_thinking' | 'thinking' | 'money' | 'celebrate' | 'cheer' | 'commute' | 'archive' | 'paper_gen' | 'resume' | 'grading' | 'remind' | 'sleep'
export type BuddyEventPriority = 'low' | 'normal' | 'high'
export interface BuddyEventInput { type: BuddyEventType; message?: string; durationMs?: number; priority?: BuddyEventPriority; sticky?: boolean }
export interface BuddyEventState extends BuddyEventInput { id: number; timestamp: number }

export type LessonStatus = 'scheduled' | 'completed' | 'canceled'
export type MaterialCategory = 'handout' | 'exam' | 'homework' | 'mistake' | 'weakness_source'
export type MasteryStatus = 'unmastered' | 'reviewing' | 'mastered'
export type LedgerEntryType = 'income' | 'expense'
export type WeaknessSourceType = 'manual' | 'ai'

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
  buddyMode: BuddyMode
  buddyHoverStand: boolean
  buddySnapEnabled: boolean
  buddyEventReaction: boolean
  buddyNapEnabled: boolean
  buddyAnchor: BuddyAnchor
  buddySnoozeUntil: number | null
}

export interface ReminderItem {
  id: string
  text: string
  done: boolean
}

export interface QuickNote {
  id: string
  student_id: number
  tag: string
  content: string
  created_at: string
}

export interface Student {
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

export type UpdateStudentInput = Partial<Omit<Student, 'id' | 'created_at' | 'updated_at'>>

export interface Lesson {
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

export interface Assessment {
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

export interface Material {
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

export interface WeaknessReportDto {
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

export interface LedgerEntry {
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

export interface TutorResumeDto {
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

export interface TutorBuddyApi {
  getAppVersion(): Promise<string>
  getBootstrap(): Promise<BootstrapData>
  updateSettings(patch: Partial<UiSettings>): Promise<UiSettings>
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
