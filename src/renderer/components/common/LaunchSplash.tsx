import React, { useCallback, useEffect, useRef, useState } from 'react'
import { getThemeById } from '@shared/themes'
import type { AppLocale, BuddyAppearance, BuddyMode, BuddyNicknames, SplashStyle, ThemeId, UiSettings } from '@shared/types'
import { useTutor } from '@renderer/state/TutorContext'
import { getOrnamentGroup, type OrnamentGroup } from './ThemeOrnaments'

const BOOT_CACHE_KEY = 'tb_splash_boot_cache_v1'
const VALID_SPLASH_STYLES: SplashStyle[] = ['folio', 'tiles', 'buddy', 'aperture', 'off']

interface BootSplashCache {
  theme: ThemeId
  splashStyle: SplashStyle
  buddyMode: BuddyMode
  buddyAppearance: BuddyAppearance
  buddyNicknames: BuddyNicknames
  showOrnaments: boolean
  sidebarWidth: number
  sidebarCollapsed: boolean
  locale: AppLocale
}

export function isSplashSuppressedByUrl(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const params = new URLSearchParams(window.location.search)
    return params.get('nosplash') === '1'
  } catch {
    return false
  }
}

export function readBootSplashCache(): Partial<BootSplashCache> | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(BOOT_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<BootSplashCache>
    if (parsed.splashStyle && !VALID_SPLASH_STYLES.includes(parsed.splashStyle)) {
      delete parsed.splashStyle
    }
    return parsed
  } catch {
    return null
  }
}

