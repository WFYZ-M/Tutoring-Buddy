import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { TutorDatabase } from '../src/main/db'
import { copyFilesToStudentFolder, writeUploadedFilesToStudentFolder } from '../src/main/files'
import { isHighSchoolGrade, parseStudentReminders } from '../src/renderer/utils/format'
import { ensureTutorDeskDirs, resolveInsideDataRoot } from '../src/main/paths'

test('TutorDatabase initializes 8 tables, seeds demo data, and stores only relative file paths', () => {
  const tempBase = mkdtempSync(join(tmpdir(), 'tutordesk-test-'))
  const dataRoot = join(tempBase, 'TutorDesk')

  try {
    const info = ensureTutorDeskDirs(dataRoot)
    assert.ok(existsSync(join(dataRoot, 'data')))
    assert.ok(existsSync(join(dataRoot, 'files')))

    const db = new TutorDatabase(info.dbPath, info.dataRootPath)
    assert.ok(existsSync(info.dbPath))

    const students = db.listStudents()
    assert.equal(students.length, 3)
    assert.equal(students[0].student_code, 'S001')
    assert.equal(students[0].name, '张小明')

    const detail = db.getStudentDetail(students[0].id)
    assert.equal(detail.assessments.length, 4)
    assert.ok(detail.ledgerSummary.net > 0)

    // Verify all seeded material paths are strictly relative under files/S001_张小明/
    for (const mat of detail.materials) {
      assert.ok(mat.relative_path.startsWith('files/S001_张小明/'), `Expected relative path, got: ${mat.relative_path}`)
      assert.ok(!mat.relative_path.includes(':'), 'Relative path must not contain Windows drive letter')
      const resolved = resolveInsideDataRoot(info.dataRootPath, mat.relative_path)
      assert.ok(existsSync(resolved), `Expected file on disk: ${resolved}`)
    }

    // Test archiving external file and base64 uploaded file
    const extSrc = join(tempBase, '导数专项测试卷.pdf')
    writeFileSync(extSrc, 'dummy-pdf-bytes', 'utf8')
    const copied = copyFilesToStudentFolder(info.dataRootPath, detail.student, [extSrc])
    assert.equal(copied.length, 1)
    assert.equal(copied[0].relativePath, 'files/S001_张小明/导数专项测试卷.pdf')

    const uploaded = writeUploadedFilesToStudentFolder(info.dataRootPath, detail.student, [
      { name: '错题实拍.png', base64: Buffer.from('png-data').toString('base64') }
    ])
    assert.equal(uploaded[0].relativePath, 'files/S001_张小明/错题实拍.png')

    // Test lesson + auto-income ledger entry
    const beforeCount = db.getStudentDetail(detail.student.id).ledgerEntries.length
    const created = db.createLesson({
      student_id: detail.student.id,
      lesson_datetime: '2026-12-08 19:00',
      duration_hours: 2,
      chapter: '不等式恒成立专题',
      feeAmount: 400
    })
    assert.ok(created.ledgerEntry)
    assert.equal(created.ledgerEntry?.amount, 400)
    assert.equal(db.getStudentDetail(detail.student.id).ledgerEntries.length, beforeCount + 1)

    // Test student_quick_notes CRUD and online teaching_mode
    const qn = db.createQuickNote({
      student_id: detail.student.id,
      tag: '课堂灵感',
      content: '图像法辅助求极值点偏移'
    })
    assert.ok(qn.id.startsWith('qn_'))
    assert.ok(db.listQuickNotes(detail.student.id).some((x) => x.id === qn.id))
    db.deleteQuickNote(qn.id)
    assert.ok(!db.listQuickNotes(detail.student.id).some((x) => x.id === qn.id))

    const onlineStu = db.createStudent({
      name: '王线上',
      grade: '初二',
      electives: '',
      teaching_mode: 'online',
      online_platform: '腾讯会议'
    })
    assert.equal(onlineStu.student.teaching_mode, 'online')
    assert.equal(onlineStu.student.online_platform, '腾讯会议')

    // Path traversal guard
    assert.throws(() => resolveInsideDataRoot(info.dataRootPath, '../../Windows/win.ini'))

    db.close()
  } finally {
    try {
      rmSync(tempBase, { recursive: true, force: true })
    } catch {
      // ignore transient Windows file lock on temp dir cleanup
    }
  }
})

