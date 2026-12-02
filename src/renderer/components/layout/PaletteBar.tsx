import React from 'react'
import { THEME_GROUPS, getThemeById } from '@shared/themes'
import { useTutor } from '../../state/TutorContext'

export function PaletteBar(): React.ReactElement | null {
  const { settings, setTheme, showToast, updateUiSettings } = useTutor()
  if (!settings.showPaletteBar) return null

  const current = getThemeById(settings.theme)

  return (
    <section className="card-surface p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold">🎨 Tutoring Buddy 22 套专属皮肤库</span>
          <span className="pill pill-accent">
            {current.name} · {current.pair}
          </span>
        </div>
        <button
          type="button"
          className="text-xs hover:underline"
          style={{ color: 'var(--text-muted)' }}
          onClick={() => void updateUiSettings({ showPaletteBar: false })}
        >
          收起色卡栏
        </button>
      </div>
      <div className="space-y-2">
        {THEME_GROUPS.map((group) => (
          <div key={group.label} className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium mr-1" style={{ color: 'var(--text-muted)' }}>
              {group.label}：
            </span>
            {group.items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`theme-chip ${settings.theme === item.id ? 'active' : ''}`}
                onClick={() => {
                  void setTheme(item.id)
                  showToast(`已切换皮肤：${item.name}（${item.pair}）`)
                }}
              >
                <span className="swatch-dot" style={{ background: item.grad }} />
                <span>{item.name}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}
