import React, { useEffect, useState } from 'react'
import { useTutor } from '../state/TutorContext'
import {
  AlertIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  PlusIcon,
  SparklesIcon,
  TrashIcon
} from '../components/common/Icons'

export function ResumeView(): React.ReactElement {
  const { t, resume, setResumeState, showToast, emitBuddyEvent } = useTutor()
  const [displayName, setDisplayName] = useState('')
  const [tagline, setTagline] = useState('')
  const [education, setEducation] = useState('')
  const [subjects, setSubjects] = useState<string[]>([])
  const [highlights, setHighlights] = useState<string[]>([])
  const [newSubject, setNewSubject] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<{ message: string; retry: () => Promise<void> } | null>(null)

  useEffect(() => {
    if (!resume) return
    setDisplayName(resume.display_name)
    setTagline(resume.tagline)
    setEducation(resume.education)
    setSubjects(resume.subjects)
    setHighlights(resume.highlights)
  }, [resume])

  const addSubject = (): void => {
    const s = newSubject.trim()
    if (s && !subjects.includes(s)) setSubjects([...subjects, s])
    setNewSubject('')
  }

  const cleanHighlights = (): string[] => highlights.map((h) => h.trim()).filter(Boolean)

  const save = async (): Promise<void> => {
    setSaving(true)
    setError(null)
    try {
      const saved = await window.tutorApi.saveResume({
        display_name: displayName.trim(),
        tagline: tagline.trim(),
        education: education.trim(),
        subjects,
        highlights: cleanHighlights()
      })
      setResumeState(saved)
      emitBuddyEvent({ type: 'resume' })
      showToast(t('简历已保存', 'Resume saved'))
    } catch (e) {
      const message = `${t('保存失败', 'Save failed')}: ${e instanceof Error ? e.message : String(e)}`
      setError({ message, retry: save })
      showToast(message)
    } finally {
      setSaving(false)
    }
  }

  const copy = async (): Promise<void> => {
    const lines = [
      displayName,
      tagline,
      '',
      `${t('学历与资质：', 'Education: ')}${education}`,
      subjects.length ? `${t('辅导科目：', 'Subjects: ')}${subjects.join('、')}` : '',
      '',
      t('代表教学战绩与案例：', 'Teaching Highlights:'),
      ...cleanHighlights().map((h) => `- ${h}`)
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      showToast(t('简历文本已复制到剪贴板', 'Resume copied to clipboard'))
    } catch {
      showToast(t('复制失败，请检查剪贴板权限', 'Copy failed'))
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold">{t('个人家教简历', 'Tutor Resume')}</h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {t('随时维护你的授课资历与脱敏提分案例，方便发给新家长', 'Maintain your credentials and anonymized case studies')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-ghost inline-flex items-center gap-1.5"
            onClick={() => void save()}
            disabled={saving}
          >
            <CheckIcon size={14} />
            {t('保存简历', 'Save')}
          </button>
          <button type="button" className="btn-primary inline-flex items-center gap-1.5" onClick={() => void copy()}>
            <CopyIcon size={14} />
            {t('复制简历文本', 'Copy Text')}
          </button>
        </div>
      </div>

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

      <div className="card-surface p-5 space-y-4">
        <div>
          <label htmlFor="resumeName" className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
            {t('展示称呼', 'Display Name')}
          </label>
          <input id="resumeName" className="input-dark font-medium" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="resumeTitle" className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
            {t('一句话核心标签', 'Tagline')}
          </label>
          <input id="resumeTitle" className="input-dark" value={tagline} onChange={(e) => setTagline(e.target.value)} />
        </div>
        <div>
          <label htmlFor="resumeEdu" className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
            {t('学历与资质', 'Education & Credentials')}
          </label>
          <input id="resumeEdu" className="input-dark" value={education} onChange={(e) => setEducation(e.target.value)} />
        </div>
        <div>
          <div className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>{t('辅导科目', 'Subjects')}</div>
          <div className="flex flex-wrap items-center gap-1.5">
            {subjects.map((s) => (
              <span key={s} className="pill pill-accent">
                {s}
                <button
                  type="button"
                  className="ml-1 cursor-pointer inline-flex items-center"
                  aria-label={t(`移除科目 ${s}`, `Remove subject ${s}`)}
                  onClick={() => setSubjects(subjects.filter((x) => x !== s))}
                >
                  <CloseIcon size={10} />
                </button>
              </span>
            ))}
            <input
              className="input-dark text-xs !w-32 py-0.5"
              placeholder={t('添加科目', 'Add subject')}
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addSubject()
                }
              }}
              onBlur={addSubject}
            />
          </div>
        </div>
        <div>
          <div className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
            {t('代表教学战绩与案例', 'Teaching Highlights & Cases')}
          </div>
          <div className="space-y-2 max-h-[24rem] overflow-y-auto pr-1">
            {highlights.map((h, i) => (
              <div key={i} className="card-inner px-3.5 py-2 flex items-start gap-2 text-xs">
                <SparklesIcon size={12} className="mt-1.5 shrink-0 opacity-70" />
                <textarea
                  rows={2}
                  className="input-dark text-xs leading-relaxed flex-1"
                  value={h}
                  onChange={(e) => setHighlights(highlights.map((x, j) => (j === i ? e.target.value : x)))}
                />
                <button
                  type="button"
                  className="btn-ghost py-0.5 px-2 text-xs inline-flex items-center"
                  aria-label={t('删除该案例', 'Delete highlight')}
                  onClick={() => setHighlights(highlights.filter((_, j) => j !== i))}
                >
                  <TrashIcon size={12} />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn-ghost text-xs py-1.5 inline-flex items-center gap-1"
              onClick={() => setHighlights([...highlights, ''])}
            >
              <PlusIcon size={13} />
              {t('添加案例', 'Add Highlight')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
