import React, { useEffect, useRef, useState } from 'react'
import { useTutor } from '../../state/TutorContext'
import { EditIcon, SparklesIcon, UsersIcon } from '../common/Icons'

export function PersonaPanel(): React.ReactElement | null {
  const { t, activeStudentBundle, refreshActiveStudent, showToast, emitBuddyEvent, clearBuddyEvent } =
    useTutor()
  const student = activeStudentBundle?.student ?? null
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [studentDraft, setStudentDraft] = useState('')
  const [parentDraft, setParentDraft] = useState('')
  const aiLoadingRef = useRef(false)

  useEffect(() => {
    aiLoadingRef.current = aiLoading
  }, [aiLoading])

  useEffect(() => {
    return () => {
      if (aiLoadingRef.current) clearBuddyEvent()
    }
  }, [clearBuddyEvent])

  useEffect(() => {
    setEditing(false)
  }, [student?.id])

  if (!student) return null

  const onEditClick = async (): Promise<void> => {
    if (!editing) {
      setStudentDraft(student.student_persona)
      setParentDraft(student.parent_persona)
      setEditing(true)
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
      showToast(t('印象与性格画像已保存', 'Persona saved'))
    } catch (err) {
      showToast(`${t('保存失败', 'Save failed')}: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setSaving(false)
    }
  }

  const onAiClick = async (): Promise<void> => {
    setAiLoading(true)
    emitBuddyEvent({ type: 'thunder_thinking', sticky: true, priority: 'high' })
    try {
      const res = await window.tutorApi.generateAiPersona(student.id)
      await refreshActiveStudent()
      setEditing(false)
      emitBuddyEvent({ type: 'celebrate', priority: 'high' })
      showToast(t(`已通过 ${res.model_used} 刷新性格画像`, `Persona refreshed via ${res.model_used}`))
    } catch (err) {
      clearBuddyEvent()
      showToast(`${t('AI 分析失败', 'AI analysis failed')}: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setAiLoading(false)
    }
  }

  return (
    <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--sec-persona)' }}>
          <UsersIcon size={15} />
          <span>{t('印象与性格画像', 'Student & Parent Persona')}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="btn-ghost py-1 px-2.5 text-xs inline-flex items-center gap-1"
            disabled={saving}
            onClick={() => void onEditClick()}
          >
            <EditIcon size={13} />
            {editing
              ? saving
                ? t('保存中...', 'Saving...')
                : t('保存编辑', 'Save')
              : t('手写编辑', 'Edit')}
          </button>
          <button
            type="button"
            className="btn-primary py-1 px-2.5 text-xs inline-flex items-center gap-1"
            disabled={aiLoading}
            onClick={() => void onAiClick()}
          >
            <SparklesIcon size={13} />
            {aiLoading ? t('AI 分析中...', 'Analyzing...') : t('AI 分析', 'AI Analyze')}
          </button>
        </div>
      </div>

      {/* 单列上下双块排列：学生在上，家长在下 */}
      <div className="flex flex-col gap-2.5">
        <div className="card-inner p-3.5">
          <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--sec-persona)' }}>
            {t('学生性格与学习习惯', 'Student Personality & Study Habits')}
          </div>
          {editing ? (
            <textarea
              rows={3}
              className="input-dark text-xs leading-relaxed"
              value={studentDraft}
              onChange={(e) => setStudentDraft(e.target.value)}
            />
          ) : (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {student.student_persona || t('暂无记录，可点击“手写编辑”或“AI 分析”。', 'No record yet.')}
            </p>
          )}
        </div>

        <div className="card-inner p-3.5">
          <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--info)' }}>
            {t('家长沟通印象与偏好', 'Parent Communication & Preferences')}
          </div>
          {editing ? (
            <textarea
              rows={3}
              className="input-dark text-xs leading-relaxed"
              value={parentDraft}
              onChange={(e) => setParentDraft(e.target.value)}
            />
          ) : (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {student.parent_persona || t('暂无记录，可点击“手写编辑”或“AI 分析”。', 'No record yet.')}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
