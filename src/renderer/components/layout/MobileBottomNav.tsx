import React from 'react'
import type { NavViewId } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import {
  MistakesIcon,
  OverviewIcon,
  ScheduleIcon,
  SettingsIcon,
  StudentsIcon,
  type IconProps
} from '../common/Icons'

type MobileNavId = Extract<NavViewId, 'overview' | 'students' | 'schedule' | 'mistakes' | 'settings'>
type MobileNavIcon = (props: IconProps) => React.ReactElement

const MOBILE_NAV_ITEMS: Array<{ id: MobileNavId; Icon: MobileNavIcon; zh: string; en: string }> = [
  { id: 'overview', Icon: OverviewIcon, zh: '总控台', en: 'Overview' },
  { id: 'students', Icon: StudentsIcon, zh: '学生档案', en: 'Students' },
  { id: 'schedule', Icon: ScheduleIcon, zh: '排课', en: 'Schedule' },
  { id: 'mistakes', Icon: MistakesIcon, zh: '错题', en: 'Mistakes' },
  { id: 'settings', Icon: SettingsIcon, zh: '设置', en: 'Settings' }
]

/**
 * Bottom tab bar for phones (< 768px). Marked `md:hidden` so the desktop
 * layout never shows it; dimensions and colors live in styles/mobile.css.
 */
export function MobileBottomNav(): React.ReactElement {
  const { t, activeView, setActiveView, openSettings, setMobileSidebarOpen } = useTutor()

  const isActive = (id: MobileNavId): boolean =>
    id === 'settings' ? activeView === 'settings' || activeView === 'api' : activeView === id

  const go = (id: MobileNavId): void => {
    setMobileSidebarOpen(false)
    if (id === 'settings') openSettings('appearance')
    else setActiveView(id)
  }

  return (
    <nav
      className="mobile-bottom-nav md:hidden"
      data-mobile-bottom-nav
      aria-label={t('移动端快捷导航', 'Mobile navigation')}
    >
      {MOBILE_NAV_ITEMS.map((item) => {
        const label = t(item.zh, item.en)
        const active = isActive(item.id)
        return (
          <button
            key={item.id}
            type="button"
            className={`mobile-nav-item ${active ? 'is-active' : ''}`}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            title={label}
            onClick={() => go(item.id)}
          >
            <item.Icon size={18} />
            <span>{label}</span>
          </button>
        )
      })}
    </nav>
  )
}
