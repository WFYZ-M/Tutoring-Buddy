import React, { useEffect, useState } from 'react'
import { useTutor } from '@renderer/state/TutorContext'
import {
  AwardIcon,
  BellIcon,
  BuddyIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  EditIcon,
  HeartIcon,
  MoonIcon,
  NoteIcon,
  PaletteIcon,
  PinIcon,
  RotateCcwIcon,
  SendIcon,
  SettingsIcon,
  SparklesIcon,
  TargetIcon,
  ZapIcon
} from '@renderer/components/common/Icons'
import type { BondInfo, BuddyMoodInfo } from './buddyPersona'

export interface BuddyBriefing {
  todayLessons: number
  pendingReminders: number
  studentName: string | null
}

export interface BuddyPomodoroState {
  running: boolean
  secondsLeft: number
  totalSeconds: number
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

export function BuddyActionCard({
  panelRef,
  left,
  top,
  width,
  role,
  companionName,
  mood,
  bond,
  petCount,
  briefing,
  pomodoro,
  sizePx,
  chaseMode,
  breathingActive,
  positionLocked,
  soundEnabled,
  hasAiProfile,
  chatBusy,
  onClose,
  onRename,
  onPet,
  onTossTreat,
  onToggleChase,
  onCycleLook,
  onSignatureMove,
  onDance,
  onBreathe,
  onDrawFortune,
  onQuickNote,
  onOpenSchedule,
  onOpenReminders,
  onStartPomodoro,
  onTogglePomodoro,
  onResetPomodoro,
  onSizeChange,
  onToggleLock,
  onToggleSound,
  onSnooze,
  onOpenSettings,
  onSendChat
}: {
  panelRef: React.RefObject<HTMLDivElement | null>
  left: number
  top: number
  width: number
  role: 'turtle' | 'piggy'
  companionName: string
  mood: BuddyMoodInfo
  bond: BondInfo
  petCount: number
  briefing: BuddyBriefing
  pomodoro: BuddyPomodoroState
  sizePx: number
  chaseMode: boolean
  breathingActive: boolean
  positionLocked: boolean
  soundEnabled: boolean
  hasAiProfile: boolean
  chatBusy: boolean
  onClose: () => void
  onRename: (nextName: string) => void
  onPet: () => void
  onTossTreat: () => void
  onToggleChase: () => void
  onCycleLook: () => void
  onSignatureMove: () => void
  onDance: () => void
  onBreathe: () => void
  onDrawFortune: () => void
  onQuickNote: () => void
  onOpenSchedule: () => void
  onOpenReminders: () => void
  onStartPomodoro: (minutes: number) => void
  onTogglePomodoro: () => void
  onResetPomodoro: () => void
  onSizeChange: (nextSize: number) => void
  onToggleLock: () => void
  onToggleSound: () => void
  onSnooze: (minutes: number) => void
  onOpenSettings: () => void
  onSendChat: (text: string) => void
}): React.ReactElement {
  const { t } = useTutor()
  const [chatText, setChatText] = useState('')
  const [snoozePicker, setSnoozePicker] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [draftName, setDraftName] = useState(companionName)

  useEffect(() => {
    setDraftName(companionName)
  }, [companionName])

  const commitRename = (): void => {
    setRenaming(false)
    onRename(draftName.trim().slice(0, 16))
  }

  const submitChat = (e: React.FormEvent): void => {
    e.preventDefault()
    const trimmed = chatText.trim()
    if (!trimmed || chatBusy) return
    setChatText('')
    onSendChat(trimmed)
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={t('小助手互动面板', 'Buddy interaction card')}
      className="tb-buddy-card"
      style={{
        position: 'absolute',
        left: `${left}px`,
        top: `${top}px`,
        width: `${width}px`,
        maxWidth: 'calc(100vw - 1.5rem)',
        pointerEvents: 'auto',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        border: '1px solid var(--accent-border)',
        borderRadius: '14px',
        boxShadow: 'var(--card-shadow)',
        backdropFilter: 'var(--card-blur)',
        WebkitBackdropFilter: 'var(--card-blur)',
        overflow: 'hidden',
        zIndex: 42
      }}
    >
      {/* Header: Editable Pet Name, Live Mood, Bond Level */}
      <div
        style={{
          padding: '0.625rem 0.75rem 0.55rem',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-card-inner)'
        }}
      >
        <div className="flex items-center justify-between gap-2">
          {renaming ? (
            <div className="flex items-center gap-1 flex-1 min-w-0">
              <input
                type="text"
                className="input-dark flex-1 min-w-0"
                autoFocus
                maxLength={16}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename()
                  if (e.key === 'Escape') {
                    setDraftName(companionName)
                    setRenaming(false)
                  }
                }}
                placeholder={t('输入宠物名字…', 'Pet name...')}
                style={{ fontSize: '0.75rem', padding: '0.18rem 0.4rem', borderRadius: '6px' }}
              />
              <button
                type="button"
                className="btn-primary inline-flex items-center justify-center shrink-0"
                style={{ padding: '0.2rem 0.35rem', borderRadius: '6px' }}
                aria-label={t('保存名字', 'Save name')}
                onClick={commitRename}
              >
                <CheckIcon size={11} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0">
              <span style={{ color: 'var(--accent)' }}>
                <BuddyIcon size={14} />
              </span>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-semibold truncate cursor-pointer"
                style={{ background: 'transparent', border: 'none', padding: 0, color: 'var(--text-primary)' }}
                title={t('点击给宠物改名', 'Click to rename pet')}
                onClick={() => setRenaming(true)}
              >
                <span className="truncate">{companionName}</span>
                <span style={{ color: 'var(--text-muted)' }}>
                  <EditIcon size={11} />
                </span>
              </button>
              <span
                className="pill pill-accent shrink-0"
                style={{ fontSize: '0.625rem', padding: '0.05rem 0.4rem', lineHeight: 1.4 }}
              >
                {mood.label}
              </span>
            </div>
          )}
          <button
            type="button"
            className="btn-ghost inline-flex items-center justify-center shrink-0"
            style={{ padding: '0.15rem 0.25rem', border: 'none', background: 'transparent', color: 'var(--text-muted)' }}
            aria-label={t('关闭', 'Close')}
            onClick={onClose}
          >
            <CloseIcon size={12} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 mt-1.5" style={{ fontSize: '0.6875rem', color: 'var(--text-secondary)' }}>
          <span className="inline-flex items-center gap-1 truncate">
            <AwardIcon size={11} />
            <span>Lv.{bond.level} {bond.title}</span>
          </span>
          <span className="tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
            {t(`摸头 ${petCount} 次`, `${petCount} pats`)}
          </span>
        </div>
        <div
          style={{
            marginTop: '0.3rem',
            height: '4px',
            borderRadius: '999px',
            background: 'var(--bg-hover)',
            overflow: 'hidden'
          }}
          title={`XP ${bond.xp}`}
        >
          <div
            style={{
              width: `${Math.max(8, Math.round(bond.progress * 100))}%`,
              height: '100%',
              borderRadius: '999px',
              background: 'var(--accent)',
              transition: 'width 260ms ease'
            }}
          />
        </div>
      </div>

      <div style={{ padding: '0.6rem 0.7rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
        {/* Interactive play actions */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            className="btn-ghost flex flex-col items-center justify-center gap-0.5"
            style={{ padding: '0.35rem 0.2rem', fontSize: '0.6875rem', borderRadius: '9px' }}
            onClick={onPet}
          >
            <HeartIcon size={13} />
            <span>{t('摸摸头', 'Pet')}</span>
          </button>
          <button
            type="button"
            className="btn-ghost flex flex-col items-center justify-center gap-0.5"
            style={{ padding: '0.35rem 0.2rem', fontSize: '0.6875rem', borderRadius: '9px' }}
            onClick={onTossTreat}
          >
            <ZapIcon size={13} />
            <span>{t('抛零食', 'Treat')}</span>
          </button>
          <button
            type="button"
            className="btn-ghost flex flex-col items-center justify-center gap-0.5"
            style={{
              padding: '0.35rem 0.2rem',
              fontSize: '0.6875rem',
              borderRadius: '9px',
              background: chaseMode ? 'var(--accent-soft)' : undefined,
              borderColor: chaseMode ? 'var(--accent)' : undefined,
              color: chaseMode ? 'var(--accent)' : undefined
            }}
            onClick={onToggleChase}
          >
            <TargetIcon size={13} />
            <span>{chaseMode ? t('停追', 'Stop') : t('追鼠标', 'Chase')}</span>
          </button>
          <button
            type="button"
            className="btn-ghost flex flex-col items-center justify-center gap-0.5"
            style={{ padding: '0.35rem 0.2rem', fontSize: '0.6875rem', borderRadius: '9px' }}
            onClick={onCycleLook}
          >
            <PaletteIcon size={13} />
            <span>{t('换角色', 'Swap')}</span>
          </button>
        </div>

        {/* Expressive behaviors & mini-rituals */}
        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '0.24rem 0.2rem', fontSize: '0.66rem', borderRadius: '8px', textAlign: 'center' }}
            onClick={onSignatureMove}
          >
            {role === 'piggy' ? t('360°翻滚', '360° Flip') : t('害羞缩壳', 'Shell Tuck')}
          </button>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '0.24rem 0.2rem', fontSize: '0.66rem', borderRadius: '8px', textAlign: 'center' }}
            onClick={onDance}
          >
            {t('元气舞 ♪', 'Dance ♪')}
          </button>
          <button
            type="button"
            className="btn-ghost"
            style={{
              padding: '0.24rem 0.2rem',
              fontSize: '0.66rem',
              borderRadius: '8px',
              textAlign: 'center',
              background: breathingActive ? 'var(--accent-soft)' : undefined,
              borderColor: breathingActive ? 'var(--accent)' : undefined,
              color: breathingActive ? 'var(--accent)' : undefined
            }}
            onClick={onBreathe}
          >
            {breathingActive ? t('停呼吸', 'Stop') : t('呼吸引导', 'Breathe')}
          </button>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '0.24rem 0.2rem', fontSize: '0.66rem', borderRadius: '8px', textAlign: 'center' }}
            onClick={onDrawFortune}
          >
            {t('抽幸运签', 'Fortune')}
          </button>
        </div>

        {/* Today briefing strip */}
        <div
          className="flex items-center justify-between gap-1.5"
          style={{
            padding: '0.38rem 0.5rem',
            borderRadius: '9px',
            background: 'var(--bg-card-inner)',
            border: '1px solid var(--border-subtle)',
            fontSize: '0.7rem'
          }}
        >
          <button
            type="button"
            className="inline-flex items-center gap-1 truncate cursor-pointer"
            style={{ background: 'transparent', border: 'none', padding: 0, color: 'var(--text-secondary)' }}
            onClick={onOpenSchedule}
          >
            <CalendarIcon size={12} />
            <span>{t(`今日 ${briefing.todayLessons} 节课`, `${briefing.todayLessons} today`)}</span>
          </button>
          <span style={{ color: 'var(--border-subtle)' }}>|</span>
          <button
            type="button"
            className="inline-flex items-center gap-1 truncate cursor-pointer"
            style={{
              background: 'transparent',
              border: 'none',
              padding: 0,
              color: briefing.pendingReminders > 0 ? 'var(--accent)' : 'var(--text-muted)'
            }}
            onClick={onOpenReminders}
          >
            <BellIcon size={12} />
            <span>
              {briefing.studentName
                ? t(`提醒 ${briefing.pendingReminders}`, `${briefing.pendingReminders} todo`)
                : t('暂无学生', 'No student')}
            </span>
          </button>
        </div>

        {/* Mini Prep Pomodoro */}
        <div
          style={{
            padding: '0.45rem 0.55rem',
            borderRadius: '9px',
            background: 'var(--bg-card-inner)',
            border: `1px solid ${pomodoro.running ? 'var(--accent-border)' : 'var(--border-subtle)'}`
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-medium" style={{ fontSize: '0.72rem', color: 'var(--text-primary)' }}>
              <ClockIcon size={12} />
              {t('备课番茄钟', 'Focus Timer')}
            </span>
            <span className="tabular-nums font-semibold" style={{ fontSize: '0.78rem', color: pomodoro.running ? 'var(--accent)' : 'var(--text-secondary)' }}>
              {formatTimer(pomodoro.secondsLeft)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1 mt-1.5">
            <div className="flex items-center gap-1">
              {[15, 25, 45].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  className="btn-ghost"
                  style={{
                    padding: '0.12rem 0.38rem',
                    fontSize: '0.65rem',
                    borderRadius: '6px',
                    borderColor: pomodoro.totalSeconds === mins * 60 ? 'var(--accent-border)' : undefined,
                    color: pomodoro.totalSeconds === mins * 60 ? 'var(--accent)' : 'var(--text-secondary)'
                  }}
                  onClick={() => onStartPomodoro(mins)}
                >
                  {mins}m
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                className={pomodoro.running ? 'btn-ghost' : 'btn-primary'}
                style={{ padding: '0.16rem 0.5rem', fontSize: '0.675rem', borderRadius: '6px' }}
                onClick={onTogglePomodoro}
              >
                {pomodoro.running ? t('暂停', 'Pause') : t('开始', 'Start')}
              </button>
              <button
                type="button"
                className="btn-ghost inline-flex items-center justify-center"
                style={{ padding: '0.2rem', borderRadius: '6px' }}
                aria-label={t('重置计时', 'Reset timer')}
                onClick={onResetPomodoro}
              >
                <RotateCcwIcon size={11} />
              </button>
            </div>
          </div>
        </div>

        {/* Inline Size Slider */}
        <div className="flex items-center gap-2" style={{ padding: '0.1rem 0.15rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
            {t('大小', 'Size')}
          </span>
          <input
            type="range"
            className="tb-buddy-range flex-1"
            min={48}
            max={152}
            step={4}
            value={sizePx}
            aria-label={t('调节小助手大小', 'Adjust buddy size')}
            onChange={(e) => onSizeChange(Number(e.target.value))}
          />
          <span className="tabular-nums" style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', width: '2.25rem', textAlign: 'right' }}>
            {sizePx}px
          </span>
        </div>

        {/* One-line Chat Box */}
        <form onSubmit={submitChat} className="flex items-center gap-1.5">
          <input
            type="text"
            className="input-dark flex-1 min-w-0"
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            placeholder={
              hasAiProfile
                ? t('跟它聊一句（已连 AI）…', 'Say something (AI ready)...')
                : t('跟它说句悄悄话 / 吐槽…', 'Say hi or vent a little...')
            }
            disabled={chatBusy}
            style={{ fontSize: '0.72rem', padding: '0.32rem 0.52rem', borderRadius: '8px' }}
          />
          <button
            type="submit"
            className="btn-primary inline-flex items-center justify-center shrink-0"
            disabled={chatBusy || !chatText.trim()}
            aria-label={t('发送', 'Send')}
            style={{ padding: '0.35rem 0.5rem', borderRadius: '8px' }}
          >
            <SendIcon size={12} />
          </button>
        </form>

        {/* Footer quick utility bar */}
        <div
          className="flex items-center justify-between gap-1 pt-1.5"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <button
            type="button"
            className="btn-ghost inline-flex items-center gap-1"
            style={{ padding: '0.26rem 0.45rem', fontSize: '0.6875rem', borderRadius: '7px' }}
            onClick={onQuickNote}
          >
            <NoteIcon size={12} />
            <span>{t('记一笔', 'Note')}</span>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              className="btn-ghost inline-flex items-center justify-center"
              style={{
                padding: '0.26rem 0.42rem',
                fontSize: '0.6875rem',
                borderRadius: '7px',
                background: positionLocked ? 'var(--accent-soft)' : undefined,
                color: positionLocked ? 'var(--accent)' : 'var(--text-secondary)',
                borderColor: positionLocked ? 'var(--accent)' : undefined
              }}
              title={positionLocked ? t('位置已锁定（点击解锁）', 'Position locked (click to unlock)') : t('锁定当前位置', 'Lock position')}
              onClick={onToggleLock}
            >
              <PinIcon size={12} />
            </button>
            <button
              type="button"
              className="btn-ghost inline-flex items-center justify-center"
              style={{
                padding: '0.26rem 0.42rem',
                fontSize: '0.6875rem',
                borderRadius: '7px',
                background: soundEnabled ? 'var(--accent-soft)' : undefined,
                borderColor: soundEnabled ? 'var(--accent-border)' : undefined,
                color: soundEnabled ? 'var(--accent)' : 'var(--text-muted)'
              }}
              title={soundEnabled ? t('音效已开（点击静音）', 'Sound on (click to mute)') : t('音效已静音（点击开启）', 'Sound muted (click to enable)')}
              onClick={onToggleSound}
            >
              <span>{soundEnabled ? '♪' : '✕'}</span>
            </button>
            <button
              type="button"
              className="btn-ghost inline-flex items-center justify-center"
              style={{ padding: '0.26rem 0.4rem', fontSize: '0.6875rem', borderRadius: '7px' }}
              title={t('让小助手小憩', 'Snooze buddy')}
              onClick={() => setSnoozePicker((v) => !v)}
            >
              <MoonIcon size={12} />
            </button>
            <button
              type="button"
              data-buddy-open-settings
              className="btn-ghost inline-flex items-center gap-1"
              style={{ padding: '0.26rem 0.45rem', fontSize: '0.6875rem', borderRadius: '7px' }}
              onClick={onOpenSettings}
            >
              <SettingsIcon size={12} />
              <span>{t('设置', 'More')}</span>
            </button>
          </div>
        </div>

        {snoozePicker && (
          <div className="flex items-center justify-between gap-1.5 pt-1" style={{ fontSize: '0.6875rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>{t('小憩时长：', 'Snooze:')}</span>
            <div className="flex items-center gap-1">
              <button type="button" className="btn-ghost" style={{ padding: '0.15rem 0.4rem', fontSize: '0.66rem' }} onClick={() => onSnooze(15)}>
                {t('15 分钟', '15m')}
              </button>
              <button type="button" className="btn-ghost" style={{ padding: '0.15rem 0.4rem', fontSize: '0.66rem' }} onClick={() => onSnooze(60)}>
                {t('1 小时', '1h')}
              </button>
              <button type="button" className="btn-ghost" style={{ padding: '0.15rem 0.4rem', fontSize: '0.66rem' }} onClick={() => onSnooze(480)}>
                {t('今天免打扰', 'Today')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
