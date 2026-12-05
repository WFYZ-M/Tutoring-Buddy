import React, { useCallback, useEffect, useRef, useState } from 'react'
import { THEME_GROUPS } from '@shared/themes'
import type { ThemeGroup } from '@shared/themes'
import { useTutor } from '../../state/TutorContext'
import { MoonIcon, RotateCcwIcon } from '../common/Icons'

/* ------------------------------------------------------------------ */
/* Shared settings primitives (reused by every settings section)       */
/* ------------------------------------------------------------------ */

/** Apply to the wrapper of a section body: draws 1px dividers between rows. */
export const SECTION_BODY_CLASS = 'divide-y divide-[color:var(--border-subtle)]'

export function SettingRow({
  title,
  desc,
  children,
  stacked = false,
  dimmed = false,
  id
}: {
  title?: React.ReactNode
  desc?: React.ReactNode
  children?: React.ReactNode
  stacked?: boolean
  dimmed?: boolean
  id?: string
}): React.ReactElement {
  return (
    <div
      id={id}
      className={`flex gap-x-4 gap-y-2.5 ${stacked ? 'flex-col' : 'flex-wrap items-center justify-between'}`}
      style={{ padding: '0.875rem 0', opacity: dimmed ? 0.5 : 1, transition: 'opacity 0.15s ease' }}
    >
      {(title || desc) && (
        <div className="min-w-0" style={{ flex: stacked ? undefined : '1 1 12rem' }}>
          {title && (
            <div className="font-medium" style={{ fontSize: '0.875rem', color: 'var(--text-primary)' }}>
              {title}
            </div>
          )}
          {desc && (
            <div
              style={{ fontSize: '0.75rem', lineHeight: 1.55, marginTop: '0.125rem', color: 'var(--text-secondary)' }}
            >
              {desc}
            </div>
          )}
        </div>
      )}
      {children}
    </div>
  )
}

export function SwitchControl({
  checked,
  onChange,
  disabled = false,
  label
}: {
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
  label: string
}): React.ReactElement {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      style={{
        position: 'relative',
        flexShrink: 0,
        width: '2.5rem',
        height: '1.375rem',
        borderRadius: 999,
        border: `1px solid ${checked ? 'var(--accent)' : 'var(--border-subtle)'}`,
        background: checked ? 'var(--accent)' : 'var(--bg-card-inner)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.55 : 1,
        transition: 'background-color 0.15s ease, border-color 0.15s ease'
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: '50%',
          left: checked ? 'calc(100% - 1.0625rem)' : '0.1875rem',
          width: '0.875rem',
          height: '0.875rem',
          borderRadius: 999,
          transform: 'translateY(-50%)',
          background: checked ? 'var(--bg-card)' : 'var(--text-muted)',
          transition: 'left 0.15s ease, background-color 0.15s ease'
        }}
      />
    </button>
  )
}

