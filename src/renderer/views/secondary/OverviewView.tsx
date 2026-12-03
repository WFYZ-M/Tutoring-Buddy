import React, { useCallback, useEffect, useMemo, useState } from 'react'
import type { LedgerEntryWithStudent, LessonWithStudent } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { formatMoney } from '../../utils/format'

export function OverviewView(): React.ReactElement {
  const {
    t,
    students,
    settings,
    activeApiProfile,
    selectStudent,
    setActiveView,
    updateUiSettings,
    searchQuery,
    showToast
  } = useTutor()
  const [lessons, setLessons] = useState<LessonWithStudent[]>([])
  const [ledger, setLedger] = useState<LedgerEntryWithStudent[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const [l, e] = await Promise.all([
        window.tutorApi.listAllLessons(),
        window.tutorApi.listAllLedgerEntries()
      ])
      setLessons(l)
      setLedger(e)
    } catch (err) {
      showToast(`${t('加载失败', 'Load failed')}: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setLoading(false)
    }
  }, [showToast, t])

  useEffect(() => {
    void load()
  }, [load])

  const upcoming = useMemo(
    () =>
      lessons
        .filter((l) => l.status === 'scheduled')
        .sort((a, b) => a.lesson_datetime.localeCompare(b.lesson_datetime)),
    [lessons]
  )
  const upcomingHours = upcoming.reduce((acc, l) => acc + l.duration_hours, 0)
  const totalNet = ledger.reduce((acc, e) => acc + (e.entry_type === 'income' ? e.amount : -e.amount), 0)

  const q = searchQuery.trim().toLowerCase()
  const shownStudents = q
    ? students.filter((s) =>
        [s.name, s.student_code, s.grade, s.subject, s.personal_memo].some((v) =>
          (v || '').toLowerCase().includes(q)
        )
      )
    : students

  const markDone = async (id: number): Promise<void> => {
    try {
      await window.tutorApi.updateLesson(id, { status: 'completed' })
      showToast(t('已标记完成', 'Marked completed'))
      await load()
    } catch (err) {
      showToast(`${t('操作失败', 'Failed')}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-semibold">{t('总控台', 'Overview')}</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          {t('全局在读学生、待上排课与收益概览', 'Active students, upcoming lessons, and net profit summary')}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-surface p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t('在读学生总数', 'Active Students')}
          </div>
          <div className="text-2xl font-semibold mt-1">
            {students.length} {t('人', '')}
          </div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t('待上排课节数', 'Upcoming Lessons')}
          </div>
          <div className="text-2xl font-semibold mt-1">
            {upcoming.length} {t('节', '')}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {t(`共 ${upcomingHours} h`, `Total ${upcomingHours} h`)}
          </div>
        </div>
        <div className="card-surface p-4">
          <div className="flex items-center justify-between">
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {t('累计总净收益', 'Total Net Profit')}
            </div>
            <button
              type="button"
              className="btn-ghost py-0.5 px-2 text-xs"
              onClick={() => void updateUiSettings({ hideMoney: !settings.hideMoney })}
            >
              {settings.hideMoney ? '👁' : '🙈'}
            </button>
          </div>
          <div className="text-2xl font-semibold mt-1" style={{ color: 'var(--positive)' }}>
            {formatMoney(totalNet, settings.hideMoney)}
          </div>
        </div>
        <button type="button" className="card-surface p-4 text-left" onClick={() => setActiveView('api')}>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t('当前激活 AI 模型', 'Active AI Model')}
          </div>
          <div className="text-base font-semibold mt-2 font-mono break-all" style={{ color: 'var(--accent)' }}>
            {activeApiProfile?.model_name || t('未配置', 'Not Set')}
          </div>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <section className="card-surface p-4 space-y-2">
          <h2 className="text-sm font-semibold">{t('近期排课动态', 'Upcoming Schedule')}</h2>
          {loading ? (
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('加载中…', 'Loading…')}</div>
          ) : upcoming.length === 0 ? (
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('暂无待上课程', 'No upcoming lessons')}</div>
          ) : (
            upcoming.slice(0, 12).map((l) => (
              <div key={l.id} className="card-inner p-3 flex items-center gap-2 flex-wrap">
                <button type="button" className="pill pill-accent" onClick={() => void selectStudent(l.student_id)}>
                  {l.student_name}
                </button>
                <span className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                  {l.lesson_datetime.replace('T', ' ').slice(0, 16)}
                </span>
                <span className="text-xs flex-1 min-w-0 truncate">
                  {l.chapter || t('未填写章节', 'Untitled')} · {l.duration_hours}h
                </span>
                <button type="button" className="btn-ghost py-1 px-2 text-xs" onClick={() => void markDone(l.id)}>
                  {t('标记完成', 'Done')}
                </button>
              </div>
            ))
          )}
        </section>

        <section className="card-surface p-4 space-y-2">
          <h2 className="text-sm font-semibold">{t('在读学生速览', 'Student Directory')}</h2>
          {shownStudents.length === 0 ? (
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('没有匹配的学生', 'No matching students')}</div>
          ) : (
            shownStudents.map((s) => (
              <div key={s.id} className="card-inner p-3 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold">{s.name}</span>
                  {s.grade && <span className="pill pill-neutral">{s.grade}</span>}
                  {s.subject && <span className="pill pill-info">{s.subject}</span>}
                  <button type="button" className="btn-ghost py-1 px-2 text-xs ml-auto" onClick={() => void selectStudent(s.id)}>
                    {t('进入档案 →', 'Open →')}
                  </button>
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {s.teaching_mode === 'online'
                    ? `💻 ${s.online_platform || t('线上授课', 'Online')}`
                    : s.commute_route
                      ? `🚇 ${s.commute_route}`
                      : ''}
                </div>
                {s.personal_memo && (
                  <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    {s.personal_memo}
                  </div>
                )}
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  )
}