test('isHighSchoolGrade matches only high-school grades', () => {
  for (const g of ['高中', '高一', '高二', '高三', 'Grade 10', 'grade 11', 'Grade12', 'High School', 'high school', '10年级', '12']) {
    assert.equal(isHighSchoolGrade(g), true, g)
  }
  for (const g of [null, undefined, '初一', '初二', '初三', '小学五年级', 'Grade 9', 'Grade 8', '', '  ']) {
    assert.equal(isHighSchoolGrade(g as string | null | undefined), false, String(g))
  }
})

test('parseStudentReminders prefers JSON, falls back to legacy memo, tolerates bad JSON', () => {
  const fromJson = parseStudentReminders({
    reminders_json: JSON.stringify([{ id: 'a', text: '带讲义', done: true }, { text: '  ' }, { text: '查错题' }]),
    personal_memo: 'ignored'
  })
  assert.equal(fromJson.length, 2)
  assert.deepEqual(fromJson[0], { id: 'a', text: '带讲义', done: true })
  assert.equal(fromJson[1].done, false)

  const legacy = parseStudentReminders({ reminders_json: '{bad', personal_memo: '第一行\n\n 第二行 ' })
  assert.deepEqual(legacy.map((x) => x.text), ['第一行', '第二行'])
  assert.deepEqual(parseStudentReminders({ reminders_json: '', personal_memo: '' }), [])
})

test('quick notes ordering, cascade delete, and UiSettings persistence', () => {
  const tempBase = mkdtempSync(join(tmpdir(), 'tutordesk-test2-'))
  try {
    const info = ensureTutorDeskDirs(join(tempBase, 'TutorDesk'))
    const db = new TutorDatabase(info.dbPath, info.dataRootPath)
    const stu = db.createStudent({ name: '笔记生', grade: '高一', electives: '' }).student

    const n1 = db.createQuickNote({ student_id: stu.id, tag: '随想', content: '第一条' })
    const n2 = db.createQuickNote({ student_id: stu.id, tag: '家长反馈', content: '第二条' })
    const n3 = db.createQuickNote({ student_id: stu.id, tag: '学生状态', content: '第三条' })
    assert.deepEqual(db.listQuickNotes(stu.id).map((n) => n.id), [n3.id, n2.id, n1.id])
    db.deleteQuickNote(n2.id)
    assert.deepEqual(db.listQuickNotes(stu.id).map((n) => n.id), [n3.id, n1.id])

    db.deleteStudent(stu.id)
    assert.equal(db.listQuickNotes(stu.id).length, 0, 'quick notes must cascade on student delete')

    const defaults = db.getSettings()
    assert.equal(defaults.sidebarCollapsed, false)
    assert.equal(defaults.locale, 'zh')
    assert.equal(defaults.sidebarWidth, 208)
    assert.deepEqual(defaults.slotOrder, ['profile', 'teaching', 'finance', 'reminders'])

    db.updateSettings({ slotOrder: ['finance', 'profile', 'teaching', 'reminders'], locale: 'en', sidebarCollapsed: true, sidebarWidth: 999, uiScale: 5 })
    const got = db.getSettings()
    assert.deepEqual(got.slotOrder, ['finance', 'profile', 'teaching', 'reminders'])
    assert.equal(got.locale, 'en')
    assert.equal(got.sidebarCollapsed, true)
    assert.equal(got.sidebarWidth, 340)
    assert.equal(got.uiScale, 1.25)

    db.updateSettings({ slotOrder: ['finance', 'finance', 'bogus' as never] })
    assert.deepEqual(db.getSettings().slotOrder, ['finance', 'profile', 'teaching', 'reminders'])
    db.updateSettings({ sidebarWidth: 10 })
    assert.equal(db.getSettings().sidebarWidth, 170)
    db.close()
  } finally {
    try { rmSync(tempBase, { recursive: true, force: true }) } catch { /* ignore */ }
  }
})

