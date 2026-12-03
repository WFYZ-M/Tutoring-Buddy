import React from 'react'
import { ALL_THEMES } from '@shared/themes'
import { useTutor } from '../../state/TutorContext'

export function PaletteBar(): React.ReactElement | null {
  const { settings, locale, setTheme } = useTutor()
  if (!settings.showPaletteBar) return null

  return (
    <section className="card-surface p-3.5">
      <div className="flex flex-wrap items-center gap-1.5">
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
  )
}
