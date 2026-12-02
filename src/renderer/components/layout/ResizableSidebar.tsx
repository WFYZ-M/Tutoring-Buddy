import React, { useCallback, useEffect, useRef, useState } from 'react'
import type { NavViewId } from '@shared/types'
import { useTutor } from '../../state/TutorContext'

const MIN_W = 170
const MAX_W = 340

const NAV_ITEMS: Array<{ id: NavViewId; icon: string; label: string }> = [
  { id: 'overview', icon: '⊞', label: '总控台' },
  { id: 'students', icon: '👤', label: '学生档案' },
  { id: 'schedule', icon: '📅', label: '排课与课消' },
  { id: 'mistakes', icon: '📑', label: '错题与组卷' },
  { id: 'library', icon: '📁', label: '公共资料库' },
  { id: 'editor', icon: '✎', label: '备课编辑器' },
  { id: 'resume', icon: '🪪', label: '个人简历' }
]

function activateOnKey(e: React.KeyboardEvent, fn: () => void): void {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    fn()
  }
}

export function ResizableSidebar({ onOpenCreateStudent }: { onOpenCreateStudent: () => void }): React.ReactElement {
  const {
    activeView,
    setActiveView,
    setMobileSidebarOpen,
    mobileSidebarOpen,
    students,
    activeStudentBundle,
    searchQuery,
    selectStudent,
    updateUiSettings,
    settings
  } = useTutor()

  const [dragging, setDragging] = useState(false)
  const widthRef = useRef<number>(settings.sidebarWidth)

  const onMove = useCallback((e: MouseEvent) => {
    const w = Math.min(MAX_W, Math.max(MIN_W, e.clientX))
    widthRef.current = w
    document.documentElement.style.setProperty('--sidebar-width', `${w}px`)
  }, [])

  useEffect(() => {
    if (!dragging) return
    const onUp = (): void => {
      setDragging(false)
      void updateUiSettings({ sidebarWidth: widthRef.current })
    }
    document.body.style.userSelect = 'none'
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    return () => {
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
  }, [dragging, onMove, updateUiSettings])

  const q = searchQuery.trim().toLowerCase()
  const filtered = students.filter(
    (s) =>
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.subject.toLowerCase().includes(q) ||
      s.grade.toLowerCase().includes(q) ||
      s.student_code.toLowerCase().includes(q)
  )

  const goto = (id: NavViewId): void => {
    setActiveView(id)
    setMobileSidebarOpen(false)
  }

  return (
    <>
      <aside className={`sidebar p-3 justify-between ${mobileSidebarOpen ? 'mobile-open' : ''}`}>
        <div>
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                className={`nav-item ${activeView === item.id ? 'active' : ''}`}
                onClick={() => goto(item.id)}
                onKeyDown={(e) => activateOnKey(e, () => goto(item.id))}
              >
                <span aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </div>
            ))}
          </nav>

          <div className="my-4 border-t" style={{ borderColor: 'var(--border-subtle)' }} />

          <div className="px-2 mb-2 flex items-center justify-between">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              快速切换学生
            </span>
            <button
              type="button"
              className="text-xs hover:underline"
              style={{ color: 'var(--accent)' }}
              onClick={onOpenCreateStudent}
            >
              + 新建
            </button>
          </div>
          <div className="space-y-1">
            {filtered.map((s) => (
              <div
                key={s.id}
                role="button"
                tabIndex={0}
                className={`nav-item ${
                  activeView === 'students' && s.id === activeStudentBundle?.student.id ? 'active' : ''
                }`}
                onClick={() => void selectStudent(s.id)}
                onKeyDown={(e) => activateOnKey(e, () => void selectStudent(s.id))}
              >
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium shrink-0"
                  style={{
                    background: 'var(--sidebar-hover)',
                    border: '1px solid var(--sidebar-border)',
                    color: 'var(--sidebar-text)'
                  }}
                >
                  {s.name.slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium">{s.name}</div>
                  <div className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {s.grade} · {s.subject}
                  </div>
                </div>
              </div>
            ))}
            {filtered.length === 0 ? (
              <div className="px-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                未找到匹配的学生
              </div>
            ) : null}
          </div>
        </div>

        <div className="pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div
            role="button"
            tabIndex={0}
            className={`nav-item ${activeView === 'api' ? 'active' : ''}`}
            onClick={() => goto('api')}
            onKeyDown={(e) => activateOnKey(e, () => goto('api'))}
          >
            <span aria-hidden="true">⚙</span>
            <span>API 设置</span>
          </div>
        </div>
      </aside>
      <div
        className={`sidebar-resizer ${dragging ? 'dragging' : ''}`}
        title="左右拖动调节侧边栏宽度"
        onMouseDown={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
      />
    </>
  )
}
