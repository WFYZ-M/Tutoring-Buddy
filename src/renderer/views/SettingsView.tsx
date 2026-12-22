import React, { useMemo, useState } from 'react'
import type { SettingsSectionId } from '@shared/types'
import { ALL_THEMES } from '@shared/themes'
import { useTutor } from '../state/TutorContext'
import {
  BuddyIcon,
  CloseIcon,
  CloudIcon,
  DatabaseIcon,
  InfoIcon,
  PaletteIcon,
  SearchIcon,
  SparklesIcon
} from '../components/common/Icons'
import { AppearanceSection, PreviewBadge, SECTION_BODY_CLASS } from '../components/settings/AppearanceSection'
import { BuddySection } from '../components/settings/BuddySection'
import { ApiSection } from '../components/settings/ApiSection'
import { SyncSection } from '../components/settings/SyncSection'
import { DataPrivacySection } from '../components/settings/DataPrivacySection'
import { AboutSection } from '../components/settings/AboutSection'

/* ------------------------------------------------------------------ */
/* Section & searchable-setting index                                  */
/* ------------------------------------------------------------------ */

interface SettingEntry {
  zh: string
  en: string
  /** extra lowercase search keywords (zh + en) */
  kw?: string
}

interface SectionMeta {
  id: SettingsSectionId
  Icon: (props: { size?: number }) => React.ReactElement
  zh: string
  en: string
  descZh: string
  descEn: string
  preview?: boolean
  kw: string
  items: SettingEntry[]
}

