import React, { useState } from 'react'
import type { QuadrantId } from '@shared/types'
import { useTutor } from '@renderer/state/TutorContext'
import {
  buildMiniSparklinePoints,
  formatMoney,
  isHighSchoolGrade,
  parseStudentReminders
} from '@renderer/utils/format'
import { BasicInfoPanel } from '@renderer/components/student/BasicInfoPanel'
import { PersonaPanel } from '@renderer/components/student/PersonaPanel'
import { ScoreChartPanel } from '@renderer/components/student/ScoreChartPanel'
import { LessonCalendarPanel } from '@renderer/components/student/LessonCalendarPanel'
import { WeaknessPanel } from '@renderer/components/student/WeaknessPanel'
import { MaterialsPanel } from '@renderer/components/student/MaterialsPanel'
import { LedgerPanel } from '@renderer/components/student/LedgerPanel'
import { MemoPanel } from '@renderer/components/student/MemoPanel'
import { QuickNotesPanel } from '@renderer/components/student/QuickNotesPanel'
import { RecordLessonModal } from '@renderer/components/student/RecordLessonModal'

type TeachingTabId = 'scores' | 'calendar' | 'weakness' | 'materials'

function isInteractiveElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.closest('.drag-handle')) return false
  return Boolean(target.closest('input, textarea, select, button, a, label'))
}

