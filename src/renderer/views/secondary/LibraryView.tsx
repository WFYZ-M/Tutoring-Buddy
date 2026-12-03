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
  const { t, searchQuery, showToast } = useTutor()
  const [files, setFiles] = useState<PublicLibraryFile[]>([])
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState(CATEGORIES[0])
  const [filterCategory, setFilterCategory] = useState('all')
  const [localQuery, setLocalQuery] = useState('')
  const [renamingPath, setRenamingPath] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')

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

  const commitRename = async (relativePath: string): Promise<void> => {
    if (!renameDraft.trim()) {
      showToast('文件名不能为空')
      return
    }
    try {
      const updated = await window.tutorApi.renamePublicFile(relativePath, renameDraft.trim())
      setFiles(updated)
      setRenamingPath(null)
      showToast('已重命名')
    } catch (err) {
      showToast(`重命名失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const deleteFile = async (f: PublicLibraryFile): Promise<void> => {
    if (!window.confirm(`确认从公共资料库删除本地文件「${f.name}」吗？`)) return
    try {
      const updated = await window.tutorApi.deletePublicFile(f.relative_path)
      setFiles(updated)
      showToast('已删除文件')
    } catch (err) {
      showToast(`删除失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-semibold">{t('公共资料库', 'Shared Library')}</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          {t('通用讲义、真题与沟通模板统一管理', 'Manage shared handouts, past exams, and templates')}
        </p>
      </div>

      <div className="card-surface p-4 flex items-center gap-2.5 flex-wrap">
        <input
          className="input-dark !w-auto min-w-[160px]"
          list="libraryCategoryList"
          aria-label="导入分类"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder={t('分类', 'Category')}
        />
        <datalist id="libraryCategoryList">
          {CATEGORIES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <button type="button" className="btn-primary" onClick={() => void importFiles()}>
          {t('+ 导入文件至公共资料库', '+ Import Files')}
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => void openPath('files/公共资料库', (p) => window.tutorApi.openInExplorer(p))}
        >
          📂 {t('打开资料库文件夹', 'Open Folder')}
        </button>
      </div>

      <div className="card-surface p-4 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <input
            className="input-dark flex-1 min-w-[180px]"
            aria-label="搜索资料"
            placeholder={t('搜索文件名或分类…', 'Filter by filename or category…')}
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
          />
          <select
            className="input-dark !w-auto min-w-[130px]"
            aria-label="分类筛选"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="all">{t('全部分类', 'All Categories')}</option>
            {Array.from(new Set([...CATEGORIES, ...files.map((f) => f.category)])).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <span className="pill pill-neutral">{shown.length} {t('个文件', 'files')}</span>
        </div>

        {loading ? (
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>加载中…</div>
        ) : shown.length === 0 ? (
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>资料库暂无匹配文件</div>
        ) : (
          shown.map((f) => (
            <div key={f.relative_path} className="card-inner p-3 flex items-center gap-2 flex-wrap">
              <span className="pill pill-accent">{f.category}</span>
              {renamingPath === f.relative_path ? (
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <input
                    className="input-dark text-xs flex-1"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void commitRename(f.relative_path)
                      if (e.key === 'Escape') setRenamingPath(null)
                    }}
                  />
                  <button type="button" className="btn-primary py-1 px-2 text-xs" onClick={() => void commitRename(f.relative_path)}>
                    保存
                  </button>
                  <button type="button" className="btn-ghost py-1 px-2 text-xs" onClick={() => setRenamingPath(null)}>
                    取消
                  </button>
                </div>
              ) : (
                <span className="text-sm flex-1 min-w-0 truncate" title={f.name}>{f.name}</span>
              )}
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{formatSize(f.sizeBytes)}</span>
              <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                {f.updatedAt.replace('T', ' ').slice(0, 16)}
              </span>
              <button
                type="button"
                className="btn-ghost py-1 px-2 text-xs"
                onClick={() => void openPath(f.relative_path, (p) => window.tutorApi.openRelativeFile(p))}
              >
                {t('打开预览', 'Open')}
              </button>
              <button
                type="button"
                className="btn-ghost py-1 px-2 text-xs"
                onClick={() => {
                  setRenamingPath(f.relative_path)
                  setRenameDraft(f.name)
                }}
              >
                {t('重命名', 'Rename')}
              </button>
              <button
                type="button"
                className="btn-ghost py-1 px-2 text-xs"
                style={{ color: 'var(--alert)' }}
                onClick={() => void deleteFile(f)}
              >
                {t('删除', 'Delete')}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