test('migrates a legacy SQLite database and backfills unique sync metadata', () => {  const tempBase = mkdtempSync(join(tmpdir(), 'tutordesk-migrate-'))
  const dbPath = join(tempBase, 'legacy.db')
  try {
    const legacy = new DatabaseSync(dbPath)
    legacy.exec(`CREATE TABLE students (id INTEGER PRIMARY KEY, student_code TEXT UNIQUE, name TEXT, created_at TEXT, updated_at TEXT);
      INSERT INTO students (id, student_code, name, created_at, updated_at) VALUES (1, 'S001', 'Legacy', '2020-01-01', '');`)
    legacy.close()
    const db = new TutorDatabase(dbPath, tempBase)
    const migrated = db.listStudents()[0]
    assert.equal(migrated.name, 'Legacy')
    assert.match(migrated.sync_uuid ?? '', /^[0-9a-f-]{36}$/i)
    assert.equal(migrated.updated_at, '2020-01-01')
    assert.equal(migrated.deleted_at, null)
    db.close()
  } finally {
    try { rmSync(tempBase, { recursive: true, force: true }) } catch { /* ignore transient Windows file lock on temp dir cleanup */ }
  }
})

test('sync settings persist and snapshots omit API keys and sync credentials', () => {
  const tempBase = mkdtempSync(join(tmpdir(), 'tutordesk-snapshot-'))
  try {
    const info = ensureTutorDeskDirs(join(tempBase, 'TutorDesk'))
    const db = new TutorDatabase(info.dbPath, info.dataRootPath)
    db.saveSyncConfig({ syncMode: 'webdav', webdav: { url: 'https://example.invalid/dav', username: 'teacher', password: 'webdav-secret', remotePath: '/TutorDeskSync' }, supabase: { url: 'https://example.invalid', anonKey: 'supabase-secret', bucketName: 'tutor-files' } })
    const settings = db.getSettings()
    assert.equal(settings.syncMode, 'webdav')
    assert.match(settings.webdavConfig.encryptedPassword, /^(enc:v1:|plain:)/)
    assert.match(settings.supabaseConfig.anonKey, /^(enc:v1:|plain:)/)
    assert.deepEqual(db.getSyncCredentialsStatus(), { hasWebdavPassword: true, hasSupabaseKey: true })
    db.saveApiProfile({ name: 'test', base_url: 'https://api.example.invalid/v1', model_name: 'test', api_key: 'profile-secret' })
    const snapshot = db.exportSyncSnapshot()
    const encoded = JSON.stringify(snapshot)
    assert.equal('api_profiles' in snapshot, false)
    assert.equal(encoded.includes('webdav-secret'), false)
    assert.equal(encoded.includes('supabase-secret'), false)
    assert.equal(encoded.includes('profile-secret'), false)
    db.close()
  } finally {
    try { rmSync(tempBase, { recursive: true, force: true }) } catch { /* ignore transient Windows file lock on temp dir cleanup */ }
  }
})

test('soft deletion hides records and snapshot merge is idempotent', () => {
  const tempBase = mkdtempSync(join(tmpdir(), 'tutordesk-merge-'))
  try {
    const info = ensureTutorDeskDirs(join(tempBase, 'TutorDesk'))
    const db = new TutorDatabase(info.dbPath, info.dataRootPath)
    const student = db.createStudent({ name: 'Sync test', grade: 'Grade 10', electives: '' }).student
    const note = db.createQuickNote({ student_id: student.id, content: 'keep for merge' })
    const snapshot = db.exportSyncSnapshot()
    const merged = db.mergeSyncSnapshot(snapshot)
    assert.equal(merged.inserted, 0)
    assert.equal(db.mergeSyncSnapshot(snapshot).inserted, 0)
    db.deleteStudent(student.id)
    assert.equal(db.getStudent(student.id), null)
    assert.equal(db.listQuickNotes(student.id).length, 0)
    const deletedSnapshot = db.exportSyncSnapshot(true)
    assert.ok(deletedSnapshot.student_quick_notes.some((row) => row.id === note.id && row.deleted_at))
    db.close()
  } finally {
    try { rmSync(tempBase, { recursive: true, force: true }) } catch { /* ignore transient Windows file lock on temp dir cleanup */ }
  }
})

