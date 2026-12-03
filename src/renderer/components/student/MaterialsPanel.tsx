import React, { useState } from 'react'
import type { MaterialCategory } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { filesToUploadedPayloads } from '../../utils/format'

const SELECTABLE: MaterialCategory[] = ['handout', 'exam', 'homework', 'mistake']

export function MaterialsPanel(): React.ReactElement | null {
  const { t, activeStudentBundle, refreshActiveStudent, showToast } = useTutor()
  const [category, setCategory] = useState<MaterialCategory>('handout')
  const [dragOver, setDragOver] = useState(false)
  const student = activeStudentBundle?.student
  if (!activeStudentBundle || !student) return null
  const { materials } = activeStudentBundle
  const dir = `${student.student_code}_${student.name}/`

  const categoryLabel = (cat: MaterialCategory): string => {
    switch (cat) {
      case 'handout':
        return t('讲义', 'Handout')
      case 'exam':
        return t('试卷', 'Exam')
      case 'homework':
        return t('作业', 'Homework')
      case 'mistake':
        return t('错题', 'Mistake')
      case 'weakness_source':
        return t('诊断源', 'Diagnosis')
    }
  }

  const run = async (fn: () => Promise<void>, errPrefix: string): Promise<void> => {
    try {
      await fn()
    } catch (e) {
      showToast(`${errPrefix}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const pick = (): Promise<void> =>
    run(async () => {
      const res = await window.tutorApi.pickAndArchiveStudentFiles({ studentId: student.id, category })
      if (res.length) {
        showToast(t(`已归档 ${res.length} 份备课资料`, `Archived ${res.length} file(s)`))
        await refreshActiveStudent()
      }
    }, t('归档失败', 'Archive failed'))

  const onDrop = (e: React.DragEvent): Promise<void> => {
    e.preventDefault()
    setDragOver(false)
    const list = e.dataTransfer.files
    if (!list.length) return Promise.resolve()
    return run(async () => {
      const files = await filesToUploadedPayloads(list)
      const res = await window.tutorApi.archiveUploadedStudentFiles({ studentId: student.id, category, files })
      showToast(t(`已归档 ${res.length} 份备课资料至 ${dir}`, `Archived ${res.length} file(s) to ${dir}`))
      await refreshActiveStudent()
    }, t('归档失败', 'Archive failed'))
  }

  return (
    <div
      className="space-y-2.5"
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => void onDrop(e)}
      style={dragOver ? { outline: '1px dashed var(--accent)', outlineOffset: 2 } : undefined}
    >
      <div className="space-y-2">
        {materials.length === 0 && (
          <div className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
            {t('暂无资料，可拖拽文件到此处或点击下方按钮添加', 'No materials yet. Drag files here or click below.')}
          </div>
        )}
        {materials.map((m) => (
          <div key={m.id} className="card-inner px-3.5 py-2 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="pill pill-info shrink-0">{categoryLabel(m.category)}</span>
              <div className="min-w-0">
                <div className="truncate font-medium">{m.title}</div>
                <div className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {m.relative_path}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
                {m.created_at.slice(0, 10)}
              </span>
              <button
                type="button"
                className="btn-ghost py-0.5 px-2 text-xs"
                onClick={() => void run(async () => void (await window.tutorApi.openRelativeFile(m.relative_path)), t('打开失败', 'Open failed'))}
              >
                {t('打开', 'Open')}
              </button>
              <button
                type="button"
                className="btn-ghost py-0.5 px-2 text-xs"
                onClick={() => void run(async () => void (await window.tutorApi.openInExplorer(m.relative_path)), t('定位失败', 'Reveal failed'))}
              >
                {t('定位', 'Folder')}
              </button>
              <button
                type="button"
                className="btn-ghost py-0.5 px-2 text-xs"
                style={{ color: 'var(--alert)' }}
                onClick={() =>
                  void run(async () => {
                    await window.tutorApi.deleteMaterial(m.id)
                    await refreshActiveStudent()
                  }, t('删除失败', 'Delete failed'))
                }
              >
                {t('删除', 'Delete')}
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <select
          className="input-dark text-xs !w-24"
          aria-label={t('资料类别', 'Category')}
          value={category}
          onChange={(e) => setCategory(e.target.value as MaterialCategory)}
        >
          {SELECTABLE.map((c) => (
            <option key={c} value={c}>
              {categoryLabel(c)}
            </option>
          ))}
        </select>
        <button type="button" className="btn-ghost inline-flex items-center gap-1.5 text-xs py-1.5" onClick={() => void pick()}>
          {t(`+ 添加本地备课文件（自动归档至 ${dir}）`, `+ Add Local Files (Auto-archive to ${dir})`)}
        </button>
      </div>
    </div>
  )
}
