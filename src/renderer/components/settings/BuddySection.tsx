import React, { useCallback, useEffect, useRef, useState } from 'react'
import type {
  BuddyAccessory,
  BuddyAnchor,
  BuddyAppearance,
  BuddyChattiness,
  BuddyDoubleClickAction,
  BuddyEventType,
  BuddyMode,
  BuddyMotionLevel
} from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { AwardIcon, BuddyIcon, CheckIcon, ClockIcon, EditIcon, HeartIcon, RotateCcwIcon, SparklesIcon } from '../common/Icons'
import { SettingRow, SwitchControl } from './AppearanceSection'
import {
  ACCESSORY_OPTIONS,
  ALL_BUDDY_STATES,
  BUDDY_STATE_LABELS,
  getBondLevel,
  getCompanionTitle,
  getEventBuddyLine,
  getPetReaction,
  isBuddyRole,
  type ActiveBuddyMode
} from '../common/buddy/buddyPersona'
import { playBuddySound } from '../common/buddy/buddyAudio'
import { BuddyParticles, BuddySprite, prefersReducedMotion, type BuddyParticleItem } from '../common/buddy/buddyVisuals'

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
  { id: 'turtle', icon: './icons/turtle.png', zh: '小乌龟', en: 'Turtle', descZh: '沉稳细心 · 缩壳 & 呼吸引导', descEn: 'Calm · Shell tuck & breathing' },
  { id: 'piggy', icon: './icons/piggy.png', zh: '小猪', en: 'Piggy', descZh: '元气热情 · 360°翻滚 & 摇摆舞', descEn: 'Upbeat · 360° flip & dance' },
  { id: 'off', icon: './icons/icon-192.png', zh: '关闭', en: 'Off', descZh: '不显示小宠', descEn: 'Hide the buddy' }
]

const SIZE_PRESETS: Array<{ px: number; zh: string; en: string }> = [
  { px: 64, zh: '小巧', en: 'S' },
  { px: 84, zh: '标准', en: 'M' },
  { px: 112, zh: '醒目', en: 'L' },
  { px: 136, zh: '超大', en: 'XL' }
]