export function StudentProfileView({
  onOpenCreateStudent
}: {
  onOpenCreateStudent: () => void
}): React.ReactElement {
  const {
    t,
    locale,
    settings,
    activeStudentBundle,
    openQuadrants,
    toggleQuadrant,
    expandAllQuadrants,
    collapseAllQuadrants,
    swapQuadrantSlots
  } = useTutor()

  const [recordLessonOpen, setRecordLessonOpen] = useState(false)
  const [teachingTab, setTeachingTab] = useState<TeachingTabId>('scores')
  const [dragFromIdx, setDragFromIdx] = useState<number | null>(null)
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null)

  if (!activeStudentBundle) {
    return (
      <div className="max-w-3xl mx-auto card-surface p-8 text-center space-y-3">
        <div className="text-base font-semibold">
          {t('当前暂无在读学生档案', 'No Student Profiles Yet')}
        </div>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {t(
            '点击下方按钮建立第一位学生的本地档案与专属资料目录。',
            'Create your first student profile and local folder below.'
          )}
        </p>
        <button className="btn-primary" onClick={onOpenCreateStudent}>
          {t('+ 新建学生档案', '+ New Student')}
        </button>
      </div>
    )
  }

  const s = activeStudentBundle.student
  const { assessments, lessons, materials, latestWeakness, ledgerSummary } = activeStudentBundle
  const reminders = parseStudentReminders(s)
  const pendingReminders = reminders.filter((r) => !r.done)

  const sortedAssessments = [...assessments].sort(
    (a, b) => a.exam_date.localeCompare(b.exam_date) || a.id - b.id
  )
  const latestScore = sortedAssessments[sortedAssessments.length - 1]
  const prevScore =
    sortedAssessments.length > 1
      ? sortedAssessments[sortedAssessments.length - 2]
      : latestScore
  const scoreDelta = latestScore ? Math.round((latestScore.score - prevScore.score) * 100) / 100 : 0
  const sparkPoints = buildMiniSparklinePoints(sortedAssessments, 74, 22)

  const nextScheduled = [...lessons]
    .filter((l) => l.status === 'scheduled')
    .sort((a, b) => a.lesson_datetime.localeCompare(b.lesson_datetime))[0]

  const expandedCount = Object.values(openQuadrants).filter(Boolean).length
  const slotOrder: QuadrantId[] =
    settings.slotOrder?.length === 4
      ? settings.slotOrder
      : ['profile', 'teaching', 'finance', 'reminders']

  const getQuadrantMeta = (id: QuadrantId) => {
    switch (id) {
      case 'profile':
        return {
          icon: '🪪',
          title: t('档案与画像', 'Profile & Persona'),
          accentColor: 'var(--sec-basic)'
        }
      case 'teaching':
        return {
          icon: '📈',
          title: t('教学与学情', 'Teaching & Progress'),
          accentColor: 'var(--chart-line)'
        }
      case 'finance':
        return {
          icon: '🐝',
          title: t('收支记录', 'Income & Ledger'),
          accentColor: 'var(--sec-ledger)'
        }
      case 'reminders':
        return {
          icon: '📌',
          title: t('备注提醒', 'Reminders'),
          accentColor: 'var(--accent)'
        }
    }
  }

  const renderCollapsedSummary = (id: QuadrantId): React.ReactElement => {
    switch (id) {
      case 'profile': {
        const showElec = isHighSchoolGrade(s.grade) && Boolean(s.electives?.trim())
        return (
          <div className="space-y-2 text-xs">
            <div className="flex flex-wrap gap-1.5">
              <span className="pill pill-neutral">
                {s.age ?? '--'}
                {t('岁', 'y')} · {s.gender === '女' ? t('女', 'F') : t('男', 'M')}
              </span>
              {showElec && <span className="pill pill-accent">{s.electives}</span>}
            </div>
            <div className="truncate" style={{ color: 'var(--text-secondary)' }}>
              {s.teaching_mode === 'online'
                ? `💻 ${s.online_platform || t('线上授课', 'Online')}`
                : `🚇 ${s.commute_route || s.address || t('线下授课', 'Offline')}`}
            </div>
            <div className="line-clamp-2 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {s.student_persona || t('点击展开查看档案与画像', 'Click to view profile & persona')}
            </div>
          </div>
        )
      }
      case 'teaching':
        return (
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className={`pill ${scoreDelta >= 0 ? 'pill-positive' : 'pill-alert'}`}>
                {latestScore
                  ? `${scoreDelta >= 0 ? '+' : ''}${scoreDelta} · ${latestScore.score}/${latestScore.full_score}`
                  : t('暂无成绩', 'No scores')}
              </span>
              {sparkPoints ? (
                <svg width="74" height="22" viewBox="0 0 74 22" aria-hidden="true">
                  <polyline
                    points={sparkPoints}
                    fill="none"
                    stroke="var(--chart-line)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : null}
            </div>
            <div className="truncate" style={{ color: 'var(--text-secondary)' }}>
              {nextScheduled
                ? `📅 ${nextScheduled.lesson_datetime.slice(5, 16)} · ${nextScheduled.chapter}`
                : t('📅 暂无待上排课', '📅 No upcoming lessons')}
            </div>
            <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <span>
                🎯 {latestWeakness?.tags.length ?? 0} {t('项薄弱', 'weak')}
              </span>
              <span>·</span>
              <span>
                📚 {materials.length} {t('份资料', 'files')}
              </span>
            </div>
          </div>
        )
      case 'finance':
        return (
          <div className="space-y-2 text-xs">
            <div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {t('净收益', 'Net Profit')}
              </div>
              <div className="text-lg font-semibold mt-0.5" style={{ color: 'var(--positive)' }}>
                {formatMoney(ledgerSummary.net, settings.hideMoney)}
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              <span>+{formatMoney(ledgerSummary.income, settings.hideMoney)}</span>
              <span>-{formatMoney(ledgerSummary.expense, settings.hideMoney)}</span>
            </div>
          </div>
        )
      case 'reminders':
        return (
          <div className="space-y-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="pill pill-accent">
                {locale === 'en'
                  ? `${pendingReminders.length} pending`
                  : `${pendingReminders.length} 项待办`}
              </span>
            </div>
            <div className="line-clamp-3 text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {pendingReminders[0]?.text ||
                reminders[0]?.text ||
                t('点击展开添加课前注意事项与自我提醒', 'Click to add pre-lesson reminders')}
            </div>
          </div>
        )
    }
  }

  const renderExpandedBody = (id: QuadrantId): React.ReactElement => {
    switch (id) {
      case 'profile':
        return (
          <div className="space-y-3.5">
            <BasicInfoPanel />
            <PersonaPanel />
          </div>
        )
      case 'teaching': {
        const tabs: Array<{ id: TeachingTabId; zh: string; en: string; badge?: string }> = [
          {
            id: 'scores',
            zh: '成绩折线图',
            en: 'Scores',
            badge: latestScore ? `${latestScore.score}/${latestScore.full_score}` : undefined
          },
          { id: 'calendar', zh: '授课日历', en: 'Calendar', badge: String(lessons.length) },
          {
            id: 'weakness',
            zh: '薄弱分析',
            en: 'Weakness',
            badge: String(latestWeakness?.tags.length ?? 0)
          },
          { id: 'materials', zh: '备课资料', en: 'Materials', badge: String(materials.length) }
        ]
        return (
          <div className="space-y-3.5">
            <div
              className="flex flex-wrap items-center gap-1.5 pb-2.5 border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {tabs.map((tb) => {
                const active = teachingTab === tb.id
                return (
                  <button
                    key={tb.id}
                    type="button"
                    className={active ? 'btn-primary py-1 px-3 text-xs' : 'btn-ghost py-1 px-3 text-xs'}
                    onClick={() => setTeachingTab(tb.id)}
                  >
                    <span>{t(tb.zh, tb.en)}</span>
                    {tb.badge ? <span className="ml-1.5 opacity-80">({tb.badge})</span> : null}
                  </button>
                )
              })}
            </div>
            {teachingTab === 'scores' && <ScoreChartPanel />}
            {teachingTab === 'calendar' && (
              <LessonCalendarPanel onOpenRecordLesson={() => setRecordLessonOpen(true)} />
            )}
            {teachingTab === 'weakness' && <WeaknessPanel />}
            {teachingTab === 'materials' && <MaterialsPanel />}
          </div>
        )
      }
      case 'finance':
        return <LedgerPanel />
      case 'reminders':
        return <MemoPanel />
    }
  }

  return (
    <div className="space-y-4">
      {/* Student Header (Modification 4: extra subtitle text removed) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl font-semibold tracking-tight">
            {s.name} · {s.grade}
            {s.subject}
          </h1>
          <span className="pill pill-positive">
            {s.status === 'active' ? t('在读', 'Active') : s.status}
          </span>
          <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
            {s.student_code}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="pill pill-neutral">
            {t(`四角拼接 · ${expandedCount}/4 展开`, `Quadrants · ${expandedCount}/4 Open`)}
          </span>
          <button type="button" className="btn-ghost text-xs" onClick={collapseAllQuadrants}>
            {t('全部收起', 'Collapse All')}
          </button>
          <button type="button" className="btn-ghost text-xs" onClick={expandAllQuadrants}>
            {t('全部展开', 'Expand All')}
          </button>
          <button type="button" className="btn-primary text-xs" onClick={() => setRecordLessonOpen(true)}>
            {t('+ 记录课时', '+ Log Lesson')}
          </button>
        </div>
      </div>

      {/* 2x2 Center-Anchored Four-Quadrant Grid (Zero Center Ornaments) */}
      <div className="quadrant-grid py-2">
        {slotOrder.map((quadId, slotIdx) => {
          const isExpanded = openQuadrants[quadId]
          const meta = getQuadrantMeta(quadId)
          const isDragOver = dragOverIdx === slotIdx && dragFromIdx !== null && dragFromIdx !== slotIdx

          return (
            <section
              key={quadId}
              draggable
              onDragStart={(e) => {
                if (isInteractiveElement(e.target)) {
                  e.preventDefault()
                  return
                }
                setDragFromIdx(slotIdx)
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData('text/plain', String(slotIdx))
              }}
              onDragOver={(e) => {
                if (dragFromIdx === null || dragFromIdx === slotIdx) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                if (dragOverIdx !== slotIdx) setDragOverIdx(slotIdx)
              }}
              onDragLeave={() => {
                if (dragOverIdx === slotIdx) setDragOverIdx(null)
              }}
              onDrop={(e) => {
                e.preventDefault()
                const from =
                  dragFromIdx !== null ? dragFromIdx : parseInt(e.dataTransfer.getData('text/plain'), 10)
                setDragFromIdx(null)
                setDragOverIdx(null)
                if (!Number.isNaN(from) && from !== slotIdx) {
                  void swapQuadrantSlots(from, slotIdx)
                }
              }}
              onDragEnd={() => {
                setDragFromIdx(null)
                setDragOverIdx(null)
              }}
              className={`card-surface quadrant-card quadrant-slot-${slotIdx} ${
                isExpanded ? 'is-expanded p-4' : 'is-collapsed p-4 flex flex-col justify-between cursor-pointer'
              } ${quadId === 'reminders' ? 'memo-card' : ''} ${isDragOver ? 'drag-over' : ''}`}
              onClick={(e) => {
                if (!isExpanded && !isInteractiveElement(e.target)) {
                  toggleQuadrant(quadId)
                }
              }}
            >
              {isExpanded ? (
                <div className="space-y-3.5">
                  <div
                    className="flex items-center justify-between gap-2 pb-2.5 border-b"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="drag-handle cursor-grab active:cursor-grabbing px-1 text-xs select-none"
                        style={{ color: 'var(--text-muted)' }}
                        title={t('按住拖拽互换象限位置', 'Drag to swap quadrant position')}
                      >
                        ⋮⋮
                      </span>
                      <span aria-hidden="true">{meta.icon}</span>
                      <span className="font-semibold text-sm" style={{ color: meta.accentColor }}>
                        {meta.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost py-1 px-2.5 text-xs shrink-0"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleQuadrant(quadId)
                      }}
                    >
                      {t('收起', 'Collapse')}
                    </button>
                  </div>
                  {renderExpandedBody(quadId)}
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span aria-hidden="true">{meta.icon}</span>
                      <span className="font-semibold text-sm truncate" style={{ color: meta.accentColor }}>
                        {meta.title}
                      </span>
                    </div>
                    <span
                      className="drag-handle cursor-grab active:cursor-grabbing px-1 text-xs select-none"
                      style={{ color: 'var(--text-muted)' }}
                      title={t('拖拽互换位置', 'Drag to swap')}
                    >
                      ⋮⋮
                    </span>
                  </div>

                  <div className="my-auto py-1">{renderCollapsedSummary(quadId)}</div>

                  <div className="flex items-center justify-end text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    <span>{t('点击展开 ↗', 'Expand ↗')}</span>
                  </div>
                </>
              )}
            </section>
          )
        })}
      </div>

      {/* Bottom Quick Notes */}
      <QuickNotesPanel />

      <RecordLessonModal open={recordLessonOpen} onClose={() => setRecordLessonOpen(false)} />
    </div>
  )
}
