import React, { useEffect, useState } from 'react'
import type { BuddyAnchor, BuddyMode } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { BuddyIcon, CheckIcon, ClockIcon, RotateCcwIcon } from '../common/Icons'
import { SettingRow, SwitchControl } from './AppearanceSection'

const DEFAULT_ANCHOR: BuddyAnchor = { edge: 'right', ratio: 0.85 }

interface ModeOption {
  id: BuddyMode
  icon: string
  zh: string
  en: string
  descZh: string
  descEn: string
}

const MODES: ModeOption[] = [
  { id: 'turtle', icon: './icons/turtle.png', zh: '小乌龟', en: 'Turtle', descZh: '沉稳陪伴', descEn: 'Calm companion' },
  { id: 'piggy', icon: './icons/piggy.png', zh: '小猪', en: 'Piggy', descZh: '元气满满', descEn: 'Cheerful buddy' },
  { id: 'duo', icon: './icons/duo.png', zh: '双宠', en: 'Duo', descZh: '龟猪同行', descEn: 'Both together' },
  { id: 'off', icon: './icons/icon-192.png', zh: '关闭', en: 'Off', descZh: '不显示小宠', descEn: 'Hide the buddy' }
]

function BuddyPreview({ src, off }: { src: string; off: boolean }): React.ReactElement {
  const [failed, setFailed] = useState(false)
  const box: React.CSSProperties = {
    width: 'clamp(2.75rem, 7vw, 3.5rem)',
    height: 'clamp(2.75rem, 7vw, 3.5rem)',
    objectFit: 'contain',
    opacity: off ? 0.45 : 1,
    filter: off ? 'grayscale(1)' : undefined
  }
  if (failed) {
    return (
      <span
        className="inline-flex items-center justify-center"
        style={{ ...box, color: 'var(--text-muted)' }}
        aria-hidden="true"
      >
        <BuddyIcon size={32} />
      </span>
    )
  }
  return <img src={src} alt="" draggable={false} style={box} onError={() => setFailed(true)} />
}

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number): string => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

export function BuddySection(): React.ReactElement {
  const { t, locale, settings, updateUiSettings, showToast } = useTutor()
  const off = settings.buddyMode === 'off'

  /* ---- snooze countdown ---- */
  const snoozeUntil = settings.buddySnoozeUntil
  const [now, setNow] = useState(() => Date.now())
  const snoozed = snoozeUntil != null && snoozeUntil > now
  useEffect(() => {
    if (snoozeUntil == null) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [snoozeUntil])

  const toggles: Array<{
    key: 'buddyHoverStand' | 'buddySnapEnabled' | 'buddyEventReaction' | 'buddyNapEnabled'
    zh: string
    en: string
    descZh: string
    descEn: string
  }> = [
    {
      key: 'buddyHoverStand',
      zh: '悬停站立探出',
      en: 'Stand on hover',
      descZh: '鼠标靠近时，小宠站起并探出身体打招呼。',
      descEn: 'The buddy stands up and peeks out when the pointer comes near.'
    },
    {
      key: 'buddySnapEnabled',
      zh: '拖拽边缘吸附',
      en: 'Snap to screen edge',
      descZh: '拖动后自动吸附到最近的窗口边缘。',
      descEn: 'After dragging, the buddy snaps to the nearest window edge.'
    },
    {
      key: 'buddyEventReaction',
      zh: '业务事件表情互动',
      en: 'React to workspace events',
      descZh: '记账、生成试卷、归档资料等操作时做出表情反馈。',
      descEn: 'Reacts to bookkeeping, paper generation, archiving and other actions.'
    },
    {
      key: 'buddyNapEnabled',
      zh: '夜间/闲置打盹',
      en: 'Nap when idle or after 23:00',
      descZh: '长时间无操作或 23:00 后进入打盹状态。',
      descEn: 'Falls asleep after a long idle period or after 23:00.'
    }
  ]

  return (
    <>
      {/* Mode selector */}
      <SettingRow
        stacked
        title={t('小宠形象', 'Buddy Mode')}
        desc={t('选择陪伴你工作的桌面小宠，或完全关闭。', 'Pick the desk buddy that keeps you company — or turn it off.')}
      >
        <div
          role="radiogroup"
          aria-label={t('小宠形象', 'Buddy Mode')}
          className="grid gap-2.5"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(8rem, 1fr))' }}
        >
          {MODES.map((m) => {
            const active = settings.buddyMode === m.id
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-buddy-mode={m.id}
                onClick={() => void updateUiSettings({ buddyMode: m.id })}
                className="card-inner relative flex flex-col items-center text-center cursor-pointer"
                style={{
                  gap: '0.375rem',
                  padding: '0.875rem 0.5rem 0.75rem',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  background: active ? 'var(--accent-soft)' : 'var(--bg-card-inner)',
                  transition: 'border-color 0.15s ease, background-color 0.15s ease'
                }}
              >
                {active && (
                  <span
                    className="absolute inline-flex items-center justify-center"
                    style={{ top: '0.4rem', right: '0.4rem', color: 'var(--accent)' }}
                  >
                    <CheckIcon size={14} />
                  </span>
                )}
                <BuddyPreview src={m.icon} off={m.id === 'off'} />
                <span className="font-medium" style={{ fontSize: '0.8125rem', color: 'var(--text-primary)' }}>
                  {locale === 'en' ? m.en : m.zh}
                </span>
                <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                  {locale === 'en' ? m.descEn : m.descZh}
                </span>
              </button>
            )
          })}
        </div>
      </SettingRow>

      {/* Behaviour toggles */}
      {toggles.map((item) => (
        <SettingRow
          key={item.key}
          dimmed={off}
          title={t(item.zh, item.en)}
          desc={t(item.descZh, item.descEn)}
        >
          <SwitchControl
            checked={settings[item.key]}
            disabled={off}
            label={t(item.zh, item.en)}
            onChange={(v) => void updateUiSettings({ [item.key]: v })}
          />
        </SettingRow>
      ))}

      {/* Snooze */}
      {snoozed && snoozeUntil != null && (
        <SettingRow
          title={
            <span className="inline-flex items-center gap-1.5">
              <ClockIcon size={14} />
              {t('小宠正在休息', 'Buddy is snoozing')}
            </span>
          }
          desc={
            <>
              {t('剩余 ', 'Wakes up in ')}
              <span className="tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {formatRemaining(snoozeUntil - now)}
              </span>
            </>
          }
        >
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              void updateUiSettings({ buddySnoozeUntil: null })
              showToast(t('小宠已唤醒', 'Buddy is awake'))
            }}
          >
            {t('立即唤醒', 'Wake Now')}
          </button>
        </SettingRow>
      )}

      {/* Reset position */}
      <SettingRow
        dimmed={off}
        title={t('重置位置', 'Reset Position')}
        desc={t('把小宠放回右侧边缘的默认位置。', 'Put the buddy back at its default spot on the right edge.')}
      >
        <button
          type="button"
          className="btn-ghost inline-flex items-center gap-1.5"
          disabled={off}
          onClick={() => {
            void updateUiSettings({ buddyAnchor: { ...DEFAULT_ANCHOR } })
            showToast(t('小宠位置已重置', 'Buddy position reset'))
          }}
        >
          <RotateCcwIcon size={13} />
          {t('重置位置', 'Reset Position')}
        </button>
      </SettingRow>
    </>
  )
}
