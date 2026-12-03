import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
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
