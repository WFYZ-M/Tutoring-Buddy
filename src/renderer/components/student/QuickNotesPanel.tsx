import React, { useEffect, useRef, useState } from 'react'
import { useTutor } from '../../state/TutorContext'

const DEFAULT_TAGS = [
  { zh: '课堂灵感', en: 'Class Idea' },
  { zh: '学生状态', en: 'Student Mood' },
  { zh: '家长反馈', en: 'Parent Feedback' },
  { zh: '随想', en: 'Thought' }
]

export function QuickNotesPanel(): React.ReactElement | null {
  const {
    t,
    locale,
    activeStudentBundle,
    quickNotesOpen,
    setQuickNotesOpen,
    refreshActiveStudent,
    showToast
  } = useTutor()

  const [tag, setTag] = useState('随想')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (quickNotesOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 60)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [quickNotesOpen])

  if (!activeStudentBundle) return null

  const student = activeStudentBundle.student
  const notes = activeStudentBundle.quickNotes ?? []

  const submitNote = async (): Promise<void> => {
    const trimmed = content.trim()
    if (!trimmed) return
    setSaving(true)
    try {
      await window.tutorApi.createQuickNote({
        student_id: student.id,
        tag: tag.trim() || '随想',
        content: trimmed
      })
      setContent('')
      await refreshActiveStudent()
      showToast(t('已记入随手记', 'Quick note saved'))
    } catch (err) {
      showToast(`${t('保存失败', 'Save failed')}: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setSaving(false)
    }
  }

  const removeNote = async (id: string): Promise<void> => {
    try {
      await window.tutorApi.deleteQuickNote(id)
      await refreshActiveStudent()
    } catch (err) {
      showToast(`${t('删除失败', 'Delete failed')}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const renderTagLabel = (rawTag: string): string => {
    if (locale !== 'en') return rawTag
    const found = DEFAULT_TAGS.find((d) => d.zh === rawTag)
    return found ? found.en : rawTag
  }

  return (
    <section className={`card-surface accordion-item ${quickNotesOpen ? 'open' : ''}`}>
      <div
        className="accordion-header"
        role="button"
        tabIndex={0}
        aria-expanded={quickNotesOpen}
        onClick={() => setQuickNotesOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            setQuickNotesOpen((v) => !v)
          }
        }}
      >
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <span aria-hidden="true">📝</span>
          <span className="font-semibold text-sm">{t('随手记', 'Quick Notes')}</span>
          <span className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
            {t('发生什么想记下来的事了嘛，试着记录下来吧', 'Anything worth jotting down? Write it here.')}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="pill pill-neutral">
            {locale === 'en' ? `${notes.length} notes` : `${notes.length} 条记录`}
          </span>
          <button
            type="button"
            className="btn-ghost py-1 px-2.5 text-xs"
            onClick={(e) => {
              e.stopPropagation()
              setQuickNotesOpen((v) => !v)
            }}
          >
            {quickNotesOpen ? t('收起 ⌃', 'Collapse ⌃') : t('展开 ⌄', 'Expand ⌄')}
          </button>
        </div>
      </div>

      <div className="accordion-body pt-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="input-dark !w-auto min-w-[116px] text-xs"
            aria-label={t('随手记标签', 'Quick note tag')}
            value={tag}
            onChange={(e) => setTag(e.target.value)}
          >
            {DEFAULT_TAGS.map((d) => (
              <option key={d.zh} value={d.zh}>
                {locale === 'en' ? d.en : d.zh}
              </option>
            ))}
          </select>
          <input
            ref={inputRef}
            type="text"
            className="input-dark text-xs flex-1 min-w-[200px]"
            placeholder={t('输入此刻的想法、课堂细节或沟通碎片，回车即可保存...', 'Type a note and press Enter...')}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void submitNote()
              }
            }}
          />
          <button
            type="button"
            className="btn-primary text-xs py-1.5 shrink-0"
            disabled={saving}
            onClick={() => void submitNote()}
          >
            {t('记下来', 'Jot Down')}
          </button>
        </div>

        {notes.length === 0 ? (
          <div className="text-xs py-3 text-center" style={{ color: 'var(--text-muted)' }}>
            {t('还没有随手记，试着写下第一条吧', 'No quick notes yet.')}
          </div>
        ) : (
          <div className="space-y-2">
            {notes.map((n) => (
              <div
                key={n.id}
                className="card-inner px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="pill pill-accent">{renderTagLabel(n.tag)}</span>
                    <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {n.created_at}
                    </span>
                  </div>
                  <p className="leading-relaxed break-words" style={{ color: 'var(--text-primary)' }}>
                    {n.content}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-ghost py-0.5 px-2 text-xs shrink-0"
                  style={{ color: 'var(--alert)' }}
                  onClick={() => void removeNote(n.id)}
                >
                  {t('删除', 'Delete')}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
