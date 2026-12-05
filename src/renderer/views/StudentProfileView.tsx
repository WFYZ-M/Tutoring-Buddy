import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { QuadrantId, StudentDetailBundle, TeachingTabId } from '@shared/types'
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
import { ThemeOrnaments } from '@renderer/components/common/ThemeOrnaments'
import {
  ArrowRightIcon,
  BellIcon,
  BookIcon,
  CalendarIcon,
  ChartIcon,
  CloseIcon,
  GridIcon,
  GripIcon,
  LaptopIcon,
  LayersIcon,
  MapPinIcon,
  MaximizeIcon,
  MinimizeIcon,
  PlusIcon,
  StudentsIcon,
  TargetIcon,
  UserIcon,
  WalletIcon
} from '@renderer/components/common/Icons'

type StageMode = 'overview' | 'focus' | 'bento'

const DEFAULT_SLOT_ORDER: QuadrantId[] = ['profile', 'teaching', 'finance', 'reminders']
const TEACHING_TAB_ORDER: TeachingTabId[] = ['scores', 'calendar', 'weakness', 'materials']

const FLIP_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const FLIP_STATE_MS = 280
const FLIP_DRAG_MS = 220
const ENTRANCE_STAGGER_MS = 36
const DRAG_GUARD_MS = 80
const DRAG_GUARD_PX = 5

/** Local layout rules that need container queries (Tailwind 3 has no @container utilities). No colors here. */
const WORKSPACE_CSS = `
.tb-ws { --tb-tile: clamp(13.5rem, 21vw, 16.5rem); }
.tb-ws .tb-overview-grid { display: grid; grid-template-columns: repeat(2, var(--tb-tile)); gap: .375rem; justify-content: center; align-content: center; }
.tb-ws .tb-overview-grid .quadrant-card.is-collapsed { width: var(--tb-tile); height: var(--tb-tile); min-height: 0; }
.tb-ws .tb-dock { display: grid; grid-template-columns: repeat(var(--tb-dock-cols, 3), minmax(0, 1fr)); gap: .5rem; }
.tb-ws .tb-dock-item { height: 3.5rem; }
.tb-ws .tb-bento { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: .75rem; align-items: start; }
.tb-ws .tb-bento > .quadrant-card, .tb-ws .tb-stage > .quadrant-card { min-height: 0; width: 100%; }
.tb-ws .tb-tab-indicator { transition: transform var(--dur-normal, 220ms) var(--ease-spring-snappy, ${FLIP_EASE}), width var(--dur-normal, 220ms) var(--ease-spring-snappy, ${FLIP_EASE}); }
.tb-ws .tb-tile-drag { cursor: grabbing; z-index: 5; box-shadow: 0 0 0 2px var(--accent-soft), var(--card-shadow); }
.tb-ws .tb-l2-inner { padding-right: 4.5rem; padding-bottom: 4.5rem; }
@container workspace (max-width: 44rem) {
  .tb-ws .tb-overview-grid { grid-template-columns: minmax(0, 1fr); width: 100%; }
  .tb-ws .tb-overview-grid .quadrant-card.is-collapsed { width: 100%; height: auto; min-height: 7.5rem; border-radius: 12px !important; }
  .tb-ws .tb-bento > * { grid-column: 1 / -1 !important; }
  .tb-ws .tb-dock-summary, .tb-ws .tb-header-meta, .tb-ws .tb-seg-label { display: none; }
  .tb-ws .tb-l1 { padding-left: .875rem; padding-right: .875rem; }
  .tb-ws .tb-l2-inner { padding-left: .875rem; padding-right: 3.75rem; padding-bottom: 4.5rem; }
}
`

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

function isInteractiveElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.closest('.drag-handle')) return false
  return Boolean(target.closest('input, textarea, select, button, a, label, [contenteditable="true"]'))
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))
}

export function StudentProfileView({
  onOpenCreateStudent
}: {
  onOpenCreateStudent: () => void
}): React.ReactElement {
  const { t, activeStudentBundle, students } = useTutor()

  if (!activeStudentBundle) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-6">
        <div className="card-surface w-full text-center space-y-3.5" style={{ maxWidth: '28rem', padding: 'clamp(1.5rem, 4vw, 2.25rem)' }}>
          <div
            className="mx-auto flex items-center justify-center rounded-full"
            style={{
              width: '3.25rem',
              height: '3.25rem',
              background: 'var(--accent-soft)',
              color: 'var(--accent)'
            }}
          >
            <StudentsIcon size={24} />
          </div>
          <div className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            {students.length > 0
              ? t('请选择一位学生', 'Select a Student')
              : t('当前暂无在读学生档案', 'No Student Profiles Yet')}
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {students.length > 0
              ? t(
                  '从左侧「快速切换」列表中选择学生，或新建一份学生档案。',
                  'Pick a student from the sidebar quick-switch list, or create a new profile.'
                )
              : t(
                  '新建第一位学生的本地档案与专属资料目录，开始记录课时与学情。',
                  'Create your first student profile and local folder to start tracking lessons.'
                )}
          </p>
          <button type="button" className="btn-primary inline-flex items-center gap-1.5" onClick={onOpenCreateStudent}>
            <PlusIcon size={14} />
            {t('新建学生档案', 'New Student')}
          </button>
        </div>
      </div>
    )
  }

  return <FocusWorkspace bundle={activeStudentBundle} />
}

