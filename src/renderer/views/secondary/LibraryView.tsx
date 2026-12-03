import React, { useCallback, useEffect, useMemo, useState } from 'react'
import type { PublicLibraryFile } from '@shared/types'
import { useTutor } from '../../state/TutorContext'

const CATEGORIES = ['通用资料', '高考真题', '中考真题', '专题讲义', '沟通模板']

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function LibraryView(): React.ReactElement {
  const { searchQuery, showToast } = useTutor()
  const [files, setFiles] = useState<PublicLibraryFile[]>([])
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState(CATEGORIES[0])
  const [filterCategory, setFilterCategory] = useState('all')
  const [localQuery, setLocalQuery] = useState('')

  const load = useCallback(async () => {
    try {
      setFiles(await window.tutorApi.listPublicFiles())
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
    const terms = `${searchQuery} ${localQuery}`.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return files
      .filter((f) => filterCategory === 'all' || f.category === filterCategory)
      .filter((f) =>
        terms.every((t) => f.name.toLowerCase().includes(t) || f.category.toLowerCase().includes(t))
      )
  }, [files, filterCategory, localQuery, searchQuery])

  const importFiles = async (): Promise<void> => {
    try {
      const added = await window.tutorApi.pickAndAddPublicFiles(category.trim() || CATEGORIES[0])
      if (added.length > 0) showToast(`已导入 ${added.length} 个文件`)
      await load()
    } catch (err) {
      showToast(`导入失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const openPath = async (
    path: string,
    fn: (p: string) => Promise<{ ok: boolean; error?: string }>
  ): Promise<void> => {
    try {
      const r = await fn(path)
      if (!r.ok) showToast(r.error || '打开失败')
    } catch (err) {
      showToast(`打开失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-semibold">公共资料库</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          通用讲义、真题与沟通模板统一管理
        </p>
      </div>

      <div className="card-surface p-4 flex items-center gap-2 flex-wrap">
        <input
          className="input-dark"
          list="libraryCategoryList"
          aria-label="导入分类"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="分类"
        />
        <datalist id="libraryCategoryList">
          {CATEGORIES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <button type="button" className="btn-primary" onClick={() => void importFiles()}>
          + 导入文件至公共资料库
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => void openPath('files/公共资料库', (p) => window.tutorApi.openInExplorer(p))}
        >
          📂 打开资料库文件夹
        </button>
      </div>

      <div className="card-surface p-4 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <input
            className="input-dark flex-1 min-w-[180px]"
            aria-label="搜索资料"
            placeholder="搜索文件名或分类…"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
          />
          <select
            className="input-dark"
            aria-label="分类筛选"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="all">全部分类</option>
            {Array.from(new Set([...CATEGORIES, ...files.map((f) => f.category)])).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <span className="pill pill-neutral">{shown.length} 个文件</span>
        </div>

        {loading ? (
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>加载中…</div>
        ) : shown.length === 0 ? (
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>资料库暂无匹配文件</div>
        ) : (
          shown.map((f) => (
            <div key={f.relative_path} className="card-inner p-3 flex items-center gap-2 flex-wrap">
              <span className="pill pill-accent">{f.category}</span>
              <span className="text-sm flex-1 min-w-0 truncate" title={f.name}>{f.name}</span>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{formatSize(f.sizeBytes)}</span>
              <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                {f.updatedAt.replace('T', ' ').slice(0, 16)}
              </span>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => void openPath(f.relative_path, (p) => window.tutorApi.openRelativeFile(p))}
              >
                打开预览
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
