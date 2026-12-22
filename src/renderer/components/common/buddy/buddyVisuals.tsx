import React, { useEffect, useState } from 'react'
import type { BuddyAccessory, BuddyAppearance, BuddyEventType, BuddyMotionLevel } from '@shared/types'
import type { BuddyActivityState, BuddyChoiceAction, BuddyLine, BuddyRole } from './buddyPersona'

const ASSET_BASE = './assets/buddy'

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

/**
 * In borderless cutout mode on the desktop, keep the pure full-body transparent `free.png`
 * across every state so no opaque sticker box ever flashes on dark or light themes.
 * In Badge mode, Expression Theater, or speech-bubble mini pose avatars, resolve all 14 scene sprites.
 */
export function spriteSrc(
  role: BuddyRole,
  state: BuddyEventType,
  options?: { reducedMotion?: boolean; preferFreeBody?: boolean }
): string {
  const reducedMotion = options?.reducedMotion ?? prefersReducedMotion()
  if (options?.preferFreeBody) {
    return `${ASSET_BASE}/${role}/free.png`
  }
  const useGif = state === 'thunder_thinking' && !reducedMotion
  return `${ASSET_BASE}/${role}/${state}.${useGif ? 'gif' : 'png'}`
}

/** Clean theme-aware fallback badge (never a broken-image icon). */
export function MascotFallback({ role }: { role: BuddyRole }): React.ReactElement {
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

export function BuddyAccessoryOverlay({
  accessory,
  appearance
}: {
  accessory: BuddyAccessory
  appearance: BuddyAppearance
}): React.ReactElement | null {
  if (accessory === 'none') return null
  const isBadge = appearance === 'badge'
  const charmWrap: React.CSSProperties = {
    position: 'absolute',
    pointerEvents: 'none',
    zIndex: 5,
    filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.16))'
  }

  switch (accessory) {
    case 'grad_cap':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true" style={{ ...charmWrap, top: '-8%', right: '-8%', width: '34%', height: 'auto', transform: 'rotate(12deg)' }}>
          <circle cx="18" cy="18" r="15" fill="var(--bg-card)" stroke="var(--accent-border)" strokeWidth="1.25" />
          <polygon points="18,9 29,14 18,19 7,14" fill="var(--accent)" opacity="0.9" />
          <path d="M12 17v4.5c2.2 1.8 9.8 1.8 12 0V17" fill="var(--accent)" opacity="0.45" />
          <path d="M27 15v6.5" stroke="var(--accent)" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="27" cy="22.5" r="1.4" fill="var(--accent)" />
        </svg>
      )
    case 'crown':
      return (
        <svg viewBox="0 0 38 24" aria-hidden="true" style={{ ...charmWrap, top: isBadge ? '-15%' : '-12%', left: '31%', width: '36%', height: 'auto', transform: 'rotate(-5deg)' }}>
          <path d="M5 20 8 8l7.5 6L19 5l3.5 9L30 8l3 12Z" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.35" strokeLinejoin="round" />
          <circle cx="19" cy="4.2" r="1.4" fill="var(--accent)" />
          <circle cx="8" cy="7" r="1.15" fill="var(--accent)" />
          <circle cx="30" cy="7" r="1.15" fill="var(--accent)" />
        </svg>
      )
    case 'star':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true" style={{ ...charmWrap, top: '-8%', right: '-8%', width: '32%', height: 'auto' }}>
          <path d="m19 4 2.8 7.2L29 14l-7.2 2.8L19 24l-2.8-7.2L9 14l7.2-2.8Z" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="m9 21 1.4 3.4L13.8 26l-3.4 1.4L9 30.8l-1.4-3.4L4.2 26l3.4-1.6Z" fill="var(--accent)" opacity="0.72" />
        </svg>
      )
    case 'bow':
      return (
        <svg viewBox="0 0 38 22" aria-hidden="true" style={{ ...charmWrap, bottom: '-4%', left: '31%', width: '36%', height: 'auto' }}>
          <path d="M19 11 7 5.5v11Zm0 0 12-5.5v11Z" fill="var(--accent-soft)" stroke="var(--alert)" strokeWidth="1.35" strokeLinejoin="round" />
          <circle cx="19" cy="11" r="2.8" fill="var(--bg-card)" stroke="var(--alert)" strokeWidth="1.3" />
        </svg>
      )
    case 'glasses':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true" style={{ ...charmWrap, bottom: '-6%', left: '-8%', width: '32%', height: 'auto' }}>
          <circle cx="18" cy="18" r="15" fill="var(--bg-card)" stroke="var(--accent-border)" strokeWidth="1.25" />
          <circle cx="13" cy="18" r="4.3" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.4" />
          <circle cx="23" cy="18" r="4.3" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.4" />
          <path d="M17.3 18h1.4" stroke="var(--accent)" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )
    case 'coffee':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true" style={{ ...charmWrap, bottom: '-6%', right: '-8%', width: '33%', height: 'auto' }}>
          <circle cx="18" cy="18" r="15" fill="var(--bg-card)" stroke="var(--accent-border)" strokeWidth="1.25" />
          <path d="M14 11c0-1.4 1.5-1.5 1.5-3M19 11c0-1.4 1.5-1.5 1.5-3" stroke="var(--accent)" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.7" />
          <path d="M11 14h11v7.5a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4V14Z" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.35" />
          <path d="M22 15.8h2a2.2 2.2 0 0 1 0 4.4h-2" fill="none" stroke="var(--accent)" strokeWidth="1.35" />
        </svg>
      )
    default:
      return null
  }
}