const SECTIONS: SectionMeta[] = [
  {
    id: 'appearance',
    Icon: PaletteIcon,
    zh: '外观与主题',
    en: 'Appearance',
    descZh: '主题配色、界面缩放、装饰纹样与语言。',
    descEn: 'Theme colors, interface scale, ornaments and language.',
    kw: 'theme color skin 主题 配色 皮肤 外观 颜色',
    items: [
      { zh: '主题配色', en: 'Theme Colors', kw: 'theme palette skin dark 皮肤 暗色 深色 夜间' },
      { zh: '界面缩放', en: 'Interface Scale', kw: 'zoom scale font size 字体 大小 缩放 ctrl' },
      { zh: '主题装饰纹样', en: 'Theme Ornaments', kw: 'ornament decoration 装饰 纹样 背景' },
      { zh: '启动开屏动画', en: 'Launch Splash Animation', kw: 'splash launch opening intro folio tiles buddy aperture 开屏 启动 动画 掀页 仪式' },
      { zh: '界面语言', en: 'Language', kw: 'locale 中文 english 语言 简体' }
    ]
  },
  {
    id: 'buddy',
    Icon: BuddyIcon,
    zh: '桌面小宠',
    en: 'Desk Buddy',
    descZh: '选择陪伴角色，调整互动行为。',
    descEn: 'Pick a companion and tune how it behaves.',
    kw: 'buddy pet turtle piggy duo 小宠 宠物 乌龟 小猪 陪伴',
    items: [
      { zh: '小宠形象', en: 'Buddy Mode', kw: 'turtle piggy duo off 乌龟 小猪 双宠 关闭' },
      { zh: '悬停站立探出', en: 'Stand on hover', kw: 'hover stand 悬停 站立' },
      { zh: '拖拽边缘吸附', en: 'Snap to screen edge', kw: 'drag snap edge 拖拽 吸附 边缘' },
      { zh: '业务事件表情互动', en: 'React to workspace events', kw: 'event reaction emoji 事件 表情 互动' },
      { zh: '夜间/闲置打盹', en: 'Nap when idle or after 23:00', kw: 'nap sleep idle night 打盹 夜间 闲置 睡觉' },
      { zh: '立即唤醒 / 重置位置', en: 'Wake Now / Reset Position', kw: 'snooze wake anchor reset 唤醒 贪睡 位置 重置' }
    ]
  },
  {
    id: 'api',
    Icon: SparklesIcon,
    zh: 'AI 模型接口',
    en: 'AI API',
    descZh: 'OpenAI 兼容接口：配置、测试与切换。',
    descEn: 'OpenAI-compatible profiles: configure, test and switch.',
    kw: 'api ai model key openai deepseek gpt gemini qwen 大模型 模型 密钥 接口 端点',
    items: [
      { zh: '接口配置列表', en: 'API Profiles', kw: 'profile 配置 方案' },
      { zh: 'Base URL / 模型 / API Key', en: 'Base URL / Model / API Key', kw: 'url endpoint model key 地址 密钥' },
      { zh: '测试连接', en: 'Test Connection', kw: 'test latency connect 延迟 连通' }
    ]
  },
  {
    id: 'sync',
    Icon: CloudIcon,
    zh: '云同步',
    en: 'Cloud Sync',
    descZh: '坚果云 WebDAV 与 Supabase 多设备加密同步。',
    descEn: 'Multi-device encrypted sync via WebDAV (Nutstore) or Supabase.',
    kw: 'cloud sync webdav supabase backup nutstore 云 同步 备份 坚果云',
    items: [
      { zh: '同步方式', en: 'Sync Mode', kw: 'webdav supabase none 本机 坚果云' },
      { zh: '同步服务配置', en: 'Sync Endpoint & Credentials', kw: 'endpoint bucket path url key 地址 存储桶' }
    ]
  },
  {
    id: 'data',
    Icon: DatabaseIcon,
    zh: '数据与隐私',
    en: 'Data & Privacy',
    descZh: '本地数据目录、备份导出恢复、财务隐私遮罩与调色条。',
    descEn: 'Local data folder, backup export/import, financial privacy and quick palette bar.',
    kw: 'data privacy folder directory backup export import money ledger hide 数据 隐私 目录 备份 导出 导入 财务 记账 遮罩 金额',
    items: [
      { zh: '本地数据目录（TutorDesk）', en: 'Local Data Directory', kw: 'tutordesk explorer folder 资源管理器 切换 打开' },
      { zh: '本地数据备份与恢复', en: 'Local Backup & Restore', kw: 'backup export import json 备份 导出 恢复 合并' },
      { zh: '财务隐私遮罩', en: 'Financial Privacy', kw: 'hide money mask 金额 隐藏 遮罩 ¥' },
      { zh: '快捷主题调色条', en: 'Quick Palette Bar', kw: 'palette bar 调色条 快速切换' }
    ]
  },
  {
    id: 'about',
    Icon: InfoIcon,
    zh: '关于与快捷键',
    en: 'About & Shortcuts',
    descZh: '版本信息、GitHub Releases 更新检查与快捷键速查。',
    descEn: 'Version info, GitHub Releases update check and shortcut cheat sheet.',
    kw: 'about version update shortcut keyboard hotkey 关于 版本 更新 快捷键 键盘',
    items: [
      { zh: '应用版本', en: 'App Version', kw: 'version 版本号' },
      { zh: '检查更新', en: 'Check for Updates', kw: 'update upgrade github release 更新 升级' },
      { zh: '快捷键速查', en: 'Keyboard Shortcuts', kw: 'ctrl esc zoom focus stage 缩放 专注 象限 拖拽' }
    ]
  }
]

function renderSection(id: SettingsSectionId): React.ReactElement {
  switch (id) {
    case 'appearance':
      return <AppearanceSection />
    case 'buddy':
      return <BuddySection />
    case 'api':
      return <ApiSection />
    case 'sync':
      return <SyncSection />
    case 'data':
      return <DataPrivacySection />
    case 'about':
      return <AboutSection />
  }
}

const norm = (s: string): string => s.toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * Scoped layout rules. They live here (not themes.css) so the desktop two-column layout and the
 * `< 48rem` collapse are declared together with matching specificity.
 */