export function writeBootSplashCache(settings: UiSettings): void {
  if (typeof window === 'undefined') return
  try {
    const payload: BootSplashCache = {
      theme: settings.theme,
      splashStyle: settings.splashStyle,
      buddyMode: settings.buddyMode,
      buddyAppearance: settings.buddyAppearance,
      buddyNicknames: settings.buddyNicknames,
      showOrnaments: settings.showOrnaments,
      sidebarWidth: settings.sidebarWidth,
      sidebarCollapsed: settings.sidebarCollapsed,
      locale: settings.locale
    }
    window.localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify(payload))
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

/** Synchronously apply cached theme before first React paint so cold boot never flashes wrong colors. */
export function applyBootThemeSync(): void {
  if (typeof document === 'undefined') return
  const cached = readBootSplashCache()
  if (cached?.theme) {
    document.documentElement.setAttribute('data-theme', cached.theme)
  }
  if (cached?.locale) {
    document.documentElement.setAttribute('lang', cached.locale === 'en' ? 'en' : 'zh-CN')
  }
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

function brandIconSrc(mode: BuddyMode): string {
  if (mode === 'turtle') return './icons/turtle.png'
  if (mode === 'piggy') return './icons/piggy.png'
  return './icons/icon-192.png'
}

function buddySpriteSrc(mode: Exclude<BuddyMode, 'off'>, appearance: BuddyAppearance, pose: 'standing' | 'cheer'): string {
  if (appearance === 'cutout') return `./assets/buddy/${mode}/free.png`
  return `./assets/buddy/${mode}/${pose}.png`
}

function formatDateStamp(locale: AppLocale): string {
  const d = new Date()
  const pad = (n: number): string => String(n).padStart(2, '0')
  const datePart = `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
  if (locale === 'en') {
    const wk = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]
    return `${datePart} · ${wk}`
  }
  const wk = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()]
  return `${datePart} · ${wk}`
}

function buildGreeting(locale: AppLocale, studentCount: number, ready: boolean): string {
  const h = new Date().getHours()
  if (locale === 'en') {
    const period = h < 11 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
    if (ready && studentCount > 0) {
      return `${period} · ${studentCount} ${studentCount === 1 ? 'student dossier' : 'student dossiers'} ready`
    }
    return `${period} · Opening your tutoring desk`
  }
  const period = h < 11 ? '早安' : h < 18 ? '午安' : '晚安'
  if (ready && studentCount > 0) {
    return `${period}，${studentCount} 位学生档案已就位`
  }
  return `${period}，正在展开今日教案桌`
}

function buildBuddyBubble(
  locale: AppLocale,
  mode: BuddyMode,
  nicknames: BuddyNicknames,
  studentCount: number,
  ready: boolean
): { prefix: string; highlight: string; suffix: string } {
  const defaultName =
    mode === 'turtle'
      ? locale === 'en' ? 'Turtle' : '小乌龟'
      : mode === 'piggy'
      ? locale === 'en' ? 'Piggy' : '小猪'
      : 'Tutoring Buddy'
  const custom = mode === 'turtle' ? nicknames.turtle.trim() : mode === 'piggy' ? nicknames.piggy.trim() : ''
  const name = custom || defaultName

  if (locale === 'en') {
    if (ready && studentCount > 0) {
      return { prefix: `${name} checked in · `, highlight: `${studentCount} students`, suffix: ' ready on your desk' }
    }
    return { prefix: `${name} is ready · `, highlight: 'Tutoring Desk', suffix: ' opening' }
  }
  if (ready && studentCount > 0) {
    return { prefix: `${name}已签到 · `, highlight: `${studentCount} 位学生`, suffix: ' 档案就绪' }
  }
  return { prefix: `${name}已就位 · `, highlight: '今日备课本', suffix: ' 展开中' }
}

const ORNAMENT_PATHS: Record<OrnamentGroup, React.ReactNode> = {
  botanical: (
    <>
      <path d="M8 38c4-12 11-20 24-28M13 29C6 29 3 24 3 18c7 0 12 4 12 10m4-8c0-7 5-12 12-13 0 7-4 12-12 14m-2 8c7-2 12 1 15 7-7 2-12 0-16-5" />
      <path d="M7 42h32" />
    </>
  ),
  starlight: (
    <>
      <path d="m22 3 2.5 12.5L37 18l-12.5 2.5L22 33l-2.5-12.5L7 18l12.5-2.5zM38 30l1.5 6 6 1.5-6 1.5-1.5 6-1.5-6-6-1.5 6-1.5z" />
      <circle cx="7" cy="7" r="1" />
      <circle cx="41" cy="12" r="1" />
    </>
  ),
  floral: (
    <>
      <path d="M23 15c-8-9-17 0-8 8-9 8 0 17 8 8 8 9 17 0 8-8 9-8 0-17-8-8Z" />
      <circle cx="23" cy="23" r="3" />
      <path d="M10 42c5-5 9-7 14-7s9 2 14 7" />
    </>
  ),
  breeze: (
    <>
      <path d="M4 15h29c8 0 8-10 1-10-3 0-5 2-5 4M4 23h38c7 0 7 9 0 9-3 0-5-2-5-4M4 31h18" />
      <circle cx="7" cy="39" r="1" />
      <circle cx="14" cy="39" r="1" />
    </>
  ),
  study: (
    <>
      <path d="M9 5h29v34H9zM5 10v30h28M15 13h17m-17 7h17m-17 7h12" />
      <path d="M5 5h4" />
    </>
  )
}

function getShellElement(): HTMLElement | null {
  return typeof document !== 'undefined' ? document.querySelector<HTMLElement>('.app-shell') : null
}

function clearShellSplashClasses(): void {
  const shell = getShellElement()
  if (shell) {
    shell.classList.remove('tb-splash-under-tiles', 'tb-splash-under-aperture', 'is-clearing')
  }
  const brandAnchor = document.querySelector<HTMLElement>('[data-brand-icon-anchor]')
  if (brandAnchor) brandAnchor.style.opacity = ''
  const buddyAnchor = document.querySelector<HTMLElement>('[data-buddy-companion]')
  if (buddyAnchor) buddyAnchor.style.opacity = ''
}

export interface LaunchSplashProps {
  onVisibilityChange?: (visible: boolean) => void
}

export function LaunchSplash({ onVisibilityChange }: LaunchSplashProps): React.ReactElement | null {
  const { loading, settings, students, splashReplayNonce } = useTutor()
  const suppressed = isSplashSuppressedByUrl()

  const cachedRef = useRef<Partial<BootSplashCache> | null>(readBootSplashCache())
  const initialStyle: SplashStyle = suppressed
    ? 'off'
    : (cachedRef.current?.splashStyle ?? settings.splashStyle ?? 'folio')

  const [runId, setRunId] = useState<number>(() => (initialStyle === 'off' ? 0 : 1))
  const [activeStyle, setActiveStyle] = useState<SplashStyle>(initialStyle)
  const [visible, setVisible] = useState<boolean>(initialStyle !== 'off')
  const [phase, setPhase] = useState<'init' | 'mid' | 'detail' | 'exiting'>('init')
  const [skipping, setSkipping] = useState(false)
  const [minHoldDone, setMinHoldDone] = useState(false)
  const [buddyPose, setBuddyPose] = useState<'standing' | 'cheer'>('standing')

  const isReplayRef = useRef(false)
  const lastReplayNonceRef = useRef(splashReplayNonce)
  const buddyFigureRef = useRef<HTMLDivElement | null>(null)
  const apertureIconRef = useRef<HTMLDivElement | null>(null)
  const timersRef = useRef<number[]>([])
  const exitStartedRef = useRef(false)

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
  }, [])

  const schedule = useCallback((ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms)
    timersRef.current.push(id)
    return id
  }, [])

  const finishImmediately = useCallback(() => {
    clearAllTimers()
    clearShellSplashClasses()
    setVisible(false)
    setSkipping(false)
    exitStartedRef.current = false
  }, [clearAllTimers])

  const skipNow = useCallback(() => {
    if (!visible || skipping) return
    clearAllTimers()
    clearShellSplashClasses()
    setSkipping(true)
    schedule(230, finishImmediately)
  }, [visible, skipping, clearAllTimers, schedule, finishImmediately])

  useEffect(() => {
    onVisibilityChange?.(visible)
  }, [visible, onVisibilityChange])

  // If cold boot finishes and the user actually had splashStyle === 'off' saved in DB (not yet in localStorage), exit quietly.
  useEffect(() => {
    if (!loading && !isReplayRef.current && visible && settings.splashStyle === 'off') {
      finishImmediately()
    }
  }, [loading, visible, settings.splashStyle, finishImmediately])

  // Trigger a live replay when requested from Settings › Appearance.
  useEffect(() => {
    if (splashReplayNonce === lastReplayNonceRef.current) return
    lastReplayNonceRef.current = splashReplayNonce
    if (suppressed) return
    const nextStyle = settings.splashStyle
    if (nextStyle === 'off') return
    isReplayRef.current = true
    clearAllTimers()
    clearShellSplashClasses()
    exitStartedRef.current = false
    setSkipping(false)
    setActiveStyle(nextStyle)
    setPhase('init')
    setMinHoldDone(false)
    setBuddyPose('standing')
    setVisible(true)
    setRunId((n) => n + 1)
  }, [splashReplayNonce, settings.splashStyle, suppressed, clearAllTimers])

  // Effective settings: use cached settings while initial DB bootstrap is still loading, then live settings.
  const effectiveTheme: ThemeId = loading && cachedRef.current?.theme ? cachedRef.current.theme : settings.theme
  const effectiveBuddyMode: BuddyMode = loading && cachedRef.current?.buddyMode ? cachedRef.current.buddyMode : settings.buddyMode
  const effectiveAppearance: BuddyAppearance =
    loading && cachedRef.current?.buddyAppearance ? cachedRef.current.buddyAppearance : settings.buddyAppearance
  const effectiveNicknames: BuddyNicknames =
    loading && cachedRef.current?.buddyNicknames ? cachedRef.current.buddyNicknames : settings.buddyNicknames
  const effectiveOrnaments: boolean =
    loading && typeof cachedRef.current?.showOrnaments === 'boolean' ? cachedRef.current.showOrnaments : settings.showOrnaments
  const effectiveSidebarWidth: number =
    loading && typeof cachedRef.current?.sidebarWidth === 'number' ? cachedRef.current.sidebarWidth : settings.sidebarWidth
  const effectiveSidebarCollapsed: boolean =
    loading && typeof cachedRef.current?.sidebarCollapsed === 'boolean'
      ? cachedRef.current.sidebarCollapsed
      : settings.sidebarCollapsed
  const effectiveLocale: AppLocale = loading && cachedRef.current?.locale ? cachedRef.current.locale : settings.locale

  const reduced = prefersReducedMotion()
  const rawVersion = typeof __TB_BUILD_VERSION__ === 'string' && __TB_BUILD_VERSION__ ? __TB_BUILD_VERSION__ : '1.3.0'
  const shortVersion = rawVersion.replace(/^v/i, '').split('.').slice(0, 3).join('.')
  const buddyModeRef = useRef<BuddyMode>(effectiveBuddyMode)
  buddyModeRef.current = effectiveBuddyMode

  // Phase 1: Entrance & hold beat per active splash style
  useEffect(() => {
    if (!visible || runId === 0 || activeStyle === 'off') return
    clearAllTimers()
    exitStartedRef.current = false
    setPhase('init')
    setMinHoldDone(false)
    setBuddyPose('standing')

    if (reduced) {
      schedule(260, () => setMinHoldDone(true))
      return () => clearAllTimers()
    }

    const shell = getShellElement()
    if (activeStyle === 'tiles' && shell) {
      shell.classList.add('tb-splash-under-tiles')
    } else if (activeStyle === 'aperture' && shell) {
      shell.classList.add('tb-splash-under-aperture')
      const brandAnchor = document.querySelector<HTMLElement>('[data-brand-icon-anchor]')
      if (brandAnchor) brandAnchor.style.opacity = '0'
    } else if (activeStyle === 'buddy') {
      const target =
        buddyModeRef.current === 'off'
          ? document.querySelector<HTMLElement>('[data-brand-icon-anchor]')
          : document.querySelector<HTMLElement>('[data-buddy-companion]')
      if (target) target.style.opacity = '0'
    }

    let raf2 = 0
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setPhase('mid')
      })
    })

    if (activeStyle === 'folio') {
      schedule(260, () => setPhase('detail'))
      schedule(1020, () => setMinHoldDone(true))
    } else if (activeStyle === 'tiles') {
      schedule(320, () => setPhase('detail'))
      schedule(860, () => setMinHoldDone(true))
    } else if (activeStyle === 'buddy') {
      schedule(240, () => setBuddyPose('cheer'))
      schedule(400, () => setPhase('detail'))
      schedule(1000, () => setMinHoldDone(true))
    } else if (activeStyle === 'aperture') {
      schedule(200, () => setPhase('detail'))
      schedule(560, () => setMinHoldDone(true))
    }

    // Hard failsafe so splash can never hang indefinitely even if bootstrap fails.
    schedule(4000, finishImmediately)

    return () => {
      window.cancelAnimationFrame(raf1)
      window.cancelAnimationFrame(raf2)
      clearAllTimers()
    }
  }, [runId, visible, activeStyle, reduced, clearAllTimers, schedule, finishImmediately])

  // Phase 2: Coordinated exit once BOTH minimum ceremonial beat AND bootstrap loading are ready
  useEffect(() => {
    if (!visible || skipping || !minHoldDone) return
    if (!isReplayRef.current && loading) return
    if (exitStartedRef.current) return
    exitStartedRef.current = true

    if (reduced) {
      setPhase('exiting')
      schedule(320, finishImmediately)
      return
    }

    if (activeStyle === 'folio') {
      setPhase('exiting')
      schedule(460, finishImmediately)
      return
    }

    if (activeStyle === 'tiles') {
      setPhase('exiting')
      const shell = getShellElement()
      if (shell) shell.classList.remove('tb-splash-under-tiles')
      schedule(400, finishImmediately)
      return
    }

    if (activeStyle === 'buddy') {
      const figureEl = buddyFigureRef.current
      const targetEl =
        buddyModeRef.current === 'off'
          ? document.querySelector<HTMLElement>('[data-brand-icon-anchor]')
          : document.querySelector<HTMLElement>('[data-buddy-companion]')

      setPhase('exiting')
      if (figureEl && targetEl) {
        const fromRect = figureEl.getBoundingClientRect()
        const toRect = targetEl.getBoundingClientRect()
        if (fromRect.width > 0 && toRect.width > 0) {
          const dx = toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2)
          const dy = toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2)
          const scale = Math.max(0.32, Math.min(0.95, toRect.height / Math.max(1, fromRect.height)))
          figureEl.style.animation = 'none'
          figureEl.style.opacity = '1'
          figureEl.style.transformOrigin = 'center center'
          figureEl.style.transition = 'transform 440ms cubic-bezier(0.22, 1, 0.36, 1)'
          window.requestAnimationFrame(() => {
            figureEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${scale.toFixed(3)})`
          })
        }
      }
      schedule(420, () => {
        if (targetEl) targetEl.style.opacity = ''
      })
      schedule(480, finishImmediately)
      return
    }

    if (activeStyle === 'aperture') {
      const iconEl = apertureIconRef.current
      const targetEl = document.querySelector<HTMLElement>('[data-brand-icon-anchor]')
      const shell = getShellElement()
      if (shell) shell.classList.add('is-clearing')
      setPhase('exiting')
      if (iconEl && targetEl) {
        const fromRect = iconEl.getBoundingClientRect()
        const toRect = targetEl.getBoundingClientRect()
        if (fromRect.width > 0 && toRect.width > 0) {
          const dx = toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2)
          const dy = toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2)
          const scale = toRect.width / Math.max(1, fromRect.width)
          iconEl.style.transition = 'transform 290ms cubic-bezier(0.22, 1, 0.36, 1)'
          window.requestAnimationFrame(() => {
            iconEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${scale.toFixed(3)})`
          })
        }
      }
      schedule(280, () => {
        if (targetEl) targetEl.style.opacity = ''
      })
      schedule(330, finishImmediately)
    }
  }, [visible, skipping, minHoldDone, loading, reduced, activeStyle, schedule, finishImmediately])

  // Keyboard skip (Escape / Space / Enter)
  useEffect(() => {
    if (!visible) return
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        skipNow()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [visible, skipNow])

  // Ensure classes are always cleaned up on unmount
  useEffect(() => {
    return () => {
      clearAllTimers()
      clearShellSplashClasses()
    }
  }, [clearAllTimers])

  if (!visible || activeStyle === 'off') return null

  const themeOption = getThemeById(effectiveTheme)
  const themeLabel = effectiveLocale === 'en' ? themeOption.nameEn : themeOption.name
  const ornamentGroup = getOrnamentGroup(effectiveTheme)
  const skipLabel = effectiveLocale === 'en' ? 'Click or press Esc to skip' : '点击任意处跳过'

  return (
    <div
      className={`tb-splash-root${skipping ? ' is-skipping' : ''}`}
      data-launch-splash={activeStyle}
      role="status"
      aria-label={effectiveLocale === 'en' ? 'Opening Tutoring Buddy' : '正在打开 Tutoring Buddy'}
      onClick={skipNow}
    >
      {reduced ? (
        <div className={`tb-splash-reduced${phase === 'exiting' ? ' is-exiting' : ''}`}>
          <div className="tb-splash-coin" style={{ width: 52, height: 52 }}>
            <img src={brandIconSrc(effectiveBuddyMode)} alt="Tutoring Buddy" />
          </div>
          <div className="tb-splash-reduced-title">
            Tutoring <em>Buddy</em>
          </div>
        </div>
      ) : activeStyle === 'folio' ? (
        <div
          className={`tb-splash-folio${phase !== 'init' ? ' is-opened' : ''}${
            phase === 'detail' || phase === 'exiting' ? ' is-inked' : ''
          }${phase === 'exiting' ? ' is-exiting' : ''}`}
          style={
            {
              '--tb-folio-spine-w': `${effectiveSidebarCollapsed ? 64 : effectiveSidebarWidth}px`
            } as React.CSSProperties
          }
        >
          <div className={`tb-folio-spine${effectiveSidebarCollapsed ? ' is-narrow' : ''}`}>
            <div className="tb-folio-spine-top">
              <div className="tb-folio-spine-badge">
                <img src={brandIconSrc(effectiveBuddyMode)} alt="" />
              </div>
              <span className="tb-folio-spine-label">FOLIO · {shortVersion}</span>
            </div>
            <div className="tb-folio-ribbon" />
            <div className="tb-folio-spine-bottom">TUTOR DESK</div>
          </div>

          <div className="tb-folio-page">
            <div className="tb-folio-meta">
              <span>{formatDateStamp(effectiveLocale)}</span>
              <span>{themeLabel}</span>
            </div>

            <div className="tb-folio-hero">
              <div className="tb-folio-rule" />
              <div className="tb-folio-title-mask">
                <h1 className="tb-folio-title">
                  Tutoring <em>Buddy</em>
                </h1>
              </div>
              <p className="tb-folio-greeting">{buildGreeting(effectiveLocale, students.length, !loading)}</p>
            </div>

            {effectiveOrnaments && (
              <div className="tb-folio-ornament" aria-hidden="true">
                <svg
                  viewBox="0 0 48 48"
                  fill="none"
                  stroke="var(--ornament-color)"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {ORNAMENT_PATHS[ornamentGroup]}
                </svg>
              </div>
            )}

            <span className="tb-splash-skip">{skipLabel}</span>
          </div>
        </div>
      ) : activeStyle === 'tiles' ? (
        <div
          className={`tb-splash-tiles${phase !== 'init' ? ' is-assembled' : ''}${
            phase === 'detail' || phase === 'exiting' ? ' is-detail' : ''
          }${phase === 'exiting' ? ' is-exiting' : ''}`}
        >
          <div className="tb-tiles-wrap">
            <div className="tb-tiles-grid">
              <div className="tb-tile-seam-h" />
              <div className="tb-tile-seam-v" />

              {effectiveBuddyMode !== 'off' && (
                <div className="tb-tile-peek" aria-hidden="true">
                  {effectiveAppearance === 'cutout' ? (
                    <div className="tb-splash-cutout">
                      <img src={buddySpriteSrc(effectiveBuddyMode, 'cutout', 'cheer')} alt="" />
                    </div>
                  ) : (
                    <div className="tb-splash-coin">
                      <img src={buddySpriteSrc(effectiveBuddyMode, 'badge', 'cheer')} alt="" />
                    </div>
                  )}
                </div>
              )}

              <div className="tb-tile-card" data-q="0" style={{ transitionDelay: '0ms' }}>
                <div className="tb-tile-head">
                  <div className="tb-tile-bar" style={{ background: 'var(--sec-basic)' }} />
                  <svg className="tb-tile-ico" viewBox="0 0 24 24" fill="none" stroke="var(--sec-basic)" strokeWidth="1.8" strokeLinecap="round">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M5 20c1.5-3.5 4-5 7-5s5.5 1.5 7 5" />
                  </svg>
                </div>
                <div className="tb-tile-mid">
                  <div className="tb-tile-lines">
                    <span style={{ width: '76%' }} />
                    <span style={{ width: '52%' }} />
                  </div>
                </div>
                <div className="tb-tile-lbl">{effectiveLocale === 'en' ? 'Profile' : '档案'}</div>
              </div>

              <div className="tb-tile-card" data-q="1" style={{ transitionDelay: '35ms' }}>
                <div className="tb-tile-head">
                  <div className="tb-tile-bar" style={{ background: 'var(--sec-calendar)' }} />
                  <svg className="tb-tile-ico" viewBox="0 0 24 24" fill="none" stroke="var(--sec-calendar)" strokeWidth="1.8" strokeLinecap="round">
                    <path d="M4 17l5-5 4 3 7-8" />
                    <path d="M16 7h4v4" />
                  </svg>
                </div>
                <div className="tb-tile-mid">
                  <svg width="100%" height="22" viewBox="0 0 80 22" fill="none">
                    <polyline
                      points="2,18 20,13 38,15 56,7 78,4"
                      stroke="var(--sec-calendar)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <div className="tb-tile-lbl">{effectiveLocale === 'en' ? 'Teaching' : '教学'}</div>
              </div>

              <div className="tb-tile-card" data-q="2" style={{ transitionDelay: '70ms' }}>
                <div className="tb-tile-head">
                  <div className="tb-tile-bar" style={{ background: 'var(--sec-ledger)' }} />
                  <svg className="tb-tile-ico" viewBox="0 0 24 24" fill="none" stroke="var(--sec-ledger)" strokeWidth="1.8" strokeLinecap="round">
                    <rect x="3" y="6" width="18" height="13" rx="2.5" />
                    <path d="M15 12.5h4" />
                  </svg>
                </div>
                <div className="tb-tile-mid">
                  <div className="tb-tile-lines">
                    <span style={{ width: '62%', background: 'var(--sec-ledger)', opacity: 0.45 }} />
                    <span style={{ width: '86%' }} />
                  </div>
                </div>
                <div className="tb-tile-lbl">{effectiveLocale === 'en' ? 'Ledger' : '财务'}</div>
              </div>

              <div className="tb-tile-card" data-q="3" style={{ transitionDelay: '105ms' }}>
                <div className="tb-tile-head">
                  <div className="tb-tile-bar" style={{ background: 'var(--sec-weakness)' }} />
                  <svg className="tb-tile-ico" viewBox="0 0 24 24" fill="none" stroke="var(--sec-weakness)" strokeWidth="1.8" strokeLinecap="round">
                    <path d="M18 15H6l1.5-2.5V10a4.5 4.5 0 0 1 9 0v2.5z" />
                    <path d="M10 18a2 2 0 0 0 4 0" />
                  </svg>
                </div>
                <div className="tb-tile-mid">
                  <div className="tb-tile-dots">
                    <i />
                    <span />
                  </div>
                </div>
                <div className="tb-tile-lbl">{effectiveLocale === 'en' ? 'Memo' : '提醒'}</div>
                {effectiveBuddyMode === 'off' && effectiveOrnaments && (
                  <svg
                    className="tb-tile-ornament"
                    viewBox="0 0 48 48"
                    fill="none"
                    stroke="var(--ornament-color)"
                    strokeWidth="1.35"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {ORNAMENT_PATHS[ornamentGroup]}
                  </svg>
                )}
              </div>
            </div>

            <div className="tb-tiles-wordmark">
              <span className="tb-tiles-title">TUTORING BUDDY</span>
              <span className="tb-tiles-ver">· {shortVersion}</span>
            </div>
          </div>

          <span className="tb-splash-skip">{skipLabel}</span>
        </div>
      ) : activeStyle === 'buddy' ? (
        (() => {
          const bubble = buildBuddyBubble(effectiveLocale, effectiveBuddyMode, effectiveNicknames, students.length, !loading)
          const useCutout = effectiveBuddyMode !== 'off' && effectiveAppearance === 'cutout'
          return (
            <div
              className={`tb-splash-buddy${phase !== 'init' ? ' is-landed' : ''}${
                phase === 'detail' || phase === 'exiting' ? ' is-greet' : ''
              }${phase === 'exiting' ? ' is-flying' : ''}`}
            >
              <div className="tb-buddy-backdrop" />
              <div className="tb-buddy-stage">
                <div className="tb-buddy-bubble">
                  {bubble.prefix}
                  <strong>{bubble.highlight}</strong>
                  {bubble.suffix}
                </div>

                <div className="tb-buddy-clip">
                  <div
                    ref={buddyFigureRef}
                    className={`tb-buddy-figure${effectiveBuddyMode === 'off' ? ' is-off' : useCutout ? ' is-cutout' : ' is-badge'}`}
                  >
                    {effectiveBuddyMode === 'off' ? (
                      <div className="tb-splash-coin">
                        <img src="./icons/icon-192.png" alt="Tutoring Buddy" />
                      </div>
                    ) : useCutout ? (
                      <div className="tb-splash-cutout">
                        <img src={buddySpriteSrc(effectiveBuddyMode, 'cutout', buddyPose)} alt="Tutoring Buddy" />
                      </div>
                    ) : (
                      <div className="tb-splash-coin">
                        <img src={buddySpriteSrc(effectiveBuddyMode, 'badge', buddyPose)} alt="Tutoring Buddy" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="tb-buddy-horizon">
                  <div className="tb-buddy-filament" />
                </div>
              </div>

              <div className="tb-buddy-stamp">
                <span className="tb-buddy-stamp-dot" />
                <div className="tb-buddy-stamp-text">
                  <strong>TUTORING BUDDY</strong>
                  <small>LOCAL DESK · v{shortVersion}</small>
                </div>
              </div>

              <span className="tb-splash-skip">{skipLabel}</span>
            </div>
          )
        })()
      ) : (
        <div
          className={`tb-splash-aperture${phase !== 'init' ? ' is-locked' : ''}${
            phase === 'detail' || phase === 'exiting' ? ' is-revealed' : ''
          }${phase === 'exiting' ? ' is-docking' : ''}`}
        >
          <div className="tb-aperture-tint" />
          <div className="tb-aperture-blur" />

          <div className="tb-aperture-reticle">
            <span className="tb-aperture-corner tl" />
            <span className="tb-aperture-corner tr" />
            <span className="tb-aperture-corner bl" />
            <span className="tb-aperture-corner br" />
            <div className="tb-aperture-pill">
              <div className="tb-aperture-icon" ref={apertureIconRef}>
                <img src={brandIconSrc(effectiveBuddyMode)} alt="Tutoring Buddy" />
              </div>
              <div className="tb-aperture-label">
                <span className="tb-aperture-name">Tutoring Buddy</span>
                <span className="tb-aperture-sub">
                  {effectiveLocale === 'en' ? `Local Tutor Desk · v${shortVersion}` : `本地家教工作台 · v${shortVersion}`}
                </span>
              </div>
            </div>
          </div>

          <span className="tb-splash-skip">{skipLabel}</span>
        </div>
      )}
    </div>
  )
}