function stateEmoteGlyph(state: BuddyEventType, activity: BuddyActivityState): string | null {
  switch (activity) {
    case 'shell_hide': return '…'
    case 'somersault': return '↻'
    case 'dancing': return '♫'
    case 'breathing': return '○'
    case 'charging': return '↑'
    case 'shaking': return '✦'
    case 'curious': return '?'
    case 'typing_sync': return '♪'
    case 'chasing': return '✦'
    case 'fetching_treat': return '!'
    case 'zoomies': return '★'
    case 'dozing': return '·'
    default: break
  }
  switch (state) {
    case 'thunder_thinking': return '⚡'
    case 'thinking': return '…'
    case 'money': return '¥'
    case 'celebrate': return '★'
    case 'cheer': return '♥'
    case 'archive': return '✓'
    case 'paper_gen':
    case 'grading': return '✎'
    case 'remind': return '!'
    default: return null
  }
}

export function BuddySprite({
  role,
  state,
  alt,
  appearance,
  accessory = 'none',
  motion = 'lively',
  activity = 'idle',
  burstClass = '',
  flipHorizontal = false,
  reducedMotion = false,
  preferFreeBody = true,
  sizePx
}: {
  role: BuddyRole
  state: BuddyEventType
  alt: string
  appearance: BuddyAppearance
  accessory?: BuddyAccessory
  motion?: BuddyMotionLevel
  activity?: BuddyActivityState
  burstClass?: string
  flipHorizontal?: boolean
  reducedMotion?: boolean
  preferFreeBody?: boolean
  sizePx: number
}): React.ReactElement {
  const [broken, setBroken] = useState(false)
  const useFreeBody = appearance === 'cutout' && preferFreeBody
  const src = spriteSrc(role, state, { reducedMotion, preferFreeBody: useFreeBody })

  useEffect(() => {
    setBroken(false)
  }, [src])

  const effectiveMotion: BuddyMotionLevel = reducedMotion ? 'still' : motion
  const isSleeping = state === 'sleep' || activity === 'sleep' || activity === 'dozing'
  const isMoving = activity === 'wandering' || activity === 'chasing' || activity === 'fetching_treat'

  const motionClass =
    effectiveMotion === 'still'
      ? 'is-motion-still'
      : activity === 'charging'
        ? 'is-charging'
        : activity === 'shell_hide'
          ? 'is-shell-hide'
          : activity === 'somersault'
            ? 'is-somersault'
            : activity === 'dancing'
              ? 'is-dancing'
              : activity === 'breathing'
                ? 'is-breathing'
                : activity === 'shaking'
                  ? 'is-shaking'
                  : isMoving
                    ? 'is-strolling'
                    : activity === 'curious'
                      ? 'is-curious'
                      : activity === 'stretching'
                        ? 'is-stretching'
                        : activity === 'zoomies'
                          ? 'is-zoomies'
                          : isSleeping
                            ? 'is-sleeping'
                            : effectiveMotion === 'gentle'
                              ? 'is-motion-gentle'
                              : 'is-motion-lively'

  const classes = [
    'tb-buddy-figure',
    appearance === 'cutout' ? 'is-cutout' : 'is-badge',
    appearance === 'cutout' && !useFreeBody ? 'is-sticker-pose' : '',
    motionClass,
    burstClass
  ]
    .filter(Boolean)
    .join(' ')

  const emote = !reducedMotion && !isSleeping ? stateEmoteGlyph(state, activity) : null

  return (
    <span
      className={classes}
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`
      }}
    >
      {appearance === 'cutout' && <span className="tb-buddy-ground-shadow" aria-hidden="true" />}
      {(state === 'thunder_thinking' || state === 'celebrate' || activity === 'zoomies' || activity === 'breathing' || activity === 'charging') && (
        <span className="tb-buddy-halo" aria-hidden="true" />
      )}
      <span
        className="tb-buddy-art-frame"
        style={{
          position: 'relative',
          display: 'block',
          width: '100%',
          height: '100%',
          transform: flipHorizontal ? 'scaleX(-1)' : undefined,
          transition: reducedMotion ? 'none' : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)'
        }}
      >
        {broken ? (
          <MascotFallback role={role} />
        ) : (
          <img
            src={src}
            alt={alt}
            draggable={false}
            onError={() => setBroken(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: useFreeBody ? 'contain' : 'cover',
              display: 'block',
              userSelect: 'none',
              pointerEvents: 'none'
            }}
          />
        )}
      </span>
      <BuddyAccessoryOverlay accessory={accessory} appearance={appearance} />
      {emote && (
        <span className="tb-buddy-emote" aria-hidden="true">
          {emote}
        </span>
      )}
      {isSleeping && !reducedMotion && (
        <>
          <span className="tb-buddy-zzz" aria-hidden="true">z</span>
          <span className="tb-buddy-zzz is-delay" aria-hidden="true">Z</span>
        </>
      )}
    </span>
  )
}

export interface BuddyParticleItem {
  id: number
  kind: 'heart' | 'sparkle' | 'star' | 'coin' | 'dizzy' | 'note'
  dx: number
  rot: number
}

export function BuddyParticles({ items }: { items: BuddyParticleItem[] }): React.ReactElement | null {
  if (items.length === 0) return null
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible', zIndex: 6 }} aria-hidden="true">
      {items.map((p) => (
        <span
          key={p.id}
          className="tb-buddy-particle"
          style={
            {
              '--px': `${p.dx}px`,
              '--pr': `${p.rot}deg`,
              color:
                p.kind === 'heart'
                  ? 'var(--alert)'
                  : p.kind === 'coin' || p.kind === 'star'
                    ? 'var(--accent)'
                    : p.kind === 'dizzy'
                      ? 'var(--info)'
                      : 'var(--positive)'
            } as React.CSSProperties
          }
        >
          {p.kind === 'heart' && (
            <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10 17.2 8.7 16C4.1 11.8 1.5 9.4 1.5 6.4 1.5 4 3.4 2.2 5.8 2.2c1.4 0 2.7.7 3.6 1.8.9-1.1 2.2-1.8 3.6-1.8 2.4 0 4.3 1.8 4.3 4.2 0 3-2.6 5.4-7.2 9.6L10 17.2Z" />
            </svg>
          )}
          {p.kind === 'sparkle' && (
            <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor">
              <path d="m10 1 2.2 6.3L18.5 9.5l-6.3 2.2L10 18l-2.2-6.3L1.5 9.5l6.3-2.2Z" />
            </svg>
          )}
          {p.kind === 'star' && (
            <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor">
              <path d="m10 1.5 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L1.5 7.7l5.9-.8Z" />
            </svg>
          )}
          {p.kind === 'coin' && (
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="10" cy="10" r="7.5" fill="var(--accent-soft)" />
              <path d="M10 6v8M7.8 8.2c0-1 1-1.5 2.2-1.5s2.2.5 2.2 1.5-1 1.4-2.2 1.8-2.2.8-2.2 1.8 1 1.5 2.2 1.5 2.2-.6 2.2-1.5" strokeLinecap="round" />
            </svg>
          )}
          {p.kind === 'dizzy' && (
            <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M10 10c0-1.4 1.4-2.2 2.6-1.5 1.8 1 1.8 3.6 0 4.8-2.5 1.7-6 .5-6.8-2.5-1-3.7 1.8-7.4 5.7-7.4 3.5 0 6.2 2.5 6.5 6" strokeLinecap="round" />
            </svg>
          )}
          {p.kind === 'note' && (
            <svg width="13" height="13" viewBox="0 0 20 20" fill="currentColor">
              <path d="M8 14.5a2.5 2.5 0 1 1-1.5-2.3V5.5l8-1.8v7.8a2.5 2.5 0 1 1-1.5-2.3V6.1L8 7.3v7.2Z" />
            </svg>
          )}
        </span>
      ))}
    </div>
  )
}

export function BuddySpeechBubble({
  role,
  line,
  left,
  top,
  bottom,
  right,
  maxWidth,
  tailSide = 'right',
  onChoice
}: {
  role: BuddyRole
  line: BuddyLine
  left?: number
  top?: number
  bottom?: number
  right?: number
  maxWidth: number
  tailSide?: 'left' | 'right' | 'bottom'
  onChoice?: (action: BuddyChoiceAction) => void
}): React.ReactElement {
  const hasChoices = Boolean(line.choices && line.choices.length > 0 && onChoice)
  const poseAvatarSrc = line.poseHint && line.poseHint !== 'idle' && line.poseHint !== 'standing'
    ? spriteSrc(role, line.poseHint, { preferFreeBody: false })
    : null

  const tailStyle: React.CSSProperties =
    tailSide === 'bottom'
      ? {
          position: 'absolute',
          right: '24px',
          bottom: '-6px',
          width: '10px',
          height: '10px',
          background: 'var(--bg-card)',
          borderRight: '1px solid var(--accent-border)',
          borderBottom: '1px solid var(--accent-border)',
          transform: 'rotate(45deg)'
        }
      : tailSide === 'left'
        ? {
            position: 'absolute',
            left: '-6px',
            top: '16px',
            width: '10px',
            height: '10px',
            background: 'var(--bg-card)',
            borderLeft: '1px solid var(--accent-border)',
            borderBottom: '1px solid var(--accent-border)',
            transform: 'rotate(45deg)'
          }
        : {
            position: 'absolute',
            right: '-6px',
            top: '16px',
            width: '10px',
            height: '10px',
            background: 'var(--bg-card)',
            borderRight: '1px solid var(--accent-border)',
            borderTop: '1px solid var(--accent-border)',
            transform: 'rotate(45deg)'
          }

  return (
    <div
      role="status"
      aria-live="polite"
      className="tb-buddy-bubble"
      style={{
        position: 'absolute',
        ...(left != null ? { left: `${left}px` } : {}),
        ...(right != null ? { right: `${right}px` } : {}),
        ...(top != null ? { top: `${top}px` } : {}),
        ...(bottom != null ? { bottom: `${bottom}px` } : {}),
        maxWidth: `${maxWidth}px`,
        pointerEvents: hasChoices ? 'auto' : 'none',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        border: '1px solid var(--accent-border)',
        borderRadius: '12px',
        padding: '0.48rem 0.75rem',
        fontSize: '0.75rem',
        lineHeight: 1.48,
        textWrap: 'pretty',
        boxShadow: 'var(--card-shadow)',
        backdropFilter: 'var(--card-blur)',
        WebkitBackdropFilter: 'var(--card-blur)',
        zIndex: 45
      }}
    >
      <span aria-hidden="true" style={tailStyle} />
      <div className="flex items-start gap-2">
        {poseAvatarSrc && (
          <img
            src={poseAvatarSrc}
            alt=""
            draggable={false}
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '9999px',
              objectFit: 'cover',
              flexShrink: 0,
              border: '1px solid var(--accent-border)',
              marginTop: '1px'
            }}
          />
        )}
        <div className="min-w-0 flex-1">{line.primary}</div>
      </div>
      {hasChoices && line.choices && onChoice ? (
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          {line.choices.map((opt) => (
            <button
              key={opt.action + opt.label}
              type="button"
              className={opt.accent ? 'btn-primary' : 'btn-ghost'}
              style={{
                padding: '0.16rem 0.52rem',
                fontSize: '0.68rem',
                borderRadius: '999px'
              }}
              onClick={() => onChoice(opt.action)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
