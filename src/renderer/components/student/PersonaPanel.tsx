import React, { useEffect, useState } from 'react'
import { useTutor } from '../../state/TutorContext'
import { ChevronIcon } from '../common/Icons'

export function PersonaPanel(): React.ReactElement | null {
  const { activeStudentBundle, openPanels, togglePanel, refreshActiveStudent, showToast } = useTutor()
  const student = activeStudentBundle?.student ?? null
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [studentDraft, setStudentDraft] = useState('')
  const [parentDraft, setParentDraft] = useState('')

  useEffect(() => {
    setEditing(false)
  }, [student?.id])

  if (!student) return null

  const isOpen = openPanels.persona

  const onEditClick = async (): Promise<void> => {
    if (!editing) {
      setStudentDraft(student.student_persona)
      setParentDraft(student.parent_persona)
      setEditing(true)
      if (!isOpen) togglePanel('persona')
      return
    }
    setSaving(true)
    try {
      await window.tutorApi.updateStudent(student.id, {
        student_persona: studentDraft.trim(),
        parent_persona: parentDraft.trim()
      })
      await refreshActiveStudent()
      setEditing(false)
      showToast('印象与性格画像已保存')
    } catch (err) {
      showToast(`保存失败：${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setSaving(false)
    }
  }

  const onAiClick = async (): Promise<void> => {
    setAiLoading(true)
    if (!isOpen) togglePanel('persona')
    try {
      const res = await window.tutorApi.generateAiPersona(student.id)
      await refreshActiveStudent()
      setEditing(false)
      showToast(`已通过 ${res.model_used} 刷新性格画像`)
    } catch (err) {
      showToast(`AI 分析失败：${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setAiLoading(false)
    }
  }

  return (
    <section
      className={`card-surface accordion-item ${isOpen ? 'open' : ''}`}
      style={{ borderLeft: '3px solid var(--sec-persona)' }}
    >
      <div
        className="accordion-header"
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={() => togglePanel('persona')}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            togglePanel('persona')
          }
        }}
      >
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true">🧠</span>
          <span className="font-medium text-sm">印象与性格画像</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-ghost py-1 px-2.5 text-xs"
            disabled={saving}
            onClick={(e) => {
              e.stopPropagation()
              void onEditClick()
            }}
          >
            {editing ? (saving ? '保存中...' : '保存编辑') : '✎ 手写编辑'}
          </button>
          <button
            type="button"
            className="btn-primary py-1 px-2.5 text-xs"
            disabled={aiLoading}
            onClick={(e) => {
              e.stopPropagation()
              void onAiClick()
            }}
          >
            {aiLoading ? 'AI 分析中...' : '✨ AI 分析'}
          </button>
          <ChevronIcon />
        </div>
      </div>
      <div className="accordion-body pt-3.5 space-y-2.5">
        <div className="card-inner p-3.5">
          <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--sec-persona)' }}>
            学生性格与学习习惯
          </div>
          {editing ? (
            <textarea
              rows={3}
              aria-label="学生性格与学习习惯"
              className="input-dark text-xs leading-relaxed"
              value={studentDraft}
              onChange={(e) => setStudentDraft(e.target.value)}
            />
          ) : (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {student.student_persona || '暂无记录，可点击“手写编辑”或“AI 分析”。'}
            </p>
          )}
        </div>
        <div className="card-inner p-3.5">
          <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--info)' }}>
            家长沟通印象与偏好
          </div>
          {editing ? (
            <textarea
              rows={3}
              aria-label="家长沟通印象与偏好"
              className="input-dark text-xs leading-relaxed"
              value={parentDraft}
              onChange={(e) => setParentDraft(e.target.value)}
            />
          ) : (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {student.parent_persona || '暂无记录，可点击“手写编辑”或“AI 分析”。'}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
