import React from 'react'
import type { Lesson } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { ChevronIcon } from '../common/Icons'

export function LessonCalendarPanel({
  onOpenRecordLesson
}: {
  onOpenRecordLesson: () => void
}): React.ReactElement | null {
  const { activeStudentBundle, openPanels, togglePanel, refreshActiveStudent, showToast } = useTutor()
  if (!activeStudentBundle) return null

  const isOpen = openPanels.calendar
  const lessons = [...activeStudentBundle.lessons].sort(
    (a, b) => b.lesson_datetime.localeCompare(a.lesson_datetime) || b.id - a.id
  )

  const upcoming = lessons
    .filter((l) => l.status === 'scheduled')
    .sort((a, b) => a.lesson_datetime.localeCompare(b.lesson_datetime))[0]
  const nextLesson: Lesson | undefined = upcoming ?? lessons[0]

  const toggleStatus = async (lesson: Lesson): Promise<void> => {
    try {
      await window.tutorApi.updateLesson(lesson.id, {
        status: lesson.status === 'completed' ? 'scheduled' : 'completed'
      })
      await refreshActiveStudent()
    } catch (err) {
      showToast(`更新失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const remove = async (lesson: Lesson): Promise<void> => {
    try {
      await window.tutorApi.deleteLesson(lesson.id)
      await refreshActiveStudent()
      showToast('已删除该课时记录')
    } catch (err) {
      showToast(`删除失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const statusLabel = (s: Lesson['status']): string =>
    s === 'completed' ? '已完成' : s === 'scheduled' ? '待上课' : '已取消'

  return (
    <section
      className={`card-surface accordion-item ${isOpen ? 'open' : ''}`}
      style={{ borderLeft: '3px solid var(--sec-calendar)' }}
    >
      <div
        className="accordion-header"
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={() => togglePanel('calendar')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            togglePanel('calendar')
          }
        }}
      >
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true">📅</span>
          <span className="font-medium text-sm">授课日历</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="pill pill-neutral hidden sm:inline-flex">
            {nextLesson
              ? `${upcoming ? '下次' : '最近'}：${nextLesson.lesson_datetime} · ${nextLesson.chapter.slice(0, 8)}`
              : '暂无排课'}
          </span>
          <ChevronIcon />
        </div>
      </div>
      <div className="accordion-body pt-3.5 space-y-2">
        {lessons.length === 0 ? (
          <div className="text-xs py-3 text-center" style={{ color: 'var(--text-muted)' }}>
            暂无授课记录
          </div>
        ) : null}
        {lessons.map((l) => (
          <div
            key={l.id}
            className="card-inner px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <span className="font-mono font-medium" style={{ color: 'var(--sec-calendar)' }}>
                {l.lesson_datetime}
              </span>
              <span className="font-medium">{l.chapter}</span>
              <span style={{ color: 'var(--text-muted)' }}>{l.duration_hours}h</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className={`pill ${l.status === 'completed' ? 'pill-positive' : 'pill-accent'} cursor-pointer`}
                title="点击切换 待上课 / 已完成"
                onClick={() => void toggleStatus(l)}
              >
                {statusLabel(l.status)}
              </button>
              <button
                type="button"
                className="text-xs"
                style={{ color: 'var(--text-muted)' }}
                aria-label={`删除课时 ${l.lesson_datetime}`}
                onClick={() => void remove(l)}
              >
                🗑
              </button>
            </div>
          </div>
        ))}
        <div className="pt-1">
          <button type="button" className="btn-ghost text-xs py-1.5" onClick={onOpenRecordLesson}>
            + 新增排课 / 记课时
          </button>
        </div>
      </div>
    </section>
  )
}
