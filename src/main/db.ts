import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { planSnapshotMerge, syncTables } from '@shared/types'
import { ALL_THEMES } from '@shared/themes'
import type {
  ApiProfile,
  Assessment,
  BackupExportResult,
  BackupImportResult,
  BuddyAccessory,
  BuddyAppearance,
  BuddyChattiness,
  BuddyDoubleClickAction,
  BuddyEdge,
  BuddyFreePosition,
  BuddyMode,
  BuddyMotionLevel,
  BuddyNicknames,
  CreateAssessmentInput,
  CreateLedgerEntryInput,
  CreateLessonInput,
  CreateStudentInput,
  LedgerEntry,
  LedgerEntryWithStudent,
  LedgerSummary,
  Lesson,
  LessonWithStudent,
  Material,
  MaterialCategory,
  MaterialWithStudent,
  PrepNoteItem,
  QuadrantId,
  QuickNote,
  SaveApiProfileInput,
  SaveSyncCredentialsInput,
  SyncCredentialsStatus,
  SyncSnapshot,
  SyncMode,
  SaveResumeInput,
  SaveWeaknessReportInput,
  SplashStyle,
  Student,
  StudentDetailBundle,
  TutorResumeDto,
  UiSettings,
  UpdateStudentInput,
  WeaknessReportDto
} from '@shared/types'
import { ensureStudentDir, getStudentFolderRelative } from './paths'

const VALID_QUADRANTS: QuadrantId[] = ['profile', 'teaching', 'finance', 'reminders']
const VALID_BUDDY_EDGES: BuddyEdge[] = ['left', 'right', 'top', 'bottom']
const VALID_BUDDY_MODES: BuddyMode[] = ['turtle', 'piggy', 'off']
const VALID_BUDDY_APPEARANCES: BuddyAppearance[] = ['cutout', 'badge']
const VALID_BUDDY_MOTIONS: BuddyMotionLevel[] = ['lively', 'gentle', 'still']
const VALID_BUDDY_CHATTINESS: BuddyChattiness[] = ['chatty', 'balanced', 'events', 'silent']
const VALID_BUDDY_DBLCLICK: BuddyDoubleClickAction[] = ['pet', 'note', 'pomodoro', 'cycle', 'treat', 'chase', 'trick', 'fortune']
const VALID_BUDDY_ACCESSORIES: BuddyAccessory[] = ['none', 'grad_cap', 'glasses', 'bow', 'star', 'crown', 'coffee']
const VALID_SPLASH_STYLES: SplashStyle[] = ['folio', 'tiles', 'buddy', 'aperture', 'off']
const VALID_THEME_IDS = new Set(ALL_THEMES.map((theme) => theme.id))

function normalizeBuddyFreePos(raw: unknown): BuddyFreePosition | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as { xRatio?: unknown; yRatio?: unknown }
  const x = Number(r.xRatio)
  const y = Number(r.yRatio)
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  return {
    xRatio: Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000,
    yRatio: Math.round(Math.min(1, Math.max(0, y)) * 1000) / 1000
  }
}

function normalizeBuddyNicknames(raw: unknown): BuddyNicknames {
  if (!raw || typeof raw !== 'object') return { turtle: '', piggy: '' }
  const r = raw as { turtle?: unknown; piggy?: unknown }
  const clean = (v: unknown): string => (typeof v === 'string' ? v.trim().slice(0, 16) : '')
  return {
    turtle: clean(r.turtle),
    piggy: clean(r.piggy)
  }
}

function normalizeSlotOrder(raw: unknown): QuadrantId[] {
  if (!Array.isArray(raw)) return [...VALID_QUADRANTS]
  const filtered = raw.filter((x): x is QuadrantId => VALID_QUADRANTS.includes(x as QuadrantId))
  const unique = Array.from(new Set(filtered))
  for (const q of VALID_QUADRANTS) {
    if (!unique.includes(q)) unique.push(q)
  }
  return unique.slice(0, 4)
}

const DEFAULT_SETTINGS: UiSettings = {
  theme: 'h09',
  uiScale: 1.0,
  sidebarWidth: 208,
  sidebarCollapsed: false,
  locale: 'zh',
  slotOrder: ['profile', 'teaching', 'finance', 'reminders'],
  showPaletteBar: false,
  hideMoney: false,
  activeStudentId: null,
  showOrnaments: true,
  splashStyle: 'folio',
  buddyMode: 'turtle',
  buddySize: 84,
  buddyAppearance: 'cutout',
  buddyOpacity: 0.96,
  buddyMotion: 'lively',
  buddyChattiness: 'balanced',
  buddyHoverStand: true,
  buddyPeekEnabled: true,
  buddySnapEnabled: false,
  buddyPositionLocked: false,
  buddyEventReaction: true,
  buddyNapEnabled: true,
  buddyStrollEnabled: true,
  buddySoundEnabled: true,
  buddyDoubleClickAction: 'pet',
  buddyAccessory: 'none',
  buddyNicknames: { turtle: '', piggy: '' },
  buddyAnchor: { edge: 'right', ratio: 0.85 },
  buddyFreePos: null,
  buddySnoozeUntil: null,
  buddyBondXp: 0,
  buddyPetCount: 0,
  syncMode: 'none',
  webdavConfig: { url: '', username: '', encryptedPassword: '', remotePath: '/TutorDeskSync' },
  supabaseConfig: { url: '', anonKey: '', bucketName: 'tutor-files' },
  lastSyncAt: null,
  lastSyncStatus: null,
  autoCheckUpdates: true,
  ignoredReleaseTag: null
}

const SYNC_TABLES = syncTables
const nowIsoOrLocal = (): string => new Date().toISOString()

function encryptSecret(plain: string): string {
  try {
    const safeStorage = require('electron').safeStorage as { isEncryptionAvailable?: () => boolean; encryptString?: (value: string) => Buffer } | undefined
    if (safeStorage?.isEncryptionAvailable?.()) return `enc:v1:${safeStorage.encryptString!(plain).toString('base64')}`
  } catch { /* Running in a non-Electron process. */ }
  return `plain:${Buffer.from(plain, 'utf8').toString('base64')}`
}

function decryptSecret(stored: string): string {
  if (stored.startsWith('plain:')) return Buffer.from(stored.slice(6), 'base64').toString('utf8')
  if (stored.startsWith('enc:v1:')) {
    try {
      const safeStorage = require('electron').safeStorage as { decryptString?: (value: Buffer) => string } | undefined
      return safeStorage?.decryptString?.(Buffer.from(stored.slice(7), 'base64')) ?? ''
    } catch { return '' }
  }
  return ''
}

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map((x) => String(x)) : []
  } catch {
    return []
  }
}

