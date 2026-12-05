import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { BuddyEdge, BuddyEventType, BuddyMode } from '@shared/types'
import { useTutor } from '@renderer/state/TutorContext'
import {
  BuddyIcon,
  CloseIcon,
  MoonIcon,
  NoteIcon,
  PaletteIcon,
  SettingsIcon
} from '@renderer/components/common/Icons'

/*
 * BuddyCompanion — the floating study mascot that lives above the workspace.
 * Assets: src/renderer/public/assets/buddy/{turtle|piggy}/{state}.{png|gif}
 * (15 sprites per role; every <img> degrades to a theme-aware inline SVG badge).
 */

type Role = 'turtle' | 'piggy'

const ASSET_BASE = './assets/buddy'
const SPRITE_STATES: BuddyEventType[] = [
  'idle',
  'standing',
  'thunder_thinking',
  'thinking',
  'money',
  'celebrate',
  'cheer',
  'commute',
  'archive',
  'paper_gen',
  'resume',
  'grading',
  'remind',
  'sleep'
]
const SINGLE_SIZE = 'clamp(2.5rem, 3.8vw, 3.15rem)'
const DUO_SIZE = '2.2rem'
const DUO_MAX_WIDTH = '5.2rem'
const POPOVER_WIDTH_REM = 13.5
const SAFE_GAP = 8
const DRAG_TOLERANCE = 4
const NAP_NIGHT_MS = 3 * 60_000
const NAP_DAY_MS = 15 * 60_000
const SNOOZE_MS = 3_600_000
const REPOSITION_MS = 220
const MODE_CYCLE: BuddyMode[] = ['turtle', 'piggy', 'duo']

interface SafeBox {
  top: number
  left: number
  right: number
  bottom: number
}

interface Point {
  x: number
  y: number
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function spriteSrc(role: Role, state: BuddyEventType): string {
  const useGif = state === 'thunder_thinking' && !prefersReducedMotion()
  return `${ASSET_BASE}/${role}/${state}.${useGif ? 'gif' : 'png'}`
}

/** Keep the buddy clear of the titlebar, L1 header, dock strip, sidebar and L3 quick-notes bar. */
function measureSafeBox(): SafeBox {
  const fallback: SafeBox = { top: 72, left: 24, right: 1264, bottom: 760 }
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback
  const vw = window.innerWidth
  const vh = window.innerHeight
  const rectOf = (selector: string): DOMRect | null => {
    const el = document.querySelector(selector)
    if (!(el instanceof HTMLElement)) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 && rect.height <= 0) return null
    return rect
  }
  const titlebar = rectOf('.titlebar')
  const sidebar = rectOf('.sidebar')
  const header = rectOf('[data-workspace-header]')
  const dock = rectOf('[data-dock-strip]')
  const notes = rectOf('[data-quick-notes]')

  const top = Math.max(titlebar?.bottom ?? 0, header?.bottom ?? 0, dock?.bottom ?? 0, 48) + SAFE_GAP
  const left = Math.max(sidebar?.right ?? 0, 0) + SAFE_GAP
  const right = Math.max(left + 48, vw - 22)
  const bottomEdge = notes ? notes.top : vh
  const bottom = Math.max(top + 48, Math.min(vh - SAFE_GAP, bottomEdge - SAFE_GAP))
  return { top, left, right, bottom }
}