test('soft-deleted student codes stay reserved and never collide on recreate', () => {
  const tempBase = mkdtempSync(join(tmpdir(), 'tutordesk-code-'))
  try {
    const info = ensureTutorDeskDirs(join(tempBase, 'TutorDesk'))
    const db = new TutorDatabase(info.dbPath, info.dataRootPath)
    const seeded = db.listStudents()
    assert.ok(seeded.length > 0)
    const deletedCode = seeded[seeded.length - 1].student_code
    for (const student of seeded) db.deleteStudent(student.id)
    assert.equal(db.listStudents().length, 0)
    const fresh = db.createStudent({ name: 'Recreated student' }).student
    assert.notEqual(fresh.student_code, deletedCode)
    assert.match(fresh.sync_uuid ?? '', /^[0-9a-f-]{36}$/i)
    assert.equal(db.listStudents().length, 1)
    db.close()
  } finally {
    try { rmSync(tempBase, { recursive: true, force: true }) } catch { /* ignore transient Windows file lock on temp dir cleanup */ }
  }
})

test('local backup export is sanitized and merge-import is additive, idempotent and keeps tombstones hidden', () => {
  const tempBase = mkdtempSync(join(tmpdir(), 'tutordesk-backup-'))
  try {
    const source = ensureTutorDeskDirs(join(tempBase, 'Source'))
    const target = ensureTutorDeskDirs(join(tempBase, 'Target'))
    const sourceDb = new TutorDatabase(source.dbPath, source.dataRootPath)
    const targetDb = new TutorDatabase(target.dbPath, target.dataRootPath)
    try {
      sourceDb.saveApiProfile({ name: 'prod', base_url: 'https://api.example.invalid/v1', model_name: 'm', api_key: 'backup-api-secret' })
      sourceDb.saveSyncConfig({
        syncMode: 'webdav',
        webdav: { url: 'https://example.invalid/dav', username: 'teacher', password: 'backup-webdav-secret', remotePath: '/TutorDeskSync' },
        supabase: { url: 'https://example.invalid', anonKey: 'backup-supabase-secret', bucketName: 'tutor-files' }
      })
      const kept = sourceDb.createStudent({ name: '备份导入学生', grade: '高三', electives: '' }).student
      const removed = sourceDb.createStudent({ name: '备份已删除学生', grade: '高三', electives: '' }).student
      sourceDb.deleteStudent(removed.id)

      // Mirrors tb:exportLocalBackup: full snapshot including tombstones, written as JSON.
      const backupPath = join(tempBase, 'tutoring-buddy-backup.json')
      writeFileSync(backupPath, JSON.stringify(sourceDb.exportSyncSnapshot(true), null, 2), 'utf8')
      const raw = readFileSync(backupPath, 'utf8')
      for (const secret of ['backup-api-secret', 'backup-webdav-secret', 'backup-supabase-secret', 'api_profiles', 'encryptedPassword', 'anonKey']) {
        assert.equal(raw.includes(secret), false, `backup must not contain ${secret}`)
      }

      // Mirrors tb:importLocalBackup: validate, then merge (never replace) into the target database.
      const snapshot = JSON.parse(raw)
      assert.equal(snapshot.version, 1)
      assert.ok(Array.isArray(snapshot.students))
      const beforeCount = targetDb.listStudents().length
      const profilesBefore = targetDb.listApiProfiles().map((profile) => profile.id)
      const first = targetDb.mergeSyncSnapshot(snapshot)
      assert.ok(first.inserted > 0)
      const afterStudents = targetDb.listStudents()
      assert.ok(afterStudents.length > beforeCount, 'import adds rows without wiping existing ones')
      assert.ok(afterStudents.some((student) => student.sync_uuid === kept.sync_uuid))
      assert.ok(!afterStudents.some((student) => student.sync_uuid === removed.sync_uuid), 'tombstones stay hidden after import')
      assert.equal(new Set(afterStudents.map((student) => student.student_code)).size, afterStudents.length, 'student codes stay unique')

      const second = targetDb.mergeSyncSnapshot(snapshot)
      assert.equal(second.inserted, 0)
      assert.equal(second.updated, 0)
      assert.equal(targetDb.listStudents().length, afterStudents.length)
      assert.deepEqual(targetDb.listApiProfiles().map((profile) => profile.id), profilesBefore, 'API profiles are never imported from a backup')
      assert.ok(!JSON.stringify(targetDb.listApiProfiles()).includes('backup-api-secret'))
      assert.equal(targetDb.getSettings().syncMode, 'none', 'sync settings are never imported from a backup')
    } finally {
      sourceDb.close()
      targetDb.close()
    }
  } finally {
    try { rmSync(tempBase, { recursive: true, force: true }) } catch { /* ignore transient Windows file lock on temp dir cleanup */ }
  }
})

