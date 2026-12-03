import React, { useEffect, useState } from 'react'
import type { Student, TeachingMode } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { isHighSchoolGrade } from '../../utils/format'

interface StudentFormState {
  name: string
  age: string
  gender: string
  grade: string
  electives: string
  subject: string
  hourly_rate: string
  parent_contact: string
  teaching_mode: TeachingMode
  online_platform: string
  address: string
  commute_route: string
}

const EMPTY: StudentFormState = {
  name: '',
  age: '',
  gender: '男',
  grade: '',
  electives: '',
  subject: '',
  hourly_rate: '200',
  parent_contact: '',
  teaching_mode: 'offline',
  online_platform: '',
  address: '',
  commute_route: ''
}

export function CreateStudentModal({
  open,
  onClose,
  editingStudent = null
}: {
  open: boolean
  onClose: () => void
  editingStudent?: Student | null
}): React.ReactElement | null {
  const { t, refreshAll, showToast } = useTutor()
  const [form, setForm] = useState<StudentFormState>(EMPTY)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    if (editingStudent) {
      setForm({
        name: editingStudent.name || '',
        age: editingStudent.age != null ? String(editingStudent.age) : '',
        gender: editingStudent.gender || '男',
        grade: editingStudent.grade || '',
        electives: editingStudent.electives || '',
        subject: editingStudent.subject || '',
        hourly_rate: String(editingStudent.hourly_rate ?? 200),
        parent_contact: editingStudent.parent_contact || '',
        teaching_mode: editingStudent.teaching_mode === 'online' ? 'online' : 'offline',
        online_platform: editingStudent.online_platform || '',
        address: editingStudent.address || '',
        commute_route: editingStudent.commute_route || ''
      })
    } else {
      setForm(EMPTY)
    }
  }, [open, editingStudent])

  if (!open) return null

  const isEdit = Boolean(editingStudent)
  const showElectives = isHighSchoolGrade(form.grade)
  const set = <K extends keyof StudentFormState>(key: K, value: StudentFormState[K]): void =>
    setForm((f) => ({ ...f, [key]: value }))

  const submit = async (): Promise<void> => {
    if (!form.name.trim()) {
      showToast(t('请填写学生姓名', 'Please enter student name'))
      return
    }
    setSaving(true)
    try {
      const age = parseInt(form.age, 10)
      const rate = parseFloat(form.hourly_rate)
      const payload = {
        name: form.name.trim(),
        age: Number.isNaN(age) ? null : age,
        gender: form.gender,
        grade: form.grade.trim(),
        electives: showElectives ? form.electives.trim() : '',
        subject: form.subject.trim(),
        hourly_rate: Number.isNaN(rate) ? 0 : rate,
        parent_contact: form.parent_contact.trim(),
        teaching_mode: form.teaching_mode,
        online_platform: form.teaching_mode === 'online' ? form.online_platform.trim() : '',
        address: form.teaching_mode === 'offline' ? form.address.trim() : '',
        commute_route: form.teaching_mode === 'offline' ? form.commute_route.trim() : ''
      }
      if (editingStudent) {
        await window.tutorApi.updateStudent(editingStudent.id, payload)
        await refreshAll()
        showToast(t(`已更新学生档案：${payload.name}`, `Updated student: ${payload.name}`))
      } else {
        await window.tutorApi.createStudent(payload)
        await refreshAll()
        showToast(t(`已新建学生档案：${payload.name}`, `Created student: ${payload.name}`))
      }
      setForm(EMPTY)
      onClose()
    } catch (err) {
      showToast(
        `${isEdit ? t('更新失败', 'Update failed') : t('新建失败', 'Create failed')}: ${
          err instanceof Error ? err.message : String(err)
        }`
      )
    } finally {
      setSaving(false)
    }
  }

  const label = 'block text-xs mb-1'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'color-mix(in srgb, var(--text-primary) 55%, transparent)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="createStudentTitle"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="card-surface w-full max-w-lg p-5 space-y-4 max-h-full overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 id="createStudentTitle" className="font-semibold text-base">
            {isEdit
              ? t(`编辑学生档案（${editingStudent?.student_code}）`, `Edit Student (${editingStudent?.student_code})`)
              : t('新建学生档案', 'New Student Profile')}
          </h3>
          <button
            type="button"
            className="text-sm"
            style={{ color: 'var(--text-secondary)' }}
            aria-label={t('关闭', 'Close')}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cs-name" className={label} style={{ color: 'var(--text-secondary)' }}>
                {t('姓名 *', 'Name *')}
              </label>
              <input
                id="cs-name"
                className="input-dark"
                autoComplete="off"
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cs-age" className={label} style={{ color: 'var(--text-secondary)' }}>
                  {t('年龄', 'Age')}
                </label>
                <input
                  id="cs-age"
                  type="number"
                  inputMode="numeric"
                  className="input-dark"
                  value={form.age}
                  onChange={(e) => set('age', e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="cs-gender" className={label} style={{ color: 'var(--text-secondary)' }}>
                  {t('性别', 'Gender')}
                </label>
                <select
                  id="cs-gender"
                  className="input-dark"
                  value={form.gender}
                  onChange={(e) => set('gender', e.target.value)}
                >
                  <option value="男">{t('男', 'Male')}</option>
                  <option value="女">{t('女', 'Female')}</option>
                </select>
              </div>
            </div>

            <div className={showElectives ? '' : 'col-span-2'}>
              <label htmlFor="cs-grade" className={label} style={{ color: 'var(--text-secondary)' }}>
                {t('年级', 'Grade')}
              </label>
              <input
                id="cs-grade"
                className="input-dark"
                placeholder={t('例如：初三 / 高二（输入高中年级后可填选课）', 'e.g. Grade 9 / 高二')}
                value={form.grade}
                onChange={(e) => set('grade', e.target.value)}
              />
            </div>

            {showElectives && (
              <div>
                <label htmlFor="cs-electives" className={label} style={{ color: 'var(--text-secondary)' }}>
                  {t('选课', 'Electives')}
                </label>
                <input
                  id="cs-electives"
                  className="input-dark"
                  placeholder={t('例如：物化生', 'e.g. Physics / Chem / Bio')}
                  value={form.electives}
                  onChange={(e) => set('electives', e.target.value)}
                />
              </div>
            )}

            <div>
              <label htmlFor="cs-subject" className={label} style={{ color: 'var(--text-secondary)' }}>
                {t('辅导科目', 'Subject')}
              </label>
              <input
                id="cs-subject"
                className="input-dark"
                placeholder={t('例如：数学', 'e.g. Math')}
                value={form.subject}
                onChange={(e) => set('subject', e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="cs-rate" className={label} style={{ color: 'var(--text-secondary)' }}>
                {t('课时单价（元/h）', 'Hourly Rate (¥/h)')}
              </label>
              <input
                id="cs-rate"
                type="number"
                inputMode="decimal"
                className="input-dark"
                value={form.hourly_rate}
                onChange={(e) => set('hourly_rate', e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="cs-contact" className={label} style={{ color: 'var(--text-secondary)' }}>
              {t('家长联系方式', 'Parent Contact')}
            </label>
            <input
              id="cs-contact"
              className="input-dark"
              autoComplete="off"
              value={form.parent_contact}
              onChange={(e) => set('parent_contact', e.target.value)}
            />
          </div>

          {/* 授课模式：线下 / 线上 */}
          <div>
            <span className={label} style={{ color: 'var(--text-secondary)' }}>
              {t('授课模式', 'Teaching Mode')}
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                className={form.teaching_mode === 'offline' ? 'btn-primary py-2 text-xs' : 'btn-ghost py-2 text-xs'}
                onClick={() => set('teaching_mode', 'offline')}
              >
                🚇 {t('线下授课', 'Offline (In-Person)')}
              </button>
              <button
                type="button"
                className={form.teaching_mode === 'online' ? 'btn-primary py-2 text-xs' : 'btn-ghost py-2 text-xs'}
                onClick={() => set('teaching_mode', 'online')}
              >
                💻 {t('线上授课', 'Online')}
              </button>
            </div>
          </div>

          {form.teaching_mode === 'offline' ? (
            <>
              <div>
                <label htmlFor="cs-address" className={label} style={{ color: 'var(--text-secondary)' }}>
                  {t('授课地址', 'Address')}
                </label>
                <input
                  id="cs-address"
                  className="input-dark"
                  autoComplete="off"
                  placeholder={t('例如：朝阳区望京西园三区 12号楼', 'Student address')}
                  value={form.address}
                  onChange={(e) => set('address', e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="cs-route" className={label} style={{ color: 'var(--text-secondary)' }}>
                  {t('路线与大概耗时', 'Commute Route & Time')}
                </label>
                <input
                  id="cs-route"
                  className="input-dark"
                  placeholder={t('例如：地铁14号线 · 约35分钟', 'e.g. Line 14 · ~35 min')}
                  value={form.commute_route}
                  onChange={(e) => set('commute_route', e.target.value)}
                />
              </div>
            </>
          ) : (
            <div>
              <label htmlFor="cs-platform" className={label} style={{ color: 'var(--text-secondary)' }}>
                {t('授课软件', 'Online Platform')}
              </label>
              <input
                id="cs-platform"
                className="input-dark"
                placeholder={t('例如：腾讯会议 / ClassIn / 飞书 / Zoom', 'e.g. Tencent Meeting / ClassIn / Zoom')}
                value={form.online_platform}
                onChange={(e) => set('online_platform', e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            {t('取消', 'Cancel')}
          </button>
          <button type="button" className="btn-primary" disabled={saving} onClick={() => void submit()}>
            {saving
              ? isEdit
                ? t('保存中...', 'Saving...')
                : t('创建中...', 'Creating...')
              : isEdit
                ? t('保存修改', 'Save Changes')
                : t('创建学生', 'Create Student')}
          </button>
        </div>
      </div>
    </div>
  )
}
