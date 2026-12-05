import React, { useEffect, useState } from 'react'
import type { UpdateCheckResult } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { ExternalLinkIcon, RefreshIcon } from '../common/Icons'
import { SettingRow, SwitchControl } from './AppearanceSection'

const SHORTCUTS: Array<{ keys: string[]; zh: string; en: string }> = [
  { keys: ['Ctrl', 'K'], zh: '聚焦全局搜索', en: 'Focus global search' },
  { keys: ['Ctrl', 'B'], zh: '折叠 / 展开左侧导航', en: 'Collapse / expand sidebar' },
  { keys: ['Ctrl', '+'], zh: '放大界面（+5%）', en: 'Zoom in (+5%)' },
  { keys: ['Ctrl', '-'], zh: '缩小界面（−5%）', en: 'Zoom out (−5%)' },
  { keys: ['Ctrl', '0'], zh: '重置缩放为 100%', en: 'Reset zoom to 100%' },
  { keys: ['Esc'], zh: '逐级退出专注舞台', en: 'Exit Focus Stage step by step' },
  { keys: ['Drag'], zh: '拖动象限标题栏以调换象限位置', en: 'Drag a quadrant header to reorder quadrants' }
]

function AppIcon(): React.ReactElement {
  const [failed, setFailed] = useState(false)
  const size = 'clamp(2.75rem, 7vw, 3.5rem)'
  if (failed) {
    return (
      <span
        className="inline-flex items-center justify-center font-semibold shrink-0"
        style={{
          width: size,
          height: size,
          borderRadius: '0.75rem',
          background: 'var(--accent-soft)',
          color: 'var(--accent)',
          border: '1px solid var(--border-subtle)'
        }}
        aria-hidden="true"
      >
        TB
      </span>
    )
  }
  return (
    <img
      src="./icons/icon-192.png"
      alt=""
      draggable={false}
      className="shrink-0"
      style={{ width: size, height: size, borderRadius: '0.75rem', objectFit: 'cover' }}
      onError={() => setFailed(true)}
    />
  )
}

