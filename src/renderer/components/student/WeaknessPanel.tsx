import React, { useEffect, useState } from 'react'
import { useTutor } from '../../state/TutorContext'
import { ChevronIcon } from '../common/Icons'
import { filesToUploadedPayloads } from '../../utils/format'

const SOURCE_CATEGORIES = ['weakness_source', 'exam', 'homework', 'mistake']

export function WeaknessPanel(): React.ReactElement | null {
  const { activeStudentBundle, openPanels, togglePanel, refreshActiveStudent, showToast } = useTutor()
  const student = activeStudentBundle?.student
  const latest = activeStudentBundle?.latestWeakness ?? null
  const [tags, setTags] = useState<string[]>([])
  const [content, setContent] = useState('')
  const [newTag, setNewTag] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  const studentId = student?.id
  useEffect(() => {
    setTags(latest?.tags ?? [])
    setContent(latest?.content ?? '')
  }, [studentId, latest?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!activeStudentBundle || !student) return null
  const { materials, weaknessReports } = activeStudentBundle
  const files = materials.filter((m) => SOURCE_CATEGORIES.includes(m.category))

  const addTag = (): void => {
    const t = newTag.trim()
    if (!t) return
    if (!tags.includes(t)) setTags([...tags, t])
    setNewTag('')
  }

  const upload = async (): Promise<void> => {
    try {
      const res = await window.tutorApi.pickAndArchiveStudentFiles({ studentId: student.id, category: 'weakness_source' })
      if (res.length) {
        showToast(`已归档 ${res.length} 份作业/试卷`)
        await refreshActiveStudent()
      }
    } catch (e) {
      showToast(`上传失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const onDrop = async (e: React.DragEvent): Promise<void> => {
    e.preventDefault()
    setDragOver(false)
    if (!e.dataTransfer.files.length) return
    try {
      const payloads = await filesToUploadedPayloads(e.dataTransfer.files)
      const res = await window.tutorApi.archiveUploadedStudentFiles({
        studentId: student.id,
        category: 'weakness_source',
        files: payloads
      })
      showToast(`已归档 ${res.length} 份作业/试卷`)
      await refreshActiveStudent()
    } catch (err) {
      showToast(`归档失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const generate = async (): Promise<void> => {
    setAiLoading(true)
    try {
      const report = await window.tutorApi.generateAiWeaknessReport(student.id)
      setContent(report.content)
      setTags(report.tags)
      await refreshActiveStudent()
      showToast('已生成新的 AI 薄弱分析报告')
    } catch (e) {
      showToast(`AI 诊断失败：${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setAiLoading(false)
    }
  }

  const save = async (): Promise<void> => {
    setSaving(true)
    try {
      await window.tutorApi.saveWeaknessReport({ student_id: student.id, source_type: 'manual', tags, content })
      await refreshActiveStudent()
      showToast('诊断报告已保存')
    } catch (e) {
      showToast(`保存失败：${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setSaving(false)
    }
  }

  const removeFile = async (id: number): Promise<void> => {
    try {
      await window.tutorApi.deleteMaterial(id)
      await refreshActiveStudent()
    } catch (e) {
      showToast(`删除失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <section
      className={`card-surface accordion-item ${openPanels.weakness ? 'open' : ''}`}
      style={{ borderLeft: '3px solid var(--sec-weakness)' }}
    >
      <div className="accordion-header" onClick={() => togglePanel('weakness')}>
        <div className="flex items-center gap-2.5">
          <span>🎯</span>
          <span className="font-medium text-sm">学生薄弱分析</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="pill pill-alert">{tags.length} 项待强化</span>
          <span className="pill pill-neutral hidden sm:inline-flex">上传试卷 / AI报告</span>
          <ChevronIcon />
        </div>
      </div>
      <div
        className="accordion-body pt-3.5 space-y-3"
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        style={dragOver ? { outline: '1px dashed var(--accent)', outlineOffset: 2 } : undefined}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {tags.map((t) => (
              <span key={t} className="pill pill-alert">
                {t}
                <button
                  type="button"
                  aria-label={`移除 ${t}`}
                  className="ml-1 cursor-pointer"
                  onClick={() => setTags(tags.filter((x) => x !== t))}
                >
                  ×
                </button>
              </span>
            ))}
            <input
              className="input-dark text-xs w-28 py-0.5"
              placeholder="+ 添加标签"
              aria-label="添加薄弱标签"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addTag()
                }
              }}
              onBlur={addTag}
            />
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="btn-ghost text-xs py-1" onClick={upload}>
              📤 上传作业/试卷
            </button>
            <button type="button" className="btn-primary text-xs py-1" onClick={generate} disabled={aiLoading}>
              {aiLoading ? 'AI 诊断中...' : '✨ AI 生成分析报告'}
            </button>
          </div>
        </div>
        {files.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {files.map((m) => (
              <span key={m.id} className="pill pill-neutral">
                <button
                  type="button"
                  className="cursor-pointer"
                  title={m.relative_path}
                  onClick={() => window.tutorApi.openRelativeFile(m.relative_path)}
                >
                  📄 {m.title}
                </button>
                <button
                  type="button"
                  aria-label={`删除 ${m.title}`}
                  className="ml-1 cursor-pointer"
                  onClick={() => removeFile(m.id)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        <div>
          <div className="text-xs mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            薄弱知识点与能力诊断（可直接修改或点击 AI 重新生成；也可拖拽文件到此处上传）
          </div>
          <textarea
            rows={3}
            className="input-dark text-xs leading-relaxed"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className="btn-ghost text-xs py-1"
            onClick={() => setShowHistory((v) => !v)}
            disabled={weaknessReports.length === 0}
          >
            历史报告 {weaknessReports.length} {showHistory ? '▾' : '▸'}
          </button>
          <button type="button" className="btn-primary text-xs py-1" onClick={save} disabled={saving}>
            保存诊断报告
          </button>
        </div>
        {showHistory && (
          <div className="space-y-1.5">
            {weaknessReports.map((r) => (
              <div key={r.id} className="card-inner px-3 py-2 text-xs">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`pill ${r.source_type === 'ai' ? 'pill-info' : 'pill-neutral'}`}>
                    {r.source_type === 'ai' ? 'AI' : '手写'}
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {r.created_at}
                    {r.model_used ? ` · ${r.model_used}` : ''}
                  </span>
                </div>
                <div className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {r.content}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
