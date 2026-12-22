import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { BuddyEdge, BuddyEventType, BuddyMode, LessonWithStudent } from '@shared/types'
import { getThemeById } from '@shared/themes'
import { useTutor } from '@renderer/state/TutorContext'
import { filesToUploadedPayloads, parseStudentReminders } from '@renderer/utils/format'
import {
  ALL_BUDDY_ROLES,
  ALL_BUDDY_STATES,
  buildLocalBuddyReply,
  deriveBuddyMood,
  drawTutorFortune,
  getBondLevel,
  getBreakReminderLine,
  getCompanionTitle,
  getDanceLine,
  getEventBuddyLine,
  getIdleChatterLine,
  getPetReaction,
  getPrivacyLine,
  getSignatureMoveLine,
  getSnackReaction,
  getSuperJumpLine,
  getTimeGreeting,
  getTossBounceLine,
  getViewComment,
  getWakeFromNapLine,
  isBuddyRole,
  type ActiveBuddyMode,
  type BuddyActivityState,
  type BuddyChoiceAction,
  type BuddyLine
} from './buddy/buddyPersona'
import { playBuddySound } from './buddy/buddyAudio'
import {
  stepSeekTarget,
  stepThrowPhysics,
  stepTreatBounce,
  type PetBodyState,
  type PhysicsBounds,
  type TreatToyState
} from './buddy/buddyPhysics'
import {
  BuddyParticles,
  BuddySpeechBubble,
  BuddySprite,
  prefersReducedMotion,
  type BuddyParticleItem
} from './buddy/buddyVisuals'
import { BuddyActionCard } from './buddy/BuddyActionCard'

/*
 * BuddyCompanion — Borderless living desktop pet with Obsidian-Prism-inspired
 * damped-spring 2D physics (toss & wall bounce, cursor chase, fetch-a-treat toy,
 * typing-rhythm sync, autonomous wandering/curiosity/stretching, hover quick-pill ring,
 * and interactive choice bubbles).
 */

const SAFE_GAP = 10
const DRAG_TOLERANCE = 5
const NAP_NIGHT_MS = 3 * 60_000
const NAP_DAY_MS = 15 * 60_000
const PEEK_IDLE_MS = 14_000
const BREAK_REMINDER_MS = 45 * 60_000
const REPOSITION_MS = 220

interface SafeBox {
  top: number
  left: number
  right: number
  bottom: number
}

