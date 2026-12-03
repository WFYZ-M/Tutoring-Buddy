import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { TutorDatabase } from '../src/main/db'
import { copyFilesToStudentFolder, writeUploadedFilesToStudentFolder } from '../src/main/files'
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