function todayDateStr(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function resolveSchemaSqlPath(): string {
  const candidates = [
    join(process.cwd(), 'database', 'schema.sql'),
    join(__dirname, '../../database/schema.sql'),
    (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath
      ? join((process as NodeJS.Process & { resourcesPath?: string }).resourcesPath!, 'database', 'schema.sql')
      : ''
  ].filter(Boolean)

  for (const p of candidates) {
    if (existsSync(p)) return p
  }
  throw new Error('未找到 database/schema.sql')
}

export class TutorDatabase {
  public readonly db: DatabaseSync
  public readonly dbPath: string
  public readonly dataRootPath: string

  constructor(dbPath: string, dataRootPath: string) {
    this.dbPath = dbPath
    this.dataRootPath = dataRootPath
    this.db = new DatabaseSync(dbPath)
    this.initSchema()
    this.seedIfFirstLaunch()
  }

  public close(): void {
    this.db.close()
  }

  private initSchema(): void {
    const schemaSql = readFileSync(resolveSchemaSqlPath(), 'utf8')
    this.db.exec(schemaSql.replace(/^CREATE UNIQUE INDEX IF NOT EXISTS idx_(?:students|lessons|assessments|materials|weakness_reports|ledger_entries|tutor_resume|student_quick_notes)_sync_uuid.*;\s*$/gm, ''))
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS student_quick_notes (
        id         TEXT PRIMARY KEY,
        student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        tag        TEXT NOT NULL DEFAULT '随想',
        content    TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      );
      CREATE INDEX IF NOT EXISTS idx_quick_notes_student_time
        ON student_quick_notes (student_id, created_at DESC);
    `)

    // Non-destructive column migrations for existing tutor.db files
    const cols = new Set(
      (this.db.prepare('PRAGMA table_info(students)').all() as Array<{ name: string }>).map(
        (c) => c.name
      )
    )
    if (!cols.has('teaching_mode')) {
      this.db.exec("ALTER TABLE students ADD COLUMN teaching_mode TEXT NOT NULL DEFAULT 'offline'")
    }
    if (!cols.has('online_platform')) {
      this.db.exec("ALTER TABLE students ADD COLUMN online_platform TEXT DEFAULT ''")
    }
    if (!cols.has('reminders_json')) {
      this.db.exec("ALTER TABLE students ADD COLUMN reminders_json TEXT DEFAULT '[]'")
    }
    for (const table of SYNC_TABLES) {
      const columns = new Set((this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((column) => column.name))
      if (!columns.has('sync_uuid')) this.db.exec(`ALTER TABLE ${table} ADD COLUMN sync_uuid TEXT`)
      if (!columns.has('updated_at')) this.db.exec(`ALTER TABLE ${table} ADD COLUMN updated_at TEXT`)
      if (!columns.has('deleted_at')) this.db.exec(`ALTER TABLE ${table} ADD COLUMN deleted_at TEXT DEFAULT NULL`)
      const hasCreatedAt = columns.has('created_at')
      const missingIds = this.db.prepare(`SELECT id FROM ${table} WHERE sync_uuid IS NULL OR sync_uuid = ''`).all() as Array<{ id: number | string }>
      const backfillUuid = this.db.prepare(`UPDATE ${table} SET sync_uuid = ? WHERE id = ?`)
      for (const row of missingIds) backfillUuid.run(randomUUID(), row.id)
      this.db.exec(`UPDATE ${table} SET updated_at = COALESCE(NULLIF(updated_at, ''), ${hasCreatedAt ? "created_at, " : ''}datetime('now', 'localtime'))`)
      this.db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_${table}_sync_uuid ON ${table}(sync_uuid)`)
      this.db.exec(`
        CREATE TRIGGER IF NOT EXISTS trg_${table}_sync_insert AFTER INSERT ON ${table}
        WHEN NEW.sync_uuid IS NULL OR NEW.sync_uuid = '' OR NEW.updated_at IS NULL OR NEW.updated_at = ''
        BEGIN
          UPDATE ${table} SET
            sync_uuid = COALESCE(NULLIF(NEW.sync_uuid, ''), lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-a' || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))),
            updated_at = COALESCE(NULLIF(NEW.updated_at, ''), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
          WHERE id = NEW.id;
        END;
        CREATE TRIGGER IF NOT EXISTS trg_${table}_sync_update AFTER UPDATE ON ${table}
        WHEN NEW.updated_at IS OLD.updated_at
        BEGIN
          UPDATE ${table} SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
        END;
      `)
    }
  }

  private getSettingRaw(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as
      | { value: string }
      | undefined
    return row ? row.value : null
  }

  private setSettingRaw(key: string, value: string): void {
    this.db
      .prepare(
        `INSERT INTO app_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`
      )
      .run(key, value)
  }

  public getSettings(): UiSettings {
    const raw = this.getSettingRaw('ui_settings')
    if (!raw) return { ...DEFAULT_SETTINGS }
    try {
      const parsed = JSON.parse(raw) as Partial<UiSettings>
      const clampedScale = Math.round(Math.min(1.25, Math.max(0.85, Number(parsed.uiScale ?? 1))) * 100) / 100
      const clampedWidth = Math.round(Math.min(340, Math.max(170, Number(parsed.sidebarWidth ?? 208))))
      return {
        theme: typeof parsed.theme === 'string' && VALID_THEME_IDS.has(parsed.theme as UiSettings['theme']) ? parsed.theme as UiSettings['theme'] : DEFAULT_SETTINGS.theme,
        uiScale: Number.isFinite(clampedScale) ? clampedScale : 1.0,
        sidebarWidth: Number.isFinite(clampedWidth) ? clampedWidth : 208,
        sidebarCollapsed: Boolean(parsed.sidebarCollapsed ?? false),
        locale: parsed.locale === 'en' ? 'en' : 'zh',
        slotOrder: normalizeSlotOrder(parsed.slotOrder),
        showPaletteBar: parsed.showPaletteBar ?? false,
        hideMoney: parsed.hideMoney ?? false,
        activeStudentId: parsed.activeStudentId ?? null,
        showOrnaments: typeof parsed.showOrnaments === 'boolean' ? parsed.showOrnaments : DEFAULT_SETTINGS.showOrnaments,
        splashStyle: VALID_SPLASH_STYLES.includes(parsed.splashStyle as SplashStyle) ? parsed.splashStyle as SplashStyle : DEFAULT_SETTINGS.splashStyle,
        buddyMode: VALID_BUDDY_MODES.includes(parsed.buddyMode as BuddyMode) ? parsed.buddyMode as BuddyMode : DEFAULT_SETTINGS.buddyMode,
        buddySize: Number.isFinite(Number(parsed.buddySize)) ? Math.round(Math.min(152, Math.max(48, Number(parsed.buddySize)))) : DEFAULT_SETTINGS.buddySize,
        buddyAppearance: VALID_BUDDY_APPEARANCES.includes(parsed.buddyAppearance as BuddyAppearance) ? parsed.buddyAppearance as BuddyAppearance : DEFAULT_SETTINGS.buddyAppearance,
        buddyOpacity: Number.isFinite(Number(parsed.buddyOpacity)) ? Math.round(Math.min(1, Math.max(0.45, Number(parsed.buddyOpacity))) * 100) / 100 : DEFAULT_SETTINGS.buddyOpacity,
        buddyMotion: VALID_BUDDY_MOTIONS.includes(parsed.buddyMotion as BuddyMotionLevel) ? parsed.buddyMotion as BuddyMotionLevel : DEFAULT_SETTINGS.buddyMotion,
        buddyChattiness: VALID_BUDDY_CHATTINESS.includes(parsed.buddyChattiness as BuddyChattiness) ? parsed.buddyChattiness as BuddyChattiness : DEFAULT_SETTINGS.buddyChattiness,
        buddyHoverStand: typeof parsed.buddyHoverStand === 'boolean' ? parsed.buddyHoverStand : DEFAULT_SETTINGS.buddyHoverStand,
        buddyPeekEnabled: typeof parsed.buddyPeekEnabled === 'boolean' ? parsed.buddyPeekEnabled : DEFAULT_SETTINGS.buddyPeekEnabled,
        buddySnapEnabled: typeof parsed.buddySnapEnabled === 'boolean' ? parsed.buddySnapEnabled : DEFAULT_SETTINGS.buddySnapEnabled,
        buddyPositionLocked: typeof parsed.buddyPositionLocked === 'boolean' ? parsed.buddyPositionLocked : DEFAULT_SETTINGS.buddyPositionLocked,
        buddyEventReaction: typeof parsed.buddyEventReaction === 'boolean' ? parsed.buddyEventReaction : DEFAULT_SETTINGS.buddyEventReaction,
        buddyNapEnabled: typeof parsed.buddyNapEnabled === 'boolean' ? parsed.buddyNapEnabled : DEFAULT_SETTINGS.buddyNapEnabled,
        buddyStrollEnabled: typeof parsed.buddyStrollEnabled === 'boolean' ? parsed.buddyStrollEnabled : DEFAULT_SETTINGS.buddyStrollEnabled,
        buddySoundEnabled: typeof parsed.buddySoundEnabled === 'boolean' ? parsed.buddySoundEnabled : DEFAULT_SETTINGS.buddySoundEnabled,
        buddyDoubleClickAction: VALID_BUDDY_DBLCLICK.includes(parsed.buddyDoubleClickAction as BuddyDoubleClickAction) ? parsed.buddyDoubleClickAction as BuddyDoubleClickAction : DEFAULT_SETTINGS.buddyDoubleClickAction,
        buddyAccessory: VALID_BUDDY_ACCESSORIES.includes(parsed.buddyAccessory as BuddyAccessory) ? parsed.buddyAccessory as BuddyAccessory : DEFAULT_SETTINGS.buddyAccessory,
        buddyNicknames: normalizeBuddyNicknames(parsed.buddyNicknames),
        buddyAnchor: parsed.buddyAnchor && typeof parsed.buddyAnchor === 'object' && VALID_BUDDY_EDGES.includes(parsed.buddyAnchor.edge) && Number.isFinite(parsed.buddyAnchor.ratio)
          ? { edge: parsed.buddyAnchor.edge, ratio: Math.min(0.95, Math.max(0.05, parsed.buddyAnchor.ratio)) }
          : DEFAULT_SETTINGS.buddyAnchor,
        buddyFreePos: normalizeBuddyFreePos(parsed.buddyFreePos),
        buddySnoozeUntil: typeof parsed.buddySnoozeUntil === 'number' && Number.isFinite(parsed.buddySnoozeUntil) && parsed.buddySnoozeUntil >= 0 ? parsed.buddySnoozeUntil : null,
        buddyBondXp: Number.isFinite(Number(parsed.buddyBondXp)) ? Math.max(0, Math.round(Number(parsed.buddyBondXp))) : DEFAULT_SETTINGS.buddyBondXp,
        buddyPetCount: Number.isFinite(Number(parsed.buddyPetCount)) ? Math.max(0, Math.round(Number(parsed.buddyPetCount))) : DEFAULT_SETTINGS.buddyPetCount,
        syncMode: parsed.syncMode === 'webdav' || parsed.syncMode === 'supabase' ? parsed.syncMode : 'none',
        webdavConfig: { ...DEFAULT_SETTINGS.webdavConfig, ...(parsed.webdavConfig ?? {}) },
        supabaseConfig: { ...DEFAULT_SETTINGS.supabaseConfig, ...(parsed.supabaseConfig ?? {}) },
        lastSyncAt: parsed.lastSyncAt ?? null,
        lastSyncStatus: parsed.lastSyncStatus ?? null,
        autoCheckUpdates: typeof parsed.autoCheckUpdates === 'boolean' ? parsed.autoCheckUpdates : true,
        ignoredReleaseTag: parsed.ignoredReleaseTag ?? null
      }
    } catch {
      return { ...DEFAULT_SETTINGS }
    }
  }

  public updateSettings(patch: Partial<UiSettings>): UiSettings {
    const next: UiSettings = {
      ...this.getSettings(),
      ...patch
    }
    next.uiScale = Math.round(Math.min(1.25, Math.max(0.85, Number(next.uiScale))) * 100) / 100
    next.sidebarWidth = Math.round(Math.min(340, Math.max(170, Number(next.sidebarWidth))))
    next.slotOrder = normalizeSlotOrder(next.slotOrder)
    if (!VALID_THEME_IDS.has(next.theme)) next.theme = DEFAULT_SETTINGS.theme
    if (!VALID_SPLASH_STYLES.includes(next.splashStyle)) next.splashStyle = DEFAULT_SETTINGS.splashStyle
    if (!VALID_BUDDY_MODES.includes(next.buddyMode)) next.buddyMode = DEFAULT_SETTINGS.buddyMode
    next.buddySize = Number.isFinite(Number(next.buddySize)) ? Math.round(Math.min(152, Math.max(48, Number(next.buddySize)))) : DEFAULT_SETTINGS.buddySize
    if (!VALID_BUDDY_APPEARANCES.includes(next.buddyAppearance)) next.buddyAppearance = DEFAULT_SETTINGS.buddyAppearance
    next.buddyOpacity = Number.isFinite(Number(next.buddyOpacity)) ? Math.round(Math.min(1, Math.max(0.45, Number(next.buddyOpacity))) * 100) / 100 : DEFAULT_SETTINGS.buddyOpacity
    if (!VALID_BUDDY_MOTIONS.includes(next.buddyMotion)) next.buddyMotion = DEFAULT_SETTINGS.buddyMotion
    if (!VALID_BUDDY_CHATTINESS.includes(next.buddyChattiness)) next.buddyChattiness = DEFAULT_SETTINGS.buddyChattiness
    if (!VALID_BUDDY_DBLCLICK.includes(next.buddyDoubleClickAction)) next.buddyDoubleClickAction = DEFAULT_SETTINGS.buddyDoubleClickAction
    if (!VALID_BUDDY_ACCESSORIES.includes(next.buddyAccessory)) next.buddyAccessory = DEFAULT_SETTINGS.buddyAccessory
    next.buddyNicknames = normalizeBuddyNicknames(next.buddyNicknames)
    next.buddyFreePos = normalizeBuddyFreePos(next.buddyFreePos)
    next.buddyBondXp = Number.isFinite(Number(next.buddyBondXp)) ? Math.max(0, Math.round(Number(next.buddyBondXp))) : 0
    next.buddyPetCount = Number.isFinite(Number(next.buddyPetCount)) ? Math.max(0, Math.round(Number(next.buddyPetCount))) : 0
    for (const key of ['showOrnaments', 'buddyHoverStand', 'buddyPeekEnabled', 'buddySnapEnabled', 'buddyPositionLocked', 'buddyEventReaction', 'buddyNapEnabled', 'buddyStrollEnabled', 'buddySoundEnabled'] as const) {
      if (typeof next[key] !== 'boolean') next[key] = DEFAULT_SETTINGS[key]
    }
    next.buddyAnchor = next.buddyAnchor && VALID_BUDDY_EDGES.includes(next.buddyAnchor.edge) && Number.isFinite(next.buddyAnchor.ratio)
      ? { edge: next.buddyAnchor.edge, ratio: Math.min(0.95, Math.max(0.05, next.buddyAnchor.ratio)) }
      : { ...DEFAULT_SETTINGS.buddyAnchor }
    if (typeof next.buddySnoozeUntil !== 'number' || !Number.isFinite(next.buddySnoozeUntil) || next.buddySnoozeUntil < 0) next.buddySnoozeUntil = null
    this.setSettingRaw('ui_settings', JSON.stringify(next))
    return next
  }

  public saveSyncConfig(input: SaveSyncCredentialsInput): UiSettings {
    const current = this.getSettings()
    const next = { ...current, syncMode: input.syncMode ?? current.syncMode }
    if (input.webdav) {
      next.webdavConfig = {
        ...current.webdavConfig,
        url: input.webdav.url,
        username: input.webdav.username,
        remotePath: input.webdav.remotePath,
        encryptedPassword: input.webdav.password ? encryptSecret(input.webdav.password) : current.webdavConfig.encryptedPassword
      }
    }
    if (input.supabase) {
      next.supabaseConfig = {
        ...current.supabaseConfig,
        url: input.supabase.url,
        bucketName: input.supabase.bucketName,
        anonKey: input.supabase.anonKey ? encryptSecret(input.supabase.anonKey) : current.supabaseConfig.anonKey
      }
    }
    return this.updateSettings(next)
  }

  public getSyncCredentialsStatus(): SyncCredentialsStatus {
    const settings = this.getSettings()
    return {
      hasWebdavPassword: Boolean(settings.webdavConfig.encryptedPassword),
      hasSupabaseKey: Boolean(settings.supabaseConfig.anonKey)
    }
  }

  public getDecryptedSyncSecrets(): { webdavPassword: string; supabaseKey: string } {
    const settings = this.getSettings()
    return {
      webdavPassword: decryptSecret(settings.webdavConfig.encryptedPassword),
      supabaseKey: decryptSecret(settings.supabaseConfig.anonKey)
    }
  }

  public listStudents(): Student[] {
    return this.db
      .prepare('SELECT * FROM students WHERE deleted_at IS NULL ORDER BY id ASC')
      .all() as unknown as Student[]
  }

  public getStudent(studentId: number): Student | null {
    const row = this.db.prepare('SELECT * FROM students WHERE id = ? AND deleted_at IS NULL').get(studentId) as unknown as
      | Student
      | undefined
    return row ?? null
  }

  private nextStudentCode(): string {
    const rows = this.db.prepare('SELECT student_code FROM students WHERE deleted_at IS NULL').all() as Array<{ student_code: string }>
    const taken = new Set(
      (this.db.prepare('SELECT student_code FROM students').all() as Array<{ student_code: string }>)
        .map((row) => row.student_code.trim().toUpperCase())
    )
    let maxNum = 0
    for (const r of rows) {
      const m = /^S(\d+)$/i.exec(r.student_code.trim())
      if (m) maxNum = Math.max(maxNum, Number(m[1]))
    }
    let nextNum = maxNum + 1
    while (taken.has(`S${String(nextNum).padStart(3, '0')}`)) nextNum += 1
    return `S${String(nextNum).padStart(3, '0')}`
  }

  public createStudent(input: CreateStudentInput): StudentDetailBundle {
    const code = input.student_code?.trim() || this.nextStudentCode()
    const name = input.name.trim() || '新学生'
    const res = this.db
      .prepare(
        `INSERT INTO students (
          student_code, name, age, gender, grade, electives, subject,
          parent_contact, address, commute_route, teaching_mode, online_platform,
          student_persona, parent_persona, personal_memo, reminders_json, hourly_rate, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
      )
      .run(
        code,
        name,
        input.age ?? 16,
        input.gender ?? '男',
        input.grade ?? '高一',
        input.electives ?? '',
        input.subject ?? '数学',
        input.parent_contact ?? '待填写',
        input.address ?? '',
        input.commute_route ?? '',
        input.teaching_mode ?? 'offline',
        input.online_platform ?? '',
        input.student_persona ?? '点击右上角“手写编辑”录入学生性格与学习习惯。',
        input.parent_persona ?? '点击右上角“手写编辑”录入家长沟通印象。',
        input.personal_memo ?? '首次上课注意了解学生近期作业负担。',
        input.reminders_json ?? '[]',
        input.hourly_rate ?? 200
      )

    const id = Number(res.lastInsertRowid)
    ensureStudentDir(this.dataRootPath, code, name)
    return this.getStudentDetail(id)
  }

  public updateStudent(studentId: number, patch: UpdateStudentInput): Student {
    const current = this.getStudent(studentId)
    if (!current) throw new Error(`学生不存在: ${studentId}`)

    const merged: Student = {
      ...current,
      ...patch
    }

    this.db
      .prepare(
        `UPDATE students SET
          student_code = ?, name = ?, age = ?, gender = ?, grade = ?,
          electives = ?, subject = ?, parent_contact = ?, address = ?,
          commute_route = ?, teaching_mode = ?, online_platform = ?,
          student_persona = ?, parent_persona = ?,
          personal_memo = ?, reminders_json = ?, hourly_rate = ?, status = ?,
          updated_at = datetime('now', 'localtime')
        WHERE id = ?`
      )
      .run(
        merged.student_code,
        merged.name,
        merged.age,
        merged.gender,
        merged.grade,
        merged.electives,
        merged.subject,
        merged.parent_contact,
        merged.address,
        merged.commute_route,
        merged.teaching_mode || 'offline',
        merged.online_platform || '',
        merged.student_persona,
        merged.parent_persona,
        merged.personal_memo,
        merged.reminders_json || '[]',
        merged.hourly_rate,
        merged.status,
        studentId
      )

    ensureStudentDir(this.dataRootPath, merged.student_code, merged.name)
    return this.getStudent(studentId)!
  }

  public deleteStudent(studentId: number): void {
    const now = nowIsoOrLocal()
    this.db.exec('BEGIN')
    try {
      for (const table of ['lessons', 'assessments', 'materials', 'weakness_reports', 'ledger_entries', 'student_quick_notes']) {
        this.db.prepare(`UPDATE ${table} SET deleted_at = ?, updated_at = ? WHERE student_id = ? AND deleted_at IS NULL`).run(now, now, studentId)
      }
      this.db.prepare('UPDATE students SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL').run(now, now, studentId)
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  public getStudentDetail(studentId: number): StudentDetailBundle {
    const student = this.getStudent(studentId)
    if (!student) throw new Error(`未找到学生 ID: ${studentId}`)

    const lessons = this.db
      .prepare('SELECT * FROM lessons WHERE student_id = ? AND deleted_at IS NULL ORDER BY lesson_datetime DESC, id DESC')
      .all(studentId) as unknown as Lesson[]

    const assessments = this.db
      .prepare('SELECT * FROM assessments WHERE student_id = ? AND deleted_at IS NULL ORDER BY exam_date ASC, id ASC')
      .all(studentId) as unknown as Assessment[]

    const materials = this.db
      .prepare('SELECT * FROM materials WHERE student_id = ? AND deleted_at IS NULL ORDER BY id DESC')
      .all(studentId) as unknown as Material[]

    const rawReports = this.db
      .prepare('SELECT * FROM weakness_reports WHERE student_id = ? AND deleted_at IS NULL ORDER BY id DESC')
      .all(studentId) as Array<{
      id: number
      student_id: number
      source_type: 'manual' | 'ai'
      model_used: string | null
      tags_json: string | null
      content: string
      created_at: string
    }>

    const weaknessReports: WeaknessReportDto[] = rawReports.map((r) => ({
      id: r.id,
      student_id: r.student_id,
      source_type: r.source_type,
      model_used: r.model_used,
      tags: parseJsonArray(r.tags_json),
      content: r.content,
      created_at: r.created_at
    }))

    const ledgerEntries = this.db
      .prepare('SELECT * FROM ledger_entries WHERE student_id = ? AND deleted_at IS NULL ORDER BY entry_date DESC, id DESC')
      .all(studentId) as unknown as LedgerEntry[]

    const ledgerSummary = this.computeLedgerSummary(ledgerEntries)
    const quickNotes = this.listQuickNotes(studentId)

    return {
      student,
      lessons,
      assessments,
      materials,
      weaknessReports,
      latestWeakness: weaknessReports[0] ?? null,
      ledgerEntries,
      ledgerSummary,
      quickNotes
    }
  }

  private computeLedgerSummary(entries: LedgerEntry[]): LedgerSummary {
    let income = 0
    let expense = 0
    for (const e of entries) {
      if (e.entry_type === 'income') income += Number(e.amount)
      else expense += Number(e.amount)
    }
    return { income, expense, net: income - expense }
  }

  public listAllLessons(): LessonWithStudent[] {
    return this.db
      .prepare(
        `SELECT l.*, s.name AS student_name, s.student_code, s.grade AS student_grade, s.subject AS student_subject
         FROM lessons l
         JOIN students s ON s.id = l.student_id AND s.deleted_at IS NULL
         WHERE l.deleted_at IS NULL
         ORDER BY l.lesson_datetime DESC, l.id DESC`
      )
      .all() as unknown as LessonWithStudent[]
  }

  public createLesson(input: CreateLessonInput): { lesson: Lesson; ledgerEntry?: LedgerEntry } {
    const status = input.status ?? (input.feeAmount && input.feeAmount > 0 ? 'completed' : 'scheduled')
    const res = this.db
      .prepare(
        `INSERT INTO lessons (student_id, lesson_datetime, duration_hours, chapter, homework_status, status, summary)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.student_id,
        input.lesson_datetime,
        input.duration_hours,
        input.chapter,
        input.homework_status ?? 'completed',
        status,
        input.summary ?? null
      )

    const lessonId = Number(res.lastInsertRowid)
    const lesson = this.db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId) as unknown as Lesson

    let ledgerEntry: LedgerEntry | undefined
    if (input.feeAmount && input.feeAmount > 0) {
      const datePart = input.lesson_datetime.slice(0, 10)
      const entryDate = /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : todayDateStr()
      ledgerEntry = this.createLedgerEntry({
        student_id: input.student_id,
        lesson_id: lessonId,
        entry_date: entryDate,
        entry_type: 'income',
        category: '课时费',
        amount: input.feeAmount,
        note: `${input.chapter}（${input.duration_hours}h）`
      })
    }

    return { lesson, ledgerEntry }
  }

  public updateLesson(
    lessonId: number,
    patch: Partial<Pick<Lesson, 'lesson_datetime' | 'duration_hours' | 'chapter' | 'homework_status' | 'status' | 'summary'>>
  ): Lesson {
    const existing = this.db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId) as unknown as
      | Lesson
      | undefined
    if (!existing) throw new Error(`课时记录不存在: ${lessonId}`)
    const next = { ...existing, ...patch }
    this.db
      .prepare(
        `UPDATE lessons SET
          lesson_datetime = ?, duration_hours = ?, chapter = ?,
          homework_status = ?, status = ?, summary = ?
         WHERE id = ?`
      )
      .run(
        next.lesson_datetime,
        next.duration_hours,
        next.chapter,
        next.homework_status,
        next.status,
        next.summary,
        lessonId
      )
    return this.db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId) as unknown as Lesson
  }

  public deleteLesson(lessonId: number): void {
    const now = nowIsoOrLocal()
    this.db.prepare('UPDATE lessons SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL').run(now, now, lessonId)
  }

  public createAssessment(input: CreateAssessmentInput): Assessment {
    const student = this.getStudent(input.student_id)
    const res = this.db
      .prepare(
        `INSERT INTO assessments (student_id, exam_date, exam_name, subject, score, full_score, weak_points)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.student_id,
        input.exam_date || todayDateStr(),
        input.exam_name,
        input.subject || student?.subject || '数学',
        input.score,
        input.full_score ?? 150,
        input.weak_points ?? null
      )
    const id = Number(res.lastInsertRowid)
    return this.db.prepare('SELECT * FROM assessments WHERE id = ?').get(id) as unknown as Assessment
  }

  public deleteAssessment(assessmentId: number): void {
    const now = nowIsoOrLocal()
    this.db.prepare('UPDATE assessments SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL').run(now, now, assessmentId)
  }

  public listAllMaterials(categoryFilter?: MaterialCategory): MaterialWithStudent[] {
    if (categoryFilter) {
      return this.db
        .prepare(
          `SELECT m.*, s.name AS student_name, s.student_code, s.grade AS student_grade, s.subject AS student_subject
           FROM materials m
           JOIN students s ON s.id = m.student_id
           WHERE m.category = ? AND m.deleted_at IS NULL AND s.deleted_at IS NULL
           ORDER BY m.id DESC`
        )
        .all(categoryFilter) as unknown as MaterialWithStudent[]
    }
    return this.db
      .prepare(
        `SELECT m.*, s.name AS student_name, s.student_code, s.grade AS student_grade, s.subject AS student_subject
         FROM materials m
         JOIN students s ON s.id = m.student_id AND s.deleted_at IS NULL
         WHERE m.deleted_at IS NULL
         ORDER BY m.id DESC`
      )
      .all() as unknown as MaterialWithStudent[]
  }

  public getMaterial(materialId: number): Material | null {
    const row = this.db.prepare('SELECT * FROM materials WHERE id = ? AND deleted_at IS NULL').get(materialId) as unknown as
      | Material
      | undefined
    return row ?? null
  }

  public insertMaterialRecord(input: {
    student_id: number
    lesson_id?: number | null
    title: string
    category: MaterialCategory
    relative_path: string
    note?: string | null
    mastery_status?: 'unmastered' | 'reviewing' | 'mastered'
  }): Material {
    const res = this.db
      .prepare(
        `INSERT INTO materials (student_id, lesson_id, title, category, relative_path, note, mastery_status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.student_id,
        input.lesson_id ?? null,
        input.title,
        input.category,
        input.relative_path,
        input.note ?? null,
        input.mastery_status ?? 'unmastered'
      )
    const id = Number(res.lastInsertRowid)
    return this.getMaterial(id)!
  }

  public updateMaterial(
    materialId: number,
    patch: Partial<Pick<Material, 'title' | 'category' | 'note' | 'mastery_status'>>
  ): Material {
    const existing = this.getMaterial(materialId)
    if (!existing) throw new Error(`资料不存在: ${materialId}`)
    const next = { ...existing, ...patch }
    this.db
      .prepare(
        `UPDATE materials SET title = ?, category = ?, note = ?, mastery_status = ? WHERE id = ?`
      )
      .run(next.title, next.category, next.note, next.mastery_status, materialId)
    return this.getMaterial(materialId)!
  }

  public deleteMaterial(materialId: number): Material | null {
    const existing = this.getMaterial(materialId)
    if (existing) {
      const now = nowIsoOrLocal()
      this.db.prepare('UPDATE materials SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL').run(now, now, materialId)
    }
    return existing
  }

  public saveWeaknessReport(input: SaveWeaknessReportInput): WeaknessReportDto {
    const res = this.db
      .prepare(
        `INSERT INTO weakness_reports (student_id, source_type, model_used, tags_json, content)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        input.student_id,
        input.source_type ?? 'manual',
        input.model_used ?? null,
        JSON.stringify(input.tags ?? []),
        input.content
      )
    const id = Number(res.lastInsertRowid)
    const row = this.db.prepare('SELECT * FROM weakness_reports WHERE id = ?').get(id) as {
      id: number
      student_id: number
      source_type: 'manual' | 'ai'
      model_used: string | null
      tags_json: string | null
      content: string
      created_at: string
    }
    return {
      id: row.id,
      student_id: row.student_id,
      source_type: row.source_type,
      model_used: row.model_used,
      tags: parseJsonArray(row.tags_json),
      content: row.content,
      created_at: row.created_at,
      sync_uuid: (row as typeof row & { sync_uuid?: string }).sync_uuid,
      updated_at: (row as typeof row & { updated_at?: string }).updated_at,
      deleted_at: (row as typeof row & { deleted_at?: string | null }).deleted_at
    }
  }

  public listAllLedgerEntries(): LedgerEntryWithStudent[] {
    return this.db
      .prepare(
        `SELECT le.*, s.name AS student_name, s.student_code
         FROM ledger_entries le
         JOIN students s ON s.id = le.student_id AND s.deleted_at IS NULL
         WHERE le.deleted_at IS NULL
         ORDER BY le.entry_date DESC, le.id DESC`
      )
      .all() as unknown as LedgerEntryWithStudent[]
  }

  public createLedgerEntry(input: CreateLedgerEntryInput): LedgerEntry {
    const res = this.db
      .prepare(
        `INSERT INTO ledger_entries (student_id, lesson_id, entry_date, entry_type, category, amount, note, attachment_path)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.student_id,
        input.lesson_id ?? null,
        input.entry_date || todayDateStr(),
        input.entry_type,
        input.category,
        input.amount,
        input.note ?? null,
        input.attachment_path ?? null
      )
    const id = Number(res.lastInsertRowid)
    return this.db.prepare('SELECT * FROM ledger_entries WHERE id = ?').get(id) as unknown as LedgerEntry
  }

  public deleteLedgerEntry(entryId: number): void {
    const now = nowIsoOrLocal()
    this.db.prepare('UPDATE ledger_entries SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL').run(now, now, entryId)
  }

  public getResume(): TutorResumeDto {
    const row = this.db.prepare('SELECT * FROM tutor_resume WHERE id = 1 AND deleted_at IS NULL').get() as
      | {
          id: number
          display_name: string | null
          tagline: string | null
          education: string | null
          subjects_json: string | null
          highlights_json: string | null
          updated_at: string
        }
      | undefined

    if (!row) {
      return {
        id: 1,
        display_name: '林老师（独立理科/英语家教）',
        tagline: '5 年一对一中高考提分辅导 · 擅长构建个性化错题闭环',
        education: '重点高校理工科硕士 · 持有高中学科教师资格证',
        subjects: ['高中数学', '高中物理', '初中英语'],
        highlights: [
          '累计一对一授课 1,280+ 小时，所带高三学生数学平均提分 26 分',
          '独创“错题归因 + 周期复盘”备课体系，注重解题思维可视化',
          '高二张同学：3 个月内数学从 101 稳步提升至 118/150'
        ],
        updated_at: todayDateStr()
      }
    }

    return {
      id: 1,
      display_name: row.display_name || '',
      tagline: row.tagline || '',
      education: row.education || '',
      subjects: parseJsonArray(row.subjects_json),
      highlights: parseJsonArray(row.highlights_json),
      updated_at: row.updated_at,
      sync_uuid: (row as typeof row & { sync_uuid?: string }).sync_uuid,
      deleted_at: (row as typeof row & { deleted_at?: string | null }).deleted_at
    }
  }

  public saveResume(input: SaveResumeInput): TutorResumeDto {
    this.db
      .prepare(
        `INSERT INTO tutor_resume (id, display_name, tagline, education, subjects_json, highlights_json, updated_at)
         VALUES (1, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
         ON CONFLICT(id) DO UPDATE SET
           display_name = excluded.display_name,
           tagline = excluded.tagline,
           education = excluded.education,
           subjects_json = excluded.subjects_json,
           highlights_json = excluded.highlights_json,
           updated_at = datetime('now', 'localtime')`
      )
      .run(
        input.display_name,
        input.tagline,
        input.education,
        JSON.stringify(input.subjects ?? []),
        JSON.stringify(input.highlights ?? [])
      )
    return this.getResume()
  }

  public listApiProfiles(): ApiProfile[] {
    return this.db
      .prepare('SELECT * FROM api_profiles ORDER BY is_active DESC, id ASC')
      .all() as unknown as ApiProfile[]
  }

  public getActiveApiProfile(): ApiProfile | null {
    const row = this.db
      .prepare('SELECT * FROM api_profiles WHERE is_active = 1 ORDER BY id ASC LIMIT 1')
      .get() as unknown as ApiProfile | undefined
    if (row) return row
    const first = this.db.prepare('SELECT * FROM api_profiles ORDER BY id ASC LIMIT 1').get() as unknown as
      | ApiProfile
      | undefined
    return first ?? null
  }

  public saveApiProfile(input: SaveApiProfileInput): ApiProfile[] {
    if (input.is_active) {
      this.db.prepare('UPDATE api_profiles SET is_active = 0').run()
    }

    if (input.id) {
      this.db
        .prepare(
          `UPDATE api_profiles SET name = ?, base_url = ?, model_name = ?, api_key = ?, is_active = COALESCE(?, is_active)
           WHERE id = ?`
        )
        .run(
          input.name,
          input.base_url.trim(),
          input.model_name.trim(),
          input.api_key.trim(),
          input.is_active === undefined ? null : input.is_active ? 1 : 0,
          input.id
        )
    } else {
      const hasAny = this.listApiProfiles().length > 0
      const activeFlag = input.is_active ?? !hasAny ? 1 : 0
      if (activeFlag === 1) {
        this.db.prepare('UPDATE api_profiles SET is_active = 0').run()
      }
      this.db
        .prepare(
          `INSERT INTO api_profiles (name, base_url, model_name, api_key, is_active)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(input.name, input.base_url.trim(), input.model_name.trim(), input.api_key.trim(), activeFlag)
    }

    return this.listApiProfiles()
  }

  public setActiveApiProfile(profileId: number): ApiProfile[] {
    this.db.prepare('UPDATE api_profiles SET is_active = CASE WHEN id = ? THEN 1 ELSE 0 END').run(profileId)
    return this.listApiProfiles()
  }

  public deleteApiProfile(profileId: number): ApiProfile[] {
    this.db.prepare('DELETE FROM api_profiles WHERE id = ?').run(profileId)
    const remaining = this.listApiProfiles()
    if (remaining.length > 0 && !remaining.some((p) => p.is_active === 1)) {
      this.setActiveApiProfile(remaining[0].id)
      return this.listApiProfiles()
    }
    return remaining
  }

  public listPrepNotes(): PrepNoteItem[] {
    const raw = this.getSettingRaw('prep_notes')
    if (!raw) return []
    try {
      const list = JSON.parse(raw) as PrepNoteItem[]
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  }

  public savePrepNote(input: {
    id?: string
    title: string
    studentId?: number | null
    content: string
  }): PrepNoteItem {
    const list = this.listPrepNotes()
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
    const id = input.id || `note_${Date.now()}`
    const item: PrepNoteItem = {
      id,
      title: input.title.trim() || '未命名备课教案',
      studentId: input.studentId ?? null,
      content: input.content,
      updatedAt: now
    }
    const idx = list.findIndex((x) => x.id === id)
    if (idx >= 0) list[idx] = item
    else list.unshift(item)
    this.setSettingRaw('prep_notes', JSON.stringify(list))
    return item
  }

  public deletePrepNote(id: string): void {
    const next = this.listPrepNotes().filter((x) => x.id !== id)
    this.setSettingRaw('prep_notes', JSON.stringify(next))
  }

  public listQuickNotes(studentId: number): QuickNote[] {
    return this.db
      .prepare(
        'SELECT * FROM student_quick_notes WHERE student_id = ? AND deleted_at IS NULL ORDER BY created_at DESC, rowid DESC'
      )
      .all(studentId) as unknown as QuickNote[]
  }

  public createQuickNote(input: { student_id: number; tag?: string; content: string }): QuickNote {
    const id = `qn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    const tag = input.tag?.trim() || '随想'
    const content = input.content.trim()
    this.db
      .prepare('INSERT INTO student_quick_notes (id, student_id, tag, content) VALUES (?, ?, ?, ?)')
      .run(id, input.student_id, tag, content)
    return this.db
      .prepare('SELECT * FROM student_quick_notes WHERE id = ?')
      .get(id) as unknown as QuickNote
  }

  public deleteQuickNote(noteId: string): void {
    const now = nowIsoOrLocal()
    this.db.prepare('UPDATE student_quick_notes SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL').run(now, now, noteId)
  }

  public exportSyncSnapshot(includeDeleted = false): SyncSnapshot {
    const rows = (table: typeof SYNC_TABLES[number]): Array<Record<string, unknown>> =>
      this.db.prepare(`SELECT * FROM ${table}${includeDeleted ? '' : ' WHERE deleted_at IS NULL'}`).all() as Array<Record<string, unknown>>
    const studentUuids = new Map((this.db.prepare('SELECT id, sync_uuid FROM students').all() as Array<{ id: number; sync_uuid: string }>).map(row => [row.id, row.sync_uuid]))
    const lessonUuids = new Map((this.db.prepare('SELECT id, sync_uuid FROM lessons').all() as Array<{ id: number; sync_uuid: string }>).map(row => [row.id, row.sync_uuid]))
    const linkParents = (table: typeof SYNC_TABLES[number]) => rows(table).map(row => ({
      ...row,
      ...('student_id' in row ? { student_sync_uuid: studentUuids.get(Number(row.student_id)) ?? null } : {}),
      ...('lesson_id' in row ? { lesson_sync_uuid: row.lesson_id == null ? null : lessonUuids.get(Number(row.lesson_id)) ?? null } : {})
    }))
    return {
      version: 1,
      exportedAt: nowIsoOrLocal(),
      deviceId: this.getSettingRaw('device_id') ?? this.setDeviceId(),
      students: rows('students') as unknown as Student[],
      lessons: linkParents('lessons') as unknown as SyncSnapshot['lessons'],
      assessments: linkParents('assessments') as unknown as SyncSnapshot['assessments'],
      materials: linkParents('materials') as unknown as SyncSnapshot['materials'],
      weakness_reports: linkParents('weakness_reports') as unknown as SyncSnapshot['weakness_reports'],
      ledger_entries: linkParents('ledger_entries') as unknown as SyncSnapshot['ledger_entries'],
      tutor_resume: (rows('tutor_resume')[0] as unknown as TutorResumeDto | undefined) ?? null,
      student_quick_notes: linkParents('student_quick_notes') as unknown as SyncSnapshot['student_quick_notes'],
      prep_notes: this.listPrepNotes()
    }
  }

  private setDeviceId(): string {
    const id = randomUUID()
    this.setSettingRaw('device_id', id)
    return id
  }

  public mergeSyncSnapshot(snapshot: SyncSnapshot): { inserted: number; updated: number; conflicts: number } {
    const plan = planSnapshotMerge(this.exportSyncSnapshot(true), snapshot)
    this.db.exec('BEGIN')
    try {
      for (const change of plan.changes) {
        if (change.table === 'prep_notes') {
          this.savePrepNote(change.row as PrepNoteItem)
          continue
        }
        const table = change.table
        const source = change.row as unknown as Record<string, unknown>
        const allowed = new Set((this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map(column => column.name))
        const values = Object.fromEntries(Object.entries(source).filter(([key]) => allowed.has(key)))
        const keys = Object.keys(values)
        if (change.exists) {
          const columns = keys.filter(key => key !== 'id')
          this.db.prepare(`UPDATE ${table} SET ${columns.map(key => `${key} = ?`).join(', ')} WHERE id = ?`).run(...columns.map(key => values[key] as SQLInputValue), values.id as SQLInputValue)
        } else {
          this.db.prepare(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map(key => values[key] as SQLInputValue))
        }
      }
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
    return { inserted: plan.inserted, updated: plan.updated, conflicts: plan.conflicts }
  }

  private seedIfFirstLaunch(): void {
    if (this.getSettingRaw('seeded_v1') === '1') return
    const countRow = this.db.prepare('SELECT COUNT(*) AS cnt FROM students WHERE deleted_at IS NULL').get() as { cnt: number }
    if (countRow.cnt > 0) {
      this.setSettingRaw('seeded_v1', '1')
      return
    }

    const writeSeedPlaceholder = (code: string, name: string, fileName: string, body: string): string => {
      const dir = ensureStudentDir(this.dataRootPath, code, name)
      const abs = join(dir, fileName)
      if (!existsSync(abs)) {
        writeFileSync(abs, body, 'utf8')
      }
      return `${getStudentFolderRelative(code, name)}/${fileName}`
    }

    // Seed Student 1: 张小明
    const s1 = this.createStudent({
      student_code: 'S001',
      name: '张小明',
      age: 17,
      gender: '男',
      grade: '高二',
      electives: '物化生',
      subject: '数学',
      parent_contact: '张先生 138-xxxx-8821',
      address: '朝阳区望京西园三区 12号楼',
      commute_route: '地铁14号线 · 约35分钟',
      student_persona:
        '思维较敏捷，逻辑基础不错，但性格偏内敛、面对陌生压轴题容易畏难；计算过程习惯跳步，需要多用正向鼓励建立解题信心。',
      parent_persona:
        '家长非常配合教学安排，虽然临近期末略微焦虑，但沟通顺畅；重视每周简短进度反馈，看重解题规范和错题落实。',
      personal_memo:
        '下节课务必带上《导数含参专项》打印版；提醒他把上周红笔圈出的 3 道压轴错题独立重做一遍。',
      hourly_rate: 200
    }).student.id

    ;[
      { exam_date: '2026-09-20', exam_name: '9月月考', score: 109, full_score: 150 },
      { exam_date: '2026-10-18', exam_name: '10月测验', score: 112, full_score: 150 },
      { exam_date: '2026-11-10', exam_name: '期中考试', score: 115, full_score: 150 },
      { exam_date: '2026-11-26', exam_name: '11月周测', score: 118, full_score: 150 }
    ].forEach((a) => this.createAssessment({ student_id: s1, subject: '数学', ...a }))

    ;[
      { lesson_datetime: '2026-12-06 14:00', chapter: '导数极值与含参分类讨论', duration_hours: 2.0, status: 'scheduled' as const },
      { lesson_datetime: '2026-12-01 19:00', chapter: '导数单调性专项突破', duration_hours: 2.0, status: 'completed' as const },
      { lesson_datetime: '2026-11-28 19:00', chapter: '圆锥曲线弦长与面积综合', duration_hours: 2.0, status: 'completed' as const }
    ].forEach((l) => this.createLesson({ student_id: s1, ...l }))

    this.saveWeaknessReport({
      student_id: s1,
      source_type: 'manual',
      tags: ['导数含参分类讨论', '解析几何计算跳步', '审题漏看定义域'],
      content:
        '综合近期 3 份试卷与作业分析：基础题与中档题稳定率达 88%，主要失分集中在导数大题第二问（分类标准不完整）以及解析几何联立后的代数化简失误。建议未来 2 周集中训练“先写定义域 + 分步验算”模板。'
    })

    ;[
      { title: '期中数学试卷_已批改.md', category: 'weakness_source' as const, body: '# 期中数学试卷批改摘录\n- 第18题导数未先写定义域 (0,+∞)\n- 第20题圆锥曲线联立韦达定理符号抄错' },
      { title: '11月周测错题复盘.md', category: 'mistake' as const, body: '# 11月周测错题\n1. 含参单调区间讨论漏掉 a=0 临界情形' },
      { title: '导数单调性与极值专题讲义.md', category: 'handout' as const, body: '# 导数单调性与极值专题讲义\n## 一、求导后先看定义域\n## 二、参数分类三大标准' },
      { title: '圆锥曲线二级结论速记卡.md', category: 'handout' as const, body: '# 圆锥曲线二级结论速记卡\n- 焦点三角形面积公式\n- 中点弦点差法斜率关系' }
    ].forEach((m) => {
      const rel = writeSeedPlaceholder('S001', '张小明', m.title, m.body)
      this.insertMaterialRecord({ student_id: s1, title: m.title, category: m.category, relative_path: rel })
    })

    ;[
      { entry_date: '2026-12-01', entry_type: 'income' as const, category: '课时费', amount: 1600, note: '预付 8 课时（200元/h）' },
      { entry_date: '2026-11-15', entry_type: 'income' as const, category: '课时费', amount: 1600, note: '11月上半月课时结算' },
      { entry_date: '2026-11-28', entry_type: 'expense' as const, category: '交通费', amount: 48, note: '往返地铁与打车' },
      { entry_date: '2026-11-20', entry_type: 'expense' as const, category: '资料打印', amount: 72, note: '专题讲义与套卷装订' }
    ].forEach((le) => this.createLedgerEntry({ student_id: s1, ...le }))

    // Seed Student 2: 李小红 (初中生，无高中选科)
    const s2 = this.createStudent({
      student_code: 'S002',
      name: '李小红',
      age: 15,
      gender: '女',
      grade: '初三',
      electives: '',
      subject: '英语',
      parent_contact: '李女士 139-xxxx-4510',
      address: '海淀区中关村南大街 8号院',
      commute_route: '公交332路 · 约22分钟',
      student_persona: '背诵记忆力强，词汇量超前，但阅读理解长难句拆分偏慢，完形填空容易受主观臆断影响。',
      parent_persona: '妈妈自己有一定英语基础，希望每次课留明确背诵和精读任务，周末会监督打卡。',
      personal_memo: '周日上午上课前抽查 30 个高频熟词生义，带一套最新海淀一模阅读。',
      hourly_rate: 200
    }).student.id

    ;[
      { exam_date: '2026-09-15', exam_name: '9月摸底', score: 86, full_score: 100 },
      { exam_date: '2026-10-16', exam_name: '10月月考', score: 89, full_score: 100 },
      { exam_date: '2026-11-08', exam_name: '期中考试', score: 91, full_score: 100 },
      { exam_date: '2026-11-25', exam_name: '11月模拟', score: 94, full_score: 100 }
    ].forEach((a) => this.createAssessment({ student_id: s2, subject: '英语', ...a }))

    ;[
      { lesson_datetime: '2026-12-07 10:00', chapter: '中考阅读理解推断题专项', duration_hours: 2.0, status: 'scheduled' as const },
      { lesson_datetime: '2026-11-30 10:00', chapter: '定语从句与宾语从句辨析', duration_hours: 2.0, status: 'completed' as const }
    ].forEach((l) => this.createLesson({ student_id: s2, ...l }))

    this.saveWeaknessReport({
      student_id: s2,
      source_type: 'manual',
      tags: ['长难句主干提取', '完形上下文逻辑', '作文高级句型衔接'],
      content: '词汇与听力基本无扣分，提分空间集中在阅读 C/D 篇推断题及书面表达句式多样性。'
    })

    ;[
      { title: '中考英语高频长难句50例.md', category: 'handout' as const, body: '# 中考英语高频长难句 50 例\n1. 定语从句嵌套宾语从句拆解法' },
      { title: '完形填空错题集.md', category: 'weakness_source' as const, body: '# 完形高频易错感情色彩词汇总' }
    ].forEach((m) => {
      const rel = writeSeedPlaceholder('S002', '李小红', m.title, m.body)
      this.insertMaterialRecord({ student_id: s2, title: m.title, category: m.category, relative_path: rel })
    })

    ;[
      { entry_date: '2026-11-24', entry_type: 'income' as const, category: '课时费', amount: 2400, note: '预付 12 课时' },
      { entry_date: '2026-11-24', entry_type: 'expense' as const, category: '资料打印', amount: 35, note: '精读材料打印' }
    ].forEach((le) => this.createLedgerEntry({ student_id: s2, ...le }))

    // Seed Student 3: 陈宇
    const s3 = this.createStudent({
      student_code: 'S003',
      name: '陈宇',
      age: 16,
      gender: '男',
      grade: '高一',
      electives: '物化技',
      subject: '物理',
      parent_contact: '陈先生 136-xxxx-2209',
      address: '西城区金融街丰汇园',
      commute_route: '地铁2号线 · 约40分钟',
      student_persona: '对物理实验和模型很感兴趣，课堂互动积极，但受力分析画图潦草，容易漏画摩擦力。',
      parent_persona: '爸爸工作较忙，偏好月底一次性看图文总结和下月排课计划。',
      personal_memo: '强调尺规规范画受力图，避免凭空心算。',
      hourly_rate: 200
    }).student.id

    ;[
      { exam_date: '2026-09-18', exam_name: '9月测验', score: 74, full_score: 100 },
      { exam_date: '2026-10-19', exam_name: '10月月考', score: 79, full_score: 100 },
      { exam_date: '2026-11-12', exam_name: '期中考试', score: 83, full_score: 100 }
    ].forEach((a) => this.createAssessment({ student_id: s3, subject: '物理', ...a }))

    this.createLesson({
      student_id: s3,
      lesson_datetime: '2026-12-05 19:30',
      chapter: '牛顿第二定律板块模型',
      duration_hours: 2.0,
      status: 'scheduled'
    })

    this.saveWeaknessReport({
      student_id: s3,
      source_type: 'manual',
      tags: ['受力分析漏力', '传送带临界判断'],
      content: '运动学公式熟练，但在动力学多过程衔接和临界条件判定上需要建立标准画图步骤。'
    })

    const rel3 = writeSeedPlaceholder('S003', '陈宇', '板块与传送带模型精讲.md', '# 板块与传送带模型精讲\n- 共速前后的静摩擦与滑动摩擦突变判断')
    this.insertMaterialRecord({ student_id: s3, title: '板块与传送带模型精讲.md', category: 'handout', relative_path: rel3 })

    ;[
      { entry_date: '2026-11-10', entry_type: 'income' as const, category: '课时费', amount: 2000, note: '10 课时结算' },
      { entry_date: '2026-11-22', entry_type: 'expense' as const, category: '交通费', amount: 60, note: '晚间打车费' }
    ].forEach((le) => this.createLedgerEntry({ student_id: s3, ...le }))

    // Seed Resume
    this.saveResume({
      display_name: '林老师（独立理科/英语家教）',
      tagline: '5 年一对一中高考提分辅导 · 擅长构建个性化错题闭环',
      education: '重点高校理工科硕士 · 持有高中学科教师资格证',
      subjects: ['高中数学', '高中物理', '初中英语'],
      highlights: [
        '累计一对一授课 1,280+ 小时，所带高三学生数学平均提分 26 分',
        '独创“错题归因 + 周期复盘”备课体系，注重解题思维可视化',
        '高二张同学：3 个月内数学从 101 稳步提升至 118/150'
      ]
    })

    // Seed API Profiles
    this.saveApiProfile({
      name: 'DeepSeek / OpenAI 兼容',
      base_url: 'https://api.deepseek.com/v1',
      model_name: 'deepseek-chat',
      api_key: '',
      is_active: true
    })
    this.saveApiProfile({
      name: '通义千问 Qwen (OpenAI 兼容)',
      base_url: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      model_name: 'qwen-plus',
      api_key: '',
      is_active: false
    })

    // Seed Public Library sample
    const pubDir = join(this.dataRootPath, 'files', '公共资料库')
    mkdirSync(pubDir, { recursive: true })
    writeFileSync(
      join(pubDir, '首次试讲摸底沟通清单.md'),
      '# 首次试讲与家长沟通清单\n1. 核对近期三次大考小分与失分题型\n2. 约定每周固定作业检查与反馈节奏\n',
      'utf8'
    )

    // Seed Prep Note sample
    this.savePrepNote({
      id: 'seed_note_1',
      title: '张小明 · 周六导数含参分类讨论教案',
      studentId: s1,
      content:
        '# 导数极值与含参分类讨论（2h）\n\n## 1. 课前 15min 错题复测\n- 检查上周期中卷第 18 题定义域书写规范\n\n## 2. 核心例题拆解\n- 一次型导函数零点存在性讨论\n- 二次型导函数因式分解与根的大小比较\n'
    })

    this.createQuickNote({
      student_id: s1,
      tag: '课堂灵感',
      content: '今天试着用图像法讲含参零点个数，他比纯代数求导更容易理解，下次继续沿用。'
    })
    this.createQuickNote({
      student_id: s1,
      tag: '家长反馈',
      content: '张先生微信反馈这周学校小测前 10 题全对，信心明显上来了。'
    })

    this.updateSettings({ activeStudentId: s1 })
    this.setSettingRaw('seeded_v1', '1')
  }
}