const LAYOUT_CSS = `
.settings-view .settings-layout { display: grid; grid-template-columns: 11.5rem minmax(0, 1fr); gap: 1.25rem; align-items: start; }
.settings-view .settings-tabs { flex-direction: column; gap: 0.25rem; }
.settings-view .settings-rail { position: sticky; top: 0; }
.settings-view .settings-tab { white-space: nowrap; }
@container settings (max-width: 48rem) {
  .settings-view .settings-layout { grid-template-columns: minmax(0, 1fr); gap: 0.875rem; }
  .settings-view .settings-tabs { flex-direction: row; overflow-x: auto; padding-bottom: 0.25rem; }
  .settings-view .settings-rail { position: static; }
  .settings-view .settings-tab { flex-shrink: 0; }
}
`

/* ------------------------------------------------------------------ */
/* View                                                                */
/* ------------------------------------------------------------------ */

export function SettingsView(): React.ReactElement {
  const { t, locale, settingsSection, setSettingsSection } = useTutor()
  const [query, setQuery] = useState('')
  const q = norm(query)
  const searching = q.length > 0

  const active = SECTIONS.find((s) => s.id === settingsSection) ?? SECTIONS[0]

  const results = useMemo(() => {
    if (!q) return []
    const matches = (...parts: Array<string | undefined>): boolean => norm(parts.filter(Boolean).join(' ')).includes(q)
    return SECTIONS.map((s) => {
      const sectionHit = matches(s.zh, s.en, s.kw)
      const items = s.items.filter((it) => matches(it.zh, it.en, it.kw))
      const themes =
        s.id === 'appearance'
          ? ALL_THEMES.filter((th) => matches(th.name, th.nameEn, th.id, th.pair))
          : []
      return { section: s, sectionHit, items: sectionHit && items.length === 0 ? s.items : items, themes }
    }).filter((r) => r.sectionHit || r.items.length > 0 || r.themes.length > 0)
  }, [q])

  const jump = (id: SettingsSectionId): void => {
    setSettingsSection(id)
    setQuery('')
  }

  const label = (s: { zh: string; en: string }): string => (locale === 'zh' ? s.zh : s.en)

  return (
    <div className="settings-view" style={{ margin: '0 auto', width: '100%', maxWidth: '56rem' }}>
      <style>{LAYOUT_CSS}</style>
      <h1 className="font-semibold" style={{ fontSize: '1.25rem', marginBottom: '0.875rem' }}>
        {t('设置', 'Settings')}
      </h1>

      <div className="settings-layout">
        {/* Left index rail */}
        <aside className="settings-rail space-y-2.5">
          <div className="relative">
            <span
              className="absolute inline-flex items-center"
              style={{ left: '0.625rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              aria-hidden="true"
            >
              <SearchIcon size={14} />
            </span>
            <input
              type="text"
              className="input-dark w-full"
              style={{ paddingLeft: '2rem', paddingRight: searching ? '2rem' : undefined, fontSize: '0.8125rem' }}
              value={query}
              placeholder={t('搜索设置…', 'Search settings…')}
              aria-label={t('搜索设置', 'Search settings')}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && searching) {
                  e.stopPropagation()
                  setQuery('')
                }
              }}
            />
            {searching && (
              <button
                type="button"
                className="absolute inline-flex items-center"
                style={{ right: '0.5rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                aria-label={t('清除搜索', 'Clear search')}
                onClick={() => setQuery('')}
              >
                <CloseIcon size={13} />
              </button>
            )}
          </div>

          <nav className="settings-tabs" aria-label={t('设置分区', 'Settings sections')}>
            {SECTIONS.map((s) => {
              const isActive = !searching && s.id === active.id
              const hit = searching && results.some((r) => r.section.id === s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  className="settings-tab inline-flex items-center gap-2 text-left"
                  aria-current={isActive ? 'page' : undefined}
                  data-section={s.id}
                  onClick={() => jump(s.id)}
                  style={{
                    padding: '0.5rem 0.625rem',
                    borderRadius: '0.5rem',
                    fontSize: '0.8125rem',
                    border: '1px solid',
                    borderColor: isActive ? 'var(--accent)' : 'transparent',
                    background: isActive ? 'var(--accent-soft)' : 'transparent',
                    color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontWeight: isActive ? 600 : 400,
                    opacity: searching && !hit ? 0.45 : 1,
                    cursor: 'pointer',
                    transition: 'background-color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease'
                  }}
                >
                  <span className="shrink-0 inline-flex" style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }}>
                    <s.Icon size={15} />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{label(s)}</span>
                  {s.preview && (
                    <span className="pill pill-info" style={{ fontSize: '0.625rem', padding: '0 0.3rem' }}>
                      Preview
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </aside>

        {/* Right content area */}
        <main className="min-w-0" style={{ maxWidth: '42rem', width: '100%' }}>
          {searching ? (
            results.length === 0 ? (
              <div
                className="card-surface flex flex-col items-center text-center"
                style={{ padding: '2.5rem 1.25rem', gap: '0.625rem' }}
              >
                <span style={{ color: 'var(--text-muted)' }}>
                  <SearchIcon size={28} />
                </span>
                <div className="font-medium" style={{ fontSize: '0.9375rem' }}>
                  {t('没有找到匹配的设置', 'No matching settings')}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  {t(`未找到与「${query.trim()}」相关的内容，试试其他关键词。`, `Nothing matches "${query.trim()}". Try another keyword.`)}
                </div>
                <button type="button" className="btn-ghost" onClick={() => setQuery('')}>
                  清除搜索 / Clear search
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {t('匹配到', 'Found matches in')} <span className="tabular-nums">{results.length}</span>{' '}
                  {t('个分区', results.length === 1 ? 'section' : 'sections')}
                </div>
                {results.map(({ section: s, items, themes }) => (
                  <section key={s.id} className="card-surface" style={{ padding: '0 clamp(0.875rem, 2.5vw, 1.25rem)' }}>
                    <div className={SECTION_BODY_CLASS}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 text-left"
                        style={{ padding: '0.75rem 0', cursor: 'pointer', color: 'var(--text-primary)' }}
                        onClick={() => jump(s.id)}
                      >
                        <span style={{ color: 'var(--accent)' }} className="inline-flex">
                          <s.Icon size={16} />
                        </span>
                        <span className="font-medium flex-1" style={{ fontSize: '0.875rem' }}>
                          {label(s)}
                        </span>
                        {s.preview && <PreviewBadge compact />}
                        <span style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>{t('前往 →', 'Open →')}</span>
                      </button>
                      {items.map((it) => (
                        <button
                          key={it.en}
                          type="button"
                          className="block w-full text-left"
                          style={{ padding: '0.5rem 0', fontSize: '0.8125rem', cursor: 'pointer', color: 'var(--text-secondary)' }}
                          onClick={() => jump(s.id)}
                        >
                          {label(it)}
                        </button>
                      ))}
                      {themes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5" style={{ padding: '0.625rem 0' }}>
                          {themes.slice(0, 12).map((th) => (
                            <button
                              key={th.id}
                              type="button"
                              className="pill pill-neutral inline-flex items-center gap-1.5"
                              onClick={() => jump('appearance')}
                            >
                              <span
                                aria-hidden="true"
                                style={{ width: '0.625rem', height: '0.625rem', borderRadius: 999, background: th.grad }}
                              />
                              {locale === 'en' ? th.nameEn : th.name}
                            </button>
                          ))}
                          {themes.length > 12 && (
                            <span className="tabular-nums" style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                              +{themes.length - 12}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </section>
                ))}
              </div>
            )
          ) : (
            <section className="card-surface" style={{ padding: '0 clamp(0.875rem, 2.5vw, 1.25rem)' }}>
              <div className={SECTION_BODY_CLASS}>
                <header style={{ padding: '0.875rem 0' }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span style={{ color: 'var(--accent)' }} className="inline-flex">
                      <active.Icon size={17} />
                    </span>
                    <h2 className="font-semibold" style={{ fontSize: '1rem' }}>
                      {label(active)}
                    </h2>
                    {active.preview && <PreviewBadge />}
                  </div>
                  <p style={{ fontSize: '0.75rem', marginTop: '0.25rem', color: 'var(--text-secondary)' }}>
                    {locale === 'zh' ? active.descZh : active.descEn}
                  </p>
                </header>
                {renderSection(active.id)}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  )
}
