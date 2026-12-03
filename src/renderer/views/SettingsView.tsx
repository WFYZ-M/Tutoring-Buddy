import React from 'react'
import { ALL_THEMES } from '@shared/themes'
import { useTutor } from '../state/TutorContext'

export function SettingsView(): React.ReactElement {
  const {
    t,
    locale,
    setLocale,
    settings,
    setTheme,
    adjustZoom,
    resetZoom,
    dataRoot,
    refreshAll,
    showToast
  } = useTutor()

  const chooseDir = async (): Promise<void> => {
    try {
      const res = await window.tutorApi.chooseDataRootDir()
      if (res.changed) {
        await refreshAll()
        showToast(t('本地数据目录已更新', 'Local data directory updated'))
      }
    } catch (e) {
      showToast(`${t('更改失败', 'Update failed')}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-semibold">{t('设置', 'Settings')}</h1>
      </div>

      {/* 1. 语言 / Language */}
      <section className="card-surface p-5 space-y-3">
        <div className="text-sm font-medium">{t('界面语言', 'Language')}</div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            className={locale === 'zh' ? 'btn-primary' : 'btn-ghost'}
            onClick={() => void setLocale('zh')}
          >
            简体中文
          </button>
          <button
            type="button"
            className={locale === 'en' ? 'btn-primary' : 'btn-ghost'}
            onClick={() => void setLocale('en')}
          >
            English
          </button>
        </div>
      </section>

      {/* 2. 界面缩放 / UI Scale */}
      <section className="card-surface p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-sm font-medium">{t('界面与字体大小', 'Interface Scale')}</div>
          <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
            Ctrl + / - / 0
          </span>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            className="btn-ghost px-3.5 py-1.5 text-xs font-medium"
            onClick={() => void adjustZoom(-0.05)}
          >
            A-
          </button>
          <button
            type="button"
            className="btn-ghost px-4 py-1.5 text-xs font-mono"
            onClick={() => void resetZoom()}
            title={t('点击重置为 100%', 'Click to reset to 100%')}
          >
            {Math.round(settings.uiScale * 100)}%
          </button>
          <button
            type="button"
            className="btn-ghost px-3.5 py-1.5 text-xs font-medium"
            onClick={() => void adjustZoom(0.05)}
          >
            A+
          </button>
          {Math.round(settings.uiScale * 100) !== 100 && (
            <button type="button" className="btn-ghost text-xs" onClick={() => void resetZoom()}>
              {t('重置 100%', 'Reset 100%')}
            </button>
          )}
        </div>
      </section>

      {/* 3. 主题配色（仅保留颜色选项，无多余分组说明文字） */}
      <section className="card-surface p-5 space-y-3">
        <div className="text-sm font-medium">{t('主题配色', 'Theme Colors')}</div>
        <div className="flex flex-wrap items-center gap-2">
          {ALL_THEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`theme-chip ${settings.theme === item.id ? 'active' : ''}`}
              onClick={() => void setTheme(item.id)}
            >
              <span className="swatch-dot" style={{ background: item.grad }} />
              <span>{locale === 'en' ? item.nameEn : item.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 4. 本地数据目录 */}
      <section className="card-surface p-5 space-y-3">
        <div className="text-sm font-medium">{t('本地数据目录（TutorDesk）', 'Local Data Directory (TutorDesk)')}</div>
        <div className="space-y-1.5 text-xs">
          <div>
            <span style={{ color: 'var(--text-muted)' }}>{t('数据根目录：', 'Root Path: ')}</span>
            <span className="font-mono break-all">{dataRoot?.dataRootPath ?? '—'}</span>
          </div>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>{t('数据库文件：', 'Database: ')}</span>
            <span className="font-mono break-all">{dataRoot?.dbPath ?? '—'}</span>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button type="button" className="btn-ghost text-xs" onClick={() => void window.tutorApi.openInExplorer()}>
            📂 {t('打开数据目录', 'Open Folder')}
          </button>
          <button type="button" className="btn-ghost text-xs" onClick={() => void chooseDir()}>
            {t('更改存储目录...', 'Change Location...')}
          </button>
        </div>
      </section>
    </div>
  )
}