function BuddyPreviewIcon({ src, off }: { src: string; off: boolean }): React.ReactElement {
  const [failed, setFailed] = useState(false)
  const box: React.CSSProperties = {
    width: 'clamp(2.5rem, 6vw, 3.25rem)',
    height: 'clamp(2.5rem, 6vw, 3.25rem)',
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
        <BuddyIcon size={28} />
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

function SegmentedPills<T extends string>({
  options,
  value,
  disabled,
  onChange
}: {
  options: Array<{ id: T; label: string }>
  value: T
  disabled?: boolean
  onChange: (next: T) => void
}): React.ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {options.map((opt) => {
        const active = value === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.id)}
            className="btn-ghost"
            style={{
              padding: '0.28rem 0.62rem',
              fontSize: '0.75rem',
              borderRadius: '8px',
              borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
              background: active ? 'var(--accent-soft)' : 'var(--bg-card-inner)',
              color: active ? 'var(--accent)' : 'var(--text-secondary)',
              fontWeight: active ? 600 : 400
            }}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

export function BuddySection(): React.ReactElement {
  const { t, locale, settings, updateUiSettings, showToast } = useTutor()
  const off = settings.buddyMode === 'off'
  const activeRole: ActiveBuddyMode = isBuddyRole(settings.buddyMode) ? settings.buddyMode : 'turtle'

  /* ---- Live Expression Theater state ---- */
  const [previewState, setPreviewState] = useState<BuddyEventType>('idle')
  const [previewLine, setPreviewLine] = useState<string>(() =>
    getEventBuddyLine(activeRole, 'idle', locale, undefined, 0).primary
  )
  const [previewBurst, setPreviewBurst] = useState('')
  const [previewParticles, setPreviewParticles] = useState<BuddyParticleItem[]>([])
  const particleIdRef = useRef(0)

  /* ---- Debounced sliders & pet naming ---- */
  const [localSize, setLocalSize] = useState(() => settings.buddySize ?? 84)
  const [localOpacity, setLocalOpacity] = useState(() => Math.round((settings.buddyOpacity ?? 0.96) * 100))
  const [petNameDraft, setPetNameDraft] = useState(() => settings.buddyNicknames?.[activeRole] ?? '')
  const sizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const opacityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => { setLocalSize(settings.buddySize ?? 84) }, [settings.buddySize])
  useEffect(() => { setLocalOpacity(Math.round((settings.buddyOpacity ?? 0.96) * 100)) }, [settings.buddyOpacity])
  useEffect(() => {
    setPetNameDraft(settings.buddyNicknames?.[activeRole] ?? '')
  }, [activeRole, settings.buddyNicknames])

  useEffect(() => () => {
    if (sizeTimerRef.current) clearTimeout(sizeTimerRef.current)
    if (opacityTimerRef.current) clearTimeout(opacityTimerRef.current)
  }, [])

  useEffect(() => {
    const line = getEventBuddyLine(activeRole, previewState, locale)
    setPreviewLine(line.primary)
  }, [activeRole, previewState, locale])

  /* ---- Snooze countdown ---- */
  const snoozeUntil = settings.buddySnoozeUntil
  const [now, setNow] = useState(() => Date.now())
  const snoozed = snoozeUntil != null && snoozeUntil > now
  useEffect(() => {
    if (snoozeUntil == null) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [snoozeUntil])

  const triggerPreviewPoke = useCallback(() => {
    const reaction = getPetReaction(activeRole, 1 + Math.floor(Math.random() * 3), locale, 'head')
    setPreviewState(reaction.expression)
    setPreviewLine(reaction.line.primary)
    setPreviewBurst('')
    window.requestAnimationFrame(() => {
      setPreviewBurst('is-hop')
      window.setTimeout(() => setPreviewBurst(''), 480)
    })
    const batch: BuddyParticleItem[] = Array.from({ length: 4 }, (_, idx) => ({
      id: ++particleIdRef.current,
      kind: reaction.particle,
      dx: (idx - 1.5) * 18,
      rot: (idx - 1.5) * 8
    }))
    setPreviewParticles(batch)
    window.setTimeout(() => setPreviewParticles([]), 960)
    playBuddySound('pet', settings.buddySoundEnabled ?? true)
  }, [activeRole, locale, settings.buddySoundEnabled])

  const handleSizeSlider = (val: number): void => {
    const clamped = Math.round(Math.min(152, Math.max(48, val)))
    setLocalSize(clamped)
    if (sizeTimerRef.current) clearTimeout(sizeTimerRef.current)
    sizeTimerRef.current = setTimeout(() => {
      void updateUiSettings({ buddySize: clamped })
    }, 120)
  }

  const handleOpacitySlider = (pct: number): void => {
    const clamped = Math.round(Math.min(100, Math.max(45, pct)))
    setLocalOpacity(clamped)
    if (opacityTimerRef.current) clearTimeout(opacityTimerRef.current)
    opacityTimerRef.current = setTimeout(() => {
      void updateUiSettings({ buddyOpacity: clamped / 100 })
    }, 120)
  }

  const savePetName = (): void => {
    const trimmed = petNameDraft.trim().slice(0, 16)
    void updateUiSettings({
      buddyNicknames: {
        ...(settings.buddyNicknames ?? { turtle: '', piggy: '' }),
        [activeRole]: trimmed
      }
    })
    showToast(trimmed ? t(`已将宠物命名为「${trimmed}」`, `Renamed pet to "${trimmed}"`) : t('已恢复默认名称', 'Restored default name'))
  }

  const bond = getBondLevel(settings.buddyBondXp ?? 0, locale)
  const companionName = getCompanionTitle(settings.buddyMode, settings.buddyNicknames, locale)
  const stageSizePx = Math.round(Math.min(118, Math.max(60, localSize * 0.92)))

  const toggles: Array<{
    key:
      | 'buddyStrollEnabled'
      | 'buddyHoverStand'
      | 'buddyPeekEnabled'
      | 'buddySnapEnabled'
      | 'buddyPositionLocked'
      | 'buddyEventReaction'
      | 'buddyNapEnabled'
      | 'buddySoundEnabled'
    zh: string
    en: string
    descZh: string
    descEn: string
  }> = [
    {
      key: 'buddyStrollEnabled',
      zh: '自由漫步与灵动小动作',
      en: 'Autonomous roaming & lively actions',
      descZh: '小宠会自动在桌面散步、好奇歪头、伸懒腰，并支持抛掷弹性滑翔。',
      descEn: 'Pet roams autonomously, tilts curiously, stretches, and glides smoothly when tossed.'
    },
    {
      key: 'buddyHoverStand',
      zh: '悬停站立与快捷胶囊',
      en: 'Hover stand & quick pill bar',
      descZh: '鼠标靠近时小宠热情互动，并浮现极简快捷交互胶囊条。',
      descEn: 'Reacts on hover and floats a compact quick-action pill bar.'
    },
    {
      key: 'buddyPeekEnabled',
      zh: '闲置贴边半探头',
      en: 'Idle edge peek',
      descZh: '停靠在左右边缘闲置片刻后轻缩半个身位，靠近即探头出来。',
      descEn: 'Tucks gently toward the side edge when idle and peeks out on hover.'
    },
    {
      key: 'buddySnapEnabled',
      zh: '拖拽边缘吸附',
      en: 'Snap to screen edge',
      descZh: '关闭时支持全工作区自由漫游与抛掷滑翔；开启后拖动将吸附至左/右/底边。',
      descEn: 'Keep off for free roaming & toss physics; enable to dock to left/right/bottom edges.'
    },
    {
      key: 'buddyPositionLocked',
      zh: '锁定当前位置',
      en: 'Lock position',
      descZh: '防止误拖动小宠，点击互动与摸头彩蛋仍正常可用。',
      descEn: 'Prevents accidental dragging while keeping click & petting active.'
    },
    {
      key: 'buddyEventReaction',
      zh: '业务事件表情互动',
      en: 'React to workspace events',
      descZh: '记账、录分、组卷、AI 分析、归档资料时做出专属表情与台词反馈。',
      descEn: 'Reacts with expressions and persona lines on bookkeeping, grading, and archiving.'
    },
    {
      key: 'buddyNapEnabled',
      zh: '夜间 / 闲置打盹',
      en: 'Nap when idle or after 23:00',
      descZh: '长时间无操作或 23:00 后自动犯困打盹并飘出 Zzz。',
      descEn: 'Drifts into a cozy nap with floating Zzz after idle time or past 23:00.'
    },
    {
      key: 'buddySoundEnabled',
      zh: '软萌交互轻音效',
      en: 'Soft interaction sounds',
      descZh: '摸头、抛零食、入账、番茄钟完成时播放极轻的合成提示音。',
      descEn: 'Plays gentle synthesized chimes on petting, treats, bookkeeping, and timer finish.'
    }
  ]

  return (
    <>
      {/* Interactive Expression Theater & Quick Naming Stage */}
      {!off && (
        <div
          className="card-inner"
          style={{
            marginBottom: '0.875rem',
            padding: '0.9rem 1rem',
            borderColor: 'var(--accent-border)',
            background: 'var(--bg-card-inner)'
          }}
        >
          <div className="flex flex-wrap items-center gap-4">
            <div
              className="relative flex items-end justify-center shrink-0"
              style={{
                minWidth: '8rem',
                minHeight: '8rem',
                padding: '0.5rem 0.75rem',
                borderRadius: '12px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                cursor: 'pointer'
              }}
              onClick={triggerPreviewPoke}
              title={t('点一下试试摸头反馈', 'Click to test pet animation')}
            >
              <BuddyParticles items={previewParticles} />
              <span style={{ display: 'inline-flex', opacity: localOpacity / 100 }}>
                <BuddySprite
                  role={activeRole}
                  state={previewState}
                  alt={companionName}
                  appearance={settings.buddyAppearance ?? 'cutout'}
                  accessory={settings.buddyAccessory ?? 'none'}
                  motion={settings.buddyMotion ?? 'lively'}
                  burstClass={previewBurst}
                  reducedMotion={prefersReducedMotion()}
                  preferFreeBody={(settings.buddyAppearance ?? 'cutout') === 'cutout' && (previewState === 'idle' || previewState === 'standing')}
                  sizePx={stageSizePx}
                />
              </span>
            </div>

            <div className="flex-1 min-w-[14rem]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold" style={{ fontSize: '0.9375rem', color: 'var(--text-primary)' }}>
                    {companionName}
                  </span>
                  <span className="pill pill-accent inline-flex items-center gap-1" style={{ fontSize: '0.6875rem' }}>
                    <AwardIcon size={11} />
                    Lv.{bond.level} {bond.title}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-ghost inline-flex items-center gap-1"
                  style={{ padding: '0.25rem 0.55rem', fontSize: '0.72rem' }}
                  onClick={triggerPreviewPoke}
                >
                  <HeartIcon size={12} />
                  {t('摸摸头试玩', 'Test Pet')}
                </button>
              </div>

              <div
                style={{
                  marginTop: '0.45rem',
                  padding: '0.45rem 0.65rem',
                  borderRadius: '10px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '0.75rem',
                  color: 'var(--text-primary)',
                  lineHeight: 1.5
                }}
              >
                “{previewLine}”
              </div>

              {/* Prominent Pet Naming right inside the stage */}
              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                <span className="inline-flex items-center gap-1" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  <EditIcon size={12} />
                  {t('宠物名字', 'Pet Name')}
                </span>
                <input
                  type="text"
                  className="input-dark"
                  value={petNameDraft}
                  maxLength={16}
                  onChange={(e) => setPetNameDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') savePetName() }}
                  placeholder={t(`默认：${getCompanionTitle(activeRole, undefined, locale)}（支持自定义）`, `Default: ${getCompanionTitle(activeRole, undefined, locale)}`)}
                  style={{ width: '12rem', fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
                />
                <button type="button" className="btn-primary" style={{ padding: '0.25rem 0.6rem', fontSize: '0.72rem' }} onClick={savePetName}>
                  {t('保存命名', 'Save Name')}
                </button>
              </div>

              <div className="flex items-center gap-2 mt-2" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                <span>{t(`累计摸头 ${settings.buddyPetCount ?? 0} 次`, `${settings.buddyPetCount ?? 0} pats`)}</span>
                <span>·</span>
                <span>{t(`默契经验 ${bond.xp} XP`, `Bond ${bond.xp} XP`)}</span>
                <span>·</span>
                <span>{t('点击下方表情试演动作', 'Tap any pose below to preview')}</span>
              </div>
            </div>
          </div>

          {/* 14-Pose Expression Theater chips */}
          <div className="flex flex-wrap gap-1.5 mt-3 pt-2.5" style={{ borderTop: '1px solid var(--border-subtle)' }}>
            {ALL_BUDDY_STATES.map((st) => {
              const active = previewState === st
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setPreviewState(st)
                    playBuddySound('pop', settings.buddySoundEnabled ?? true)
                  }}
                  className="btn-ghost"
                  style={{
                    padding: '0.18rem 0.5rem',
                    fontSize: '0.6875rem',
                    borderRadius: '999px',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)'
                  }}
                >
                  {locale === 'en' ? BUDDY_STATE_LABELS[st].en : BUDDY_STATE_LABELS[st].zh}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Mode selector (Turtle / Piggy / Off) */}
      <SettingRow
        stacked
        title={t('小宠形象', 'Buddy Mode')}
        desc={t('选择陪伴你工作的无边框桌面小宠，或完全关闭。', 'Pick your borderless desk pet companion — or turn it off.')}
      >
        <div
          role="radiogroup"
          aria-label={t('小宠形象', 'Buddy Mode')}
          className="grid gap-2.5"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(9rem, 1fr))' }}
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
                  gap: '0.35rem',
                  padding: '0.8rem 0.5rem 0.7rem',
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
                <BuddyPreviewIcon src={m.icon} off={m.id === 'off'} />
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

      {/* Size slider & presets */}
      <SettingRow
        dimmed={off}
        title={t('小助手大小', 'Buddy Size')}
        desc={t('自由调节桌面小宠的展示尺寸（48px – 152px），实时生效。', 'Adjust the floating buddy size freely (48px – 152px) with live preview.')}
      >
        <div className="flex flex-wrap items-center gap-2.5" style={{ minWidth: 'min(100%, 19rem)' }}>
          <input
            type="range"
            className="tb-buddy-range flex-1"
            min={48}
            max={152}
            step={4}
            disabled={off}
            value={localSize}
            aria-label={t('小助手大小', 'Buddy Size')}
            onChange={(e) => handleSizeSlider(Number(e.target.value))}
          />
          <span className="tabular-nums font-medium" style={{ fontSize: '0.78rem', color: 'var(--text-primary)', width: '2.75rem', textAlign: 'right' }}>
            {localSize}px
          </span>
          <div className="flex items-center gap-1">
            {SIZE_PRESETS.map((preset) => (
              <button
                key={preset.px}
                type="button"
                disabled={off}
                className="btn-ghost"
                style={{
                  padding: '0.18rem 0.45rem',
                  fontSize: '0.7rem',
                  borderColor: localSize === preset.px ? 'var(--accent)' : undefined,
                  color: localSize === preset.px ? 'var(--accent)' : 'var(--text-secondary)'
                }}
                onClick={() => handleSizeSlider(preset.px)}
              >
                {locale === 'en' ? preset.en : preset.zh}
              </button>
            ))}
          </div>
        </div>
      </SettingRow>

      {/* Appearance style */}
      <SettingRow
        dimmed={off}
        title={t('展示形态', 'Appearance Style')}
        desc={t('「无边框桌宠」彻底去掉外框，全身透明立绘自由行走；「圆形徽章」为经典紧凑头像框。', 'Borderless Pet renders the pure transparent character freely; Round Badge uses a compact ring.')}
      >
        <SegmentedPills<BuddyAppearance>
          disabled={off}
          value={settings.buddyAppearance ?? 'cutout'}
          options={[
            { id: 'cutout', label: t('无边框桌宠（推荐）', 'Borderless Pet') },
            { id: 'badge', label: t('圆形徽章', 'Round Badge') }
          ]}
          onChange={(v) => void updateUiSettings({ buddyAppearance: v })}
        />
      </SettingRow>

      {/* Idle opacity */}
      <SettingRow
        dimmed={off}
        title={t('静置透明度', 'Idle Opacity')}
        desc={t('不操作时适当淡化，避免大尺寸遮挡文字；鼠标靠近时自动恢复 100% 清晰。', 'Gently fades while idle so large buddies never block content; restores to 100% on hover.')}
      >
        <div className="flex items-center gap-2.5" style={{ minWidth: 'min(100%, 14rem)' }}>
          <input
            type="range"
            className="tb-buddy-range flex-1"
            min={45}
            max={100}
            step={5}
            disabled={off}
            value={localOpacity}
            aria-label={t('静置透明度', 'Idle Opacity')}
            onChange={(e) => handleOpacitySlider(Number(e.target.value))}
          />
          <span className="tabular-nums font-medium" style={{ fontSize: '0.78rem', color: 'var(--text-primary)', width: '2.75rem', textAlign: 'right' }}>
            {localOpacity}%
          </span>
        </div>
      </SettingRow>

      {/* Accessories */}
      <SettingRow
        stacked
        dimmed={off}
        title={
          <span className="inline-flex items-center gap-1.5">
            <SparklesIcon size={14} />
            {t('随身主题小配饰', 'Accessories')}
          </span>
        }
        desc={t('为小助手搭配轻巧的主题矢量角标配饰，自动适配当前皮肤配色。', 'Add lightweight theme-aware vector charms that adapt to all 34 themes.')}
      >
        <SegmentedPills<BuddyAccessory>
          disabled={off}
          value={settings.buddyAccessory ?? 'none'}
          options={ACCESSORY_OPTIONS.map((opt) => ({
            id: opt.id,
            label: locale === 'en' ? opt.en : opt.zh
          }))}
          onChange={(v) => {
            playBuddySound('pop', settings.buddySoundEnabled ?? true)
            void updateUiSettings({ buddyAccessory: v })
          }}
        />
      </SettingRow>

      {/* Motion & Chattiness & Double-click */}
      <SettingRow
        dimmed={off}
        title={t('动效活力', 'Motion Intensity')}
        desc={t('控制呼吸、弹性抛掷、漫步与键盘节拍同步的幅度（遵循系统减少动态设置）。', 'Controls breathing, spring toss, roaming, and typing-sync motion intensity.')}
      >
        <SegmentedPills<BuddyMotionLevel>
          disabled={off}
          value={settings.buddyMotion ?? 'lively'}
          options={[
            { id: 'lively', label: t('灵动', 'Lively') },
            { id: 'gentle', label: t('柔和', 'Gentle') },
            { id: 'still', label: t('静谧', 'Still') }
          ]}
          onChange={(v) => void updateUiSettings({ buddyMotion: v })}
        />
      </SettingRow>

      <SettingRow
        dimmed={off}
        title={t('对话健谈度', 'Bubble Chattiness')}
        desc={t('控制问候、轻选择互动气泡、切页点评和事件台词的说话频率。', 'Controls how often the pet greets, offers choice bubbles, or comments on events.')}
      >
        <SegmentedPills<BuddyChattiness>
          disabled={off}
          value={settings.buddyChattiness ?? 'balanced'}
          options={[
            { id: 'chatty', label: t('热络', 'Chatty') },
            { id: 'balanced', label: t('适中', 'Balanced') },
            { id: 'events', label: t('仅事件', 'Events Only') },
            { id: 'silent', label: t('安静无气泡', 'Silent') }
          ]}
          onChange={(v) => void updateUiSettings({ buddyChattiness: v })}
        />
      </SettingRow>

      <SettingRow
        dimmed={off}
        title={t('双击小助手动作', 'Double-Click Action')}
        desc={t('自定义双击触发的快捷玩法；右键随时直接摸摸头。', 'Customize double-click shortcut; right-click always pets directly.')}
      >
        <SegmentedPills<BuddyDoubleClickAction>
          disabled={off}
          value={settings.buddyDoubleClickAction ?? 'pet'}
          options={[
            { id: 'pet', label: t('摸摸头', 'Pet') },
            { id: 'trick', label: t('招牌动作', 'Signature Move') },
            { id: 'fortune', label: t('抽幸运签', 'Fortune Slip') },
            { id: 'treat', label: t('抛零食', 'Toss Treat') },
            { id: 'chase', label: t('追鼠标', 'Chase Cursor') },
            { id: 'note', label: t('随手记', 'Quick Note') },
            { id: 'pomodoro', label: t('番茄钟', 'Focus Timer') },
            { id: 'cycle', label: t('切角色', 'Swap Pet') }
          ]}
          onChange={(v) => void updateUiSettings({ buddyDoubleClickAction: v })}
        />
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
            checked={Boolean(settings[item.key])}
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
        title={t('重置位置与锁定', 'Reset Position')}
        desc={t('把小宠放回右下角默认位置并解除位置锁定。', 'Return the buddy to its default bottom-right spot and unlock dragging.')}
      >
        <button
          type="button"
          className="btn-ghost inline-flex items-center gap-1.5"
          disabled={off}
          onClick={() => {
            void updateUiSettings({
              buddyAnchor: { ...DEFAULT_ANCHOR },
              buddyFreePos: null,
              buddyPositionLocked: false
            })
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
