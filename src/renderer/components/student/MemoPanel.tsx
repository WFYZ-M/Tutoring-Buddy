import React, { useEffect, useState } from 'react'
import type { ReminderItem } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { parseStudentReminders } from '../../utils/format'
import { AlertIcon, BellIcon, PlusIcon, TrashIcon } from '../common/Icons'

export function MemoPanel(): React.ReactElement | null {
  const { t, activeStudentBundle, refreshActiveStudent, showToast, emitBuddyEvent } = useTutor()
  const student = activeStudentBundle?.student
  const [items, setItems] = useState<ReminderItem[]>([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<{ message: string; retry: () => Promise<void> } | null>(null)

  useEffect(() => {
    if (!student) return
    setItems(parseStudentReminders(student))
  }, [student?.id, student?.reminders_json, student?.personal_memo]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!student) return null

  const persist = async (nextItems: ReminderItem[]): Promise<void> => {
    setItems(nextItems)
    const pendingSummary = nextItems
      .filter((x) => !x.done)
      .map((x) => x.text)
      .join('；')
    setError(null)
    try {
      await window.tutorApi.updateStudent(student.id, {
        reminders_json: JSON.stringify(nextItems),
        personal_memo: pendingSummary
      })
      await refreshActiveStudent()
    } catch (err) {
      const message = `${t('保存失败', 'Save failed')}: ${err instanceof Error ? err.message : String(err)}`
      setError({ message, retry: () => persist(nextItems) })
      showToast(message)
    }
  }

  const addItem = async (): Promise<void> => {
    const text = draft.trim()
    if (!text) return
    const next: ReminderItem[] = [
      ...items,
      { id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, text, done: false }
    ]
    setDraft('')
    emitBuddyEvent({ type: 'remind' })
    await persist(next)
  }

  const toggleItem = async (id: string): Promise<void> => {
    const target = items.find((x) => x.id === id)
    const next = items.map((x) => (x.id === id ? { ...x, done: !x.done } : x))
    if (target && !target.done) emitBuddyEvent({ type: 'celebrate' })
    else emitBuddyEvent({ type: 'remind' })
    await persist(next)
  }

  const removeItem = async (id: string): Promise<void> => {
    const next = items.filter((x) => x.id !== id)
    emitBuddyEvent({ type: 'remind' })
    await persist(next)
  }

  return (
    <div className="space-y-3">
      {error ? (
        <div
          className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-xs"
          style={{ background: 'var(--alert-soft)', color: 'var(--alert)', border: '1px solid var(--alert)' }}
          role="alert"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <AlertIcon size={14} className="shrink-0" />
            <span className="truncate">{error.message}</span>
          </span>
          <button
            type="button"
            className="btn-ghost py-0.5 px-2 text-xs shrink-0"
            onClick={() => void error.retry()}
          >
            {t('重试', 'Retry')}
          </button>
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <BellIcon size={14} className="shrink-0" />
        <input
          type="text"
          className="input-dark text-xs flex-1"
          placeholder={t('输入课前注意事项或自我提醒，按回车添加...', 'Add pre-lesson reminder and press Enter...')}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void addItem()
            }
          }}
        />
        <button
          type="button"
          className="btn-primary text-xs py-1.5 shrink-0 inline-flex items-center gap-1"
          onClick={() => void addItem()}
        >
          <PlusIcon size={13} />
          {t('新增', 'Add')}
        </button>
      </div>

      {items.length === 0 ? (
        <div className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
          {t('暂无提醒事项，可在上方添加课前待办清单', 'No reminders yet.')}
        </div>
      ) : (
        <div className="max-h-[20rem] overflow-y-auto pr-1 space-y-1.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="card-inner px-3 py-2 flex items-start justify-between gap-2.5 text-xs"
            >
              <label className="flex items-start gap-2 flex-1 min-w-0 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5 shrink-0"
                  checked={item.done}
                  onChange={() => void toggleItem(item.id)}
                />
                <span
                  className={`leading-relaxed break-words ${item.done ? 'line-through' : ''}`}
                  style={{ color: item.done ? 'var(--text-muted)' : 'var(--text-primary)' }}
                >
                  {item.text}
                </span>
              </label>
              <button
                type="button"
                className="px-1.5 shrink-0 inline-flex items-center"
                style={{ color: 'var(--text-muted)' }}
                title={t('删除该条提醒', 'Delete reminder')}
                aria-label={t('删除该条提醒', 'Delete reminder')}
                onClick={() => void removeItem(item.id)}
              >
                <TrashIcon size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
