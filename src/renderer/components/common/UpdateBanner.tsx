import React, { useEffect, useRef, useState } from 'react'
import type { UpdateCheckResult } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { ExternalLinkIcon, RefreshIcon } from '../common/Icons'

/** Matches the main-process silent startup check; the IPC layer reuses an in-flight request. */
const STARTUP_DELAY_MS = 3000

/**
 * Lightweight release pill for the title bar.
 * Only renders for a newer release that the user has not ignored; all colours come from CSS variables.
 */
export function UpdateBanner(): React.ReactElement | null {
  const { t, settings, updateUiSettings, openSettings } = useTutor()
  const [result, setResult] = useState<UpdateCheckResult | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!settings.autoCheckUpdates) {
      setResult(null)
      setOpen(false)
      return
    }
    let alive = true
    const timer = setTimeout(() => {
      window.tutorApi
        .checkForUpdates()
        .then((next) => {
          if (alive) setResult(next)
        })
        .catch(() => {
          // Silent by design: the banner simply stays hidden when the check fails.
          if (alive) setResult(null)
        })
    }, STARTUP_DELAY_MS)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [settings.autoCheckUpdates])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent): void => {
      const target = event.target as Node
      if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const releaseTag = result?.releaseTag
  const available =
    result?.status === 'update-available' &&
    Boolean(releaseTag) &&
    !result.ignored &&
    releaseTag !== settings.ignoredReleaseTag
  if (!available || !releaseTag) return null

  const versionLabel = result.latestVersion ? `v${result.latestVersion}` : releaseTag
  const notes = (result.releaseNotes ?? '').trim()

  const openRelease = (): void => {
    if (!result.releaseUrl) return
    void window.tutorApi.openExternalUrl(result.releaseUrl).catch(() => undefined)
  }

  const ignoreRelease = async (): Promise<void> => {
    setBusy(true)
    try {
      await updateUiSettings({ ignoredReleaseTag: releaseTag })
      setOpen(false)
    } finally {
      setBusy(false)
    }
  }

  const showDetails = (): void => {
    setOpen(false)
    openSettings('about')
  }

  return (
    <div className="relative flex items-center">
      <button
        ref={triggerRef}
        type="button"
        className="pill pill-accent"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t(`发现新版本 ${versionLabel}`, `New version ${versionLabel} available`)}
        title={t(`发现新版本 ${versionLabel}，点击查看更新摘要`, `New version ${versionLabel} — click for the release summary`)}
        onClick={() => setOpen((value) => !value)}
        style={{
          fontSize: '0.6875rem',
          padding: '0.125rem 0.5rem',
          border: '1px solid var(--accent-border)',
          cursor: 'pointer',
          maxWidth: '11rem',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }}
      >
        <RefreshIcon size={11} />
        <span className="truncate">{t(`新版 ${versionLabel}`, `Update ${versionLabel}`)}</span>
      </button>

      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={t('更新摘要', 'Release summary')}
          className="card-surface"
          style={{
            position: 'absolute',
            top: 'calc(100% + 0.5rem)',
            right: 0,
            width: '19rem',
            maxWidth: 'calc(100vw - 2rem)',
            padding: '0.75rem',
            zIndex: 80,
            boxShadow: 'var(--card-shadow)',
            borderRadius: '0.75rem'
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold" style={{ fontSize: '0.8125rem', color: 'var(--text-primary)' }}>
              {result.releaseName?.trim() || t('发现新版本', 'New version available')}
            </span>
            <span className="pill pill-accent tabular-nums" style={{ fontSize: '0.6875rem' }}>
              {versionLabel}
            </span>
          </div>
          <div style={{ fontSize: '0.6875rem', marginTop: '0.25rem', color: 'var(--text-muted)' }}>
            {t(`当前版本 v${result.currentVersion}`, `Current v${result.currentVersion}`)}
            {result.publishedAt ? ` · ${result.publishedAt.slice(0, 10)}` : ''}
          </div>
          {notes && (
            <div
              className="card-inner"
              style={{
                marginTop: '0.5rem',
                maxHeight: '7rem',
                overflowY: 'auto',
                padding: '0.5rem 0.625rem',
                fontSize: '0.75rem',
                lineHeight: 1.55,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                color: 'var(--text-secondary)'
              }}
            >
              {notes}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2" style={{ marginTop: '0.625rem' }}>
            {result.releaseUrl && (
              <button type="button" className="btn-primary inline-flex items-center gap-1.5" onClick={openRelease}>
                <ExternalLinkIcon size={12} />
                {t('前往下载', 'Download')}
              </button>
            )}
            <button
              type="button"
              className="btn-ghost"
              disabled={busy}
              style={{ opacity: busy ? 0.6 : 1 }}
              onClick={() => void ignoreRelease()}
            >
              {t('忽略此版本', 'Ignore this version')}
            </button>
            <button type="button" className="btn-ghost" onClick={showDetails}>
              {t('查看详情', 'Details')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
