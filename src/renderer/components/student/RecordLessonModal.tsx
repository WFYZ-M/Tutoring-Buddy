import React, { useEffect, useState } from 'react'
import { useTutor } from '../../state/TutorContext'
import { CloseIcon } from '../common/Icons'

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function defaultDatetime(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:00`
}

export function RecordLessonModal({
  open,
  onClose
}: {
  open: boolean
  onClose: () => void
}): React.ReactElement | null {
  const { t, activeStudentBundle, refreshActiveStudent, showToast, emitBuddyEvent } = useTutor()
  const rate = activeStudentBundle?.student.hourly_rate || 200

  const [datetime, setDatetime] = useState(defaultDatetime())
  const [hours, setHours] = useState('2')
  const [fee, setFee] = useState(String(rate * 2))
  const [feeTouched, setFeeTouched] = useState(false)
  const [chapter, setChapter] = useState('')
  const [status, setStatus] = useState<'completed' | 'scheduled'>('completed')
  const [summary, setSummary] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setDatetime(defaultDatetime())
    setHours('2')
    setFee(String(rate * 2))
    setFeeTouched(false)
    setChapter('')
    setStatus('completed')
    setSummary('')
  }, [open, rate])

  if (!open || !activeStudentBundle) return null

  const onHoursChange = (v: string): void => {
    setHours(v)
    const h = parseFloat(v)
    if (!feeTouched && !Number.isNaN(h)) setFee(String(Math.round(rate * h * 100) / 100))
  }

  const submit = async (): Promise<void> => {
    const h = parseFloat(hours)
    if (Number.isNaN(h) || h <= 0) {
      showToast(t('请填写有效的课时数', 'Please enter valid hours'))
      return
    }
    const feeAmount = parseFloat(fee) || 0
    setSaving(true)
    try {
      await window.tutorApi.createLesson({
        student_id: activeStudentBundle.student.id,
        lesson_datetime: datetime.trim() || defaultDatetime(),
        duration_hours: h,
        chapter: chapter.trim() || t('常规专题辅导', 'Tutoring Session'),
        status,
        summary: summary.trim(),
        feeAmount: status === 'completed' ? feeAmount : 0
      })
      await refreshActiveStudent()
      const offline = activeStudentBundle.student.teaching_mode !== 'online'
      if (status === 'completed') {
        emitBuddyEvent({ type: feeAmount > 0 ? 'money' : 'celebrate' })
      } else {
        emitBuddyEvent({ type: offline ? 'commute' : 'standing' })
      }
      showToast(t('已记录本次课时并同步入账', 'Lesson logged & income recorded'))
      onClose()
    } catch (err) {
      showToast(`${t('保存失败', 'Save failed')}: ${err instanceof Error ? err.message : String(err)}`)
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
      aria-labelledby="lessonModalTitle"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="card-surface w-full max-w-md p-5 space-y-4 max-h-full overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 id="lessonModalTitle" className="font-semibold text-base">
            {t('记录本次课时', 'Log Lesson')}
          </h3>
          <button
            type="button"
            className="inline-flex items-center"
            style={{ color: 'var(--text-secondary)' }}
            aria-label={t('关闭', 'Close')}
            title={t('关闭', 'Close')}
            onClick={onClose}
          >
            <CloseIcon size={15} />
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label htmlFor="rl-date" className={label} style={{ color: 'var(--text-secondary)' }}>
              {t('上课日期与时间', 'Date & Time')}
            </label>
            <input
              id="rl-date"
              type="text"
              className="input-dark tabular-nums"
              placeholder="2026-12-06 14:00"
              value={datetime}
              onChange={(e) => setDatetime(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rl-hours" className={label} style={{ color: 'var(--text-secondary)' }}>
                {t('课时数（小时）', 'Duration (Hours)')}
              </label>
              <input
                id="rl-hours"
                type="number"
                step="0.5"
                min="0"
                className="input-dark"
                value={hours}
                onChange={(e) => onHoursChange(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="rl-fee" className={label} style={{ color: 'var(--text-secondary)' }}>
                {t('本节课时费（元）', 'Lesson Fee (¥)')}
              </label>
              <input
                id="rl-fee"
                type="number"
                min="0"
                className="input-dark"
                value={fee}
                onChange={(e) => {
                  setFee(e.target.value)
                  setFeeTouched(true)
                }}
              />
            </div>
          </div>
          <div>
            <label htmlFor="rl-chapter" className={label} style={{ color: 'var(--text-secondary)' }}>
              {t('授课章节 / 主题', 'Chapter / Topic')}
            </label>
            <input
              id="rl-chapter"
              type="text"
              className="input-dark"
              placeholder={t('例如：导数含参分类讨论专题', 'e.g. Calculus Derivatives')}
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="rl-status" className={label} style={{ color: 'var(--text-secondary)' }}>
              {t('状态', 'Status')}
            </label>
            <select
              id="rl-status"
              className="input-dark"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'completed' | 'scheduled')}
            >
              <option value="completed">{t('已完成', 'Completed')}</option>
              <option value="scheduled">{t('待上课', 'Scheduled')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="rl-summary" className={label} style={{ color: 'var(--text-secondary)' }}>
              {t('课堂小结（可选）', 'Notes (Optional)')}
            </label>
            <textarea
              id="rl-summary"
              rows={2}
              className="input-dark text-xs"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            {t('取消', 'Cancel')}
          </button>
          <button type="button" className="btn-primary" disabled={saving} onClick={() => void submit()}>
            {saving ? t('保存中...', 'Saving...') : t('保存并自动入账', 'Save & Auto-Ledger')}
          </button>
        </div>
      </div>
    </div>
  )
}
