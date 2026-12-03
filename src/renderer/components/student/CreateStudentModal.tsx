import React, { useEffect, useState } from 'react'
import type { Student } from '@shared/types'
import { useTutor } from '../../state/TutorContext'

const EMPTY = {
  name: '',
  age: '',
  gender: '男',
  grade: '',
  electives: '',
  subject: '',
  hourly_rate: '200',
  parent_contact: '',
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
  const { refreshAll, showToast } = useTutor()
  const [form, setForm] = useState(EMPTY)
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
        address: editingStudent.address || '',
        commute_route: editingStudent.commute_route || ''
      })
    } else {
      setForm(EMPTY)
    }
  }, [open, editingStudent])

  if (!open) return null

  const isEdit = Boolean(editingStudent)
  const set = (key: keyof typeof EMPTY, value: string): void => setForm((f) => ({ ...f, [key]: value }))

  const submit = async (): Promise<void> => {
    if (!form.name.trim()) {
      showToast('请填写学生姓名')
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
        electives: form.electives.trim(),
        subject: form.subject.trim(),
        hourly_rate: Number.isNaN(rate) ? 0 : rate,
        parent_contact: form.parent_contact.trim(),
        address: form.address.trim(),
        commute_route: form.commute_route.trim()
      }
      if (editingStudent) {
        await window.tutorApi.updateStudent(editingStudent.id, payload)
        await refreshAll()
        showToast(`已更新学生档案：${payload.name}`)
      } else {
        await window.tutorApi.createStudent(payload)
        await refreshAll()
        showToast(`已新建学生档案：${payload.name}`)
      }
      setForm(EMPTY)
      onClose()
    } catch (err) {
      showToast(`${isEdit ? '更新' : '新建'}失败：${err instanceof Error ? err.message : String(err)}`)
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
            {isEdit ? `编辑学生档案（${editingStudent?.student_code}）` : '新建学生档案'}
          </h3>
          <button
            type="button"
            className="text-sm"
            style={{ color: 'var(--text-secondary)' }}
            aria-label="关闭"
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cs-name" className={label} style={{ color: 'var(--text-secondary)' }}>
                姓名 *
              </label>
              <input id="cs-name" className="input-dark" autoComplete="off" value={form.name} onChange={(e) => set('name', e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cs-age" className={label} style={{ color: 'var(--text-secondary)' }}>
                  年龄
                </label>
                <input id="cs-age" type="number" inputMode="numeric" className="input-dark" value={form.age} onChange={(e) => set('age', e.target.value)} />
              </div>
              <div>
                <label htmlFor="cs-gender" className={label} style={{ color: 'var(--text-secondary)' }}>
                  性别
                </label>
                <select id="cs-gender" className="input-dark" value={form.gender} onChange={(e) => set('gender', e.target.value)}>
                  <option value="男">男</option>
                  <option value="女">女</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="cs-grade" className={label} style={{ color: 'var(--text-secondary)' }}>
                年级
              </label>
              <input id="cs-grade" className="input-dark" placeholder="例如：高二" value={form.grade} onChange={(e) => set('grade', e.target.value)} />
            </div>
            <div>
              <label htmlFor="cs-electives" className={label} style={{ color: 'var(--text-secondary)' }}>
                选课
              </label>
              <input id="cs-electives" className="input-dark" placeholder="例如：物化生" value={form.electives} onChange={(e) => set('electives', e.target.value)} />
            </div>
            <div>
              <label htmlFor="cs-subject" className={label} style={{ color: 'var(--text-secondary)' }}>
                辅导科目
              </label>
              <input id="cs-subject" className="input-dark" placeholder="例如：数学" value={form.subject} onChange={(e) => set('subject', e.target.value)} />
            </div>
            <div>
              <label htmlFor="cs-rate" className={label} style={{ color: 'var(--text-secondary)' }}>
                课时单价（元/h）
              </label>
              <input id="cs-rate" type="number" inputMode="decimal" className="input-dark" value={form.hourly_rate} onChange={(e) => set('hourly_rate', e.target.value)} />
            </div>
          </div>
          <div>
            <label htmlFor="cs-contact" className={label} style={{ color: 'var(--text-secondary)' }}>
              家长联系方式
            </label>
            <input id="cs-contact" className="input-dark" autoComplete="off" value={form.parent_contact} onChange={(e) => set('parent_contact', e.target.value)} />
          </div>
          <div>
            <label htmlFor="cs-address" className={label} style={{ color: 'var(--text-secondary)' }}>
              授课地址
            </label>
            <input id="cs-address" className="input-dark" autoComplete="off" value={form.address} onChange={(e) => set('address', e.target.value)} />
          </div>
          <div>
            <label htmlFor="cs-route" className={label} style={{ color: 'var(--text-secondary)' }}>
              路线与大概耗时
            </label>
            <input id="cs-route" className="input-dark" placeholder="例如：地铁14号线 · 约35分钟" value={form.commute_route} onChange={(e) => set('commute_route', e.target.value)} />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn-primary" disabled={saving} onClick={() => void submit()}>
            {saving ? (isEdit ? '保存中...' : '创建中...') : isEdit ? '保存修改' : '创建学生'}
          </button>
        </div>
      </div>
    </div>
  )
}
