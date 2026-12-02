import React, { useEffect, useState } from 'react'
import { useTutor } from '../../state/TutorContext'
import { ChevronIcon } from '../common/Icons'

interface BasicForm {
  age: string
  gender: string
  grade: string
  electives: string
  subject: string
  hourly_rate: string
  parent_contact: string
  address: string
  commute_route: string
}

export function BasicInfoPanel(): React.ReactElement | null {
  const { activeStudentBundle, openPanels, togglePanel, refreshActiveStudent, showToast } = useTutor()
  const student = activeStudentBundle?.student ?? null
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<BasicForm | null>(null)

  // Leave edit mode when switching students
  useEffect(() => {
    setEditing(false)
  }, [student?.id])

  if (!student) return null

  const startEdit = (): void => {
    setForm({
      age: student.age == null ? '' : String(student.age),
      gender: student.gender,
      grade: student.grade,
      electives: student.electives,
      subject: student.subject,
      hourly_rate: String(student.hourly_rate),
      parent_contact: student.parent_contact,
      address: student.address,
      commute_route: student.commute_route
    })
    setEditing(true)
    if (!openPanels.basic) togglePanel('basic')
  }

  const save = async (): Promise<void> => {
    if (!form) return
    setSaving(true)
    try {
      const age = parseInt(form.age, 10)
      const rate = parseFloat(form.hourly_rate)
      await window.tutorApi.updateStudent(student.id, {
        age: Number.isNaN(age) ? null : age,
        gender: form.gender.trim(),
        grade: form.grade.trim(),
        electives: form.electives.trim(),
        subject: form.subject.trim(),
        hourly_rate: Number.isNaN(rate) ? student.hourly_rate : rate,
        parent_contact: form.parent_contact.trim(),
        address: form.address.trim(),
        commute_route: form.commute_route.trim()
      })
      await refreshActiveStudent()
      setEditing(false)
      showToast('学生基本信息已保存')
    } catch (err) {
      showToast(`保存失败：${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setSaving(false)
    }
  }

  const setField = (key: keyof BasicForm, value: string): void =>
    setForm((f) => (f ? { ...f, [key]: value } : f))

  const muted = { color: 'var(--text-muted)' }
  const isOpen = openPanels.basic

  const field = (key: keyof BasicForm, label: string, type = 'text'): React.ReactElement => (
    <div className="card-inner px-3 py-2 text-xs">
      <label htmlFor={`bi-${key}`} className="block mb-1" style={muted}>
        {label}
      </label>
      <input
        id={`bi-${key}`}
        type={type}
        className="input-dark text-xs"
        value={form ? form[key] : ''}
        onChange={(e) => setField(key, e.target.value)}
      />
    </div>
  )

  return (
    <section
      className={`card-surface accordion-item ${isOpen ? 'open' : ''}`}
      style={{ borderLeft: '3px solid var(--sec-basic)' }}
    >
      <div
        className="accordion-header"
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={() => togglePanel('basic')}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            togglePanel('basic')
          }
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span aria-hidden="true">🪪</span>
          <span className="font-medium text-sm">学生基本信息</span>
          <span className="pill pill-neutral hidden sm:inline-flex">
            {student.age ?? '--'}岁 · {student.gender} · {student.electives}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {student.commute_route ? (
            <span className="pill pill-info hidden md:inline-flex">🚇 {student.commute_route}</span>
          ) : null}
          <button
            type="button"
            className="btn-ghost py-1 px-2.5 text-xs"
            disabled={saving}
            onClick={(e) => {
              e.stopPropagation()
              if (editing) void save()
              else startEdit()
            }}
          >
            {editing ? (saving ? '保存中...' : '保存') : '✎ 编辑信息'}
          </button>
          {editing ? (
            <button
              type="button"
              className="btn-ghost py-1 px-2.5 text-xs"
              onClick={(e) => {
                e.stopPropagation()
                setEditing(false)
              }}
            >
              取消
            </button>
          ) : null}
          <ChevronIcon />
        </div>
      </div>
      <div className="accordion-body pt-3.5 space-y-2.5">
        {editing && form ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {field('age', '年龄', 'number')}
              {field('gender', '性别')}
              {field('grade', '年级')}
              {field('electives', '选课')}
              {field('subject', '辅导科目')}
              {field('hourly_rate', '课时单价（元/h）', 'number')}
              {field('parent_contact', '家长联系')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {field('address', '授课地址')}
              {field('commute_route', '路线与耗时')}
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="card-inner px-3 py-2 text-xs">
                <span style={muted}>年龄与性别：</span>
                <span className="font-medium">
                  {student.age ?? '--'}岁 · {student.gender}
                </span>
              </div>
              <div className="card-inner px-3 py-2 text-xs">
                <span style={muted}>年级与选课：</span>
                <span className="font-medium">
                  {student.grade} · {student.electives}
                </span>
              </div>
              <div className="card-inner px-3 py-2 text-xs">
                <span style={muted}>辅导科目：</span>
                <span className="font-medium">
                  {student.subject}
                  {student.hourly_rate ? `（${student.hourly_rate} 元/h）` : ''}
                </span>
              </div>
              <div className="card-inner px-3 py-2 text-xs">
                <span style={muted}>家长联系：</span>
                <span className="font-medium">{student.parent_contact}</span>
              </div>
            </div>
            <div className="card-inner px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span style={muted}>授课地址：</span>
                <span className="font-medium">{student.address}</span>
              </div>
              {student.commute_route ? <span className="pill pill-info">🚇 {student.commute_route}</span> : null}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
