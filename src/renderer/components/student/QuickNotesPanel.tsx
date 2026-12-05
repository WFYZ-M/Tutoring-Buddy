import React, { useState } from 'react'
import { useTutor } from '../../state/TutorContext'
import { ThemeOrnaments } from '../common/ThemeOrnaments'
import { AlertIcon, ChevronIcon, CloseIcon, NoteIcon, RefreshIcon, SendIcon, TrashIcon } from '../common/Icons'

const DEFAULT_TAGS = [
  { zh: '课堂灵感', en: 'Class Idea' },
  { zh: '学生状态', en: 'Student Mood' },
  { zh: '家长反馈', en: 'Parent Feedback' },
  { zh: '随想', en: 'Thought' }
]
const DEFAULT_TAG = '随想'
const ALL_FILTER = '__all__'

interface Draft {
  content: string
  tag: string
}

/** Unsent drafts per student, kept in memory for the whole session (survives view switches). */
const draftStore: Record<number, Draft> = {}

type FailedOp =
  | { kind: 'create'; studentId: number; content: string; tag: string; message: string }
  | { kind: 'delete'; studentId: number; noteId: string; message: string }

export function QuickNotesPanel(): React.ReactElement | null {
  const {
    t,
    locale,
    settings,
    activeStudentBundle,
    quickNotesOpen,
    setQuickNotesOpen,
    refreshActiveStudent,
    emitBuddyEvent
  } = useTutor()

  const [drafts, setDrafts] = useState<Record<number, Draft>>(() => ({ ...draftStore }))
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [failed, setFailed] = useState<FailedOp | null>(null)
  const [filter, setFilter] = useState<string>(ALL_FILTER)

  if (!activeStudentBundle) return null

  const student = activeStudentBundle.student
  const notes = activeStudentBundle.quickNotes ?? []
  const draft: Draft = drafts[student.id] ?? { content: '', tag: DEFAULT_TAG }
  const visibleFailure = failed && failed.studentId === student.id ? failed : null

  const updateDraft = (studentId: number, patch: Partial<Draft>): void => {
    setDrafts((prev) => {
      const base = prev[studentId] ?? { content: '', tag: DEFAULT_TAG }
      const next = { ...base, ...patch }
      draftStore[studentId] = next
      return { ...prev, [studentId]: next }
    })
  }

  const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err))

  const createNote = async (studentId: number, content: string, tag: string): Promise<void> => {
    const trimmed = content.trim()
    if (!trimmed || saving) return
    setSaving(true)
    setFailed(null)
    try {
      await window.tutorApi.createQuickNote({ student_id: studentId, tag: tag.trim() || DEFAULT_TAG, content: trimmed })
      // Only clear when the draft still matches what was sent (user may have kept typing).
      setDrafts((prev) => {
        const cur = prev[studentId]
        if (!cur || cur.content.trim() !== trimmed) return prev
        const next = { ...cur, content: '' }
        draftStore[studentId] = next
        return { ...prev, [studentId]: next }
      })
      emitBuddyEvent({ type: 'archive', message: t('已记入随手记', 'Quick note saved'), durationMs: 2200 })
      await refreshActiveStudent()
    } catch (err) {
      setFailed({ kind: 'create', studentId, content: trimmed, tag, message: errorText(err) })
    } finally {
      setSaving(false)
    }
  }

  const removeNote = async (studentId: number, noteId: string): Promise<void> => {
    setDeletingId(noteId)
    setFailed(null)
    try {
      await window.tutorApi.deleteQuickNote(noteId)
      await refreshActiveStudent()
    } catch (err) {
      setFailed({ kind: 'delete', studentId, noteId, message: errorText(err) })
    } finally {
      setDeletingId(null)
    }
  }

  const retry = (): void => {
    if (!failed) return
    if (failed.kind === 'create') void createNote(failed.studentId, failed.content, failed.tag)
    else void removeNote(failed.studentId, failed.noteId)
  }

  const renderTagLabel = (rawTag: string): string => {
    if (locale !== 'en') return rawTag
    const found = DEFAULT_TAGS.find((d) => d.zh === rawTag)
    return found ? found.en : rawTag
  }

  const presentTags = Array.from(new Set([...DEFAULT_TAGS.map((d) => d.zh), ...notes.map((n) => n.tag)])).filter((tag) =>
    notes.some((n) => n.tag === tag)
  )
  const activeFilter = filter !== ALL_FILTER && presentTags.includes(filter) ? filter : ALL_FILTER
  const filteredNotes = activeFilter === ALL_FILTER ? notes : notes.filter((n) => n.tag === activeFilter)

  return (
    <section
      data-quick-notes
      data-open={quickNotesOpen ? 'true' : 'false'}
      className="shrink-0 relative border-t"
      style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-card)' }}
    >
      {/* Upward drawer: grid rows 0fr -> 1fr, sits directly above the L3 bar */}
      <div
        id="quick-notes-drawer"
        className="grid"
        aria-hidden={!quickNotesOpen}
        style={{
          gridTemplateRows: quickNotesOpen ? '1fr' : '0fr',
          transition: 'grid-template-rows var(--dur-normal, 220ms) var(--ease-decel, cubic-bezier(0.16, 1, 0.3, 1))'
        }}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            className="border-b"
            style={{
              borderColor: 'var(--border-subtle)',
              visibility: quickNotesOpen ? 'visible' : 'hidden',
              transition: `visibility 0s linear ${quickNotesOpen ? '0s' : 'var(--dur-normal, 220ms)'}`
            }}
          >
            <div className="flex items-center gap-1.5 flex-wrap px-4 pt-3 pb-2">
              <span className="text-xs font-semibold mr-1" style={{ color: 'var(--text-primary)' }}>
                {t('随手记历史', 'Note History')}
              </span>
              {[ALL_FILTER, ...presentTags].map((tag) => {
                const active = activeFilter === tag
                const count = tag === ALL_FILTER ? notes.length : notes.filter((n) => n.tag === tag).length
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    className={`pill ${active ? 'pill-accent' : 'pill-neutral'} cursor-pointer tabular-nums`}
                    style={{ border: 'none' }}
                    onClick={() => setFilter(tag)}
                  >
                    {tag === ALL_FILTER ? t('全部', 'All') : renderTagLabel(tag)} · {count}
                  </button>
                )
              })}
              <button
                type="button"
                className="btn-ghost ml-auto py-0.5 px-2 text-xs inline-flex items-center gap-1"
                onClick={() => setQuickNotesOpen(false)}
                aria-label={t('收起随手记', 'Collapse quick notes')}
              >
                <CloseIcon size={12} />
              </button>
            </div>
            <div className="px-4 pb-3 overflow-y-auto space-y-2" style={{ maxHeight: 'min(19rem, 38vh)' }}>
              {filteredNotes.length === 0 ? (
                <div className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                  {notes.length === 0
                    ? t('还没有随手记，试着写下第一条吧', 'No quick notes yet.')
                    : t('该标签下暂无记录', 'No notes under this tag.')}
                </div>
              ) : (
                filteredNotes.map((n) => (
                  <div key={n.id} className="card-inner px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="pill pill-accent">{renderTagLabel(n.tag)}</span>
                        <span className="font-mono text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {n.created_at}
                        </span>
                      </div>
                      <p className="leading-relaxed break-words" style={{ color: 'var(--text-primary)' }}>
                        {n.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost py-1 px-1.5 text-xs shrink-0 inline-flex items-center"
                      style={{ color: 'var(--alert)' }}
                      disabled={deletingId === n.id}
                      title={t('删除', 'Delete')}
                      aria-label={t('删除这条随手记', 'Delete this note')}
                      onClick={() => void removeNote(student.id, n.id)}
                    >
                      <TrashIcon size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Inline failure bar with retry (draft is never dropped) */}
      {visibleFailure ? (
        <div
          role="alert"
          className="flex items-center gap-2 px-4 py-1.5 text-xs border-b"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--alert)', background: 'var(--bg-card-inner)' }}
        >
          <AlertIcon size={13} className="shrink-0" />
          <span className="truncate flex-1 min-w-0">
            {visibleFailure.kind === 'create' ? t('随手记保存失败', 'Failed to save note') : t('删除失败', 'Failed to delete note')}
            {visibleFailure.message ? `：${visibleFailure.message}` : ''}
          </span>
          <button
            type="button"
            className="btn-ghost py-0.5 px-2 text-xs inline-flex items-center gap-1 shrink-0"
            disabled={saving || deletingId !== null}
            onClick={retry}
          >
            <RefreshIcon size={12} />
            {t('重试', 'Retry')}
          </button>
          <button
            type="button"
            className="btn-ghost py-0.5 px-1.5 text-xs inline-flex items-center shrink-0"
            aria-label={t('关闭提示', 'Dismiss')}
            onClick={() => setFailed(null)}
          >
            <CloseIcon size={12} />
          </button>
        </div>
      ) : null}

      {/* L3 single-line bar */}
      <div
        data-quick-notes-bar
        className="relative flex items-center gap-2 px-4 py-2 overflow-hidden"
        style={{ minHeight: '3rem', paddingRight: settings.showOrnaments ? '3.25rem' : undefined }}
      >
        <span className="inline-flex items-center gap-1.5 shrink-0 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
          <NoteIcon size={15} />
          <span className="hidden sm:inline">{t('随手记', 'Quick Notes')}</span>
        </span>
        <select
          className="input-dark !w-auto text-xs shrink-0"
          style={{ minWidth: '6.5rem' }}
          aria-label={t('随手记标签', 'Quick note tag')}
          value={draft.tag}
          onChange={(e) => updateDraft(student.id, { tag: e.target.value })}
        >
          {DEFAULT_TAGS.map((d) => (
            <option key={d.zh} value={d.zh}>
              {locale === 'en' ? d.en : d.zh}
            </option>
          ))}
        </select>
        <input
          type="text"
          data-quick-note-input
          className="input-dark text-xs flex-1 min-w-0"
          placeholder={t('发生什么想记下来的事了嘛，试着记录下来吧（回车保存）', 'Anything worth jotting down? Press Enter to save.')}
          aria-label={t('随手记内容', 'Quick note content')}
          value={draft.content}
          onChange={(e) => updateDraft(student.id, { content: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              void createNote(student.id, draft.content, draft.tag)
            }
          }}
        />
        <button
          type="button"
          className="btn-primary text-xs py-1.5 px-2.5 shrink-0 inline-flex items-center gap-1"
          disabled={saving || !draft.content.trim()}
          onClick={() => void createNote(student.id, draft.content, draft.tag)}
          aria-label={t('记下来', 'Jot Down')}
          title={t('记下来', 'Jot Down')}
        >
          <SendIcon size={13} />
          <span className="hidden md:inline">{t('记下来', 'Jot Down')}</span>
        </button>
        <button
          type="button"
          className="btn-ghost text-xs py-1.5 px-2.5 shrink-0 inline-flex items-center gap-1 tabular-nums"
          aria-expanded={quickNotesOpen}
          aria-controls="quick-notes-drawer"
          onClick={() => setQuickNotesOpen((v) => !v)}
          title={quickNotesOpen ? t('收起历史', 'Hide history') : t('展开历史', 'Show history')}
        >
          {locale === 'en' ? `${notes.length} notes` : `${notes.length} 条记录`}
          <ChevronIcon
            size={12}
            className={`transition-transform ${quickNotesOpen ? 'rotate-90' : '-rotate-90'}`}
          />
          <span className="sr-only">{quickNotesOpen ? t('收起', 'Collapse') : t('展开', 'Expand')}</span>
        </button>
        <ThemeOrnaments
          theme={settings.theme}
          enabled={settings.showOrnaments}
          variant="notes-edge"
          className="inset-auto right-2 top-1/2 -translate-y-1/2"
        />
      </div>
    </section>
  )
}
