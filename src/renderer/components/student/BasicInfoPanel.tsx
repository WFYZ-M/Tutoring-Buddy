import React, { useEffect, useState } from 'react'
import type { TeachingMode } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { isHighSchoolGrade } from '../../utils/format'
import { EditIcon, LaptopIcon, MapPinIcon, UserIcon } from '../common/Icons'

interface BasicForm {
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

export function BasicInfoPanel(): React.ReactElement | null {
  const { t, activeStudentBundle, refreshActiveStudent, showToast, emitBuddyEvent } = useTutor()
  const student = activeStudentBundle?.student ?? null
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<BasicForm | null>(null)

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
      teaching_mode: student.teaching_mode === 'online' ? 'online' : 'offline',
      online_platform: student.online_platform || '',
      address: student.address || '',
      commute_route: student.commute_route || ''
    })
    setEditing(true)
  }

  const save = async (): Promise<void> => {
    if (!form) return
    setSaving(true)
    try {
      const age = parseInt(form.age, 10)
      const rate = parseFloat(form.hourly_rate)
      const showElec = isHighSchoolGrade(form.grade)
      const commuteChanged =
        form.teaching_mode === 'offline' &&
        (form.address.trim() !== (student.address || '') ||
          form.commute_route.trim() !== (student.commute_route || ''))
      await window.tutorApi.updateStudent(student.id, {
        age: Number.isNaN(age) ? null : age,
        gender: form.gender.trim(),
        grade: form.grade.trim(),
        electives: showElec ? form.electives.trim() : '',
        subject: form.subject.trim(),
        hourly_rate: Number.isNaN(rate) ? student.hourly_rate : rate,
        parent_contact: form.parent_contact.trim(),
        teaching_mode: form.teaching_mode,
        online_platform: form.teaching_mode === 'online' ? form.online_platform.trim() : '',
        address: form.teaching_mode === 'offline' ? form.address.trim() : '',
        commute_route: form.teaching_mode === 'offline' ? form.commute_route.trim() : ''
      })
      await refreshActiveStudent()
      setEditing(false)
      emitBuddyEvent({ type: commuteChanged ? 'commute' : 'standing' })
      showToast(t('学生基本信息已保存', 'Basic info saved'))
    } catch (err) {
      showToast(`${t('保存失败', 'Save failed')}: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setSaving(false)
    }
  }

  const setField = <K extends keyof BasicForm>(key: K, value: BasicForm[K]): void =>
    setForm((f) => (f ? { ...f, [key]: value } : f))

  const muted = { color: 'var(--text-muted)' }
  const isOnline = student.teaching_mode === 'online'
  const showDisplayElectives = isHighSchoolGrade(student.grade) && Boolean(student.electives?.trim())

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--sec-basic)' }}>
          <UserIcon size={15} />
          <span>{t('基础档案', 'Basic Info')}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="btn-ghost py-1 px-2.5 text-xs inline-flex items-center gap-1"
            disabled={saving}
            onClick={() => (editing ? void save() : startEdit())}
          >
            <EditIcon size={13} />
            {editing
              ? saving
                ? t('保存中...', 'Saving...')
                : t('保存', 'Save')
              : t('编辑信息', 'Edit')}
          </button>
          {editing && (
            <button type="button" className="btn-ghost py-1 px-2 text-xs" onClick={() => setEditing(false)}>
              {t('取消', 'Cancel')}
            </button>
          )}
        </div>
      </div>

      {editing && form ? (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="card-inner px-3 py-2 text-xs">
              <label className="block mb-1" style={muted}>{t('年龄', 'Age')}</label>
              <input type="number" className="input-dark text-xs tabular-nums" value={form.age} onChange={(e) => setField('age', e.target.value)} />
            </div>
            <div className="card-inner px-3 py-2 text-xs">
              <label className="block mb-1" style={muted}>{t('性别', 'Gender')}</label>
              <select className="input-dark text-xs" value={form.gender} onChange={(e) => setField('gender', e.target.value)}>
                <option value="男">{t('男', 'Male')}</option>
                <option value="女">{t('女', 'Female')}</option>
              </select>
            </div>
            <div className="card-inner px-3 py-2 text-xs">
              <label className="block mb-1" style={muted}>{t('年级', 'Grade')}</label>
              <input className="input-dark text-xs" value={form.grade} onChange={(e) => setField('grade', e.target.value)} />
            </div>
            {isHighSchoolGrade(form.grade) && (
              <div className="card-inner px-3 py-2 text-xs">
                <label className="block mb-1" style={muted}>{t('选课', 'Electives')}</label>
                <input className="input-dark text-xs" value={form.electives} onChange={(e) => setField('electives', e.target.value)} />
              </div>
            )}
            <div className="card-inner px-3 py-2 text-xs">
              <label className="block mb-1" style={muted}>{t('辅导科目', 'Subject')}</label>
              <input className="input-dark text-xs" value={form.subject} onChange={(e) => setField('subject', e.target.value)} />
            </div>
            <div className="card-inner px-3 py-2 text-xs">
              <label className="block mb-1" style={muted}>{t('课时单价（元/h）', 'Rate (¥/h)')}</label>
              <input type="number" className="input-dark text-xs tabular-nums" value={form.hourly_rate} onChange={(e) => setField('hourly_rate', e.target.value)} />
            </div>
            <div className="card-inner px-3 py-2 text-xs col-span-2 sm:col-span-3">
              <label className="block mb-1" style={muted}>{t('家长联系', 'Parent Contact')}</label>
              <input className="input-dark text-xs" value={form.parent_contact} onChange={(e) => setField('parent_contact', e.target.value)} />
            </div>
          </div>

          <div className="card-inner px-3 py-2.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span style={muted}>{t('授课模式', 'Teaching Mode')}</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className={form.teaching_mode === 'offline' ? 'btn-primary py-1 px-2.5 text-xs inline-flex items-center gap-1' : 'btn-ghost py-1 px-2.5 text-xs inline-flex items-center gap-1'}
                  onClick={() => setField('teaching_mode', 'offline')}
                >
                  <MapPinIcon size={12} />
                  {t('线下', 'Offline')}
                </button>
                <button
                  type="button"
                  className={form.teaching_mode === 'online' ? 'btn-primary py-1 px-2.5 text-xs inline-flex items-center gap-1' : 'btn-ghost py-1 px-2.5 text-xs inline-flex items-center gap-1'}
                  onClick={() => setField('teaching_mode', 'online')}
                >
                  <LaptopIcon size={12} />
                  {t('线上', 'Online')}
                </button>
              </div>
            </div>
            {form.teaching_mode === 'offline' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block mb-1" style={muted}>{t('授课地址', 'Address')}</label>
                  <input className="input-dark text-xs" value={form.address} onChange={(e) => setField('address', e.target.value)} />
                </div>
                <div>
                  <label className="block mb-1" style={muted}>{t('路线与大概耗时', 'Route & Time')}</label>
                  <input className="input-dark text-xs" value={form.commute_route} onChange={(e) => setField('commute_route', e.target.value)} />
                </div>
              </div>
            ) : (
              <div>
                <label className="block mb-1" style={muted}>{t('授课软件', 'Online Platform')}</label>
                <input
                  className="input-dark text-xs"
                  placeholder={t('例如：腾讯会议 / ClassIn / Zoom', 'e.g. Tencent Meeting / ClassIn / Zoom')}
                  value={form.online_platform}
                  onChange={(e) => setField('online_platform', e.target.value)}
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="card-inner px-3 py-2 text-xs">
              <span style={muted}>{t('年龄与性别：', 'Age & Gender: ')}</span>
              <span className="font-medium tabular-nums">
                {student.age ?? '--'}
                {t('岁', 'y')} · {student.gender === '女' ? t('女', 'Female') : t('男', 'Male')}
              </span>
            </div>
            <div className="card-inner px-3 py-2 text-xs">
              <span style={muted}>
                {showDisplayElectives ? t('年级与选课：', 'Grade & Electives: ') : t('年级：', 'Grade: ')}
              </span>
              <span className="font-medium">
                {student.grade || '--'}
                {showDisplayElectives ? ` · ${student.electives}` : ''}
              </span>
            </div>
            <div className="card-inner px-3 py-2 text-xs">
              <span style={muted}>{t('辅导科目：', 'Subject: ')}</span>
              <span className="font-medium">
                {student.subject}
                {student.hourly_rate ? <span className="tabular-nums">{`（¥${student.hourly_rate}/h）`}</span> : ''}
              </span>
            </div>
            <div className="card-inner px-3 py-2 text-xs">
              <span style={muted}>{t('家长联系：', 'Parent: ')}</span>
              <span className="font-medium">{student.parent_contact || '--'}</span>
            </div>
          </div>

          <div className="card-inner px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            {isOnline ? (
              <>
                <div>
                  <span style={muted}>{t('授课模式：', 'Mode: ')}</span>
                  <span className="font-medium">{t('线上授课', 'Online')}</span>
                </div>
                <span className="pill pill-info inline-flex items-center gap-1">
                  <LaptopIcon size={12} />
                  {student.online_platform || t('未填写授课软件', 'Platform not set')}
                </span>
              </>
            ) : (
              <>
                <div>
                  <span style={muted}>{t('授课地址：', 'Address: ')}</span>
                  <span className="font-medium">{student.address || t('未填写', 'Not set')}</span>
                </div>
                {student.commute_route ? (
                  <span className="pill pill-info inline-flex items-center gap-1">
                    <MapPinIcon size={12} />
                    {student.commute_route}
                  </span>
                ) : null}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
