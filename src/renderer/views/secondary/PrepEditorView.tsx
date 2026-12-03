import React, { useCallback, useEffect, useMemo, useState } from 'react'
import type { PrepNoteItem } from '@shared/types'
import { useTutor } from '../../state/TutorContext'

function toBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  bytes.forEach((b) => {
    bin += String.fromCharCode(b)
  })
  return btoa(bin)
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|\$[^$\n]+\$|`[^`\n]+`)/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index))
    const tok = m[0]
    const key = `${keyPrefix}-${i++}`
    if (tok.startsWith('**')) {
      nodes.push(<strong key={key}>{tok.slice(2, -2)}</strong>)
    } else if (tok.startsWith('$')) {
      nodes.push(
        <span
          key={key}
          className="font-mono px-1 rounded"
          style={{ background: 'var(--info-soft)', color: 'var(--info)' }}
        >
          {tok.slice(1, -1)}
        </span>
      )
    } else {
      nodes.push(
        <code key={key} className="font-mono px-1 rounded" style={{ background: 'var(--bg-card-inner)' }}>
          {tok.slice(1, -1)}
        </code>
      )
    }
    last = m.index + tok.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

function MarkdownPreview({ source }: { source: string }): React.ReactElement {
  const blocks: React.ReactNode[] = []
  const lines = source.split('\n')
  let i = 0
  let k = 0
  while (i < lines.length) {
    const line = lines[i]
    if (line.startsWith('```')) {
      const code: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++])
      i++
      blocks.push(
        <pre key={k++} className="card-inner p-3 text-xs font-mono overflow-x-auto">
          {code.join('\n')}
        </pre>
      )
      continue
    }
    const h = /^(#{1,3})\s+(.*)$/.exec(line)
    if (h) {
      const level = h[1].length
      const cls = level === 1 ? 'text-lg font-semibold' : level === 2 ? 'text-base font-semibold' : 'text-sm font-semibold'
      blocks.push(
        <div key={k++} className={cls} role="heading" aria-level={level}>
          {renderInline(h[2], `h${k}`)}
        </div>
      )
      i++
      continue
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ''))
      blocks.push(
        <ul key={k++} className="list-disc pl-5 space-y-0.5 text-sm">
          {items.map((t, j) => (
            <li key={j}>{renderInline(t, `li${k}-${j}`)}</li>
          ))}
        </ul>
      )
      continue
    }
    if (line.trim() === '') {
      i++
      continue
    }
    blocks.push(
      <p key={k++} className="text-sm">
        {renderInline(line, `p${k}`)}
      </p>
    )
    i++
  }
  return <div className="space-y-2" style={{ color: 'var(--text-primary)' }}>{blocks}</div>
}

export function PrepEditorView(): React.ReactElement {
  const { students, refreshActiveStudent, showToast } = useTutor()
  const [notes, setNotes] = useState<PrepNoteItem[]>([])
  const [loading, setLoading] = useState(true)
  const [currentId, setCurrentId] = useState<string | undefined>(undefined)
  const [title, setTitle] = useState('')
  const [studentId, setStudentId] = useState<number | null>(null)
  const [content, setContent] = useState('')
  const [dirty, setDirty] = useState(false)

  const open = useCallback((n: PrepNoteItem | null) => {
    setCurrentId(n?.id)
    setTitle(n?.title ?? '')
    setStudentId(n?.studentId ?? null)
    setContent(n?.content ?? '')
    setDirty(false)
  }, [])

  const load = useCallback(async (): Promise<PrepNoteItem[]> => {
    try {
      const list = await window.tutorApi.listPrepNotes()
      setNotes(list)
      return list
    } catch (err) {
      showToast(`加载失败：${err instanceof Error ? err.message : String(err)}`)
      return []
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void load().then((list) => {
      if (list[0]) open(list[0])
    })
  }, [load, open])

  const guard = (): boolean => !dirty || window.confirm('当前教案有未保存的修改，确认放弃？')

  const save = async (): Promise<void> => {
    if (!title.trim()) {
      showToast('请先填写教案标题')
      return
    }
    try {
      const saved = await window.tutorApi.savePrepNote({ id: currentId, title: title.trim(), studentId, content })
      setCurrentId(saved.id)
      setDirty(false)
      await load()
      showToast('教案已保存')
    } catch (err) {
      showToast(`保存失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const remove = async (): Promise<void> => {
    if (!currentId || !window.confirm(`确认删除教案「${title}」？`)) return
    try {
      await window.tutorApi.deletePrepNote(currentId)
      const list = await load()
      open(list[0] ?? null)
      showToast('教案已删除')
    } catch (err) {
      showToast(`删除失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const archive = async (): Promise<void> => {
    if (!studentId) return
    const name = title.trim() || '未命名教案'
    try {
      await window.tutorApi.archiveUploadedStudentFiles({
        studentId,
        category: 'handout',
        files: [{ name: `${name}.md`, base64: toBase64Utf8(content) }]
      })
      await refreshActiveStudent()
      showToast('已归档至学生资料夹')
    } catch (err) {
      showToast(`归档失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const bound = useMemo(() => students.find((s) => s.id === studentId), [students, studentId])

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-semibold">备课编辑器</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          Markdown 教案编写，支持 # 标题、列表、代码块、**加粗** 与 $行内公式$ 预览
        </p>
      </div>

      <div className="card-surface p-4 flex items-center gap-2 flex-wrap">
        <select
          className="input-dark"
          aria-label="选择教案"
          value={currentId ?? ''}
          onChange={(e) => {
            if (!guard()) return
            open(notes.find((n) => n.id === e.target.value) ?? null)
          }}
        >
          <option value="">{loading ? '加载中…' : notes.length ? '新教案（未保存）' : '暂无教案'}</option>
          {notes.map((n) => (
            <option key={n.id} value={n.id}>{n.title}</option>
          ))}
        </select>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            if (guard()) open(null)
          }}
        >
          + 新建教案
        </button>
        <button
          type="button"
          className="btn-ghost"
          style={{ color: 'var(--alert)' }}
          disabled={!currentId}
          onClick={() => void remove()}
        >
          删除教案
        </button>
        <select
          className="input-dark ml-auto"
          aria-label="关联学生"
          value={studentId ?? ''}
          onChange={(e) => {
            setStudentId(e.target.value ? Number(e.target.value) : null)
            setDirty(true)
          }}
        >
          <option value="">不关联学生</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      <div className="card-surface p-4 space-y-3">
        <input
          className="input-dark w-full"
          aria-label="教案标题"
          placeholder="教案标题"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            setDirty(true)
          }}
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <textarea
            className="input-dark w-full font-mono text-xs"
            style={{ minHeight: 380 }}
            aria-label="Markdown 编辑区"
            placeholder="# 本节目标&#10;- 要点一&#10;公式：$f(x)=x^2$"
            value={content}
            onChange={(e) => {
              setContent(e.target.value)
              setDirty(true)
            }}
          />
          <div className="card-inner p-3 overflow-auto" style={{ minHeight: 380 }}>
            {content.trim() ? (
              <MarkdownPreview source={content} />
            ) : (
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>预览区：在左侧输入 Markdown</div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" className="btn-primary" onClick={() => void save()}>
            💾 保存教案
          </button>
          {studentId && (
            <button type="button" className="btn-ghost" onClick={() => void archive()}>
              📤 归档至关联学生资料夹{bound ? `（${bound.name}）` : ''}
            </button>
          )}
          {dirty && <span className="pill pill-alert">未保存</span>}
        </div>
      </div>
    </div>
  )
}
