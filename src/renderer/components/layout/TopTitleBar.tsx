import React, { useEffect, useState } from 'react'
import type { BuddyMode } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { CloseIcon, SearchIcon, SidebarToggleIcon, SparklesIcon } from '../common/Icons'
import { UpdateBanner } from '../common/UpdateBanner'

const BRAND_ICONS: Record<BuddyMode, string> = {
  turtle: './icons/turtle.png',
  piggy: './icons/piggy.png',
  off: './icons/icon-192.png'
}

export function TopTitleBar(): React.ReactElement {
  const {
    t,
    settings,
    searchQuery,
    setSearchQuery,
    activeApiProfile,
    setMobileSidebarOpen,
    openSettings
  } = useTutor()

  const apiReady = Boolean(activeApiProfile?.api_key?.trim())
  const [brandFailed, setBrandFailed] = useState(false)

  useEffect(() => {
    setBrandFailed(false)
  }, [settings.buddyMode])

  return (
    <header className="titlebar" style={{ position: 'relative', zIndex: 40 }}>
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          className="md:hidden btn-ghost px-2 py-1 text-xs inline-flex items-center justify-center"
          aria-label={t('切换菜单', 'Toggle Menu')}
          title={t('切换菜单', 'Toggle Menu')}
          onClick={() => setMobileSidebarOpen((v) => !v)}
        >
          <SidebarToggleIcon size={16} />
        </button>
        {brandFailed ? (
          <div
            data-brand-icon-anchor
            className="rounded-md flex items-center justify-center font-bold shrink-0 select-none"
            style={{
              width: 26,
              height: 26,
              fontSize: '0.6875rem',
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1px solid var(--accent-border)'
            }}
            aria-label="Tutoring Buddy"
          >
            TB
          </div>
        ) : (
          <img
            data-brand-icon-anchor
            src={BRAND_ICONS[settings.buddyMode] ?? BRAND_ICONS.off}
            alt="Tutoring Buddy"
            width={26}
            height={26}
            className="rounded-md object-cover shrink-0"
            style={{ width: 26, height: 26 }}
            onError={() => setBrandFailed(true)}
          />
        )}
        <span className="font-semibold text-sm tracking-wide truncate">Tutoring Buddy</span>
      </div>

      <div className="flex-1 max-w-md hidden sm:flex items-center relative">
        <span
          className="titlebar-search-icon absolute left-3 pointer-events-none inline-flex"
          style={{ color: 'var(--text-muted)' }}
        >
          <SearchIcon size={14} />
        </span>
        <input
          id="globalSearchInput"
          type="text"
          className={`input-dark pl-9 py-1.5 text-xs ${searchQuery ? 'pr-20' : 'pr-16'}`}
          placeholder={t('搜索学生、错题或筛选模块...', 'Search students, mistakes, or modules...')}
          autoComplete="off"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery ? (
          <button
            type="button"
            className="absolute right-14 px-1 inline-flex items-center justify-center"
            style={{ color: 'var(--text-muted)' }}
            aria-label={t('清除搜索', 'Clear search')}
            title={t('清除搜索', 'Clear search')}
            onClick={() => setSearchQuery('')}
          >
            <CloseIcon size={12} />
          </button>
        ) : null}
        <span
          className="titlebar-kbd absolute right-2.5 text-[11px] px-1.5 py-0.5 rounded pointer-events-none tabular-nums"
          style={{ background: 'var(--bg-hover)', color: 'var(--text-secondary)' }}
        >
          Ctrl+K
        </span>
      </div>

      <div className="flex items-center gap-2">
        <UpdateBanner />
        <button
          type="button"
          className="btn-ghost text-xs flex items-center gap-1.5 py-1"
          onClick={() => openSettings('api')}
          title={t('打开设置中心 · 模型 API', 'Open Settings · Model API')}
          aria-label={t('打开模型 API 设置', 'Open Model API Settings')}
        >
          <SparklesIcon size={14} />
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ background: apiReady ? 'var(--positive)' : 'var(--alert)' }}
          />
          <span className="tabular-nums">
            {apiReady
              ? `AI · ${activeApiProfile?.model_name}`
              : t('AI API 未配置', 'AI API Not Set')}
          </span>
        </button>
      </div>
    </header>
  )
}