interface DragSession {
  id: QuadrantId
  slotIdx: number
  pointerId: number
  startX: number
  startY: number
  startT: number
  active: boolean
  el: HTMLElement
  overIdx: number | null
}

function FocusWorkspace({ bundle }: { bundle: StudentDetailBundle }): React.ReactElement {
  const {
    t,
    locale,
    settings,
    openQuadrants,
    toggleQuadrant,
    expandAllQuadrants,
    collapseAllQuadrants,
    swapQuadrantSlots,
    teachingTab,
    setTeachingTab,
    quickNotesOpen,
    setQuickNotesOpen
  } = useTutor()

  const [recordLessonOpen, setRecordLessonOpen] = useState(false)
  const [dragView, setDragView] = useState<{ from: number; over: number | null } | null>(null)
  const [tabIndicator, setTabIndicator] = useState<{ left: number; width: number } | null>(null)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const elsRef = useRef(new Map<QuadrantId, HTMLElement>())
  const refSetters = useRef(new Map<QuadrantId, (el: HTMLElement | null) => void>())
  const prevRectsRef = useRef<Map<QuadrantId, DOMRect> | null>(null)
  const flipDurationRef = useRef(FLIP_STATE_MS)
  const mountedRef = useRef(false)
  const prevModeRef = useRef<StageMode | null>(null)
  const dragRef = useRef<DragSession | null>(null)
  const suppressClickRef = useRef(false)
  const tabBarRef = useRef<HTMLDivElement | null>(null)
  const tabButtonRefs = useRef(new Map<TeachingTabId, HTMLButtonElement>())
  const tabPanelRef = useRef<HTMLDivElement | null>(null)
  const prevTabRef = useRef<TeachingTabId>(teachingTab)

  const slotOrder: QuadrantId[] =
    settings.slotOrder?.length === 4 ? settings.slotOrder : DEFAULT_SLOT_ORDER
  const openIds = slotOrder.filter((id) => openQuadrants[id])
  const closedIds = slotOrder.filter((id) => !openQuadrants[id])
  const expandedCount = openIds.length
  const mode: StageMode = expandedCount === 0 ? 'overview' : expandedCount === 1 ? 'focus' : 'bento'
  const layoutKey = `${mode}|${slotOrder.join(',')}|${openIds.join(',')}`

  // ---------- FLIP plumbing ----------
  const quadrantRef = (id: QuadrantId): ((el: HTMLElement | null) => void) => {
    let setter = refSetters.current.get(id)
    if (!setter) {
      setter = (el: HTMLElement | null) => {
        if (el) elsRef.current.set(id, el)
        else if (elsRef.current.get(id)?.isConnected === false) elsRef.current.delete(id)
      }
      refSetters.current.set(id, setter)
    }
    return setter
  }

  const captureRects = useCallback((duration: number = FLIP_STATE_MS) => {
    if (prefersReducedMotion()) {
      prevRectsRef.current = null
      return
    }
    const snapshot = new Map<QuadrantId, DOMRect>()
    elsRef.current.forEach((el, id) => {
      if (el.isConnected) snapshot.set(id, el.getBoundingClientRect())
    })
    prevRectsRef.current = snapshot
    flipDurationRef.current = duration
  }, [])

  useLayoutEffect(() => {
    const modeChanged = prevModeRef.current !== null && prevModeRef.current !== mode
    prevModeRef.current = mode
    if (modeChanged && scrollRef.current) scrollRef.current.scrollTop = 0

    const reduced = prefersReducedMotion()
    const prev = prevRectsRef.current
    prevRectsRef.current = null
    const isFirstMount = !mountedRef.current
    mountedRef.current = true
    if (reduced) return
    if (!prev && !isFirstMount) return

    const duration = flipDurationRef.current
    flipDurationRef.current = FLIP_STATE_MS
    let enterIdx = 0
    slotOrder.forEach((id) => {
      const el = elsRef.current.get(id)
      if (!el || !el.isConnected) return
      const next = el.getBoundingClientRect()
      const before = prev?.get(id)
      if (before && next.width > 0 && next.height > 0) {
        const dx = before.left - next.left
        const dy = before.top - next.top
        const sx = before.width / next.width
        const sy = before.height / next.height
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return
        const scaleOk = sx > 0.5 && sx < 2 && sy > 0.5 && sy < 2
        const from: Keyframe = scaleOk
          ? { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, transformOrigin: 'top left' }
          : { transform: `translate(${dx}px, ${dy}px)`, opacity: 0.55, transformOrigin: 'top left' }
        const to: Keyframe = { transform: 'none', opacity: 1, transformOrigin: 'top left' }
        el.animate([from, to], { duration, easing: FLIP_EASE })
      } else {
        el.animate(
          [
            { opacity: 0, transform: 'translateY(6px)' },
            { opacity: 1, transform: 'none' }
          ],
          { duration: 240, delay: enterIdx * ENTRANCE_STAGGER_MS, easing: FLIP_EASE, fill: 'backwards' }
        )
        enterIdx += 1
      }
    })
    // slotOrder is captured via layoutKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey])

  // ---------- State transitions ----------
  const setOnlyOpen = useCallback(
    (target: QuadrantId | null) => {
      captureRects()
      DEFAULT_SLOT_ORDER.forEach((q) => {
        const shouldOpen = q === target
        if (Boolean(openQuadrants[q]) !== shouldOpen) toggleQuadrant(q)
      })
    },
    [captureRects, openQuadrants, toggleQuadrant]
  )

  const toggleWithFlip = useCallback(
    (id: QuadrantId) => {
      captureRects()
      toggleQuadrant(id)
    },
    [captureRects, toggleQuadrant]
  )

  const goOverview = useCallback(() => {
    captureRects()
    collapseAllQuadrants()
  }, [captureRects, collapseAllQuadrants])

  const goExpandAll = useCallback(() => {
    captureRects()
    expandAllQuadrants()
  }, [captureRects, expandAllQuadrants])

  const goFocus = useCallback(() => {
    if (mode === 'focus') return
    const target = openIds.includes('teaching') ? 'teaching' : openIds[0] ?? 'teaching'
    setOnlyOpen(target)
  }, [mode, openIds, setOnlyOpen])

  // ---------- Esc progressive exit ----------
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (isTypingTarget(e.target)) return
      if (recordLessonOpen) return
      if (document.querySelector('[aria-modal="true"]')) return
      if (quickNotesOpen) {
        e.preventDefault()
        setQuickNotesOpen(false)
        return
      }
      if (mode === 'bento') {
        e.preventDefault()
        const keep = openIds.includes('teaching') ? 'teaching' : openIds[0]
        setOnlyOpen(keep ?? null)
        return
      }
      if (mode === 'focus') {
        e.preventDefault()
        goOverview()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [quickNotesOpen, setQuickNotesOpen, mode, openIds, setOnlyOpen, goOverview, recordLessonOpen])

  // ---------- Drag-to-reorder (pointer based, 80ms guard) ----------
  const findSlotAt = (x: number, y: number, self: HTMLElement): number | null => {
    const stack = document.elementsFromPoint(x, y)
    for (const node of stack) {
      if (!(node instanceof HTMLElement)) continue
      const slotEl = node.closest<HTMLElement>('[data-slot]')
      if (slotEl && slotEl !== self) {
        const idx = Number(slotEl.dataset.slot)
        return Number.isNaN(idx) ? null : idx
      }
    }
    return null
  }

  const onTilePointerDown = (e: React.PointerEvent<HTMLElement>, id: QuadrantId, slotIdx: number, handleOnly: boolean): void => {
    if (e.button !== 0) return
    const target = e.target as HTMLElement
    if (handleOnly && !target.closest('.drag-handle')) return
    if (!handleOnly && isInteractiveElement(target)) return
    dragRef.current = {
      id,
      slotIdx,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startT: performance.now(),
      active: false,
      el: e.currentTarget,
      overIdx: null
    }
  }

  const onTilePointerMove = (e: React.PointerEvent<HTMLElement>): void => {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (!d.active) {
      const elapsed = performance.now() - d.startT
      if (elapsed < DRAG_GUARD_MS || Math.hypot(dx, dy) < DRAG_GUARD_PX) return
      d.active = true
      try {
        d.el.setPointerCapture(e.pointerId)
      } catch {
        /* pointer already released */
      }
      d.el.classList.add('tb-tile-drag')
      setDragView({ from: d.slotIdx, over: null })
    }
    d.el.style.transform = `translate(${dx}px, ${dy}px)`
    const over = findSlotAt(e.clientX, e.clientY, d.el)
    if (over !== d.overIdx) {
      d.overIdx = over
      setDragView({ from: d.slotIdx, over })
    }
  }

  const finishDrag = (e: React.PointerEvent<HTMLElement>, cancelled: boolean): void => {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    dragRef.current = null
    if (!d.active) return
    suppressClickRef.current = true
    window.setTimeout(() => {
      suppressClickRef.current = false
    }, 0)
    try {
      d.el.releasePointerCapture(e.pointerId)
    } catch {
      /* noop */
    }
    const from = d.slotIdx
    const over = cancelled ? null : d.overIdx
    setDragView(null)
    if (over !== null && over !== from) {
      captureRects(FLIP_DRAG_MS)
      d.el.style.transform = ''
      d.el.classList.remove('tb-tile-drag')
      void swapQuadrantSlots(from, over)
    } else {
      const current = d.el.style.transform
      d.el.style.transform = ''
      d.el.classList.remove('tb-tile-drag')
      if (current && !prefersReducedMotion()) {
        d.el.animate([{ transform: current }, { transform: 'none' }], { duration: FLIP_DRAG_MS, easing: FLIP_EASE })
      }
    }
  }

  const dragHandlers = (id: QuadrantId, slotIdx: number, handleOnly: boolean) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => onTilePointerDown(e, id, slotIdx, handleOnly),
    onPointerMove: onTilePointerMove,
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => finishDrag(e, false),
    onPointerCancel: (e: React.PointerEvent<HTMLElement>) => finishDrag(e, true)
  })

  // ---------- Teaching tabs: sliding indicator + slide-in ----------
  const measureTabIndicator = useCallback(() => {
    const btn = tabButtonRefs.current.get(teachingTab)
    const bar = tabBarRef.current
    if (!btn || !bar || !btn.isConnected) {
      setTabIndicator(null)
      return
    }
    setTabIndicator({ left: btn.offsetLeft, width: btn.offsetWidth })
  }, [teachingTab])

  const teachingVisible = Boolean(openQuadrants.teaching)

  useLayoutEffect(() => {
    if (!teachingVisible) return
    measureTabIndicator()
    const bar = tabBarRef.current
    if (!bar || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => measureTabIndicator())
    ro.observe(bar)
    return () => ro.disconnect()
  }, [measureTabIndicator, teachingVisible, locale, layoutKey])

  useLayoutEffect(() => {
    const prevTab = prevTabRef.current
    prevTabRef.current = teachingTab
    if (prevTab === teachingTab || prefersReducedMotion()) return
    const panel = tabPanelRef.current
    if (!panel) return
    const dir = TEACHING_TAB_ORDER.indexOf(teachingTab) > TEACHING_TAB_ORDER.indexOf(prevTab) ? 1 : -1
    panel.animate(
      [
        { opacity: 0, transform: `translateX(${dir * 8}px)` },
        { opacity: 1, transform: 'none' }
      ],
      { duration: 220, easing: FLIP_EASE }
    )
  }, [teachingTab])

  // ---------- Derived data ----------
  const s = bundle.student
  const { assessments, lessons, materials, latestWeakness, ledgerSummary } = bundle
  const reminders = parseStudentReminders(s)
  const pendingReminders = reminders.filter((r) => !r.done)

  const sortedAssessments = [...assessments].sort(
    (a, b) => a.exam_date.localeCompare(b.exam_date) || a.id - b.id
  )
  const latestScore = sortedAssessments[sortedAssessments.length - 1]
  const prevScore =
    sortedAssessments.length > 1 ? sortedAssessments[sortedAssessments.length - 2] : latestScore
  const scoreDelta = latestScore ? Math.round((latestScore.score - prevScore.score) * 100) / 100 : 0
  const sparkPoints = buildMiniSparklinePoints(sortedAssessments, 74, 22)

  const nextScheduled = [...lessons]
    .filter((l) => l.status === 'scheduled')
    .sort((a, b) => a.lesson_datetime.localeCompare(b.lesson_datetime))[0]

  const getQuadrantMeta = (
    id: QuadrantId
  ): { Icon: (p: { size?: number; className?: string }) => React.ReactElement; title: string; accentColor: string } => {
    switch (id) {
      case 'profile':
        return { Icon: UserIcon, title: t('档案与画像', 'Profile & Persona'), accentColor: 'var(--sec-basic)' }
      case 'teaching':
        return { Icon: ChartIcon, title: t('教学与学情', 'Teaching & Progress'), accentColor: 'var(--chart-line)' }
      case 'finance':
        return { Icon: WalletIcon, title: t('收支记录', 'Income & Ledger'), accentColor: 'var(--sec-ledger)' }
      case 'reminders':
        return { Icon: BellIcon, title: t('备注提醒', 'Reminders'), accentColor: 'var(--accent)' }
    }
  }

  const dockSummary = (id: QuadrantId): string => {
    switch (id) {
      case 'profile':
        return `${s.grade ?? ''}${s.subject ?? ''} · ${s.age ?? '--'}${t('岁', 'y')}`
      case 'teaching':
        return latestScore
          ? `${latestScore.score}/${latestScore.full_score} · ${scoreDelta >= 0 ? '+' : ''}${scoreDelta}`
          : t('暂无成绩', 'No scores')
      case 'finance':
        return `${t('净收益', 'Net')} ${formatMoney(ledgerSummary.net, settings.hideMoney)}`
      case 'reminders':
        return locale === 'en' ? `${pendingReminders.length} pending` : `${pendingReminders.length} 项待办`
    }
  }

  const renderCollapsedSummary = (id: QuadrantId): React.ReactElement => {
    switch (id) {
      case 'profile': {
        const showElec = isHighSchoolGrade(s.grade) && Boolean(s.electives?.trim())
        return (
          <div className="space-y-2 text-xs">
            <div className="flex flex-wrap gap-1.5">
              <span className="pill pill-neutral tabular-nums">
                {s.age ?? '--'}
                {t('岁', 'y')} · {s.gender === '女' ? t('女', 'F') : t('男', 'M')}
              </span>
              {showElec && <span className="pill pill-accent">{s.electives}</span>}
            </div>
            <div className="flex items-center gap-1.5 min-w-0" style={{ color: 'var(--text-secondary)' }}>
              {s.teaching_mode === 'online' ? <LaptopIcon size={13} className="shrink-0" /> : <MapPinIcon size={13} className="shrink-0" />}
              <span className="truncate">
                {s.teaching_mode === 'online'
                  ? s.online_platform || t('线上授课', 'Online')
                  : s.commute_route || s.address || t('线下授课', 'Offline')}
              </span>
            </div>
            <div className="line-clamp-2 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {s.student_persona || t('暂无性格画像', 'No persona yet')}
            </div>
          </div>
        )
      }
      case 'teaching':
        return (
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className={`pill tabular-nums ${scoreDelta >= 0 ? 'pill-positive' : 'pill-alert'}`}>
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
            <div className="flex items-center gap-1.5 min-w-0" style={{ color: 'var(--text-secondary)' }}>
              <CalendarIcon size={13} className="shrink-0" />
              <span className="truncate tabular-nums">
                {nextScheduled
                  ? `${nextScheduled.lesson_datetime.slice(5, 16)} · ${nextScheduled.chapter}`
                  : t('暂无待上排课', 'No upcoming lessons')}
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-flex items-center gap-1">
                <TargetIcon size={12} />
                {latestWeakness?.tags.length ?? 0} {t('项薄弱', 'weak')}
              </span>
              <span className="inline-flex items-center gap-1">
                <BookIcon size={12} />
                {materials.length} {t('份资料', 'files')}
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
              <div className="text-lg font-semibold mt-0.5 tabular-nums" style={{ color: 'var(--positive)' }}>
                {formatMoney(ledgerSummary.net, settings.hideMoney)}
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              <span>+{formatMoney(ledgerSummary.income, settings.hideMoney)}</span>
              <span>-{formatMoney(ledgerSummary.expense, settings.hideMoney)}</span>
            </div>
          </div>
        )
      case 'reminders':
        return (
          <div className="space-y-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="pill pill-accent tabular-nums">
                {locale === 'en' ? `${pendingReminders.length} pending` : `${pendingReminders.length} 项待办`}
              </span>
            </div>
            <div className="line-clamp-3 text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {pendingReminders[0]?.text || reminders[0]?.text || t('暂无课前注意事项', 'No pre-lesson reminders yet')}
            </div>
          </div>
        )
    }
  }

  const renderTeachingBody = (): React.ReactElement => {
    const tabs: Array<{ id: TeachingTabId; zh: string; en: string; badge?: string }> = [
      {
        id: 'scores',
        zh: '成绩折线图',
        en: 'Scores',
        badge: latestScore ? `${latestScore.score}/${latestScore.full_score}` : undefined
      },
      { id: 'calendar', zh: '授课日历', en: 'Calendar', badge: String(lessons.length) },
      { id: 'weakness', zh: '薄弱分析', en: 'Weakness', badge: String(latestWeakness?.tags.length ?? 0) },
      { id: 'materials', zh: '备课资料', en: 'Materials', badge: String(materials.length) }
    ]
    return (
      <div className="space-y-3.5">
        <div
          ref={tabBarRef}
          role="tablist"
          aria-label={t('教学子栏目', 'Teaching sections')}
          className="relative flex flex-wrap items-center gap-1 pb-2 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {tabs.map((tb) => {
            const active = teachingTab === tb.id
            return (
              <button
                key={tb.id}
                ref={(el) => {
                  if (el) tabButtonRefs.current.set(tb.id, el)
                  else tabButtonRefs.current.delete(tb.id)
                }}
                type="button"
                role="tab"
                aria-selected={active}
                data-teaching-tab={tb.id}
                className="btn-ghost py-1 px-3 text-xs"
                style={{
                  borderColor: 'transparent',
                  background: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  fontWeight: active ? 600 : 500
                }}
                onClick={() => setTeachingTab(tb.id)}
              >
                <span>{t(tb.zh, tb.en)}</span>
                {tb.badge ? <span className="ml-1.5 opacity-75 tabular-nums">{tb.badge}</span> : null}
              </button>
            )
          })}
          {tabIndicator ? (
            <span
              aria-hidden="true"
              className="tb-tab-indicator absolute left-0 rounded-full pointer-events-none"
              style={{
                bottom: '-1px',
                height: '2px',
                width: `${tabIndicator.width}px`,
                transform: `translateX(${tabIndicator.left}px)`,
                background: 'var(--accent)'
              }}
            />
          ) : null}
        </div>
        <div ref={tabPanelRef} role="tabpanel" data-teaching-panel={teachingTab}>
          {teachingTab === 'scores' && <ScoreChartPanel />}
          {teachingTab === 'calendar' && <LessonCalendarPanel onOpenRecordLesson={() => setRecordLessonOpen(true)} />}
          {teachingTab === 'weakness' && <WeaknessPanel />}
          {teachingTab === 'materials' && <MaterialsPanel />}
        </div>
      </div>
    )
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
      case 'teaching':
        return renderTeachingBody()
      case 'finance':
        return <LedgerPanel />
      case 'reminders':
        return <MemoPanel />
    }
  }

  // ---------- Renderers ----------
  const renderOverviewTile = (id: QuadrantId, slotIdx: number): React.ReactElement => {
    const meta = getQuadrantMeta(id)
    const isDropTarget = dragView !== null && dragView.over === slotIdx && dragView.from !== slotIdx
    return (
      <section
        key={id}
        ref={quadrantRef(id)}
        data-quadrant={id}
        data-slot={slotIdx}
        data-state="collapsed"
        role="button"
        tabIndex={0}
        aria-expanded={false}
        aria-label={meta.title}
        className={`card-surface quadrant-card is-collapsed quadrant-slot-${slotIdx} p-4 flex flex-col justify-between cursor-pointer select-none relative ${
          id === 'reminders' ? 'memo-card' : ''
        } ${isDropTarget ? 'drag-over' : ''}`}
        {...dragHandlers(id, slotIdx, false)}
        onClick={(e) => {
          if (suppressClickRef.current || isInteractiveElement(e.target)) return
          setOnlyOpen(id)
        }}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            setOnlyOpen(id)
          }
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0" style={{ color: meta.accentColor }}>
            <meta.Icon size={16} className="shrink-0" />
            <span className="font-semibold text-sm truncate">{meta.title}</span>
          </div>
          <span
            className="drag-handle cursor-grab active:cursor-grabbing p-0.5 rounded"
            style={{ color: 'var(--text-muted)', touchAction: 'none' }}
            title={t('按住拖拽互换位置', 'Hold and drag to swap')}
          >
            <GripIcon size={14} />
          </span>
        </div>
        <div className="my-auto py-1 min-w-0">{renderCollapsedSummary(id)}</div>
        <div className="flex items-center justify-end gap-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <span>{t('点击展开', 'Open')}</span>
          <ArrowRightIcon size={12} />
        </div>
      </section>
    )
  }

  const renderDock = (ids: QuadrantId[]): React.ReactElement | null => {
    if (ids.length === 0) return null
    return (
      <div
        data-dock-strip
        className="tb-dock sticky top-0 z-10 py-2"
        style={{ ['--tb-dock-cols' as string]: String(ids.length), background: 'var(--bg-canvas)' } as React.CSSProperties}
      >
        {ids.map((id) => {
          const meta = getQuadrantMeta(id)
          return (
            <button
              key={id}
              ref={quadrantRef(id)}
              type="button"
              data-quadrant={id}
              data-state="docked"
              aria-expanded={false}
              className="tb-dock-item card-surface flex items-center gap-2.5 px-3 text-left min-w-0"
              onClick={() => (mode === 'focus' ? setOnlyOpen(id) : toggleWithFlip(id))}
              title={mode === 'focus' ? t('切换专注到此栏目', 'Switch focus here') : t('展开此栏目', 'Open this section')}
            >
              <span
                className="flex items-center justify-center rounded-lg shrink-0"
                style={{ width: '2rem', height: '2rem', background: 'var(--bg-card-inner)', color: meta.accentColor }}
              >
                <meta.Icon size={15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                  {meta.title}
                </span>
                <span className="tb-dock-summary block text-[11px] truncate tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {dockSummary(id)}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    )
  }

  const renderExpandedCard = (id: QuadrantId, opts: { focus: boolean; span?: number }): React.ReactElement => {
    const meta = getQuadrantMeta(id)
    const slotIdx = slotOrder.indexOf(id)
    const isDropTarget = dragView !== null && dragView.over === slotIdx && dragView.from !== slotIdx
    return (
      <section
        key={id}
        ref={quadrantRef(id)}
        data-quadrant={id}
        data-slot={opts.focus ? undefined : slotIdx}
        data-state={opts.focus ? 'focus' : 'expanded'}
        aria-expanded={true}
        className={`card-surface quadrant-card is-expanded p-4 relative ${id === 'reminders' ? 'memo-card' : ''} ${
          isDropTarget ? 'drag-over' : ''
        }`}
        style={opts.span ? { gridColumn: `span ${opts.span} / span ${opts.span}` } : undefined}
        {...(opts.focus ? {} : dragHandlers(id, slotIdx, true))}
      >
        <div
          data-focus-header={opts.focus ? '' : undefined}
          className="relative flex items-center justify-between gap-2 pb-2.5 mb-3.5 border-b select-none"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2 min-w-0" style={{ color: meta.accentColor }}>
            {!opts.focus ? (
              <span
                className="drag-handle cursor-grab active:cursor-grabbing p-0.5 rounded"
                style={{ color: 'var(--text-muted)', touchAction: 'none' }}
                title={t('按住拖拽互换位置', 'Hold and drag to swap')}
              >
                <GripIcon size={14} />
              </span>
            ) : null}
            <meta.Icon size={16} className="shrink-0" />
            <span className="font-semibold text-sm truncate">{meta.title}</span>
          </div>
          <div className={`flex items-center gap-1.5 shrink-0 ${opts.focus && settings.showOrnaments ? 'mr-10' : ''}`}>
            {opts.focus ? (
              <button
                type="button"
                className="btn-ghost py-1 px-2.5 text-xs inline-flex items-center gap-1"
                onClick={goOverview}
                title={t('返回四角总览 (Esc)', 'Back to overview (Esc)')}
              >
                <GridIcon size={13} />
                {t('总览', 'Overview')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn-ghost py-1 px-2 text-xs inline-flex items-center"
                  onClick={() => setOnlyOpen(id)}
                  title={t('专注此栏目', 'Focus this section')}
                  aria-label={t('专注此栏目', 'Focus this section')}
                >
                  <MaximizeIcon size={13} />
                </button>
                <button
                  type="button"
                  className="btn-ghost py-1 px-2 text-xs inline-flex items-center"
                  onClick={() => toggleWithFlip(id)}
                  title={t('收起', 'Collapse')}
                  aria-label={t('收起', 'Collapse')}
                >
                  <MinimizeIcon size={13} />
                </button>
              </>
            )}
          </div>
          {opts.focus ? (
            <ThemeOrnaments theme={settings.theme} enabled={settings.showOrnaments} variant="focus-badge" />
          ) : null}
        </div>
        {renderExpandedBody(id)}
      </section>
    )
  }

  const bentoSpans = (): Map<QuadrantId, number> => {
    const spans = new Map<QuadrantId, number>()
    for (let i = 0; i < openIds.length; i++) {
      const id = openIds[i]
      if (id === 'teaching') {
        spans.set(id, 12)
        continue
      }
      const next = openIds[i + 1]
      if (next && next !== 'teaching') {
        spans.set(id, 6)
        spans.set(next, 6)
        i += 1
      } else {
        spans.set(id, 12)
      }
    }
    return spans
  }

  const renderStage = (): React.ReactElement => {
    if (mode === 'overview') {
      return (
        <div className="tb-l2-inner min-h-full flex items-center justify-center px-6 py-6">
          <div className="tb-overview-grid">{slotOrder.map((id, idx) => renderOverviewTile(id, idx))}</div>
        </div>
      )
    }
    if (mode === 'focus') {
      const active = openIds[0]
      return (
        <div className="tb-l2-inner mx-auto w-full px-6 pb-6" style={{ maxWidth: '72rem' }}>
          {renderDock(closedIds)}
          <div className="tb-stage pt-2">{renderExpandedCard(active, { focus: true })}</div>
        </div>
      )
    }
    const spans = bentoSpans()
    return (
      <div className="tb-l2-inner mx-auto w-full px-6 pb-6" style={{ maxWidth: '72rem' }}>
        {closedIds.length > 0 ? renderDock(closedIds) : <div className="h-3" />}
        <div className="tb-bento pt-2">
          {openIds.map((id) => renderExpandedCard(id, { focus: false, span: spans.get(id) ?? 12 }))}
        </div>
      </div>
    )
  }

  const segments: Array<{
    key: StageMode | 'all' | 'collapse'
    zh: string
    en: string
    Icon: (p: { size?: number }) => React.ReactElement
    active: boolean
    disabled?: boolean
    onClick: () => void
  }> = [
    { key: 'overview', zh: '总览', en: 'Overview', Icon: GridIcon, active: mode === 'overview', onClick: goOverview },
    { key: 'focus', zh: '专注', en: 'Focus', Icon: MaximizeIcon, active: mode === 'focus', onClick: goFocus },
    { key: 'all', zh: '全部展开', en: 'Expand All', Icon: LayersIcon, active: expandedCount === 4, onClick: goExpandAll },
    {
      key: 'collapse',
      zh: '全部收起',
      en: 'Collapse All',
      Icon: MinimizeIcon,
      active: false,
      disabled: expandedCount === 0,
      onClick: goOverview
    }
  ]

  return (
    <div
      className="tb-ws relative flex flex-col flex-1 min-h-0 h-full"
      data-stage-mode={mode}
      style={{ containerType: 'inline-size', containerName: 'workspace' }}
    >
      <style>{WORKSPACE_CSS}</style>

      {/* L1 — fixed header */}
      <header
        data-workspace-header
        className="tb-l1 shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-6 py-3 border-b"
        style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-canvas)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
          <h1 className="font-semibold tracking-tight truncate" style={{ fontSize: 'clamp(1rem, 1.6vw, 1.25rem)', color: 'var(--text-primary)' }}>
            {s.name} · {s.grade}
            {s.subject}
          </h1>
          <span className="pill pill-positive">{s.status === 'active' ? t('在读', 'Active') : s.status}</span>
          <span className="tb-header-meta text-xs font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {s.student_code}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="pill pill-neutral tabular-nums" title={t('已展开栏目数', 'Open sections')}>
            {expandedCount}/4
          </span>
          <div
            role="group"
            aria-label={t('布局模式', 'Layout mode')}
            className="inline-flex items-center p-0.5 rounded-lg border"
            style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-card-inner)' }}
          >
            {segments.map((seg) => (
              <button
                key={seg.key}
                type="button"
                aria-pressed={seg.active}
                disabled={seg.disabled}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs"
                style={{
                  background: seg.active ? 'var(--accent-soft)' : 'transparent',
                  color: seg.active ? 'var(--accent)' : 'var(--text-secondary)',
                  fontWeight: seg.active ? 600 : 500,
                  opacity: seg.disabled ? 0.45 : 1,
                  cursor: seg.disabled ? 'default' : 'pointer',
                  transition: 'background-color var(--dur-fast, 140ms) ease, color var(--dur-fast, 140ms) ease'
                }}
                title={t(seg.zh, seg.en)}
                onClick={seg.onClick}
              >
                <seg.Icon size={13} />
                <span className="tb-seg-label">{t(seg.zh, seg.en)}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn-primary text-xs inline-flex items-center gap-1"
            onClick={() => setRecordLessonOpen(true)}
          >
            <PlusIcon size={13} />
            {t('记录课时', 'Record Lesson')}
          </button>
        </div>
      </header>

      {/* L2 — flexible scroll area */}
      <div className="flex-1 min-h-0 relative">
        <div ref={scrollRef} data-workspace-scroll className="absolute inset-0 overflow-y-auto overflow-x-hidden">
          {renderStage()}
        </div>
        <ThemeOrnaments
          theme={settings.theme}
          enabled={settings.showOrnaments}
          variant="canvas-corner"
          className="inset-auto bottom-3 right-3"
        />
      </div>

      {/* L3 — persistent quick notes bar */}
      <QuickNotesPanel />

      <RecordLessonModal open={recordLessonOpen} onClose={() => setRecordLessonOpen(false)} />
    </div>
  )
}
