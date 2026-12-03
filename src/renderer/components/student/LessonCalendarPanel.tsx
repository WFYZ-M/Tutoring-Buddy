import React from 'react'
import type { Lesson } from '@shared/types'
import { useTutor } from '../../state/TutorContext'

export function LessonCalendarPanel({
  onOpenRecordLesson
}: {
  onOpenRecordLesson: () => void
}): React.ReactElement | null {
  const { t, activeStudentBundle, refreshActiveStudent, showToast } = useTutor()
  if (!activeStudentBundle) return null

  const lessons = [...activeStudentBundle.lessons].sort(
    (a, b) => b.lesson_datetime.localeCompare(a.lesson_datetime) || b.id - a.id
  )

  const toggleStatus = async (lesson: Lesson): Promise<void> => {
    try {
      await window.tutorApi.updateLesson(lesson.id, {
        status: lesson.status === 'completed' ? 'scheduled' : 'completed'
      })
      await refreshActiveStudent()
    } catch (err) {
      showToast(`${t('更新失败', 'Update failed')}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const remove = async (lesson: Lesson): Promise<void> => {
    try {
      await window.tutorApi.deleteLesson(lesson.id)
      await refreshActiveStudent()
      showToast(t('已删除该课时记录', 'Lesson deleted'))
    } catch (err) {
      showToast(`${t('删除失败', 'Delete failed')}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const statusLabel = (s: Lesson['status']): string =>
    s === 'completed'
      ? t('已完成', 'Completed')
      : s === 'scheduled'
        ? t('待上课', 'Scheduled')
        : t('已取消', 'Canceled')

  return (
    <div className="space-y-2">
      {lessons.length === 0 ? (
        <div className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
          {t('暂无授课记录', 'No lessons scheduled yet.')}
        </div>
      ) : null}
      {lessons.map((l) => (
        <div
          key={l.id}
          className="card-inner px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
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
              title={t('点击切换状态', 'Click to toggle status')}
              onClick={() => void toggleStatus(l)}
            >
              {statusLabel(l.status)}
            </button>
            <button
              type="button"
              className="text-xs px-1"
              style={{ color: 'var(--text-muted)' }}
              aria-label={`Delete ${l.lesson_datetime}`}
              onClick={() => void remove(l)}
            >
              🗑
            </button>
          </div>
        </div>
      ))}
      <div className="pt-1">
        <button type="button" className="btn-ghost text-xs py-1.5" onClick={onOpenRecordLesson}>
          {t('+ 新增排课 / 记课时', '+ Schedule / Log Lesson')}
        </button>
      </div>
    </div>
  )
}
