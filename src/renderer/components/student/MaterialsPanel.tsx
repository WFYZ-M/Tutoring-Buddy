import React, { useState } from 'react'
import type { MaterialCategory } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { ChevronIcon } from '../common/Icons'
import { filesToUploadedPayloads } from '../../utils/format'

const CATEGORY_LABEL: Record<MaterialCategory, string> = {
  handout: '讲义',
  exam: '试卷',
  homework: '作业',
  mistake: '错题',
  weakness_source: '诊断源'
}
const SELECTABLE: MaterialCategory[] = ['handout', 'exam', 'homework', 'mistake']

export function MaterialsPanel(): React.ReactElement | null {
  const { activeStudentBundle, openPanels, togglePanel, refreshActiveStudent, showToast } = useTutor()
  const [category, setCategory] = useState<MaterialCategory>('handout')
  const [dragOver, setDragOver] = useState(false)
  const student = activeStudentBundle?.student
  if (!activeStudentBundle || !student) return null
  const { materials } = activeStudentBundle
  const dir = `${student.student_code}_${student.name}/`

  const run = async (fn: () => Promise<void>, errPrefix: string): Promise<void> => {
    try {
      await fn()
    } catch (e) {
      showToast(`${errPrefix}：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const pick = (): Promise<void> =>
    run(async () => {
      const res = await window.tutorApi.pickAndArchiveStudentFiles({ studentId: student.id, category })
      if (res.length) {
        showToast(`已归档 ${res.length} 份备课资料`)
        await refreshActiveStudent()
      }
    }, '归档失败')

  const onDrop = (e: React.DragEvent): Promise<void> => {
    e.preventDefault()
    setDragOver(false)
    const list = e.dataTransfer.files
    if (!list.length) return Promise.resolve()
    return run(async () => {
      const files = await filesToUploadedPayloads(list)
      const res = await window.tutorApi.archiveUploadedStudentFiles({ studentId: student.id, category, files })
      showToast(`已归档 ${res.length} 份备课资料至 ${dir}`)
      await refreshActiveStudent()
    }, '归档失败')
  }

  return (
    <section
      className={`card-surface accordion-item ${openPanels.materials ? 'open' : ''}`}
      style={{ borderLeft: '3px solid var(--info)' }}
    >
      <div className="accordion-header" onClick={() => togglePanel('materials')}>
        <div className="flex items-center gap-2.5">
          <span>📚</span>
          <span className="font-medium text-sm">备课资料</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="pill pill-neutral">{materials.length} 份本地关联资料</span>
          <ChevronIcon />
        </div>
      </div>
      <div
        className="accordion-body pt-3.5 space-y-2.5"
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        style={dragOver ? { outline: '1px dashed var(--accent)', outlineOffset: 2 } : undefined}
      >
        <div className="space-y-2">
          {materials.length === 0 && (
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              暂无资料，可拖拽文件到此处或点击下方按钮添加
            </div>
          )}
          {materials.map((m) => (
            <div key={m.id} className="card-inner px-3.5 py-2 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="pill pill-info shrink-0">{CATEGORY_LABEL[m.category] ?? m.category}</span>
                <div className="min-w-0">
                  <div className="truncate font-medium">{m.title}</div>
                  <div className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {m.relative_path}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span style={{ color: 'var(--text-muted)' }}>{m.created_at.slice(0, 10)}</span>
                <button
                  type="button"
                  className="btn-ghost py-0.5 px-2 text-xs"
                  onClick={() => run(async () => void (await window.tutorApi.openRelativeFile(m.relative_path)), '打开失败')}
                >
                  打开
                </button>
                <button
                  type="button"
                  className="btn-ghost py-0.5 px-2 text-xs"
                  onClick={() => run(async () => void (await window.tutorApi.openInExplorer(m.relative_path)), '定位失败')}
                >
                  定位
                </button>
                <button
                  type="button"
                  className="btn-ghost py-0.5 px-2 text-xs"
                  onClick={() =>
                    run(async () => {
                      await window.tutorApi.deleteMaterial(m.id)
                      await refreshActiveStudent()
                    }, '删除失败')
                  }
                >
                  删除
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="input-dark text-xs w-24"
            aria-label="资料类别"
            value={category}
            onChange={(e) => setCategory(e.target.value as MaterialCategory)}
          >
            {SELECTABLE.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
          <button type="button" className="btn-ghost inline-flex items-center gap-1.5 text-xs py-1.5" onClick={pick}>
            + 添加本地备课文件（自动归档至 {dir}）
          </button>
        </div>
      </div>
    </section>
  )
}