export function AboutSection(): React.ReactElement {
  const { t, settings, updateUiSettings } = useTutor()
  const [version, setVersion] = useState<string | null>(null)
  const [versionFailed, setVersionFailed] = useState(false)
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<UpdateCheckResult | null>(null)

  useEffect(() => {
    let alive = true
    window.tutorApi
      .getAppVersion()
      .then((v) => {
        if (alive) setVersion(v)
      })
      .catch(() => {
        if (alive) setVersionFailed(true)
      })
    return () => {
      alive = false
    }
  }, [])

  const versionText = version ? (version.startsWith('v') ? version : `v${version}`) : versionFailed ? '—' : '…'

  const runCheck = async (): Promise<void> => {
    setChecking(true)
    setResult(null)
    try {
      setResult(await window.tutorApi.checkForUpdates({ manual: true }))
    } catch {
      setResult({
        status: 'error',
        currentVersion: version ?? '',
        checkedAt: new Date().toISOString(),
        error: t('检查更新失败，请稍后重试。', 'The update check failed. Please try again later.')
      })
    } finally {
      setChecking(false)
    }
  }

  const releaseTag = result?.releaseTag ?? null
  const ignored = Boolean(releaseTag && settings.ignoredReleaseTag === releaseTag)
  const updateAvailable = result?.status === 'update-available' && Boolean(releaseTag)
  const currentText = result?.currentVersion || version || '—'
  const latestText = result?.latestVersion ? `v${result.latestVersion}` : releaseTag ?? ''
  const notes = (result?.releaseNotes ?? '').trim()

  const openRelease = (): void => {
    if (!result?.releaseUrl) return
    void window.tutorApi.openExternalUrl(result.releaseUrl).catch(() => undefined)
  }

  return (
    <>
      <SettingRow>
        <div className="flex items-center gap-3.5 min-w-0">
          <AppIcon />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold" style={{ fontSize: '1rem' }}>
                Tutoring Buddy
              </span>
              <span className="pill pill-accent tabular-nums" data-testid="app-version">
                {versionText}
              </span>
            </div>
            <div style={{ fontSize: '0.75rem', lineHeight: 1.55, marginTop: '0.125rem', color: 'var(--text-secondary)' }}>
              {t(
                '本地优先的家教工作台：学生档案、排课课消、错题组卷与收支记账，数据都在你的电脑里。',
                'A local-first tutoring workbench: student profiles, scheduling, mistakes & papers and bookkeeping — all on your own computer.'
              )}
            </div>
          </div>
        </div>
      </SettingRow>

      <SettingRow
        title={t('启动时自动检查更新', 'Check for Updates at Startup')}
        desc={t(
          '启动约 3 秒后在后台静默检查 GitHub Releases；断网、离线或限流时自动跳过，不打扰使用。',
          'Silently checks GitHub Releases a few seconds after launch. Offline, DNS and rate-limit failures are skipped without interrupting you.'
        )}
      >
        <SwitchControl
          checked={settings.autoCheckUpdates}
          label={t('启动时自动检查更新', 'Check for updates at startup')}
          onChange={(next) => void updateUiSettings({ autoCheckUpdates: next })}
        />
      </SettingRow>

      <SettingRow
        stacked
        title={t('检查更新', 'Check for Updates')}
        desc={t(
          '从项目的 GitHub Releases 获取最新版本号与更新摘要。',
          'Fetch the latest version and release summary from the project’s GitHub Releases.'
        )}
      >
        <div className="space-y-2.5" style={{ width: '100%' }}>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-primary inline-flex items-center gap-1.5"
              disabled={checking}
              style={{ opacity: checking ? 0.65 : 1, cursor: checking ? 'progress' : 'pointer' }}
              onClick={() => void runCheck()}
            >
              <RefreshIcon size={13} />
              {checking ? t('检查中…', 'Checking…') : t('立即检查更新', 'Check Now')}
            </button>
            {checking && (
              <span className="pill pill-info" aria-live="polite">
                {t('正在连接更新服务器', 'Contacting the update server')}
              </span>
            )}
          </div>

          {result?.status === 'error' && (
            <div
              className="card-inner flex flex-wrap items-center gap-2"
              style={{ padding: '0.625rem 0.75rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}
            >
              <span className="pill pill-alert">{t('检查失败', 'Check failed')}</span>
              <span className="min-w-0 flex-1" style={{ lineHeight: 1.55 }}>
                {result.error || t('暂时无法检查更新，请稍后重试。', 'The update check is unavailable right now. Please try again later.')}
              </span>
              <button type="button" className="btn-ghost" onClick={() => void runCheck()}>
                {t('重试', 'Retry')}
              </button>
            </div>
          )}

          {result?.status === 'up-to-date' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="pill pill-positive">
                {t(`已是最新版本 v${currentText}`, `You are on the latest version v${currentText}`)}
              </span>
            </div>
          )}

          {updateAvailable && (
            <div className="card-inner" style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="pill pill-accent tabular-nums">{latestText}</span>
                <span className="font-medium" style={{ fontSize: '0.8125rem', color: 'var(--text-primary)' }}>
                  {result?.releaseName?.trim() || t('发现新版本', 'New version available')}
                </span>
                {ignored && <span className="pill pill-neutral">{t('已忽略', 'Ignored')}</span>}
              </div>
              <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                {t(`当前版本 v${currentText}`, `Current v${currentText}`)}
                {result?.publishedAt ? ` · ${result.publishedAt.slice(0, 10)}` : ''}
              </div>
              {notes && (
                <div
                  style={{
                    maxHeight: '9rem',
                    overflowY: 'auto',
                    padding: '0.5rem 0.625rem',
                    borderRadius: '0.5rem',
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-card)',
                    fontSize: '0.75rem',
                    lineHeight: 1.6,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    color: 'var(--text-secondary)'
                  }}
                >
                  {notes}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {result?.releaseUrl && (
                  <button type="button" className="btn-primary inline-flex items-center gap-1.5" onClick={openRelease}>
                    <ExternalLinkIcon size={12} />
                    {t('前往下载', 'Download')}
                  </button>
                )}
                {ignored ? (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => void updateUiSettings({ ignoredReleaseTag: null })}
                  >
                    {t('取消忽略', 'Stop Ignoring')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => void updateUiSettings({ ignoredReleaseTag: releaseTag })}
                  >
                    {t('忽略此版本', 'Ignore This Version')}
                  </button>
                )}
              </div>
              {ignored && (
                <div style={{ fontSize: '0.6875rem', lineHeight: 1.55, color: 'var(--text-muted)' }}>
                  {t(
                    '已忽略该版本，顶栏不再提示；点击「取消忽略」可恢复提醒。',
                    'This version is hidden from the title bar. Choose “Stop Ignoring” to restore the reminder.'
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </SettingRow>

      <SettingRow stacked title={t('快捷键速查', 'Keyboard Shortcuts')}>
        <div className="card-inner overflow-hidden">
          <table className="w-full" style={{ borderCollapse: 'collapse', fontSize: '0.75rem' }}>
            <tbody>
              {SHORTCUTS.map((s, i) => (
                <tr key={s.zh} style={{ borderTop: i === 0 ? undefined : '1px solid var(--border-subtle)' }}>
                  <td style={{ padding: '0.5rem 0.75rem', whiteSpace: 'nowrap', width: '1%' }}>
                    <span className="inline-flex items-center gap-1">
                      {s.keys.map((k, ki) => (
                        <React.Fragment key={k}>
                          {ki > 0 && <span style={{ color: 'var(--text-muted)' }}>+</span>}
                          <kbd
                            className="font-mono tabular-nums"
                            style={{
                              padding: '0.0625rem 0.4375rem',
                              fontSize: '0.6875rem',
                              borderRadius: '0.375rem',
                              background: 'var(--bg-card)',
                              border: '1px solid var(--border-subtle)',
                              color: 'var(--text-primary)'
                            }}
                          >
                            {k}
                          </kbd>
                        </React.Fragment>
                      ))}
                    </span>
                  </td>
                  <td style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)' }}>{t(s.zh, s.en)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SettingRow>
    </>
  )
}