/** Clean theme-aware fallback badge (never a broken-image icon). */
function MascotFallback({ role }: { role: Role }): React.ReactElement {
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" role="img" aria-hidden="true" style={{ display: 'block' }}>
      <ellipse cx="32" cy="36" rx="22" ry="17" fill="var(--accent-soft)" stroke="var(--border-subtle)" strokeWidth="1" />
      {role === 'turtle' ? (
        <>
          <ellipse cx="32" cy="38" rx="16" ry="12" fill="var(--bg-card)" stroke="var(--accent)" strokeWidth="2" />
          <path d="M32 27v22M18 38h28M23 30c6 4 12 4 18 0M23 46c6-4 12-4 18 0" stroke="var(--accent)" strokeWidth="1.1" opacity="0.55" fill="none" />
          <circle cx="32" cy="18" r="8.5" fill="var(--bg-card)" stroke="var(--accent)" strokeWidth="2" />
          <circle cx="29" cy="17" r="1.5" fill="var(--accent)" />
          <circle cx="35" cy="17" r="1.5" fill="var(--accent)" />
          <path d="M15 42c-4 1-6 4-6 7M49 42c4 1 6 4 6 7" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        </>
      ) : (
        <>
          <circle cx="32" cy="36" r="15" fill="var(--bg-card)" stroke="var(--accent)" strokeWidth="2" />
          <path d="M21 24c-2-5 0-9 4-10 2 3 2 6 1 9M43 24c2-5 0-9-4-10-2 3-2 6-1 9" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.6" strokeLinejoin="round" />
          <ellipse cx="32" cy="39" rx="6.5" ry="5" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.4" />
          <circle cx="30" cy="39" r="1.1" fill="var(--accent)" />
          <circle cx="34" cy="39" r="1.1" fill="var(--accent)" />
          <circle cx="27" cy="31" r="1.5" fill="var(--accent)" />
          <circle cx="37" cy="31" r="1.5" fill="var(--accent)" />
        </>
      )}
    </svg>
  )
}

function BuddySprite({
  role,
  state,
  alt
}: {
  role: Role
  state: BuddyEventType
  alt: string
}): React.ReactElement {
  const [broken, setBroken] = useState(false)
  useEffect(() => {
    setBroken(false)
  }, [role, state])
  if (broken) return <MascotFallback role={role} />
  return (
    <img
      src={spriteSrc(role, state)}
      alt={alt}
      draggable={false}
      onError={() => setBroken(true)}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        display: 'block',
        userSelect: 'none',
        pointerEvents: 'none',
        borderRadius: '9999px'
      }}
    />
  )
}

