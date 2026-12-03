import React, { useCallback, useEffect, useMemo, useState } from 'react'
import type { MasteryStatus, MaterialWithStudent } from '@shared/types'
import { useTutor } from '../../state/TutorContext'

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
  const { students, searchQuery, refreshActiveStudent, showToast } = useTutor()
  const [items, setItems] = useState<MaterialWithStudent[]>([])
  const [loading, setLoading] = useState(true)
  const [studentFilter, setStudentFilter] = useState<number | 'all'>('all')
  const [masteryFilter, setMasteryFilter] = useState<MasteryStatus | 'all'>('all')
  const [uploadStudent, setUploadStudent] = useState<number | ''>('')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [showPaper, setShowPaper] = useState(false)

  const load = useCallback(async () => {
    try {
      const all = await window.tutorApi.listAllMaterials()
      setItems(all.filter((m) => m.category === 'mistake' || m.category === 'exam' || m.category === 'weakness_source'))
    } catch (err) {
      showToast(`加载失败：${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setLoading(false)
    }
  }, [showToast])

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

  const chosen = items.filter((m) => selected.has(m.id))

  const toggle = (id: number): void =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const upload = async (): Promise<void> => {
    if (!uploadStudent) {
      showToast('请先选择要归档的学生')
      return
    }
    try {
      const added = await window.tutorApi.pickAndArchiveStudentFiles({ studentId: uploadStudent, category: 'mistake' })
      if (added.length > 0) showToast(`已归档 ${added.length} 个文件`)
      await load()
      await refreshActiveStudent()
    } catch (err) {
      showToast(`归档失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const openFile = async (path: string): Promise<void> => {
    try {
      const r = await window.tutorApi.openRelativeFile(path)
      if (!r.ok) showToast(r.error || '打开失败')
    } catch (err) {
      showToast(`打开失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const cycle = async (m: MaterialWithStudent): Promise<void> => {
    try {
      await window.tutorApi.updateMaterial(m.id, { mastery_status: MASTERY_NEXT[m.mastery_status] })
      await load()
      await refreshActiveStudent()
    } catch (err) {
      showToast(`更新失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const markdown = useMemo(() => {
    const lines = ['# 复习组卷清单', '', `生成时间：${new Date().toLocaleString('zh-CN')}`, '']
    chosen.forEach((m, i) => {
      lines.push(`## ${i + 1}. ${m.title}`)
      lines.push(`- 学生：${m.student_name}（${m.student_grade || '—'}）`)
      lines.push(`- 科目：${m.student_subject || '—'}`)
      lines.push(`- 掌握状态：${MASTERY_LABEL[m.mastery_status]}`)
      lines.push(`- 文件：${m.relative_path}`)
      if (m.note) lines.push(`- 备注：${m.note}`)
      lines.push('')
    })
    return lines.join('\n')
  }, [chosen])

  const copyPaper = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(markdown)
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
        files: [{ name: `复习组卷清单_${new Date().toISOString().slice(0, 10)}.md`, base64: toBase64Utf8(markdown) }]
      })
      await refreshActiveStudent()
      showToast('已归档至该学生备课资料')
    } catch (err) {
      showToast(`归档失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-semibold">错题与组卷</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          跨学生错题、试卷归档与复习组卷
        </p>
      </div>

      <div className="card-surface p-4 flex items-center gap-2 flex-wrap">
        <select
          className="input-dark"
          aria-label="归档学生"
          value={uploadStudent}
          onChange={(e) => setUploadStudent(e.target.value ? Number(e.target.value) : '')}
        >
          <option value="">选择归档学生…</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <button type="button" className="btn-primary" onClick={() => void upload()}>
          + 上传错题/试卷归档
        </button>
        <button
          type="button"
          className="btn-ghost ml-auto"
          disabled={selected.size === 0}
          onClick={() => setShowPaper(true)}
        >
          📄 生成复习组卷清单{selected.size > 0 ? `（${selected.size}）` : ''}
        </button>
      </div>

      <div className="card-surface p-4 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <select
            className="input-dark"
            aria-label="按学生筛选"
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          >
            <option value="all">全部学生</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            className="input-dark"
            aria-label="按掌握状态筛选"
            value={masteryFilter}
            onChange={(e) => setMasteryFilter(e.target.value as MasteryStatus | 'all')}
          >
            <option value="all">全部状态</option>
            <option value="unmastered">待攻克</option>
            <option value="reviewing">巩固中</option>
            <option value="mastered">已掌握</option>
          </select>
          <span className="pill pill-neutral">{shown.length} 项</span>
        </div>

        {loading ? (
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>加载中…</div>
        ) : shown.length === 0 ? (
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>暂无匹配的错题或试卷</div>
        ) : (
          shown.map((m) => (
            <div key={m.id} className="card-inner p-3 flex items-center gap-2 flex-wrap">
              <input
                type="checkbox"
                aria-label={`选择 ${m.title}`}
                checked={selected.has(m.id)}
                onChange={() => toggle(m.id)}
              />
              <span className="pill pill-accent">{m.student_name}</span>
              <span className="pill pill-neutral">{CATEGORY_LABEL[m.category] || m.category}</span>
              <span className="text-sm flex-1 min-w-0 truncate" title={m.title}>{m.title}</span>
              {m.note && (
                <span className="text-xs truncate max-w-[160px]" style={{ color: 'var(--text-muted)' }} title={m.note}>
                  {m.note}
                </span>
              )}
              <button
                type="button"
                className={`pill ${MASTERY_PILL[m.mastery_status]}`}
                title="点击切换掌握状态"
                onClick={() => void cycle(m)}
              >
                {MASTERY_LABEL[m.mastery_status]}
              </button>
              <button type="button" className="btn-ghost" onClick={() => void openFile(m.relative_path)}>
                打开
              </button>
            </div>
          ))
        )}
      </div>

      {showPaper && (
        <div className="card-surface p-4 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-semibold">复习组卷清单预览</h2>
            <button type="button" className="btn-primary ml-auto" onClick={() => void copyPaper()}>
              复制组卷清单
            </button>
            <button type="button" className="btn-ghost" onClick={() => void archivePaper()}>
              归档至该学生备课资料
            </button>
            <button type="button" className="btn-ghost" onClick={() => setShowPaper(false)}>
              关闭
            </button>
          </div>
          <textarea
            readOnly
            className="input-dark w-full font-mono text-xs"
            rows={14}
            aria-label="组卷清单 Markdown"
            value={markdown}
          />
        </div>
      )}
    </div>
  )
}