/** Honest "not wired yet" badge used by Sync / About update slots. */
export function PreviewBadge({ compact = false }: { compact?: boolean }): React.ReactElement {
  const { t } = useTutor()
  return (
    <span
      className="pill pill-info"
      style={compact ? { fontSize: '0.6875rem', padding: '0 0.4rem' } : undefined}
      title={t('该功能尚未启用，将在后续版本提供', 'Not enabled yet — coming in a later release')}
    >
      {t('Preview / 即将支持', 'Preview / Coming soon')}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Appearance                                                          */
/* ------------------------------------------------------------------ */

const ZH_GROUP_TITLES: Record<string, string> = {
  'Mineral & Contrast': '矿物与撞色',
  'Morandi Frosted': '莫兰迪磨砂',
  Dark: '暗色夜间'
}

const SCALE_MIN = 85
const SCALE_MAX = 125
const SCALE_DEBOUNCE_MS = 150

export function AppearanceSection(): React.ReactElement {
  const { t, locale, settings, setTheme, setLocale, updateUiSettings } = useTutor()

  /* ---- UI scale: live feedback while dragging, debounced persistence ---- */
  const [scalePct, setScalePct] = useState(() => Math.round(settings.uiScale * 100))
  const pendingRef = useRef<number | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const updateRef = useRef(updateUiSettings)
  updateRef.current = updateUiSettings

  // Follow external changes (Ctrl + / - / 0, A- / A+) when no local edit is pending.
  useEffect(() => {
    if (pendingRef.current === null) setScalePct(Math.round(settings.uiScale * 100))
  }, [settings.uiScale])

  const flush = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
    const pct = pendingRef.current
    pendingRef.current = null
    if (pct !== null) void updateRef.current({ uiScale: pct / 100 })
  }, [])

  // Persist any pending value if the section unmounts mid-debounce.
  useEffect(() => flush, [flush])

  const onScaleChange = (raw: number): void => {
    const pct = Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round(raw)))
    setScalePct(pct)
    pendingRef.current = pct
    document.documentElement.style.setProperty('--ui-scale', String(pct / 100)) // live visual feedback
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(flush, SCALE_DEBOUNCE_MS)
  }

  const groupTitle = (g: ThemeGroup): string =>
    locale === 'zh' ? (g.labelZh ?? ZH_GROUP_TITLES[g.label] ?? g.label) : (g.labelEn ?? g.label)

  return (
    <>
      {/* Theme swatches */}
      <SettingRow
        stacked
        title={t('主题配色', 'Theme Colors')}
        desc={t('34 套配色，点击即刻生效并保存。', '34 palettes — click to apply instantly.')}
      >
        <div className="space-y-3.5">
          {THEME_GROUPS.map((g) => (
            <div key={g.label}>
              <div
                className="font-medium"
                style={{ fontSize: '0.6875rem', marginBottom: '0.375rem', color: 'var(--text-muted)', letterSpacing: '0.04em' }}
              >
                {groupTitle(g)}
              </div>
              <div className="flex flex-wrap gap-2">
                {g.items.map((theme) => {
                  const active = settings.theme === theme.id
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      className={`theme-chip ${active ? 'active' : ''}`}
                      data-theme-id={theme.id}
                      aria-pressed={active}
                      title={theme.pair}
                      onClick={() => void setTheme(theme.id)}
                    >
                      <span className="swatch-dot" style={{ background: theme.grad }} />
                      <span>{locale === 'en' ? theme.nameEn : theme.name}</span>
                      {theme.isDark && (
                        <span
                          className="inline-flex items-center"
                          style={{ color: 'var(--text-muted)' }}
                          title={t('深色主题', 'Dark theme')}
                        >
                          <MoonIcon size={11} />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </SettingRow>

      {/* UI scale */}
      <SettingRow
        stacked
        title={t('界面缩放', 'Interface Scale')}
        desc={t('同时影响字体与间距；也可使用 Ctrl + / - / 0。', 'Scales text and spacing. Shortcuts: Ctrl + / - / 0.')}
      >
        <div className="flex items-center gap-3">
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }} className="tabular-nums">
            {SCALE_MIN}%
          </span>
          <input
            type="range"
            min={SCALE_MIN}
            max={SCALE_MAX}
            step={1}
            value={scalePct}
            aria-label={t('界面缩放', 'Interface Scale')}
            onChange={(e) => onScaleChange(Number(e.target.value))}
            className="flex-1 min-w-0"
            style={{ accentColor: 'var(--accent)' }}
          />
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }} className="tabular-nums">
            {SCALE_MAX}%
          </span>
          <span
            className="pill pill-accent tabular-nums"
            style={{ minWidth: '3.25rem', justifyContent: 'center' }}
            aria-live="polite"
          >
            {scalePct}%
          </span>
          <button
            type="button"
            className="btn-ghost inline-flex items-center gap-1"
            disabled={scalePct === 100}
            style={{ opacity: scalePct === 100 ? 0.5 : 1 }}
            onClick={() => onScaleChange(100)}
          >
            <RotateCcwIcon size={13} />
            <span className="tabular-nums">100%</span>
          </button>
        </div>
      </SettingRow>

      {/* Ornaments */}
      <SettingRow
        title={t('主题装饰纹样', 'Theme Ornaments')}
        desc={t(
          '在画布角落与专注舞台显示淡淡的主题纹样，关闭后界面更简洁。',
          'Show subtle theme ornaments on the canvas corner and focus stage. Turn off for a cleaner look.'
        )}
      >
        <SwitchControl
          checked={settings.showOrnaments}
          label={t('主题装饰纹样', 'Theme Ornaments')}
          onChange={(v) => void updateUiSettings({ showOrnaments: v })}
        />
      </SettingRow>

      {/* Language */}
      <SettingRow title={t('界面语言', 'Language')} desc={t('立即切换全部界面文字。', 'Switches all interface text instantly.')}>
        <div className="flex items-center gap-2" role="group" aria-label={t('界面语言', 'Language')}>
          <button
            type="button"
            className={locale === 'zh' ? 'btn-primary' : 'btn-ghost'}
            aria-pressed={locale === 'zh'}
            onClick={() => void setLocale('zh')}
          >
            简体中文
          </button>
          <button
            type="button"
            className={locale === 'en' ? 'btn-primary' : 'btn-ghost'}
            aria-pressed={locale === 'en'}
            onClick={() => void setLocale('en')}
          >
            English
          </button>
        </div>
      </SettingRow>
    </>
  )
}
