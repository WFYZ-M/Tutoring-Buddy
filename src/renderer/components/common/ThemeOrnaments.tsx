import React from 'react'
import type { ThemeId } from '@shared/types'

export type OrnamentGroup = 'botanical' | 'starlight' | 'floral' | 'breeze' | 'study'

export const THEME_ORNAMENT_MAP: Record<ThemeId, OrnamentGroup> = {
  h09: 'botanical', h06: 'botanical', m08: 'botanical', m04: 'botanical', h03: 'botanical', c07: 'botanical',
  warm: 'starlight', prism: 'starlight', d03: 'starlight', d01: 'starlight', h08: 'starlight', m07: 'starlight',
  c01: 'floral', c02: 'floral', d02: 'floral', c06: 'floral', c08: 'floral', c03: 'floral', m02: 'floral', m09: 'floral', morandi_mix: 'floral',
  k01: 'breeze', c04: 'breeze', m01: 'breeze', m03: 'breeze', m06: 'breeze', h07: 'breeze', h02: 'breeze', h04: 'breeze',
  h01: 'study', h05: 'study', c05: 'study', c09: 'study', m05: 'study'
}

export function getOrnamentGroup(theme: ThemeId): OrnamentGroup {
  return THEME_ORNAMENT_MAP[theme]
}

const motifs: Record<OrnamentGroup, React.ReactNode> = {
  botanical: <><path d="M8 38c4-12 11-20 24-28M13 29C6 29 3 24 3 18c7 0 12 4 12 10m4-8c0-7 5-12 12-13 0 7-4 12-12 14m-2 8c7-2 12 1 15 7-7 2-12 0-16-5"/><path d="M7 42h32"/></>,
  starlight: <><path d="m22 3 2.5 12.5L37 18l-12.5 2.5L22 33l-2.5-12.5L7 18l12.5-2.5zM38 30l1.5 6 6 1.5-6 1.5-1.5 6-1.5-6-6-1.5 6-1.5z"/><circle cx="7" cy="7" r="1"/><circle cx="41" cy="12" r="1"/></>,
  floral: <><path d="M23 15c-8-9-17 0-8 8-9 8 0 17 8 8 8 9 17 0 8-8 9-8 0-17-8-8Z"/><circle cx="23" cy="23" r="3"/><path d="M10 42c5-5 9-7 14-7s9 2 14 7"/></>,
  breeze: <><path d="M4 15h29c8 0 8-10 1-10-3 0-5 2-5 4M4 23h38c7 0 7 9 0 9-3 0-5-2-5-4M4 31h18"/><circle cx="7" cy="39" r="1"/><circle cx="14" cy="39" r="1"/></>,
  study: <><path d="M9 5h29v34H9zM5 10v30h28M15 13h17m-17 7h17m-17 7h12"/><path d="M5 5h4"/></>
}

export interface ThemeOrnamentsProps {
  theme: ThemeId
  enabled: boolean
  variant: 'canvas-corner' | 'focus-badge' | 'notes-edge'
  className?: string
}

export function ThemeOrnaments({ theme, enabled, variant, className = '' }: ThemeOrnamentsProps): React.ReactElement | null {
  if (!enabled) return null
  return <svg className={`theme-ornament theme-ornament-${variant} ${className}`.trim()} viewBox="0 0 48 48" fill="none" stroke="var(--ornament-color)" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{motifs[getOrnamentGroup(theme)]}</svg>
}