interface TransientSpeech {
  id: number
  line: BuddyLine
  expression: BuddyEventType | null
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function isUserTyping(): boolean {
  if (typeof document === 'undefined') return false
  const el = document.activeElement
  if (!(el instanceof HTMLElement)) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

function hasBlockingModal(): boolean {
  if (typeof document === 'undefined') return false
  return Boolean(document.querySelector('[role="dialog"]:not([data-buddy-companion] [role="dialog"])'))
}

function todayIsoPrefix(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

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
  const mobileNav = rectOf('.mobile-bottom-nav')

  const top = Math.max(titlebar?.bottom ?? 0, header?.bottom ?? 0, dock?.bottom ?? 0, 48) + SAFE_GAP
  const left = Math.max(sidebar && sidebar.left >= 0 ? sidebar.right : 0, 0) + SAFE_GAP + 6
  const right = Math.max(left + 64, vw - 22)
  const bottomLimit = Math.min(
    vh - SAFE_GAP,
    notes ? notes.top - SAFE_GAP : vh - SAFE_GAP,
    mobileNav ? mobileNav.top - SAFE_GAP : vh - SAFE_GAP
  )
  const bottom = Math.max(top + 64, bottomLimit)
  return { top, left, right, bottom }
}

export function BuddyCompanion(): React.ReactElement | null {
  const {
    t,
    locale,
    settings,
    activeView,
    setActiveView,
    openSettings,
    updateUiSettings,
    buddyEvent,
    openQuadrants,
    quickNotesOpen,
    setQuickNotesOpen,
    activeStudentBundle,
    refreshActiveStudent,
    activeApiProfile,
    showToast
  } = useTutor()

  const mode: BuddyMode = settings.buddyMode === 'off' ? 'off' : isBuddyRole(settings.buddyMode) ? settings.buddyMode : 'turtle'
  const activeRole: ActiveBuddyMode = isBuddyRole(mode) ? mode : 'turtle'
  const anchorEdge: BuddyEdge = settings.buddyAnchor?.edge ?? 'right'
  const anchorRatio = Number.isFinite(settings.buddyAnchor?.ratio) ? settings.buddyAnchor.ratio : 0.85
  const baseSize = Number.isFinite(settings.buddySize) ? clamp(settings.buddySize, 48, 152) : 84
  const appearance = settings.buddyAppearance ?? 'cutout'
  const idleOpacity = Number.isFinite(settings.buddyOpacity) ? clamp(settings.buddyOpacity, 0.45, 1) : 0.96
  const motion = settings.buddyMotion ?? 'lively'
  const chattiness = settings.buddyChattiness ?? 'balanced'
  const accessory = settings.buddyAccessory ?? 'none'
  const soundEnabled = settings.buddySoundEnabled ?? true
  const positionLocked = Boolean(settings.buddyPositionLocked)
  const peekEnabled = settings.buddyPeekEnabled ?? true
  const strollEnabled = settings.buddyStrollEnabled ?? true
  const doubleClickAction = settings.buddyDoubleClickAction ?? 'pet'

  const [safe, setSafe] = useState<SafeBox>(() => measureSafeBox())
  const [remPx, setRemPx] = useState(16)
  const [boxSize, setBoxSize] = useState({ w: baseSize, h: baseSize })

  // Dynamic 2D physics body state
  const [body, setBody] = useState<PetBodyState>(() => ({
    x: 1120,
    y: 620,
    vx: 0,
    vy: 0,
    tilt: 0,
    facingLeft: false
  }))
  const bodyRef = useRef<PetBodyState>(body)
  bodyRef.current = body
  const initializedPosRef = useRef(false)

  const [activity, setActivity] = useState<BuddyActivityState>('idle')
  const [dragging, setDragging] = useState(false)
  const [hovering, setHovering] = useState(false)
  const [hoverTilt, setHoverTilt] = useState(0)
  const [popoverOpen, setPopoverOpen] = useState(false)
  const [chaseMode, setChaseMode] = useState(false)
  const [treat, setTreat] = useState<TreatToyState | null>(null)
  const treatRef = useRef<TreatToyState | null>(null)
  treatRef.current = treat

  const [burstClass, setBurstClass] = useState('')
  const [particles, setParticles] = useState<BuddyParticleItem[]>([])
  const [speech, setSpeech] = useState<TransientSpeech | null>(null)
  const [fileDragOver, setFileDragOver] = useState(false)
  const [chatBusy, setChatBusy] = useState(false)
  const [todayLessonsCount, setTodayLessonsCount] = useState(0)
  const [zoomHintPx, setZoomHintPx] = useState<number | null>(null)
  const [, setSnoozeTick] = useState(0)

  // Built-in Focus Pomodoro
  const [pomoTotal, setPomoTotal] = useState(25 * 60)
  const [pomoLeft, setPomoLeft] = useState(25 * 60)
  const [pomoRunning, setPomoRunning] = useState(false)

  const mascotRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const cursorRef = useRef({ x: 640, y: 400 })
  const wanderTargetRef = useRef<{ x: number; y: number } | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
    lastX: number
    lastY: number
    lastTime: number
    vx: number
    vy: number
    moved: boolean
  } | null>(null)
  const activityRef = useRef(Date.now())
  const speechIdRef = useRef(0)
  const speechTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const chargeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const breatheCancelRef = useRef<(() => void) | null>(null)
  const zoomHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const chargedReadyRef = useRef(false)
  const fetchComboRef = useRef({ count: 0, lastAt: 0 })
  const lastTypingBobRef = useRef(0)
  const particleIdRef = useRef(0)
  const treatIdRef = useRef(0)
  const comboRef = useRef({ count: 0, lastAt: 0 })
  const greetedRef = useRef(false)
  const prevViewRef = useRef(activeView)
  const prevHideMoneyRef = useRef(settings.hideMoney)
  const prevThemeRef = useRef(settings.theme)
  const prevBuddyEventIdRef = useRef(0)
  const lastPointerTapAtRef = useRef(0)
  const sizeDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [liveSizeOverride, setLiveSizeOverride] = useState<number | null>(null)

  const effectiveSize = liveSizeOverride ?? baseSize
  useEffect(() => {
    setLiveSizeOverride(null)
  }, [baseSize])

  const studentOpen = Boolean(activeStudentBundle)
  const quadrantsKey = `${openQuadrants.profile}|${openQuadrants.teaching}|${openQuadrants.finance}|${openQuadrants.reminders}`

  const pendingReminders = useMemo(() => {
    if (!activeStudentBundle) return 0
    return parseStudentReminders(activeStudentBundle.student).filter((item) => !item.done).length
  }, [activeStudentBundle])

  const bounds: PhysicsBounds = useMemo(
    () => ({
      minX: safe.left,
      maxX: Math.max(safe.left, safe.right - boxSize.w),
      minY: safe.top,
      maxY: Math.max(safe.top, safe.bottom - boxSize.h)
    }),
    [safe, boxSize]
  )

  const computePersistedPos = useCallback((): { x: number; y: number } => {
    if (!settings.buddySnapEnabled && settings.buddyFreePos) {
      return {
        x: bounds.minX + clamp(settings.buddyFreePos.xRatio, 0, 1) * Math.max(0, bounds.maxX - bounds.minX),
        y: bounds.minY + clamp(settings.buddyFreePos.yRatio, 0, 1) * Math.max(0, bounds.maxY - bounds.minY)
      }
    }
    if (anchorEdge === 'bottom') {
      return {
        x: bounds.minX + clamp(anchorRatio, 0.05, 0.95) * Math.max(0, bounds.maxX - bounds.minX),
        y: bounds.maxY
      }
    }
    return {
      x: anchorEdge === 'left' ? bounds.minX : bounds.maxX,
      y: bounds.minY + clamp(anchorRatio, 0.05, 0.95) * Math.max(0, bounds.maxY - bounds.minY)
    }
  }, [settings.buddySnapEnabled, settings.buddyFreePos, anchorEdge, anchorRatio, bounds])

  // Sync initial position and keep clamped on window resize or anchor reset
  useEffect(() => {
    const target = computePersistedPos()
    if (!initializedPosRef.current) {
      initializedPosRef.current = true
      setBody((prev) => ({ ...prev, x: target.x, y: target.y }))
      return
    }
    if (settings.buddySnapEnabled) {
      setBody((prev) => ({ ...prev, x: target.x, y: target.y, vx: 0, vy: 0 }))
    } else {
      setBody((prev) => ({
        ...prev,
        x: clamp(prev.x, bounds.minX, bounds.maxX),
        y: clamp(prev.y, bounds.minY, bounds.maxY)
      }))
    }
  }, [bounds, settings.buddySnapEnabled, settings.buddyAnchor?.edge, settings.buddyAnchor?.ratio, computePersistedPos])

  // Reset position when user clicks "Reset Position" in Settings (buddyFreePos becomes null while anchor is default)
  useEffect(() => {
    if (settings.buddyFreePos === null && settings.buddyAnchor?.edge === 'right' && Math.abs((settings.buddyAnchor?.ratio ?? 0.85) - 0.85) < 0.001) {
      const target = computePersistedPos()
      setBody((prev) => ({ ...prev, x: target.x, y: target.y, vx: 0, vy: 0, tilt: 0 }))
    }
  }, [settings.buddyFreePos, settings.buddyAnchor?.edge, settings.buddyAnchor?.ratio, computePersistedPos])

  // Cleanup timers on unmount
  useEffect(() => () => {
    if (speechTimerRef.current) clearTimeout(speechTimerRef.current)
    if (burstTimerRef.current) clearTimeout(burstTimerRef.current)
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
    if (chargeTimerRef.current) clearTimeout(chargeTimerRef.current)
    breatheCancelRef.current?.()
    if (zoomHintTimerRef.current) clearTimeout(zoomHintTimerRef.current)
    if (sizeDebounceRef.current) clearTimeout(sizeDebounceRef.current)
  }, [])

  // Load today's lessons count
  useEffect(() => {
    let alive = true
    const loadLessons = async (): Promise<void> => {
      try {
        const all: LessonWithStudent[] = await window.tutorApi.listAllLessons()
        if (!alive) return
        const today = todayIsoPrefix()
        setTodayLessonsCount(all.filter((l) => l.status !== 'canceled' && l.lesson_datetime.startsWith(today)).length)
      } catch {
        /* ignore */
      }
    }
    void loadLessons()
    return () => { alive = false }
  }, [activeView, activeStudentBundle?.lessons.length])

  const triggerBurst = useCallback((kind: 'is-squish' | 'is-hop' | 'is-typing-bob') => {
    if (prefersReducedMotion() || motion === 'still') return
    setBurstClass('')
    if (burstTimerRef.current) clearTimeout(burstTimerRef.current)
    window.requestAnimationFrame(() => {
      setBurstClass(kind)
      burstTimerRef.current = setTimeout(() => setBurstClass(''), kind === 'is-typing-bob' ? 260 : 480)
    })
  }, [motion])

  const spawnParticles = useCallback((kind: BuddyParticleItem['kind'], count = 3) => {
    if (prefersReducedMotion() || motion === 'still') return
    const batch: BuddyParticleItem[] = Array.from({ length: count }, (_, idx) => ({
      id: ++particleIdRef.current,
      kind,
      dx: (idx - (count - 1) / 2) * 18 + (Math.random() * 10 - 5),
      rot: Math.random() * 24 - 12
    }))
    setParticles((prev) => [...prev.slice(-8), ...batch])
    window.setTimeout(() => {
      const ids = new Set(batch.map((b) => b.id))
      setParticles((prev) => prev.filter((item) => !ids.has(item.id)))
    }, 980)
  }, [motion])

  const speak = useCallback((
    line: BuddyLine,
    options?: { expression?: BuddyEventType | null; durationMs?: number; force?: boolean }
  ) => {
    if (!options?.force && chattiness === 'silent') return
    if (speechTimerRef.current) clearTimeout(speechTimerRef.current)
    const id = ++speechIdRef.current
    setSpeech({ id, line, expression: options?.expression ?? null })
    const hasChoices = Boolean(line.choices && line.choices.length > 0)
    const duration = options?.durationMs ?? (hasChoices ? 7500 : 3600)
    speechTimerRef.current = setTimeout(() => {
      setSpeech((prev) => (prev && prev.id === id ? null : prev))
    }, duration)
  }, [chattiness])

  const addBondXp = useCallback((deltaXp: number, deltaPets = 0) => {
    const nextXp = (settings.buddyBondXp ?? 0) + deltaXp
    const nextPets = (settings.buddyPetCount ?? 0) + deltaPets
    void updateUiSettings({
      buddyBondXp: nextXp,
      ...(deltaPets > 0 ? { buddyPetCount: nextPets } : {})
    })
  }, [settings.buddyBondXp, settings.buddyPetCount, updateUiSettings])

  const persistFreePos = useCallback((x: number, y: number) => {
    const xBand = Math.max(1, bounds.maxX - bounds.minX)
    const yBand = Math.max(1, bounds.maxY - bounds.minY)
    void updateUiSettings({
      buddyFreePos: {
        xRatio: clamp((x - bounds.minX) / xBand, 0, 1),
        yRatio: clamp((y - bounds.minY) / yBand, 0, 1)
      }
    })
  }, [bounds, updateUiSettings])

  // Measure safe box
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

  useLayoutEffect(() => {
    const el = mascotRef.current
    if (!el) return
    const read = (): void => {
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      setBoxSize((prev) =>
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
  }, [mode, effectiveSize, appearance, settings.uiScale])

  // Track global pointer for cursor-chase & nearby micro-tilt
  useEffect(() => {
    if (mode === 'off') return
    const onMove = (e: MouseEvent): void => {
      cursorRef.current = { x: e.clientX, y: e.clientY }
      if (prefersReducedMotion() || motion === 'still' || dragging || activity === 'sleep' || activity === 'flying') {
        setHoverTilt(0)
        return
      }
      const el = mascotRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      const dist = Math.hypot(dx, dy)
      if (dist > 220) {
        setHoverTilt(0)
      } else {
        const factor = (1 - dist / 220) * (motion === 'lively' ? 5 : 2.4)
        setHoverTilt(clamp((dx / 120) * factor, -5.5, 5.5))
      }
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => window.removeEventListener('mousemove', onMove)
  }, [mode, motion, dragging, activity])

  // Keyboard Typing Rhythm Sync + activity wakeup
  useEffect(() => {
    if (mode === 'off') return
    const onKeyDown = (): void => {
      activityRef.current = Date.now()
      if (activity === 'sleep' || activity === 'dozing' || activity === 'peeking') {
        setActivity('idle')
      }
      if (!prefersReducedMotion() && motion !== 'still' && isUserTyping() && !dragging && !popoverOpen && activity !== 'flying' && activity !== 'fetching_treat') {
        const now = Date.now()
        if (now - lastTypingBobRef.current > 360) {
          lastTypingBobRef.current = now
          setActivity('typing_sync')
          triggerBurst('is-typing-bob')
          if (Math.random() < 0.16) spawnParticles('note', 1)
          if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
          typingTimerRef.current = setTimeout(() => {
            setActivity((cur) => (cur === 'typing_sync' ? 'idle' : cur))
          }, 1500)
        }
      }
    }
    const onPointerWake = (): void => {
      activityRef.current = Date.now()
      if (activity === 'peeking') setActivity('idle')
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerWake, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerWake, true)
    }
  }, [mode, motion, activity, dragging, popoverOpen, triggerBurst, spawnParticles])

  // Autonomous Living Behavior State Machine (wandering / curious / stretching / peeking / nap)
  useEffect(() => {
    if (mode === 'off') return
    const timer = window.setInterval(() => {
      const idleFor = Date.now() - activityRef.current
      if (dragging || popoverOpen || chaseMode || treatRef.current || activity === 'flying' || activity === 'fetching_treat' || activity === 'zoomies') {
        return
      }

      if (settings.buddyNapEnabled) {
        const hour = new Date().getHours()
        const threshold = hour >= 23 ? NAP_NIGHT_MS : NAP_DAY_MS
        if (idleFor >= threshold) {
          setActivity('sleep')
          return
        }
        if (idleFor >= threshold * 0.72 && activity === 'idle') {
          setActivity('dozing')
          return
        }
      } else if (activity === 'sleep' || activity === 'dozing') {
        setActivity('idle')
      }

      if (prefersReducedMotion() || motion === 'still' || isUserTyping() || hasBlockingModal()) return

      // Edge peek when resting right against left/right wall
      const cur = bodyRef.current
      const nearLeft = Math.abs(cur.x - bounds.minX) < 12
      const nearRight = Math.abs(bounds.maxX - cur.x) < 12
      if (peekEnabled && idleFor >= PEEK_IDLE_MS && (nearLeft || nearRight) && !hovering && activity === 'idle' && Math.random() < 0.45) {
        setActivity('peeking')
        return
      }

      if (activity !== 'idle' || hovering) return

      const roll = Math.random()
      if (strollEnabled && !positionLocked && !settings.buddySnapEnabled && roll < 0.46) {
        // Pick a gentle nearby waypoint inside the safe box (staying mostly in lower/side areas so it stays polite)
        const spanX = Math.max(80, bounds.maxX - bounds.minX)
        const deltaX = (Math.random() < 0.5 ? -1 : 1) * (70 + Math.random() * Math.min(180, spanX * 0.35))
        const targetX = clamp(cur.x + deltaX, bounds.minX + 8, bounds.maxX - 8)
        const targetY = clamp(
          cur.y + (Math.random() * 64 - 32),
          Math.max(bounds.minY + 40, bounds.maxY - 220),
          bounds.maxY
        )
        wanderTargetRef.current = { x: targetX, y: targetY }
        setActivity('wandering')
      } else if (roll < 0.68) {
        setActivity('curious')
        window.setTimeout(() => setActivity((a) => (a === 'curious' ? 'idle' : a)), 2800)
      } else if (roll < 0.85) {
        setActivity('stretching')
        window.setTimeout(() => setActivity((a) => (a === 'stretching' ? 'idle' : a)), 1350)
      }
    }, 6_500)
    return () => window.clearInterval(timer)
  }, [
    mode,
    dragging,
    popoverOpen,
    chaseMode,
    activity,
    settings.buddyNapEnabled,
    settings.buddySnapEnabled,
    motion,
    bounds,
    peekEnabled,
    hovering,
    strollEnabled,
    positionLocked
  ])

  // 60fps Damped-Spring Physics Loop (active ONLY while flying, chasing, fetching treat, or wandering!)
  const physicsActive =
    mode !== 'off' &&
    !dragging &&
    (activity === 'flying' || activity === 'wandering' || activity === 'fetching_treat' || (chaseMode && !positionLocked && !popoverOpen))

  useEffect(() => {
    if (!physicsActive) return
    let rafId = 0
    let lastTime = performance.now()

    const tick = (now: number): void => {
      const dt = (now - lastTime) / 1000
      lastTime = now

      // Step bouncing snack treat if present
      let currentTreat = treatRef.current
      if (currentTreat && !currentTreat.settled) {
        currentTreat = stepTreatBounce(currentTreat, dt, bounds)
        treatRef.current = currentTreat
        setTreat(currentTreat)
      }

      if (activity === 'flying') {
        const res = stepThrowPhysics(bodyRef.current, dt, bounds)
        bodyRef.current = res.body
        setBody(res.body)
        if (res.bounced && res.bounceSpeed > 150) {
          triggerBurst('is-squish')
          playBuddySound('poke', soundEnabled)
          if (res.bounceSpeed > 320) spawnParticles('star', 3)
        }
        if (res.settled) {
          setActivity('idle')
          triggerBurst('is-squish')
          speak(getTossBounceLine(activeRole, res.bounceSpeed > 260, locale), { expression: 'standing', durationMs: 2800 })
          if (!settings.buddySnapEnabled) {
            persistFreePos(res.body.x, res.body.y)
          }
          return
        }
      } else if (activity === 'fetching_treat' && currentTreat) {
        const res = stepSeekTarget(
          bodyRef.current,
          currentTreat.x - boxSize.w * 0.35,
          currentTreat.y - boxSize.h * 0.55,
          dt,
          bounds,
          { stopRadius: 22, maxSpeed: activeRole === 'piggy' ? 420 : 320, stiffness: activeRole === 'piggy' ? 24 : 18, damping: 7.4 }
        )
        bodyRef.current = res.body
        setBody(res.body)
        if (res.arrived) {
          treatRef.current = null
          setTreat(null)
          const nowMs = Date.now()
          const streak = nowMs - fetchComboRef.current.lastAt < 6000 ? fetchComboRef.current.count + 1 : 1
          fetchComboRef.current = { count: streak, lastAt: nowMs }
          const nextAct: BuddyActivityState = activeRole === 'piggy' && streak >= 2 ? 'somersault' : 'zoomies'
          setActivity(nextAct)
          spawnParticles('heart', Math.min(7, 3 + streak))
          spawnParticles('star', Math.min(6, 2 + streak))
          playBuddySound(streak >= 3 ? 'celebrate' : 'snack', soundEnabled)
          triggerBurst('is-hop')
          addBondXp(4 + Math.min(6, streak))
          speak(getSnackReaction(activeRole, locale, streak), { expression: 'celebrate', durationMs: streak >= 3 ? 5200 : 3800, force: true })
          if (!settings.buddySnapEnabled) persistFreePos(res.body.x, res.body.y)
          window.setTimeout(() => setActivity((a) => (a === nextAct ? 'idle' : a)), nextAct === 'somersault' ? 950 : 1450)
          return
        }
      } else if (chaseMode && !positionLocked && !popoverOpen) {
        const targetX = cursorRef.current.x - boxSize.w / 2
        const targetY = cursorRef.current.y - boxSize.h / 2
        const res = stepSeekTarget(bodyRef.current, targetX, targetY, dt, bounds, {
          stopRadius: Math.max(76, boxSize.w * 0.95),
          maxSpeed: activeRole === 'piggy' ? 320 : 230,
          stiffness: activeRole === 'piggy' ? 17 : 13,
          damping: 7
        })
        bodyRef.current = res.body
        setBody(res.body)
        setActivity(res.arrived ? 'curious' : 'chasing')
      } else if (activity === 'wandering' && wanderTargetRef.current) {
        const tgt = wanderTargetRef.current
        const res = stepSeekTarget(bodyRef.current, tgt.x, tgt.y, dt, bounds, {
          stopRadius: 10,
          maxSpeed: activeRole === 'piggy' ? 155 : 105,
          stiffness: 10,
          damping: 6.5
        })
        bodyRef.current = res.body
        setBody(res.body)
        if (res.arrived) {
          wanderTargetRef.current = null
          setActivity('idle')
          if (!settings.buddySnapEnabled) persistFreePos(res.body.x, res.body.y)
          return
        }
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [
    physicsActive,
    activity,
    chaseMode,
    positionLocked,
    popoverOpen,
    bounds,
    boxSize.w,
    boxSize.h,
    soundEnabled,
    activeRole,
    locale,
    settings.buddySnapEnabled,
    triggerBurst,
    spawnParticles,
    speak,
    addBondXp,
    persistFreePos
  ])

  // Snooze expiry re-render
  useEffect(() => {
    const until = settings.buddySnoozeUntil
    if (typeof until !== 'number') return
    const delay = until - Date.now()
    if (delay <= 0) return
    const timer = window.setTimeout(() => setSnoozeTick((v) => v + 1), Math.min(delay + 60, 2_000_000_000))
    return () => window.clearTimeout(timer)
  }, [settings.buddySnoozeUntil])

  // Popover dismissal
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

  // Startup warm greeting (skipped on Settings view so it doesn't clutter Settings)
  useEffect(() => {
    if (greetedRef.current || mode === 'off') return
    if (chattiness !== 'chatty' && chattiness !== 'balanced') return
    greetedRef.current = true
    const timer = window.setTimeout(() => {
      if (hasBlockingModal() || isUserTyping() || activeView === 'settings') return
      speak(getTimeGreeting(activeRole, locale), { expression: 'standing', durationMs: 4800 })
      triggerBurst('is-hop')
    }, 1400)
    return () => window.clearTimeout(timer)
  }, [mode, activeRole, chattiness, locale, activeView, speak, triggerBurst])

  // React to workspace emitBuddyEvent calls
  useEffect(() => {
    if (!buddyEvent || !settings.buddyEventReaction || mode === 'off') return
    if (buddyEvent.id === prevBuddyEventIdRef.current) return
    prevBuddyEventIdRef.current = buddyEvent.id
    if (!ALL_BUDDY_STATES.includes(buddyEvent.type)) return
    setActivity((a) => (a === 'sleep' || a === 'dozing' || a === 'peeking' ? 'idle' : a))
    const line = getEventBuddyLine(activeRole, buddyEvent.type, locale, buddyEvent.message, buddyEvent.id)
    if (chattiness !== 'silent') {
      speak(line, {
        expression: buddyEvent.type,
        durationMs: buddyEvent.sticky ? 8000 : Math.max(buddyEvent.durationMs ?? 3200, 3200)
      })
    }
    triggerBurst(buddyEvent.type === 'celebrate' || buddyEvent.type === 'money' ? 'is-hop' : 'is-squish')
    if (buddyEvent.type === 'money') {
      spawnParticles('coin', 4)
      playBuddySound('coin', soundEnabled)
      addBondXp(3)
    } else if (buddyEvent.type === 'celebrate') {
      setActivity('zoomies')
      window.setTimeout(() => setActivity((a) => (a === 'zoomies' ? 'idle' : a)), 1450)
      spawnParticles('star', 5)
      playBuddySound('celebrate', soundEnabled)
      addBondXp(4)
    } else if (buddyEvent.type === 'archive' || buddyEvent.type === 'paper_gen' || buddyEvent.type === 'grading') {
      spawnParticles('sparkle', 3)
      playBuddySound('pop', soundEnabled)
      addBondXp(2)
    } else if (buddyEvent.type === 'cheer') {
      spawnParticles('heart', 3)
      playBuddySound('pet', soundEnabled)
      addBondXp(2)
    }
  }, [buddyEvent, settings.buddyEventReaction, mode, activeRole, locale, chattiness, soundEnabled, speak, triggerBurst, spawnParticles, addBondXp])

  // React to hideMoney privacy toggle
  useEffect(() => {
    if (prevHideMoneyRef.current === settings.hideMoney) return
    prevHideMoneyRef.current = settings.hideMoney
    if (mode === 'off' || chattiness === 'silent') return
    speak(getPrivacyLine(activeRole, settings.hideMoney, locale), { expression: 'remind', durationMs: 3200 })
    triggerBurst('is-squish')
  }, [settings.hideMoney, mode, activeRole, locale, chattiness, speak, triggerBurst])

  // Debounced reaction to theme change
  useEffect(() => {
    if (prevThemeRef.current === settings.theme) return
    prevThemeRef.current = settings.theme
    if (mode === 'off' || chattiness === 'silent') return
    const timer = window.setTimeout(() => {
      const themeInfo = getThemeById(settings.theme)
      const themeName = locale === 'en' ? themeInfo.nameEn : themeInfo.name
      const primary = themeInfo.isDark
        ? t(`换上「${themeName}」暗色护眼风啦，夜间备课眼睛更舒服～`, `Switched to "${themeName}" dark mode—easy on the eyes!`)
        : t(`新皮肤「${themeName}」真好看，心情一下子亮起来了！`, `"${themeName}" looks so fresh—love the new desk vibe!`)
      speak({ primary }, { expression: 'cheer', durationMs: 3200 })
      triggerBurst('is-hop')
    }, 450)
    return () => window.clearTimeout(timer)
  }, [settings.theme, mode, locale, chattiness, t, speak, triggerBurst])

  // Contextual view-switch comments (with interactive Pomodoro choice on Editor/Mistakes!)
  useEffect(() => {
    if (prevViewRef.current === activeView) return
    prevViewRef.current = activeView
    if (mode === 'off' || (chattiness !== 'chatty' && chattiness !== 'balanced')) return
    if (chattiness === 'balanced' && Math.random() > 0.5) return
    const comment = getViewComment(activeRole, activeView, locale)
    if (!comment) return
    speak(comment, { expression: 'standing', durationMs: comment.choices ? 6500 : 3200 })
  }, [activeView, mode, activeRole, locale, chattiness, speak])

  // Periodic idle chatter & 45-min eye-break interactive reminder
  useEffect(() => {
    if (mode === 'off' || (chattiness !== 'chatty' && chattiness !== 'balanced')) return
    const intervalMs = chattiness === 'chatty' ? 55_000 : 120_000
    const chatterTimer = window.setInterval(() => {
      if (activity === 'sleep' || popoverOpen || dragging || isUserTyping() || hasBlockingModal() || pomoRunning || activeView === 'settings') return
      const picked = getIdleChatterLine(activeRole, locale, {
        studentName: activeStudentBundle?.student.name,
        pendingReminders,
        todayLessons: todayLessonsCount
      })
      speak(picked.line, { expression: picked.expression, durationMs: picked.line.choices ? 7200 : 4200 })
    }, intervalMs)

    const breakTimer = window.setInterval(() => {
      if (activity === 'sleep' || hasBlockingModal()) return
      speak(getBreakReminderLine(activeRole, locale), { expression: 'remind', durationMs: 9000 })
      playBuddySound('chime', soundEnabled)
      triggerBurst('is-hop')
    }, BREAK_REMINDER_MS)

    return () => {
      window.clearInterval(chatterTimer)
      window.clearInterval(breakTimer)
    }
  }, [mode, activeRole, chattiness, locale, activity, popoverOpen, dragging, pomoRunning, activeView, activeStudentBundle?.student.name, pendingReminders, todayLessonsCount, soundEnabled, speak, triggerBurst])

  // Built-in Focus Pomodoro countdown
  useEffect(() => {
    if (!pomoRunning) return
    const timer = window.setInterval(() => {
      setPomoLeft((prev) => {
        if (prev <= 1) {
          setPomoRunning(false)
          setActivity('zoomies')
          window.setTimeout(() => setActivity((a) => (a === 'zoomies' ? 'idle' : a)), 1500)
          playBuddySound('celebrate', soundEnabled)
          spawnParticles('star', 6)
          triggerBurst('is-hop')
          addBondXp(10)
          speak(
            {
              primary: t('番茄钟完成！休息 5 分钟，伸个懒腰喝口水吧！', 'Focus session complete! Stretch and sip some water!'),
              choices: [{ label: t('抛颗零食奖励它', 'Reward with Treat'), action: 'toss_treat', accent: true }]
            },
            { expression: 'celebrate', durationMs: 6500, force: true }
          )
          return pomoTotal
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [pomoRunning, pomoTotal, soundEnabled, t, speak, spawnParticles, triggerBurst, addBondXp])

  const snoozed = typeof settings.buddySnoozeUntil === 'number' && Date.now() < settings.buddySnoozeUntil
  if (mode === 'off' || snoozed) return null

  // ---------- derived presentation ----------
  const reaction = settings.buddyEventReaction ? buddyEvent : null
  const reactionState: BuddyEventType | null = reaction && ALL_BUDDY_STATES.includes(reaction.type) ? reaction.type : null
  const restingState: BuddyEventType =
    activity === 'sleep' || activity === 'dozing'
      ? 'sleep'
      : fileDragOver
        ? 'archive'
        : pomoRunning
          ? 'grading'
          : hovering && settings.buddyHoverStand
            ? 'standing'
            : 'idle'
  const displayState: BuddyEventType = reactionState ?? speech?.expression ?? restingState

  const companionName = getCompanionTitle(mode, settings.buddyNicknames, locale)
  const bond = getBondLevel(settings.buddyBondXp ?? 0, locale)
  const mood = deriveBuddyMood(activity, pomoRunning, displayState, locale)
  const onRightHalf = body.x + boxSize.w / 2 >= (safe.left + safe.right) / 2

  // ---------- core playful interactions ----------
  const performPet = (zone: 'head' | 'body' = 'head'): void => {
    const now = Date.now()
    if (activity === 'shell_hide') {
      setActivity('idle')
      triggerBurst('is-hop')
      spawnParticles('heart', 3)
      playBuddySound('pet', soundEnabled)
      speak({ primary: t('探头！小龟又满血出来陪你啦～', 'Peekaboo! Turtle is back out and ready!'), poseHint: 'standing' }, { expression: 'standing', force: true })
      return
    }
    if (activity === 'sleep' || activity === 'dozing') {
      setActivity('idle')
      activityRef.current = now
      speak(getWakeFromNapLine(activeRole, locale), { expression: 'standing', durationMs: 3600, force: true })
      playBuddySound('pop', soundEnabled)
      triggerBurst('is-hop')
      return
    }
    const combo = now - comboRef.current.lastAt < 1800 ? comboRef.current.count + 1 : 1
    comboRef.current = { count: combo, lastAt: now }
    const result = getPetReaction(activeRole, combo, locale, zone)
    speak(result.line, { expression: result.expression, durationMs: combo >= 5 ? 5500 : 3400, force: true })
    spawnParticles(result.particle, combo >= 3 ? 5 : 3)
    playBuddySound(combo >= 3 ? 'celebrate' : zone === 'head' ? 'pet' : 'poke', soundEnabled)
    triggerBurst(combo >= 3 ? 'is-hop' : 'is-squish')
    if (combo === 3) {
      const nextAct: BuddyActivityState = activeRole === 'piggy' ? 'somersault' : 'zoomies'
      setActivity(nextAct)
      window.setTimeout(() => setActivity((a) => (a === nextAct ? 'idle' : a)), nextAct === 'somersault' ? 950 : 1400)
    } else if (combo >= 5 && activeRole === 'turtle') {
      setActivity('shell_hide')
    }
    addBondXp(combo >= 3 ? 3 : 2, 1)
  }

  const handleSignatureMove = (): void => {
    setPopoverOpen(false)
    setChaseMode(false)
    breatheCancelRef.current?.()
    breatheCancelRef.current = null
    if (activeRole === 'turtle') {
      if (activity === 'shell_hide') {
        performPet('head')
        return
      }
      setActivity('shell_hide')
      playBuddySound('pop', soundEnabled)
      speak(getSignatureMoveLine('turtle', locale), { expression: 'sleep', durationMs: 5200, force: true })
      addBondXp(2)
    } else {
      setActivity('somersault')
      playBuddySound('boing', soundEnabled)
      spawnParticles('star', 5)
      spawnParticles('heart', 3)
      speak(getSignatureMoveLine('piggy', locale), { expression: 'celebrate', durationMs: 4400, force: true })
      addBondXp(3)
      window.setTimeout(() => setActivity((a) => (a === 'somersault' ? 'idle' : a)), 960)
    }
  }

  const handleDance = (): void => {
    setPopoverOpen(false)
    setChaseMode(false)
    breatheCancelRef.current?.()
    breatheCancelRef.current = null
    setActivity('dancing')
    playBuddySound('celebrate', soundEnabled)
    spawnParticles('note', 5)
    speak(getDanceLine(activeRole, locale), { expression: 'cheer', durationMs: 3600, force: true })
    addBondXp(2)
    window.setTimeout(() => {
      spawnParticles('note', 4)
    }, 1100)
    window.setTimeout(() => setActivity((a) => (a === 'dancing' ? 'idle' : a)), 3200)
  }

  const handleBreatheGuide = (): void => {
    setPopoverOpen(false)
    setChaseMode(false)
    if (activity === 'breathing') {
      breatheCancelRef.current?.()
      breatheCancelRef.current = null
      setActivity('idle')
      speak({ primary: t('呼吸放松已暂停，感觉轻快一些了吗？', 'Breathing break paused—feeling lighter?'), poseHint: 'standing' }, { durationMs: 2600, force: true })
      return
    }
    breatheCancelRef.current?.()
    setActivity('breathing')
    playBuddySound('chime', soundEnabled)
    const phases = [
      { ms: 0, msg: t('呼吸引导（1/3）：跟我一起慢慢吸气 4 秒…', 'Breathe (1/3): Inhale slowly for 4s...'), pose: 'cheer' as BuddyEventType },
      { ms: 4000, msg: t('轻轻屏住呼吸 4 秒，放松肩膀…', 'Hold gently for 4s, drop your shoulders...'), pose: 'thinking' as BuddyEventType },
      { ms: 8000, msg: t('缓缓把气吐出来 4 秒，带走疲惫…', 'Exhale softly for 4s, let tension melt...'), pose: 'sleep' as BuddyEventType },
      { ms: 12000, msg: t('呼吸引导（2/3）：再深吸一口清新空气…', 'Breathe (2/3): Deep slow inhale...'), pose: 'cheer' as BuddyEventType },
      { ms: 16000, msg: t('静静停住 4 秒，心境慢下来…', 'Hold peacefully for 4s...'), pose: 'thinking' as BuddyEventType },
      { ms: 20000, msg: t('慢慢呼出 4 秒，嘴角轻轻上扬…', 'Slow exhale for 4s...'), pose: 'sleep' as BuddyEventType },
      { ms: 24000, msg: t('最后一轮（3/3）：慢慢吸气…', 'Final round (3/3): Gentle inhale...'), pose: 'cheer' as BuddyEventType },
      { ms: 28000, msg: t('屏住 4 秒，感受满满能量回来…', 'Hold 4s, feel calm returning...'), pose: 'thinking' as BuddyEventType },
      { ms: 32000, msg: t('长长吐出最后一口气…', 'Long, soft final exhale...'), pose: 'sleep' as BuddyEventType }
    ]
    const timers: Array<ReturnType<typeof setTimeout>> = []
    for (const step of phases) {
      timers.push(setTimeout(() => {
        speak({ primary: step.msg, poseHint: step.pose }, { durationMs: 4100, force: true })
      }, step.ms))
    }
    const finishTimer = setTimeout(() => {
      breatheCancelRef.current = null
      setActivity((a) => (a === 'breathing' ? 'idle' : a))
      spawnParticles('heart', 5)
      playBuddySound('celebrate', soundEnabled)
      addBondXp(8)
      speak(
        { primary: t('3 轮 4-4-4 呼吸完成！状态焕然一新，+8 默契值！', '3 rounds of 4-4-4 breathing complete! +8 Bond XP!'), poseHint: 'celebrate' },
        { expression: 'celebrate', durationMs: 4500, force: true }
      )
    }, 36000)
    breatheCancelRef.current = () => {
      timers.forEach(clearTimeout)
      clearTimeout(finishTimer)
    }
  }

  const handleDrawFortune = (): void => {
    setPopoverOpen(false)
    setActivity('shaking')
    playBuddySound('rattle', soundEnabled)
    spawnParticles('sparkle', 4)
    window.setTimeout(() => {
      setActivity((a) => (a === 'shaking' ? 'idle' : a))
      triggerBurst('is-hop')
      const fortune = drawTutorFortune(activeRole, locale)
      speak(fortune, { expression: fortune.poseHint ?? 'celebrate', durationMs: 8500, force: true })
      spawnParticles('star', 4)
      addBondXp(2)
    }, 780)
  }

  const handleTossTreat = (): void => {
    setPopoverOpen(false)
    setChaseMode(false)
    if (positionLocked) {
      // Even when locked in place, still catch snack in place with joyful celebration!
      speak(getSnackReaction(activeRole, locale), { expression: 'celebrate', durationMs: 3600, force: true })
      spawnParticles('heart', 4)
      playBuddySound('snack', soundEnabled)
      triggerBurst('is-hop')
      addBondXp(3)
      return
    }
    const dir = onRightHalf ? -1 : 1
    const distX = 140 + Math.random() * 130
    const startX = clamp(body.x + boxSize.w * 0.5 + dir * 24, bounds.minX + 20, bounds.maxX - 20)
    const floorY = clamp(body.y + boxSize.h * 0.72 + (Math.random() * 40 - 20), bounds.minY + 60, safe.bottom - 18)
    const nextTreat: TreatToyState = {
      id: ++treatIdRef.current,
      x: startX,
      y: Math.max(bounds.minY + 12, body.y - 16),
      vx: dir * (distX * 1.35),
      vy: -260,
      floorY,
      bounces: 0,
      settled: false
    }
    treatRef.current = nextTreat
    setTreat(nextTreat)
    setActivity('fetching_treat')
    playBuddySound('pop', soundEnabled)
  }

  const handleToggleChase = (): void => {
    if (positionLocked) {
      showToast(t('当前已锁定位置，先解锁才能追鼠标玩哦', 'Unlock position first to chase the cursor'))
      return
    }
    setPopoverOpen(false)
    setChaseMode((prev) => {
      const next = !prev
      if (next) {
        if (settings.buddySnapEnabled) void updateUiSettings({ buddySnapEnabled: false })
        setActivity('chasing')
        speak(
          { primary: t('追鼠标模式开启！动动鼠标，我来追你咯～', 'Cursor chase on! Wiggle your mouse—here I come!') },
          { expression: 'cheer', durationMs: 2800, force: true }
        )
        playBuddySound('pet', soundEnabled)
      } else {
        setActivity('idle')
        persistFreePos(bodyRef.current.x, bodyRef.current.y)
        speak(
          { primary: t('好哒，停下来乖乖陪你工作！', 'Okay, sitting still right here beside you!') },
          { expression: 'standing', durationMs: 2400, force: true }
        )
        playBuddySound('pop', soundEnabled)
      }
      return next
    })
  }

  const handleChoiceAction = (action: BuddyChoiceAction): void => {
    setSpeech(null)
    switch (action) {
      case 'start_pomo_15':
        setPomoTotal(15 * 60)
        setPomoLeft(15 * 60)
        setPomoRunning(true)
        playBuddySound('chime', soundEnabled)
        speak({ primary: t('15 分钟收尾冲刺开始！稳稳搞定就休息！', '15-min sprint started—let’s wrap up cleanly!') }, { expression: 'grading', force: true })
        break
      case 'start_pomo_25':
        setPomoTotal(25 * 60)
        setPomoLeft(25 * 60)
        setPomoRunning(true)
        playBuddySound('chime', soundEnabled)
        speak({ primary: t('25 分钟专注番茄钟已启动，我在旁边守着！', '25-min focus timer rolling—right beside you!') }, { expression: 'grading', force: true })
        break
      case 'drink_water':
        setActivity('zoomies')
        window.setTimeout(() => setActivity((a) => (a === 'zoomies' ? 'idle' : a)), 1400)
        spawnParticles('heart', 5)
        playBuddySound('celebrate', soundEnabled)
        addBondXp(5)
        speak({ primary: t('棒棒哒！喝完水元气回来啦，+5 默契值！', 'Awesome! Hydrated & refreshed, +5 Bond XP!') }, { expression: 'celebrate', force: true })
        break
      case 'toss_treat':
        handleTossTreat()
        break
      case 'toggle_chase':
        handleToggleChase()
        break
      case 'start_breathe':
        handleBreatheGuide()
        break
      case 'draw_fortune':
        handleDrawFortune()
        break
      case 'do_signature':
        handleSignatureMove()
        break
      case 'dismiss':
      default:
        break
    }
  }

  const handleQuickNote = (): void => {
    setPopoverOpen(false)
    setActiveView('students')
    setQuickNotesOpen(true)
    window.setTimeout(() => {
      document.querySelector<HTMLInputElement>('[data-quick-note-input]')?.focus()
    }, 90)
  }

  const handleCycleLook = (): void => {
    const idx = ALL_BUDDY_ROLES.indexOf(activeRole)
    const next: BuddyMode = ALL_BUDDY_ROLES[(idx + 1) % ALL_BUDDY_ROLES.length]
    playBuddySound('pop', soundEnabled)
    triggerBurst('is-hop')
    void updateUiSettings({ buddyMode: next })
  }

  const handleRename = (nextName: string): void => {
    void updateUiSettings({
      buddyNicknames: {
        ...(settings.buddyNicknames ?? { turtle: '', piggy: '' }),
        [activeRole]: nextName
      }
    })
    if (nextName) {
      speak({ primary: t(`以后我就叫「${nextName}」啦，请多关照！`, `Call me "${nextName}" from now on!`) }, { expression: 'celebrate', force: true })
      spawnParticles('heart', 4)
      playBuddySound('celebrate', soundEnabled)
    }
  }

  const handleSnooze = (minutes: number): void => {
    setPopoverOpen(false)
    setChaseMode(false)
    playBuddySound('pop', soundEnabled)
    void updateUiSettings({ buddySnoozeUntil: Date.now() + minutes * 60_000 })
  }

  const handleSizeChange = (nextSize: number): void => {
    const clamped = Math.round(clamp(nextSize, 48, 152))
    setLiveSizeOverride(clamped)
    if (sizeDebounceRef.current) clearTimeout(sizeDebounceRef.current)
    sizeDebounceRef.current = setTimeout(() => {
      void updateUiSettings({ buddySize: clamped })
    }, 140)
  }

  const handleSendChat = async (prompt: string): Promise<void> => {
    setChatBusy(true)
    speak({ primary: t('让我想想怎么回答你…', 'Let me think for a second...') }, { expression: 'thinking', durationMs: 12_000, force: true })
    try {
      let res = await window.tutorApi.chatWithBuddy({
        prompt,
        role: activeRole,
        nickname: companionName,
        locale,
        activeView,
        studentId: activeStudentBundle?.student.id ?? null
      })
      if (!res?.reply?.trim()) {
        res = buildLocalBuddyReply(prompt, activeRole, locale, activeStudentBundle?.student.name)
      }
      speak({ primary: res.reply }, { expression: res.expression, durationMs: 5200, force: true })
      spawnParticles('sparkle', 3)
      playBuddySound('chime', soundEnabled)
      triggerBurst('is-hop')
      addBondXp(2)
    } catch {
      const fallback = buildLocalBuddyReply(prompt, activeRole, locale, activeStudentBundle?.student.name)
      speak({ primary: fallback.reply }, { expression: fallback.expression, durationMs: 5200, force: true })
    } finally {
      setChatBusy(false)
    }
  }

  // ---------- drag & fling physics ----------
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>): void => {
    if (e.button !== 0) return
    const now = performance.now()
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: body.x,
      originY: body.y,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: now,
      vx: 0,
      vy: 0,
      moved: false
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* noop */
    }
    if (!positionLocked) {
      setDragging(true)
      setChaseMode(false)
    }
    // Long-press (>420ms without dragging) charges an elastic super jump!
    chargedReadyRef.current = false
    if (chargeTimerRef.current) clearTimeout(chargeTimerRef.current)
    if (!positionLocked && !prefersReducedMotion() && motion !== 'still') {
      chargeTimerRef.current = setTimeout(() => {
        if (dragRef.current && !dragRef.current.moved) {
          chargedReadyRef.current = true
          setPopoverOpen(false)
          setActivity('charging')
          playBuddySound('pop', soundEnabled)
        }
      }, 420)
    }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>): void => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId || positionLocked) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_TOLERANCE) return
      drag.moved = true
      chargedReadyRef.current = false
      if (chargeTimerRef.current) clearTimeout(chargeTimerRef.current)
      setPopoverOpen(false)
      setActivity('idle')
    }
    const now = performance.now()
    const dt = Math.max(0.008, (now - drag.lastTime) / 1000)
    const instVx = (e.clientX - drag.lastX) / dt
    const instVy = (e.clientY - drag.lastY) / dt
    drag.vx = drag.vx * 0.55 + instVx * 0.45
    drag.vy = drag.vy * 0.55 + instVy * 0.45
    drag.lastX = e.clientX
    drag.lastY = e.clientY
    drag.lastTime = now

    const nextX = clamp(drag.originX + dx, bounds.minX, bounds.maxX)
    const nextY = clamp(drag.originY + dy, bounds.minY, bounds.maxY)
    const nextBody: PetBodyState = {
      x: nextX,
      y: nextY,
      vx: drag.vx,
      vy: drag.vy,
      tilt: clamp(drag.vx * 0.018, -16, 16),
      facingLeft: Math.abs(drag.vx) > 40 ? drag.vx < 0 : bodyRef.current.facingLeft
    }
    bodyRef.current = nextBody
    setBody(nextBody)
  }

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>, cancelled: boolean): void => {
    if (chargeTimerRef.current) clearTimeout(chargeTimerRef.current)
    const wasCharged = chargedReadyRef.current
    chargedReadyRef.current = false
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
      setBody((prev) => ({ ...prev, tilt: 0 }))
      if (!cancelled && wasCharged) {
        // Release charged super jump!
        const jumpVx = (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 140)
        const jumpBody: PetBodyState = {
          ...bodyRef.current,
          vx: settings.buddySnapEnabled ? 0 : jumpVx,
          vy: activeRole === 'piggy' ? -640 : -540
        }
        bodyRef.current = jumpBody
        setBody(jumpBody)
        setActivity('flying')
        playBuddySound('boing', soundEnabled)
        spawnParticles('star', 5)
        speak(getSuperJumpLine(activeRole, locale), { expression: 'celebrate', durationMs: 3200, force: true })
        addBondXp(3)
        return
      }
      if (!cancelled) {
        lastPointerTapAtRef.current = Date.now()
        if (activity === 'sleep' || activity === 'dozing' || activity === 'shell_hide') {
          performPet('head')
        } else {
          setPopoverOpen((open) => !open)
          triggerBurst('is-squish')
          playBuddySound('pop', soundEnabled)
        }
      }
      return
    }

    const speed = Math.hypot(drag.vx, drag.vy)
    if (!settings.buddySnapEnabled) {
      if (speed > 170 && motion !== 'still' && !prefersReducedMotion()) {
        // Launch into damped-spring fling & bounce!
        const flung: PetBodyState = {
          ...bodyRef.current,
          vx: clamp(drag.vx, -950, 950),
          vy: clamp(drag.vy, -850, 850)
        }
        bodyRef.current = flung
        setBody(flung)
        setActivity('flying')
        playBuddySound('pop', soundEnabled)
        return
      }
      setBody((prev) => ({ ...prev, vx: 0, vy: 0, tilt: 0 }))
      triggerBurst('is-squish')
      playBuddySound('pop', soundEnabled)
      persistFreePos(bodyRef.current.x, bodyRef.current.y)
      return
    }

    // Snap mode: left / right / bottom
    const dropped = bodyRef.current
    const distLeft = Math.abs(dropped.x - bounds.minX)
    const distRight = Math.abs(bounds.maxX - dropped.x)
    const distBottom = Math.abs(bounds.maxY - dropped.y)
    let edge: BuddyEdge = distLeft < distRight ? 'left' : 'right'
    let ratio = clamp((dropped.y - bounds.minY) / Math.max(1, bounds.maxY - bounds.minY), 0.05, 0.95)
    if (distBottom < 48 && distBottom < Math.min(distLeft, distRight)) {
      edge = 'bottom'
      ratio = clamp((dropped.x - bounds.minX) / Math.max(1, bounds.maxX - bounds.minX), 0.08, 0.92)
    }
    setBody((prev) => ({ ...prev, vx: 0, vy: 0, tilt: 0 }))
    triggerBurst('is-squish')
    playBuddySound('pop', soundEnabled)
    void updateUiSettings({ buddyAnchor: { edge, ratio }, buddyFreePos: null })
  }

  const handleDoubleClick = (): void => {
    setPopoverOpen(false)
    switch (doubleClickAction) {
      case 'note':
        handleQuickNote()
        break
      case 'pomodoro':
        setPomoRunning((running) => {
          const next = !running
          speak(
            { primary: next ? t('番茄钟启动！我陪你一起专注！', 'Focus timer started! Right beside you!') : t('计时已暂停，歇一口气吧。', 'Timer paused—take a breather.') },
            { expression: next ? 'grading' : 'standing', force: true }
          )
          playBuddySound('chime', soundEnabled)
          return next
        })
        break
      case 'treat':
        handleTossTreat()
        break
      case 'chase':
        handleToggleChase()
        break
      case 'trick':
        handleSignatureMove()
        break
      case 'fortune':
        handleDrawFortune()
        break
      case 'cycle':
        handleCycleLook()
        break
      case 'pet':
      default:
        performPet('head')
        break
    }
  }

  const handleContextMenu = (e: React.MouseEvent<HTMLButtonElement>): void => {
    e.preventDefault()
    const rect = e.currentTarget.getBoundingClientRect()
    const zone: 'head' | 'body' = e.clientY - rect.top < rect.height * 0.52 ? 'head' : 'body'
    performPet(zone)
  }

  // ---------- drag & drop files directly onto Buddy to archive ----------
  const handleFileDragOver = (e: React.DragEvent<HTMLButtonElement>): void => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    if (!fileDragOver) setFileDragOver(true)
  }

  const handleFileDrop = async (e: React.DragEvent<HTMLButtonElement>): Promise<void> => {
    e.preventDefault()
    setFileDragOver(false)
    const droppedFiles = Array.from(e.dataTransfer.files ?? [])
    if (droppedFiles.length === 0) return
    if (!activeStudentBundle) {
      speak(
        { primary: t('请先选中一位学生，我再帮你把文件归档过去哦！', 'Select a student first so I know whose folder to file this into!') },
        { expression: 'remind', force: true }
      )
      return
    }
    try {
      const payloads = await filesToUploadedPayloads(droppedFiles.slice(0, 8))
      await window.tutorApi.archiveUploadedStudentFiles({
        studentId: activeStudentBundle.student.id,
        category: 'handout',
        files: payloads,
        note: t('通过小助手快捷拖放归档', 'Archived via Buddy drop')
      })
      await refreshActiveStudent()
      spawnParticles('sparkle', 5)
      playBuddySound('celebrate', soundEnabled)
      triggerBurst('is-hop')
      addBondXp(4)
      speak(
        {
          primary: t(
            `咻！已把 ${payloads.length} 份资料归档给「${activeStudentBundle.student.name}」啦！`,
            `Whoosh! Archived ${payloads.length} file(s) for ${activeStudentBundle.student.name}!`
          )
        },
        { expression: 'archive', durationMs: 4200, force: true }
      )
      showToast(t(`已通过小助手归档 ${payloads.length} 份文件`, `Archived ${payloads.length} file(s) via Buddy`))
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('归档失败', 'Archive failed'))
    }
  }

  // ---------- layout math ----------
  const quiet = prefersReducedMotion() || motion === 'still'
  const nearLeftEdge = Math.abs(body.x - bounds.minX) < 12
  const nearRightEdge = Math.abs(bounds.maxX - body.x) < 12
  const peekShiftX =
    activity === 'peeking' && !hovering && !dragging && !popoverOpen
      ? nearRightEdge
        ? Math.round(boxSize.w * 0.28)
        : nearLeftEdge
          ? -Math.round(boxSize.w * 0.28)
          : 0
      : 0

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const cardW = Math.min(17.75 * remPx, Math.max(240, vw - 24))
  const cardH = 22.5 * remPx
  const cardLeft = onRightHalf
    ? clamp(body.x - cardW - SAFE_GAP - 2, safe.left, Math.max(safe.left, safe.right - cardW))
    : clamp(body.x + boxSize.w + SAFE_GAP + 2, safe.left, Math.max(safe.left, safe.right - cardW))
  const cardTop = clamp(body.y + boxSize.h / 2 - cardH / 2, safe.top, Math.max(safe.top, safe.bottom - cardH))

  const bubbleMaxW = Math.min(18.5 * remPx, Math.max(200, vw - 32))
  const bubbleIdleLeft = onRightHalf
    ? clamp(body.x - bubbleMaxW - SAFE_GAP - 4, safe.left, Math.max(safe.left, safe.right - bubbleMaxW))
    : clamp(body.x + boxSize.w + SAFE_GAP + 4, safe.left, Math.max(safe.left, safe.right - bubbleMaxW))
  const bubbleIdleTop = clamp(body.y - 0.5 * remPx, safe.top, Math.max(safe.top, safe.bottom - 5.2 * remPx))
  const bubbleOpenAnchorTop = Math.min(body.y, cardTop)
  const bubbleOpenBottom = clamp(vh - bubbleOpenAnchorTop + 12, 16, Math.max(16, vh - safe.top - 48))
  const bubbleOpenRight = onRightHalf
    ? clamp(vw - (body.x + boxSize.w), 16, Math.max(16, vw - safe.left - bubbleMaxW))
    : undefined
  const bubbleOpenLeft = onRightHalf
    ? undefined
    : clamp(body.x, safe.left, Math.max(safe.left, safe.right - bubbleMaxW))

  const currentOpacity =
    hovering || dragging || popoverOpen || Boolean(speech) || fileDragOver || chaseMode || activity === 'fetching_treat'
      ? 1
      : activity === 'sleep'
        ? Math.min(idleOpacity, 0.82)
        : idleOpacity

  const combinedTilt = dragging || physicsActive ? body.tilt : hoverTilt
  const airborne = dragging || activity === 'flying'
  const showQuickRing = hovering && !dragging && !popoverOpen && !fileDragOver && activity !== 'flying'

  return (
    <div
      data-buddy-companion
      data-buddy-mode={mode}
      data-buddy-state={displayState}
      data-buddy-activity={activity}
      data-buddy-appearance={appearance}
      className={`tb-buddy-root ${airborne ? 'is-airborne' : ''}`}
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 35 }}
    >
      {/* Bouncing Star-Cookie Treat Toy */}
      {treat && (
        <div
          className="tb-buddy-treat"
          style={{
            left: `${treat.x}px`,
            top: `${treat.y}px`
          }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" width="24" height="24">
            <path
              d="m12 2 2.9 6.2 6.8.9-5 4.7 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.7 6.8-.9Z"
              fill="var(--accent)"
              stroke="var(--bg-card)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}

      {/* Mascot anchor container */}
      <div
        onMouseEnter={() => {
          setHovering(true)
          if (activity === 'peeking') setActivity('idle')
        }}
        onMouseLeave={() => setHovering(false)}
        style={{
          position: 'absolute',
          left: `${body.x}px`,
          top: `${body.y}px`,
          opacity: currentOpacity,
          transition:
            dragging || physicsActive || quiet
              ? 'opacity 180ms ease'
              : `left ${REPOSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), top ${REPOSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease`
        }}
      >
        {/* Running Pomodoro floating pill */}
        {pomoRunning && !popoverOpen && !showQuickRing && (
          <div
            style={{
              position: 'absolute',
              bottom: 'calc(100% + 4px)',
              left: '50%',
              transform: 'translateX(-50%)',
              pointerEvents: 'auto',
              padding: '0.12rem 0.45rem',
              borderRadius: '999px',
              background: 'var(--bg-card)',
              border: '1px solid var(--accent-border)',
              color: 'var(--accent)',
              fontSize: '0.68rem',
              fontWeight: 600,
              boxShadow: 'var(--card-shadow)',
              whiteSpace: 'nowrap'
            }}
            className="tabular-nums cursor-pointer"
            onClick={() => setPopoverOpen(true)}
            title={t('点击查看备课番茄钟', 'Open focus timer')}
          >
            {`${String(Math.floor(pomoLeft / 60)).padStart(2, '0')}:${String(pomoLeft % 60).padStart(2, '0')}`}
          </div>
        )}

        {/* Alt + Wheel live zoom indicator */}
        {zoomHintPx !== null && (
          <div
            style={{
              position: 'absolute',
              top: 'calc(100% + 4px)',
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '0.1rem 0.45rem',
              borderRadius: '999px',
              background: 'var(--bg-card)',
              border: '1px solid var(--accent-border)',
              color: 'var(--accent)',
              fontSize: '0.68rem',
              fontWeight: 600,
              pointerEvents: 'none',
              whiteSpace: 'nowrap'
            }}
            className="tabular-nums"
          >
            {zoomHintPx}px
          </div>
        )}

        {/* Prism-inspired Floating Hover Quick-Pill Ring (edge-aware so never clipped) */}
        {showQuickRing && (
          <div
            className="tb-buddy-quick-ring"
            role="toolbar"
            aria-label={t('小宠快捷互动', 'Quick pet actions')}
            style={
              onRightHalf
                ? { right: 0 }
                : { left: 0 }
            }
          >
            <button type="button" className="tb-buddy-ring-btn" onClick={() => performPet('head')}>
              ♥ {t('摸头', 'Pet')}
            </button>
            <button type="button" className="tb-buddy-ring-btn" onClick={handleTossTreat}>
              ✦ {t('抛零食', 'Treat')}
            </button>
            <button type="button" className="tb-buddy-ring-btn" onClick={handleSignatureMove}>
              {activeRole === 'piggy' ? t('翻滚', 'Flip') : t('缩壳', 'Tuck')}
            </button>
            <button type="button" className="tb-buddy-ring-btn" onClick={handleDrawFortune}>
              {t('抽签', 'Luck')}
            </button>
            <button
              type="button"
              className={`tb-buddy-ring-btn ${chaseMode ? 'is-active' : ''}`}
              onClick={handleToggleChase}
            >
              {chaseMode ? t('停追', 'Stop') : t('追鼠标', 'Chase')}
            </button>
            <button
              type="button"
              className="tb-buddy-ring-btn"
              onClick={() => setPopoverOpen(true)}
            >
              ⋯
            </button>
          </div>
        )}

        <button
          ref={mascotRef}
          type="button"
          aria-label={t(`${companionName}：左键打开互动卡，右键摸摸头，可自由抛掷`, `${companionName}: click for actions, right-click to pet, drag to toss`)}
          aria-expanded={popoverOpen}
          title={t(
            `${companionName} · 左键面板 / 右键摸头 / 拎起可抛掷滑翔 / 拖入文件归档`,
            `${companionName} · Click card / Right-click pet / Drag & toss / Drop files`
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => finishDrag(e, false)}
          onPointerCancel={(e) => finishDrag(e, true)}
          onClick={() => {
            if (Date.now() - lastPointerTapAtRef.current < 350) return
            if (activity === 'sleep' || activity === 'dozing') {
              performPet('head')
            } else {
              setPopoverOpen((open) => !open)
              triggerBurst('is-squish')
              playBuddySound('pop', soundEnabled)
            }
          }}
          onDoubleClick={handleDoubleClick}
          onContextMenu={handleContextMenu}
          onWheel={(e) => {
            if (!e.altKey) return
            e.preventDefault()
            const delta = e.deltaY < 0 ? 8 : -8
            const next = Math.round(clamp(effectiveSize + delta, 48, 152))
            handleSizeChange(next)
            setZoomHintPx(next)
            if (zoomHintTimerRef.current) clearTimeout(zoomHintTimerRef.current)
            zoomHintTimerRef.current = setTimeout(() => setZoomHintPx(null), 900)
          }}
          onDragOver={handleFileDragOver}
          onDragLeave={() => setFileDragOver(false)}
          onDrop={(e) => void handleFileDrop(e)}
          onFocus={() => setHovering(true)}
          onBlur={() => setHovering(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setPopoverOpen((open) => !open)
            }
          }}
          style={{
            position: 'relative',
            pointerEvents: 'auto',
            display: 'inline-flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            padding: 0,
            border: 'none',
            background: 'transparent',
            cursor: positionLocked ? 'pointer' : dragging ? 'grabbing' : 'grab',
            touchAction: 'none',
            transform: `translateX(${peekShiftX}px) rotate(${combinedTilt}deg) scale(${hovering && !dragging ? 1.05 : 1})`,
            transition: quiet
              ? 'none'
              : `transform var(--dur-normal, ${REPOSITION_MS}ms) cubic-bezier(0.22, 1, 0.36, 1)`
          }}
        >
          {fileDragOver && <span className="tb-buddy-drop-ring" aria-hidden="true" />}
          <BuddyParticles items={particles} />
          <BuddySprite
            role={activeRole}
            state={displayState}
            alt={t(`${companionName} · ${displayState}`, `${companionName} · ${displayState}`)}
            appearance={appearance}
            accessory={accessory}
            motion={motion}
            activity={activity}
            burstClass={burstClass}
            flipHorizontal={body.facingLeft}
            reducedMotion={prefersReducedMotion()}
            preferFreeBody={appearance === 'cutout'}
            sizePx={effectiveSize}
          />
        </button>
      </div>

      {/* Speech Bubble (with 14-pose mini avatar + interactive choice buttons) */}
      {speech ? (
        <BuddySpeechBubble
          role={activeRole}
          line={speech.line}
          left={popoverOpen ? bubbleOpenLeft : bubbleIdleLeft}
          right={popoverOpen ? bubbleOpenRight : undefined}
          top={popoverOpen ? undefined : bubbleIdleTop}
          bottom={popoverOpen ? bubbleOpenBottom : undefined}
          maxWidth={bubbleMaxW}
          tailSide={popoverOpen ? 'bottom' : onRightHalf ? 'right' : 'left'}
          onChoice={handleChoiceAction}
        />
      ) : null}

      {/* Upgraded Interactive Companion Card */}
      {popoverOpen ? (
        <BuddyActionCard
          panelRef={panelRef}
          left={cardLeft}
          top={cardTop}
          width={cardW}
          role={activeRole}
          companionName={companionName}
          mood={mood}
          bond={bond}
          petCount={settings.buddyPetCount ?? 0}
          briefing={{
            todayLessons: todayLessonsCount,
            pendingReminders,
            studentName: activeStudentBundle?.student.name ?? null
          }}
          pomodoro={{
            running: pomoRunning,
            secondsLeft: pomoLeft,
            totalSeconds: pomoTotal
          }}
          sizePx={effectiveSize}
          chaseMode={chaseMode}
          breathingActive={activity === 'breathing'}
          positionLocked={positionLocked}
          soundEnabled={soundEnabled}
          hasAiProfile={Boolean(activeApiProfile?.api_key)}
          chatBusy={chatBusy}
          onClose={() => setPopoverOpen(false)}
          onRename={handleRename}
          onPet={() => performPet('head')}
          onTossTreat={handleTossTreat}
          onToggleChase={handleToggleChase}
          onCycleLook={handleCycleLook}
          onSignatureMove={handleSignatureMove}
          onDance={handleDance}
          onBreathe={handleBreatheGuide}
          onDrawFortune={handleDrawFortune}
          onQuickNote={handleQuickNote}
          onOpenSchedule={() => {
            setPopoverOpen(false)
            setActiveView('schedule')
          }}
          onOpenReminders={() => {
            setPopoverOpen(false)
            setActiveView('students')
          }}
          onStartPomodoro={(mins) => {
            setPomoTotal(mins * 60)
            setPomoLeft(mins * 60)
            setPomoRunning(true)
            playBuddySound('chime', soundEnabled)
            speak(
              { primary: t(`开始 ${mins} 分钟备课专注！我在这儿陪你！`, `Starting a ${mins}-min focus block—I’m right here!`) },
              { expression: 'grading', force: true }
            )
          }}
          onTogglePomodoro={() => {
            setPomoRunning((v) => !v)
            playBuddySound('pop', soundEnabled)
          }}
          onResetPomodoro={() => {
            setPomoRunning(false)
            setPomoLeft(pomoTotal)
          }}
          onSizeChange={handleSizeChange}
          onToggleLock={() => {
            playBuddySound('pop', soundEnabled)
            const nextLocked = !positionLocked
            if (nextLocked) setChaseMode(false)
            void updateUiSettings({ buddyPositionLocked: nextLocked })
          }}
          onToggleSound={() => {
            const next = !soundEnabled
            if (next) playBuddySound('pet', true)
            void updateUiSettings({ buddySoundEnabled: next })
          }}
          onSnooze={handleSnooze}
          onOpenSettings={() => {
            setPopoverOpen(false)
            openSettings('buddy')
          }}
          onSendChat={(text) => void handleSendChat(text)}
        />
      ) : null}
    </div>
  )
}