export function BuddyCompanion(): React.ReactElement | null {
  const {
    t,
    settings,
    activeView,
    setActiveView,
    openSettings,
    updateUiSettings,
    buddyEvent,
    openQuadrants,
    quickNotesOpen,
    setQuickNotesOpen,
    activeStudentBundle
  } = useTutor()

  const mode: BuddyMode = settings.buddyMode ?? 'turtle'
  const anchorEdge: BuddyEdge = settings.buddyAnchor?.edge === 'left' ? 'left' : 'right'
  const anchorRatio = Number.isFinite(settings.buddyAnchor?.ratio) ? (settings.buddyAnchor?.ratio as number) : 0.85

  const [safe, setSafe] = useState<SafeBox>(() => measureSafeBox())
  const [remPx, setRemPx] = useState(16)
  const [size, setSize] = useState({ w: 64, h: 64 })
  const [freePos, setFreePos] = useState<Point | null>(null)
  const [dragging, setDragging] = useState(false)
  const [hovering, setHovering] = useState(false)
  const [popoverOpen, setPopoverOpen] = useState(false)
  const [napping, setNapping] = useState(false)
  const [, setSnoozeTick] = useState(0)

  const mascotRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const freePosRef = useRef<Point | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
    moved: boolean
  } | null>(null)
  const activityRef = useRef(Date.now())

  const studentOpen = Boolean(activeStudentBundle)
  const quadrantsKey = `${openQuadrants.profile}|${openQuadrants.teaching}|${openQuadrants.finance}|${openQuadrants.reminders}`

  // Safe area: re-measure whenever the surrounding chrome can change shape.
  useEffect(() => {
    const measure = (): void => {
      setSafe(measureSafeBox())
      const rootFont = parseFloat(getComputedStyle(document.documentElement).fontSize)
      setRemPx(Number.isFinite(rootFont) && rootFont > 0 ? rootFont : 16)
    }
    measure()
    const settle = window.setTimeout(measure, 180)
    window.addEventListener('resize', measure)
    return () => {
      window.clearTimeout(settle)
      window.removeEventListener('resize', measure)
    }
  }, [
    activeView,
    studentOpen,
    settings.uiScale,
    settings.sidebarWidth,
    settings.sidebarCollapsed,
    settings.locale,
    quickNotesOpen,
    quadrantsKey
  ])

  // Measured sprite box, used for anchoring / snapping math.
  useLayoutEffect(() => {
    const el = mascotRef.current
    if (!el) return
    const read = (): void => {
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      setSize((prev) =>
        Math.abs(prev.w - rect.width) < 0.5 && Math.abs(prev.h - rect.height) < 0.5
          ? prev
          : { w: rect.width, h: rect.height }
      )
    }
    read()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(read)
    observer.observe(el)
    return () => observer.disconnect()
  }, [mode, settings.uiScale])

  // Nap mode: 3 min of silence after 23:00, 15 min at any other hour.
  useEffect(() => {
    if (!settings.buddyNapEnabled) {
      setNapping(false)
      return
    }
    const wake = (): void => {
      activityRef.current = Date.now()
      setNapping(false)
    }
    window.addEventListener('keydown', wake)
    window.addEventListener('pointerdown', wake, true)
    window.addEventListener('pointermove', wake, true)
    window.addEventListener('mousemove', wake, true)
    window.addEventListener('wheel', wake, { passive: true })
    const timer = window.setInterval(() => {
      const hour = new Date().getHours()
      const threshold = hour >= 23 ? NAP_NIGHT_MS : NAP_DAY_MS
      if (Date.now() - activityRef.current >= threshold) setNapping(true)
    }, 15_000)
    return () => {
      window.removeEventListener('keydown', wake)
      window.removeEventListener('pointerdown', wake, true)
      window.removeEventListener('pointermove', wake, true)
      window.removeEventListener('mousemove', wake, true)
      window.removeEventListener('wheel', wake)
      window.clearInterval(timer)
    }
  }, [settings.buddyNapEnabled])

  // Re-render once the snooze window elapses.
  useEffect(() => {
    const until = settings.buddySnoozeUntil
    if (typeof until !== 'number') return
    const delay = until - Date.now()
    if (delay <= 0) return
    const timer = window.setTimeout(() => setSnoozeTick((v) => v + 1), Math.min(delay + 60, 2_000_000_000))
    return () => window.clearTimeout(timer)
  }, [settings.buddySnoozeUntil])

  // Popover dismissal.
  useEffect(() => {
    if (!popoverOpen) return
    const onPointerDown = (e: PointerEvent): void => {
      const target = e.target
      if (!(target instanceof Node)) return
      if (panelRef.current?.contains(target) || mascotRef.current?.contains(target)) return
      setPopoverOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      setPopoverOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [popoverOpen])

  const snoozed = typeof settings.buddySnoozeUntil === 'number' && Date.now() < settings.buddySnoozeUntil
  if (mode === 'off' || snoozed) return null

  // ---------- derived presentation state ----------
  const reaction = settings.buddyEventReaction ? buddyEvent : null
  const reactionState: BuddyEventType | null = reaction && SPRITE_STATES.includes(reaction.type) ? reaction.type : null
  const restingState: BuddyEventType = napping
    ? 'sleep'
    : hovering && settings.buddyHoverStand
      ? 'standing'
      : 'idle'
  const displayState: BuddyEventType = reactionState ?? restingState
  const caption = reaction?.message?.trim() ? reaction.message.trim() : null
  const duo = mode === 'duo'
  const roles: Role[] = duo ? ['turtle', 'piggy'] : [mode === 'piggy' ? 'piggy' : 'turtle']
  const companionName = duo
    ? t('龟猪搭档', 'Turtle & Piggy')
    : mode === 'piggy'
      ? t('小猪助手', 'Piggy')
      : t('小龟助手', 'Turtle')

  const maxTop = Math.max(safe.top, safe.bottom - size.h)
  const anchorY = safe.top + clamp(anchorRatio, 0, 1) * Math.max(0, maxTop - safe.top)
  const anchorX = anchorEdge === 'left' ? safe.left : Math.max(safe.left, safe.right - size.w)
  const pos: Point = freePos ?? { x: anchorX, y: anchorY }

  // ---------- drag ----------
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>): void => {
    if (e.button !== 0) return
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* pointer already released */
    }
    setDragging(true)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>): void => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_TOLERANCE) return
      drag.moved = true
      setPopoverOpen(false)
    }
    const next: Point = {
      x: clamp(drag.originX + dx, safe.left, Math.max(safe.left, safe.right - size.w)),
      y: clamp(drag.originY + dy, safe.top, Math.max(safe.top, safe.bottom - size.h))
    }
    freePosRef.current = next
    setFreePos(next)
  }

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>, cancelled: boolean): void => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    dragRef.current = null
    setDragging(false)
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* noop */
    }
    if (!drag.moved || cancelled) {
      freePosRef.current = null
      setFreePos(null)
      if (!cancelled) setPopoverOpen((open) => !open)
      return
    }
    const dropped = freePosRef.current
    freePosRef.current = null
    setFreePos(null)
    if (!dropped) return
    if (!settings.buddySnapEnabled) return
    const band = Math.max(1, maxTop - safe.top)
    const ratio = clamp((dropped.y - safe.top) / band, 0.05, 0.95)
    const edge: BuddyEdge = dropped.x + size.w / 2 < (safe.left + safe.right) / 2 ? 'left' : 'right'
    void updateUiSettings({ buddyAnchor: { edge, ratio } })
  }

  // ---------- popover actions ----------
  const closePopover = (): void => setPopoverOpen(false)

  const handleQuickNote = (): void => {
    closePopover()
    setActiveView('students')
    setQuickNotesOpen(true)
    window.setTimeout(() => {
      document.querySelector<HTMLInputElement>('[data-quick-note-input]')?.focus()
    }, 90)
  }

  const handleCycleLook = (): void => {
    const idx = MODE_CYCLE.indexOf(mode)
    const next = MODE_CYCLE[(idx + 1) % MODE_CYCLE.length]
    void updateUiSettings({ buddyMode: next })
  }

  const handleSnooze = (): void => {
    closePopover()
    void updateUiSettings({ buddySnoozeUntil: Date.now() + SNOOZE_MS })
  }

  const handleBuddySettings = (): void => {
    closePopover()
    openSettings('buddy')
  }

  const quiet = prefersReducedMotion()
  const peek = hovering && !dragging && restingState !== 'sleep' ? (anchorEdge === 'right' ? -4 : 4) : 0
  const spriteTransition = quiet
    ? 'none'
    : `transform var(--dur-normal, ${REPOSITION_MS}ms) var(--ease-spring-snappy, cubic-bezier(0.22, 1, 0.36, 1))`

  const popW = POPOVER_WIDTH_REM * remPx
  const popoverLeft =
    anchorEdge === 'right'
      ? clamp(pos.x - popW - SAFE_GAP, safe.left, Math.max(safe.left, safe.right - popW))
      : clamp(pos.x + size.w + SAFE_GAP, safe.left, Math.max(safe.left, safe.right - popW))
  const popH = 12 * remPx
  const popoverTop = clamp(pos.y + size.h / 2 - popH / 2, safe.top, Math.max(safe.top, safe.bottom - popH))
  const captionLeft = popoverLeft
  const captionTop = clamp(pos.y - 2.4 * remPx, safe.top, Math.max(safe.top, safe.bottom - 2 * remPx))

  const actions: Array<{ key: string; label: string; Icon: (p: { size?: number }) => React.ReactElement; run: () => void }> = [
    { key: 'note', label: t('+ 记一笔', '+ Quick Note'), Icon: NoteIcon, run: handleQuickNote },
    { key: 'look', label: t('切换造型', 'Switch Look'), Icon: PaletteIcon, run: handleCycleLook },
    { key: 'snooze', label: t('小憩 1 小时', 'Snooze 1h'), Icon: MoonIcon, run: handleSnooze },
    { key: 'settings', label: t('助手设置', 'Buddy Settings'), Icon: SettingsIcon, run: handleBuddySettings }
  ]

  return (
    <div
      data-buddy-companion
      data-buddy-mode={mode}
      data-buddy-state={displayState}
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 35 }}
    >
      {/* Mascot */}
      <div
        style={{
          position: 'absolute',
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          transition: dragging || quiet ? 'none' : `left ${REPOSITION_MS}ms var(--ease-spring-snappy, cubic-bezier(0.22, 1, 0.36, 1)), top ${REPOSITION_MS}ms var(--ease-spring-snappy, cubic-bezier(0.22, 1, 0.36, 1))`
        }}
      >
        <button
          ref={mascotRef}
          type="button"
          aria-label={t(`${companionName}：打开操作面板`, `${companionName}: open actions`)}
          aria-expanded={popoverOpen}
          title={companionName}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => finishDrag(e, false)}
          onPointerCancel={(e) => finishDrag(e, true)}
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
          onFocus={() => setHovering(true)}
          onBlur={() => setHovering(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setPopoverOpen((open) => !open)
            }
          }}
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            gap: duo ? '0.05rem' : 0,
            width: duo ? `min(${DUO_MAX_WIDTH}, 5.5rem)` : SINGLE_SIZE,
            height: duo ? `calc(${DUO_SIZE} + 0.35rem)` : SINGLE_SIZE,
            maxWidth: duo ? DUO_MAX_WIDTH : undefined,
            padding: 0,
            border: 'none',
            background: 'transparent',
            cursor: dragging ? 'grabbing' : 'grab',
            touchAction: 'none',
            filter: displayState === 'sleep' ? 'saturate(0.55)' : 'none',
            opacity: displayState === 'sleep' ? 0.85 : 1,
            transform: `translateX(${peek}px) scale(${hovering && !dragging ? 1.04 : 1})`,
            transition: spriteTransition
          }}
        >
          {roles.map((role) => (
            <span
              key={role}
              style={{
                display: 'block',
                width: duo ? DUO_SIZE : '100%',
                height: duo ? DUO_SIZE : '100%',
                borderRadius: '9999px',
                overflow: 'hidden',
                border: '2px solid var(--accent-border)',
                background: 'var(--bg-card)',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.18)',
                transform: duo && role === 'piggy' ? 'translateY(0.1rem)' : undefined
              }}
            >
              <BuddySprite role={role} state={displayState} alt={t(`${role === 'turtle' ? '小龟' : '小猪'} · ${displayState}`, `${role} · ${displayState}`)} />
            </span>
          ))}
        </button>
      </div>

      {/* Reaction caption */}
      {caption ? (
        <div
          role="status"
          style={{
            position: 'absolute',
            left: `${captionLeft}px`,
            top: `${captionTop}px`,
            maxWidth: `${popW}px`,
            pointerEvents: 'none',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--accent-border)',
            borderRadius: '10px',
            padding: '0.35rem 0.6rem',
            fontSize: '0.75rem',
            lineHeight: 1.4,
            boxShadow: 'var(--card-shadow)',
            backdropFilter: 'var(--card-blur)'
          }}
        >
          {caption}
        </div>
      ) : null}

      {/* Action bubble toward the inner screen side */}
      {popoverOpen ? (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={t('小助手操作', 'Buddy actions')}
          style={{
            position: 'absolute',
            left: `${popoverLeft}px`,
            top: `${popoverTop}px`,
            width: `${popW}px`,
            maxWidth: 'calc(100vw - 1.5rem)',
            pointerEvents: 'auto',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '12px',
            boxShadow: 'var(--card-shadow)',
            backdropFilter: 'var(--card-blur)',
            overflow: 'hidden'
          }}
        >
          <div
            className="flex items-center justify-between gap-2"
            style={{ padding: '0.5rem 0.6rem 0.35rem', borderBottom: '1px solid var(--border-subtle)' }}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              <BuddyIcon size={13} />
              {companionName}
            </span>
            <button
              type="button"
              className="btn-ghost inline-flex items-center justify-center"
              style={{ padding: '0.15rem 0.25rem', border: 'none', background: 'transparent', color: 'var(--text-muted)' }}
              aria-label={t('关闭', 'Close')}
              onClick={closePopover}
            >
              <CloseIcon size={12} />
            </button>
          </div>
          <div style={{ padding: '0.35rem' }}>
            {actions.map((action) => (
              <button
                key={action.key}
                type="button"
                className="btn-ghost w-full inline-flex items-center gap-2 text-left"
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: '0.4rem 0.5rem',
                  borderRadius: '7px',
                  fontSize: '0.75rem',
                  color: 'var(--text-secondary)'
                }}
                onClick={action.run}
              >
                <action.Icon size={13} />
                <span className="truncate">{action.label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