test('buddy customization settings persist and clamp invalid bounds cleanly', () => {
  const tempBase = mkdtempSync(join(tmpdir(), 'tutordesk-buddy-settings-'))
  try {
    const info = ensureTutorDeskDirs(join(tempBase, 'TutorDesk'))
    const db = new TutorDatabase(info.dbPath, info.dataRootPath)
    try {
      const defaults = db.getSettings()
      assert.equal(defaults.buddySize, 84)
      assert.equal(defaults.buddyAppearance, 'cutout')
      assert.equal(defaults.buddyMotion, 'lively')
      assert.equal(defaults.buddyChattiness, 'balanced')
      assert.equal(defaults.buddyAccessory, 'none')
      assert.equal(defaults.buddyFreePos, null)

      const saved = db.updateSettings({
        buddySize: 999,
        buddyOpacity: 0.1,
        buddyAppearance: 'badge',
        buddyMotion: 'gentle',
        buddyChattiness: 'chatty',
        buddyAccessory: 'grad_cap',
        buddyPositionLocked: true,
        buddyPeekEnabled: false,
        buddyStrollEnabled: true,
        buddySoundEnabled: false,
        buddyDoubleClickAction: 'pomodoro',
        buddyNicknames: { turtle: '  慢悠悠博士  ', piggy: '小元气' },
        buddyFreePos: { xRatio: 1.5, yRatio: -0.2 },
        buddyBondXp: 120,
        buddyPetCount: 15
      })
      assert.equal(saved.buddySize, 152)
      assert.equal(saved.buddyOpacity, 0.45)
      assert.equal(saved.buddyAppearance, 'badge')
      assert.equal(saved.buddyAccessory, 'grad_cap')
      assert.deepEqual(saved.buddyNicknames, { turtle: '慢悠悠博士', piggy: '小元气' })
      assert.deepEqual(saved.buddyFreePos, { xRatio: 1, yRatio: 0 })
      assert.equal(saved.buddyBondXp, 120)
      assert.equal(saved.buddyPetCount, 15)

      const reloaded = db.getSettings()
      assert.equal(reloaded.buddySize, 152)
      assert.equal(reloaded.buddyDoubleClickAction, 'pomodoro')
      assert.equal(reloaded.buddyPositionLocked, true)

      // Launch splash style defaults to ceremonial 'folio', persists all 5 valid modes, and rejects invalid values
      assert.equal(defaults.splashStyle, 'folio')
      for (const style of ['tiles', 'buddy', 'aperture', 'off', 'folio'] as const) {
        assert.equal(db.updateSettings({ splashStyle: style }).splashStyle, style)
        assert.equal(db.getSettings().splashStyle, style)
      }
      assert.equal(db.updateSettings({ splashStyle: 'invalid' as never }).splashStyle, 'folio')
    } finally {
      db.close()
    }
  } finally {
    try { rmSync(tempBase, { recursive: true, force: true }) } catch { /* ignore transient Windows file lock on temp dir cleanup */ }
  }
})
