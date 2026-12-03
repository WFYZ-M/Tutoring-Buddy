import React from 'react'
import { getThemeById } from '@shared/themes'
import { useTutor } from '../../state/TutorContext'

export function TopTitleBar(): React.ReactElement {
  const {
    settings,
    searchQuery,
    setSearchQuery,
    adjustZoom,
    resetZoom,
    updateUiSettings,
    activeApiProfile,
    setActiveView,
    setMobileSidebarOpen
  } = useTutor()

  const apiReady = Boolean(activeApiProfile?.api_key?.trim())

  return (
    <header className="titlebar">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          className="md:hidden btn-ghost px-2 py-1 text-xs"
          aria-label="切换菜单"
          onClick={() => setMobileSidebarOpen((v) => !v)}
        >
          ☰
        </button>
        <div
          className="w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold"
          style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--accent-border)' }}
        >
          TB
        </div>
        <span className="font-semibold text-sm tracking-wide truncate">Tutoring Buddy</span>
      </div>

      <div className="flex-1 max-w-md hidden sm:flex items-center relative">
        <svg
          className="absolute left-3 w-3.5 h-3.5 pointer-events-none"
          style={{ color: 'var(--text-muted)' }}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="9" cy="9" r="6" />
          <path d="M13.5 13.5L17.5 17.5" />
        </svg>
        <input
          id="globalSearchInput"
          type="text"
          className={`input-dark pl-9 py-1.5 text-xs ${searchQuery ? 'pr-20' : 'pr-16'}`}
          placeholder="搜索学生、错题或筛选模块..."
          autoComplete="off"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery ? (
          <button
            type="button"
            className="absolute right-14 text-xs px-1"
            style={{ color: 'var(--text-muted)' }}
            aria-label="清除搜索"
            onClick={() => setSearchQuery('')}
          >
            ✕
          </button>
        ) : null}
        <span
          className="absolute right-2.5 text-[11px] px-1.5 py-0.5 rounded pointer-events-none"
          style={{ background: 'var(--bg-hover)', color: 'var(--text-muted)' }}
        >
          Ctrl+K
        </span>
      </div>

      <div className="flex items-center gap-2">
        <div
          className="flex items-center rounded-lg overflow-hidden"
          style={{ border: '1px solid var(--border-subtle)' }}
          title="调节界面与字体大小（快捷键 Ctrl + / - / 0）"
        >
          <button
            type="button"
            className="btn-ghost border-0 rounded-none px-2 py-1 text-xs"
            aria-label="缩小界面"
            onClick={() => void adjustZoom(-0.05)}
          >
            A-
          </button>
          <button
            type="button"
            className="btn-ghost border-0 rounded-none px-2 py-1 text-xs font-mono"
            style={{ borderLeft: '1px solid var(--border-subtle)', borderRight: '1px solid var(--border-subtle)' }}
            title="点击重置为 100%"
            onClick={() => void resetZoom()}
          >
            {Math.round(settings.uiScale * 100)}%
          </button>
          <button
            type="button"
            className="btn-ghost border-0 rounded-none px-2 py-1 text-xs"
            aria-label="放大界面"
            onClick={() => void adjustZoom(0.05)}
          >
            A+
          </button>
        </div>
        <button
          type="button"
          className="btn-ghost text-xs flex items-center gap-1.5 py-1"
          onClick={() => void updateUiSettings({ showPaletteBar: !settings.showPaletteBar })}
        >
          <span aria-hidden="true">🎨</span>
          <span>{getThemeById(settings.theme).name}</span>
        </button>
        <button
          type="button"
          className="btn-ghost text-xs hidden sm:flex items-center gap-1.5 py-1"
          onClick={() => setActiveView('api')}
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ background: apiReady ? 'var(--positive)' : 'var(--alert)' }}
          />
          <span>{apiReady ? `AI · ${activeApiProfile?.model_name}` : 'AI 待配置密钥'}</span>
        </button>
      </div>
    </header>
  )
}
