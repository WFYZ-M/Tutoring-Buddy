import React, { useCallback, useEffect, useMemo, useState } from 'react'
import type { LessonStatus, LessonWithStudent } from '@shared/types'
import { useTutor } from '../../state/TutorContext'

const STATUS_LABEL: Record<LessonStatus, string> = {
  scheduled: '待上课',
  completed: '已完成',
  canceled: '已取消'
}
const STATUS_PILL: Record<LessonStatus, string> = {
  scheduled: 'pill-info',
  completed: 'pill-positive',
  canceled: 'pill-neutral'
}

export function ScheduleView(): React.ReactElement {
  const { t, students, selectStudent, refreshActiveStudent, showToast } = useTutor()
  const [lessons, setLessons] = useState<LessonWithStudent[]>([])
  const [loading, setLoading] = useState(true)
  const [studentFilter, setStudentFilter] = useState<number | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<LessonStatus | 'all'>('all')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    student_id: '',
    lesson_datetime: '',
    duration_hours: '2',
    chapter: '',
    fee: ''
  })

  const load = useCallback(async () => {
    try {
      setLessons(await window.tutorApi.listAllLessons())
    } catch (err) {
      showToast(`加载失败：${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = useMemo(
    () =>
      lessons
        .filter((l) => (studentFilter === 'all' ? true : l.student_id === studentFilter))
        .filter((l) => (statusFilter === 'all' ? true : l.status === statusFilter))
        .sort((a, b) => b.lesson_datetime.localeCompare(a.lesson_datetime)),
    [lessons, studentFilter, statusFilter]
  )
  const sumHours = (s: LessonStatus): number =>
    lessons
      .filter((l) => l.status === s && (studentFilter === 'all' || l.student_id === studentFilter))
      .reduce((acc, l) => acc + l.duration_hours, 0)

  const run = async (fn: () => Promise<unknown>, ok: string): Promise<boolean> => {
    try {
      await fn()
      showToast(ok)
      await load()
      await refreshActiveStudent()
      return true
    } catch (err) {
      showToast(`操作失败：${err instanceof Error ? err.message : String(err)}`)
      return false
    }
  }

  const submit = async (): Promise<void> => {
    const sid = Number(form.student_id)
    const hours = Number(form.duration_hours)
    if (!sid || !form.lesson_datetime || !(hours > 0)) {
      showToast('请选择学生、上课时间并填写有效课时')
      return
    }
    const fee = form.fee.trim() ? Number(form.fee) : undefined
    if (fee !== undefined && !(fee >= 0)) {
      showToast('课时费需为非负数字')
      return
    }
    const ok = await run(
      () =>
        window.tutorApi.createLesson({
          student_id: sid,
          lesson_datetime: form.lesson_datetime,
          duration_hours: hours,
          chapter: form.chapter.trim(),
          feeAmount: fee
        }),
      '排课已创建'
    )
    if (ok) setForm((f) => ({ ...f, chapter: '', fee: '' }))
  }

  const remove = (l: LessonWithStudent): void => {
    if (!window.confirm(`确认删除 ${l.student_name} 的这节课？`)) return
    void run(() => window.tutorApi.deleteLesson(l.id), '已删除')
  }

  const labelStyle = { color: 'var(--text-muted)' }

  const statusText = (s: LessonStatus): string =>
    s === 'scheduled'
      ? t('待上课', 'Scheduled')
      : s === 'completed'
        ? t('已完成', 'Completed')
        : t('已取消', 'Canceled')

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-semibold">{t('排课与课消', 'Schedule & Hours')}</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          {t('跨学生统一排课与课时扣减管理', 'Unified cross-student scheduling and hour tracking')}
        </p>
      </div>

      <div className="card-surface p-4 flex items-center gap-3 flex-wrap">
        <select
          className="input-dark !w-auto min-w-[130px]"
          aria-label={t('按学生筛选', 'Filter by student')}
          value={studentFilter}
          onChange={(e) => setStudentFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
        >
          <option value="all">{t('全部学生', 'All Students')}</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select
          className="input-dark !w-auto min-w-[110px]"
          aria-label={t('按状态筛选', 'Filter by status')}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as LessonStatus | 'all')}
        >
          <option value="all">{t('全部', 'All')}</option>
          <option value="scheduled">{t('待上课', 'Scheduled')}</option>
          <option value="completed">{t('已完成', 'Completed')}</option>
          <option value="canceled">{t('已取消', 'Canceled')}</option>
        </select>
        <span className="pill pill-positive">{t('已完成', 'Done')} {sumHours('completed')} h</span>
        <span className="pill pill-info">{t('待上', 'Upcoming')} {sumHours('scheduled')} h</span>
        <button type="button" className="btn-primary ml-auto" onClick={() => setShowForm((v) => !v)}>
          {t('+ 新增跨学生排课', '+ New Lesson')}
        </button>
      </div>

      {showForm && (
        <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-end">
          <label className="text-xs space-y-1" style={labelStyle}>
            学生
            <select
              className="input-dark w-full"
              value={form.student_id}
              onChange={(e) => setForm({ ...form, student_id: e.target.value })}
            >
              <option value="">选择学生…</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs space-y-1" style={labelStyle}>
            上课时间
            <input
              type="datetime-local"
              className="input-dark w-full"
              value={form.lesson_datetime}
              onChange={(e) => setForm({ ...form, lesson_datetime: e.target.value })}
            />
          </label>
          <label className="text-xs space-y-1" style={labelStyle}>
            课时（h）
            <input
              type="number"
              min="0.5"
              step="0.5"
              className="input-dark w-full"
              value={form.duration_hours}
              onChange={(e) => setForm({ ...form, duration_hours: e.target.value })}
            />
          </label>
          <label className="text-xs space-y-1" style={labelStyle}>
            章节
            <input
              className="input-dark w-full"
              value={form.chapter}
              onChange={(e) => setForm({ ...form, chapter: e.target.value })}
              placeholder="例如：导数应用"
            />
          </label>
          <label className="text-xs space-y-1" style={labelStyle}>
            课时费（可选，自动记收入）
            <input
              type="number"
              min="0"
              className="input-dark w-full"
              value={form.fee}
              onChange={(e) => setForm({ ...form, fee: e.target.value })}
            />
          </label>
          <button type="button" className="btn-primary" onClick={() => void submit()}>
            创建排课
          </button>
        </div>
      )}

      <div className="space-y-2">
        {loading ? (
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>加载中…</div>
        ) : filtered.length === 0 ? (
          <div className="card-surface p-4 text-xs" style={{ color: 'var(--text-muted)' }}>没有符合条件的排课</div>
        ) : (
          filtered.map((l) => (
            <div key={l.id} className="card-surface p-3 flex items-center gap-2 flex-wrap">
              <button type="button" className="pill pill-accent" onClick={() => void selectStudent(l.student_id)}>
                {l.student_name}
              </button>
              <span className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                {l.lesson_datetime.replace('T', ' ').slice(0, 16)}
              </span>
              <span className="text-xs flex-1 min-w-0 truncate">
                {l.chapter || '未填写章节'} · {l.duration_hours}h
              </span>
              <span className={`pill ${STATUS_PILL[l.status]}`}>{statusText(l.status)}</span>
              <select
                className="input-dark !w-auto min-w-[96px]"
                aria-label="切换状态"
                value={l.status}
                onChange={(e) =>
                  void run(
                    () => window.tutorApi.updateLesson(l.id, { status: e.target.value as LessonStatus }),
                    t('状态已更新', 'Status updated')
                  )
                }
              >
                <option value="scheduled">{t('待上课', 'Scheduled')}</option>
                <option value="completed">{t('已完成', 'Completed')}</option>
                <option value="canceled">{t('已取消', 'Canceled')}</option>
              </select>
              <button type="button" className="btn-ghost" onClick={() => void selectStudent(l.student_id)}>
                {t('查看档案', 'Profile')}
              </button>
              <button
                type="button"
                className="btn-ghost"
                style={{ color: 'var(--alert)' }}
                onClick={() => remove(l)}
              >
                {t('删除', 'Delete')}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
