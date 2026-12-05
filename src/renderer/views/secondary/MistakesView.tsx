import React, { useCallback, useEffect, useMemo, useState } from 'react'
import type { MasteryStatus, MaterialCategory, MaterialWithStudent } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import {
  AlertIcon,
  EditIcon,
  ExternalLinkIcon,
  FileIcon,
  TrashIcon,
  UploadIcon
} from '../../components/common/Icons'

const MASTERY_LABEL: Record<MasteryStatus, string> = {
  unmastered: '待攻克',
  reviewing: '巩固中',
  mastered: '已掌握'
}
const MASTERY_PILL: Record<MasteryStatus, string> = {
  unmastered: 'pill-alert',
  reviewing: 'pill-info',
  mastered: 'pill-positive'
}
const MASTERY_NEXT: Record<MasteryStatus, MasteryStatus> = {
  unmastered: 'reviewing',
  reviewing: 'mastered',
  mastered: 'unmastered'
}
const CATEGORY_LABEL: Record<string, string> = {
  mistake: '错题',
  exam: '试卷',
  weakness_source: '薄弱来源'
}

function toBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  bytes.forEach((b) => {
    bin += String.fromCharCode(b)
  })
  return btoa(bin)
}

export function MistakesView(): React.ReactElement {
  const { t, students, searchQuery, refreshActiveStudent, showToast, emitBuddyEvent } = useTutor()
  const [items, setItems] = useState<MaterialWithStudent[]>([])
  const [loading, setLoading] = useState(true)
  const [studentFilter, setStudentFilter] = useState<number | 'all'>('all')
  const [masteryFilter, setMasteryFilter] = useState<MasteryStatus | 'all'>('all')
  const [uploadStudent, setUploadStudent] = useState<number | ''>('')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [showPaper, setShowPaper] = useState(false)
  const [paperDraft, setPaperDraft] = useState('')
  const [removeDiskOnDelete, setRemoveDiskOnDelete] = useState(false)
  const [error, setError] = useState<{ message: string; retry: () => Promise<void> } | null>(null)

  // Inline edit state
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editCategory, setEditCategory] = useState<MaterialCategory>('mistake')
  const [editNote, setEditNote] = useState('')

  const load = useCallback(async () => {
    setError(null)
    try {
      const all = await window.tutorApi.listAllMaterials()
      setItems(all.filter((m) => m.category === 'mistake' || m.category === 'exam' || m.category === 'weakness_source'))
    } catch (err) {
      const message = `${t('加载失败', 'Load failed')}：${err instanceof Error ? err.message : String(err)}`
      setError({ message, retry: load })
      showToast(message)
    } finally {
      setLoading(false)
    }
  }, [showToast, t])

  useEffect(() => {
    void load()
  }, [load])

  const shown = useMemo(() => {
    const terms = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return items
      .filter((m) => studentFilter === 'all' || m.student_id === studentFilter)
      .filter((m) => masteryFilter === 'all' || m.mastery_status === masteryFilter)
      .filter((m) =>
        terms.every((t) =>
          [m.title, m.note || '', m.student_name, m.student_subject].some((v) => v.toLowerCase().includes(t))
        )
      )
  }, [items, studentFilter, masteryFilter, searchQuery])

  const chosen = useMemo(() => items.filter((m) => selected.has(m.id)), [items, selected])

  const toggle = (id: number): void =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const buildPaperMarkdown = useCallback((list: MaterialWithStudent[]): string => {
    const lines = ['# 复习组卷清单', '', `生成时间：${new Date().toLocaleString('zh-CN')}`, '']
    list.forEach((m, i) => {
      lines.push(`## ${i + 1}. ${m.title}`)
      lines.push(`- 学生：${m.student_name}（${m.student_grade || '—'}）`)
      lines.push(`- 科目：${m.student_subject || '—'}`)
      lines.push(`- 掌握状态：${MASTERY_LABEL[m.mastery_status]}`)
      lines.push(`- 文件：${m.relative_path}`)
      if (m.note) lines.push(`- 备注：${m.note}`)
      lines.push('')
    })
    return lines.join('\n')
  }, [])

  const openPaperPreview = (): void => {
    setPaperDraft(buildPaperMarkdown(chosen))
    setShowPaper(true)
    emitBuddyEvent({ type: 'paper_gen' })
  }

  const upload = async (): Promise<void> => {
    if (!uploadStudent) {
      showToast(t('请先选择要归档的学生', 'Select a student to archive first'))
      return
    }
    setError(null)
    try {
      const added = await window.tutorApi.pickAndArchiveStudentFiles({ studentId: uploadStudent, category: 'mistake' })
      if (added.length > 0) showToast(t(`已归档 ${added.length} 个文件`, `Archived ${added.length} file(s)`))
      await load()
      await refreshActiveStudent()
    } catch (err) {
      const message = `${t('归档失败', 'Archive failed')}：${err instanceof Error ? err.message : String(err)}`
      setError({ message, retry: upload })
      showToast(message)
    }
  }

  const openFile = async (path: string): Promise<void> => {
    try {
      const r = await window.tutorApi.openRelativeFile(path)
      if (!r.ok) showToast(r.error || t('打开失败', 'Open failed'))
    } catch (err) {
      showToast(`${t('打开失败', 'Open failed')}：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const cycle = async (m: MaterialWithStudent): Promise<void> => {
    setError(null)
    try {
      const next = MASTERY_NEXT[m.mastery_status]
      await window.tutorApi.updateMaterial(m.id, { mastery_status: next })
      await load()
      await refreshActiveStudent()
      if (next === 'mastered') emitBuddyEvent({ type: 'celebrate' })
    } catch (err) {
      const message = `${t('更新失败', 'Update failed')}：${err instanceof Error ? err.message : String(err)}`
      setError({ message, retry: () => cycle(m) })
      showToast(message)
    }
  }

  const startEdit = (m: MaterialWithStudent): void => {
    setEditingId(m.id)
    setEditTitle(m.title)
    setEditCategory(m.category)
    setEditNote(m.note || '')
  }

  const saveEdit = async (id: number): Promise<void> => {
    if (!editTitle.trim()) {
      showToast(t('标题不能为空', 'Title cannot be empty'))
      return
    }
    setError(null)
    try {
      await window.tutorApi.updateMaterial(id, {
        title: editTitle.trim(),
        category: editCategory,
        note: editNote.trim() || null
      })
      setEditingId(null)
      await load()
      await refreshActiveStudent()
      showToast(t('已保存错题修改', 'Mistake updated'))
    } catch (err) {
      const message = `${t('保存失败', 'Save failed')}：${err instanceof Error ? err.message : String(err)}`
      setError({ message, retry: () => saveEdit(id) })
      showToast(message)
    }
  }

  const deleteOne = async (m: MaterialWithStudent): Promise<void> => {
    const tip = removeDiskOnDelete
      ? `确认删除「${m.title}」并同时删除本地磁盘文件吗？`
      : `确认从列表中移除「${m.title}」吗？（保留本地磁盘文件）`
    if (!window.confirm(tip)) return
    try {
      await window.tutorApi.deleteMaterial(m.id, removeDiskOnDelete)
      setSelected((prev) => {
        const next = new Set(prev)
        next.delete(m.id)
        return next
      })
      if (editingId === m.id) setEditingId(null)
      await load()
      await refreshActiveStudent()
      showToast(t('已删除', 'Deleted'))
    } catch (err) {
      const message = `${t('删除失败', 'Delete failed')}：${err instanceof Error ? err.message : String(err)}`
      setError({ message, retry: () => deleteOne(m) })
      showToast(message)
    }
  }

  const deleteSelected = async (): Promise<void> => {
    if (chosen.length === 0) return
    const tip = removeDiskOnDelete
      ? `确认批量删除已勾选的 ${chosen.length} 项并同时删除本地磁盘文件吗？`
      : `确认批量移除已勾选的 ${chosen.length} 项错题记录吗？（保留本地磁盘文件）`
    if (!window.confirm(tip)) return
    try {
      for (const m of chosen) {
        await window.tutorApi.deleteMaterial(m.id, removeDiskOnDelete)
      }
      setSelected(new Set())
      setEditingId(null)
      await load()
      await refreshActiveStudent()
      showToast(`已删除 ${chosen.length} 项记录`)
    } catch (err) {
      showToast(`批量删除失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const copyPaper = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(paperDraft)
      showToast('组卷清单已复制')
    } catch {
      showToast('复制失败，请手动选中文本复制')
    }
  }

  const archivePaper = async (): Promise<void> => {
    const ids = Array.from(new Set(chosen.map((m) => m.student_id)))
    if (ids.length !== 1) {
      showToast('归档需只选择同一位学生的错题')
      return
    }
    try {
      await window.tutorApi.archiveUploadedStudentFiles({
        studentId: ids[0],
        category: 'handout',
        files: [{ name: `复习组卷清单_${new Date().toISOString().slice(0, 10)}.md`, base64: toBase64Utf8(paperDraft) }]
      })
      await refreshActiveStudent()
      emitBuddyEvent({ type: 'paper_gen' })
      showToast(t('已归档至该学生备课资料', 'Archived to student materials'))
    } catch (err) {
      const message = `${t('归档失败', 'Archive failed')}：${err instanceof Error ? err.message : String(err)}`
      setError({ message, retry: archivePaper })
      showToast(message)
    }
  }

  const masteryText = (s: MasteryStatus): string =>
    s === 'unmastered'
      ? t('待攻克', 'Unmastered')
      : s === 'reviewing'
        ? t('巩固中', 'Reviewing')
        : t('已掌握', 'Mastered')

  const categoryText = (c: string): string =>
    c === 'mistake' ? t('错题', 'Mistake') : c === 'exam' ? t('试卷', 'Exam') : t('薄弱来源', 'Weakness')

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-semibold">{t('错题与组卷', 'Mistakes & Test Builder')}</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          {t('跨学生错题、试卷归档、编辑删改与复习组卷', 'Archive, edit, filter mistakes and generate review sheets')}
        </p>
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

      <div className="card-surface p-4 flex items-center gap-2.5 flex-wrap">
        <select
          className="input-dark !w-auto min-w-[160px]"
          aria-label="归档学生"
          value={uploadStudent}
          onChange={(e) => setUploadStudent(e.target.value ? Number(e.target.value) : '')}
        >
          <option value="">{t('选择归档学生…', 'Select student…')}</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <button type="button" className="btn-primary inline-flex items-center gap-1.5" onClick={() => void upload()}>
          <UploadIcon size={14} />
          {t('上传错题/试卷归档', 'Upload Mistake / Exam')}
        </button>
        <div className="flex items-center gap-2 ml-auto flex-wrap">
          <button
            type="button"
            className="btn-ghost inline-flex items-center gap-1.5"
            style={{ color: 'var(--alert)' }}
            disabled={selected.size === 0}
            onClick={() => void deleteSelected()}
          >
            <TrashIcon size={14} />
            {t('批量删除', 'Batch Delete')}
            {selected.size > 0 ? <span className="tabular-nums">({selected.size})</span> : null}
          </button>
          <button
            type="button"
            className="btn-ghost inline-flex items-center gap-1.5"
            disabled={selected.size === 0}
            onClick={openPaperPreview}
          >
            <FileIcon size={14} />
            {t('生成复习组卷清单', 'Build Review Sheet')}
            {selected.size > 0 ? <span className="tabular-nums">({selected.size})</span> : null}
          </button>
        </div>
      </div>

      <div className="card-surface p-4 space-y-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <select
            className="input-dark !w-auto min-w-[130px]"
            aria-label="按学生筛选"
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          >
            <option value="all">{t('全部学生', 'All Students')}</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            className="input-dark !w-auto min-w-[120px]"
            aria-label="按掌握状态筛选"
            value={masteryFilter}
            onChange={(e) => setMasteryFilter(e.target.value as MasteryStatus | 'all')}
          >
            <option value="all">{t('全部状态', 'All Status')}</option>
            <option value="unmastered">{t('待攻克', 'Unmastered')}</option>
            <option value="reviewing">{t('巩固中', 'Reviewing')}</option>
            <option value="mastered">{t('已掌握', 'Mastered')}</option>
          </select>
          <span className="pill pill-neutral">{shown.length} {t('项', 'items')}</span>
          <label className="ml-auto inline-flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: 'var(--text-muted)' }}>
            <input
              type="checkbox"
              checked={removeDiskOnDelete}
              onChange={(e) => setRemoveDiskOnDelete(e.target.checked)}
            />
            <span>{t('删除时同步清理本地磁盘文件', 'Also delete file on disk')}</span>
          </label>
        </div>

        {loading ? (
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('加载中…', 'Loading…')}</div>
        ) : shown.length === 0 ? (
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('暂无匹配的错题或试卷', 'No matching mistakes or exams')}</div>
        ) : (
          <div className="max-h-[32rem] overflow-y-auto pr-1 space-y-2">
          {shown.map((m) => (
            <div key={m.id} className="card-inner p-3 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="checkbox"
                  aria-label={`选择 ${m.title}`}
                  checked={selected.has(m.id)}
                  onChange={() => toggle(m.id)}
                />
                <span className="pill pill-accent">{m.student_name}</span>
                <span className="pill pill-neutral">{categoryText(m.category)}</span>
                <span className="text-sm flex-1 min-w-0 truncate" title={m.title}>{m.title}</span>
                {m.note && editingId !== m.id && (
                  <span className="text-xs truncate max-w-[180px]" style={{ color: 'var(--text-muted)' }} title={m.note}>
                    {m.note}
                  </span>
                )}
                <button
                  type="button"
                  className={`pill ${MASTERY_PILL[m.mastery_status]}`}
                  title={t('点击切换掌握状态', 'Click to cycle mastery')}
                  onClick={() => void cycle(m)}
                >
                  {masteryText(m.mastery_status)}
                </button>
                <button
                  type="button"
                  className="btn-ghost py-1 px-2 text-xs inline-flex items-center gap-1"
                  onClick={() => void openFile(m.relative_path)}
                >
                  <ExternalLinkIcon size={12} />
                  {t('打开', 'Open')}
                </button>
                <button
                  type="button"
                  className="btn-ghost py-1 px-2 text-xs inline-flex items-center gap-1"
                  onClick={() => (editingId === m.id ? setEditingId(null) : startEdit(m))}
                >
                  <EditIcon size={12} />
                  {editingId === m.id ? t('取消', 'Cancel') : t('编辑', 'Edit')}
                </button>
                <button
                  type="button"
                  className="btn-ghost py-1 px-2 text-xs inline-flex items-center gap-1"
                  style={{ color: 'var(--alert)' }}
                  onClick={() => void deleteOne(m)}
                >
                  <TrashIcon size={12} />
                  {t('删除', 'Delete')}
                </button>
              </div>

              {editingId === m.id && (
                <div className="flex items-center gap-2 flex-wrap pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <select
                    className="input-dark !w-auto min-w-[100px] text-xs"
                    aria-label="修改类别"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as MaterialCategory)}
                  >
                    <option value="mistake">错题</option>
                    <option value="exam">试卷</option>
                    <option value="weakness_source">薄弱来源</option>
                  </select>
                  <input
                    className="input-dark text-xs flex-1 min-w-[160px]"
                    aria-label="修改标题"
                    placeholder="错题/试卷标题"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                  />
                  <input
                    className="input-dark text-xs flex-1 min-w-[160px]"
                    aria-label="修改备注"
                    placeholder="备注（如：错因、涉及知识点）"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                  />
                  <button type="button" className="btn-primary text-xs py-1.5" onClick={() => void saveEdit(m.id)}>
                    保存
                  </button>
                </div>
              )}
            </div>
          ))}
          </div>
        )}
      </div>

      {showPaper && (
        <div className="card-surface p-4 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-semibold">{t('复习组卷清单（可直接编辑后复制或归档）', 'Review Sheet (edit, copy, or archive)')}</h2>
            <button type="button" className="btn-primary ml-auto inline-flex items-center gap-1.5" onClick={() => void copyPaper()}>
              <FileIcon size={14} />
              {t('复制组卷清单', 'Copy Sheet')}
            </button>
            <button type="button" className="btn-ghost" onClick={() => void archivePaper()}>
              {t('归档至该学生备课资料', 'Archive to Student Materials')}
            </button>
            <button type="button" className="btn-ghost" onClick={() => setShowPaper(false)}>
              {t('关闭', 'Close')}
            </button>
          </div>
          <textarea
            className="input-dark w-full font-mono text-xs"
            rows={14}
            aria-label="组卷清单 Markdown"
            value={paperDraft}
            onChange={(e) => setPaperDraft(e.target.value)}
          />
        </div>
      )}
    </div>
  )
}
