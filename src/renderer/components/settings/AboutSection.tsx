import React, { useEffect, useState } from 'react'
import { useTutor } from '../../state/TutorContext'
import { RefreshIcon } from '../common/Icons'
import { PreviewBadge, SettingRow } from './AppearanceSection'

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
  const { t } = useTutor()
  const [version, setVersion] = useState<string | null>(null)
  const [versionFailed, setVersionFailed] = useState(false)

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
        title={t('检查更新', 'Check for Updates')}
        desc={t(
          '自动检查更新将在下一版本提供；目前请手动获取新版本安装包。',
          'Automatic update checks arrive in the next release. For now, install new versions manually.'
        )}
      >
        <div className="flex items-center gap-2">
          <PreviewBadge />
          <button
            type="button"
            className="btn-ghost inline-flex items-center gap-1.5"
            disabled
            style={{ cursor: 'not-allowed', opacity: 0.55 }}
            title={t('即将支持', 'Coming soon')}
          >
            <RefreshIcon size={13} />
            {t('检查更新', 'Check Now')}
          </button>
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
