import React, { useCallback, useEffect, useRef, useState } from 'react'
import type { NavViewId, Student } from '@shared/types'
import { useTutor } from '../../state/TutorContext'

const MIN_W = 170
const MAX_W = 340

const NAV_ITEMS: Array<{ id: NavViewId; icon: string; zh: string; en: string }> = [
  { id: 'overview', icon: '⊞', zh: '总控台', en: 'Overview' },
  { id: 'students', icon: '👤', zh: '学生档案', en: 'Students' },
  { id: 'schedule', icon: '📅', zh: '排课与课消', en: 'Schedule' },
  { id: 'mistakes', icon: '📑', zh: '错题与组卷', en: 'Mistakes' },
  { id: 'library', icon: '📁', zh: '公共资料库', en: 'Library' },
  { id: 'editor', icon: '✎', zh: '备课编辑器', en: 'Prep Editor' },
  { id: 'resume', icon: '🪪', zh: '个人简历', en: 'Resume' }
]

function activateOnKey(e: React.KeyboardEvent, fn: () => void): void {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    fn()
  }
}

export function ResizableSidebar({
  onOpenCreateStudent,
  onEditStudent
}: {
  onOpenCreateStudent: () => void
  onEditStudent: (student: Student) => void
}): React.ReactElement {
  const {
    t,
    activeView,
    setActiveView,
    setMobileSidebarOpen,
    mobileSidebarOpen,
    students,
    activeStudentBundle,
    searchQuery,
    selectStudent,
    refreshAll,
    showToast,
    updateUiSettings,
    toggleSidebarCollapsed,
    settings
  } = useTutor()

  const collapsed = settings.sidebarCollapsed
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

  const handleDeleteStudent = async (s: Student): Promise<void> => {
    const confirmMsg = t(
      `确认删除学生「${s.name}（${s.student_code}）」吗？\n关联的排课、成绩、错题索引与收支记录将一并移除（本地物理文件保留）。`,
      `Delete student "${s.name} (${s.student_code})"?\nRelated lessons, scores, mistake records, and ledger entries will be removed (local files on disk are kept).`
    )
    if (!window.confirm(confirmMsg)) return
    try {
      await window.tutorApi.deleteStudent(s.id)
      await refreshAll()
      showToast(t(`已删除学生档案：${s.name}`, `Deleted student: ${s.name}`))
    } catch (err) {
      showToast(`${t('删除失败', 'Delete failed')}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <>
      <aside
        className={`sidebar p-3 justify-between ${collapsed ? 'collapsed' : ''} ${
          mobileSidebarOpen ? 'mobile-open' : ''
        }`}
      >
        <div>
          {/* Top collapse toggle */}
          <div className={`flex items-center mb-2 ${collapsed ? 'justify-center' : 'justify-between px-1'}`}>
            <span className="sidebar-label text-[11px] font-medium truncate" style={{ color: 'var(--sidebar-muted)' }}>
              {t('工作台导航', 'Navigation')}
            </span>
            <button
              type="button"
              className="w-7 h-7 rounded-md flex items-center justify-center text-xs transition-colors"
              style={{ color: 'var(--sidebar-secondary)', background: 'var(--sidebar-hover)' }}
              title={
                collapsed
                  ? t('展开侧边栏 (Ctrl+B)', 'Expand Sidebar (Ctrl+B)')
                  : t('收起侧边栏 (Ctrl+B)', 'Collapse Sidebar (Ctrl+B)')
              }
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => void toggleSidebarCollapsed()}
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-3.5 h-3.5 transition-transform duration-200"
                style={{ transform: collapsed ? 'rotate(180deg)' : 'rotate(0deg)' }}
              >
                <path d="M12.5 5L7.5 10L12.5 15" />
              </svg>
            </button>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const label = t(item.zh, item.en)
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  title={label}
                  className={`nav-item ${activeView === item.id ? 'active' : ''}`}
                  onClick={() => goto(item.id)}
                  onKeyDown={(e) => activateOnKey(e, () => goto(item.id))}
                >
                  <span aria-hidden="true" className="text-sm shrink-0">{item.icon}</span>
                  <span className="sidebar-label truncate">{label}</span>
                </div>
              )
            })}
          </nav>

          <div className="my-3.5 border-t" style={{ borderColor: 'var(--border-subtle)' }} />

          <div className={`mb-2 flex items-center ${collapsed ? 'justify-center' : 'px-2 justify-between'}`}>
            <span className="sidebar-label text-xs font-medium" style={{ color: 'var(--sidebar-muted)' }}>
              {t('快速切换学生', 'Students')}
            </span>
            <button
              type="button"
              className="text-xs hover:underline"
              style={{ color: collapsed ? 'var(--sidebar-text)' : 'var(--accent)' }}
              title={t('新建学生档案', 'New Student')}
              onClick={onOpenCreateStudent}
            >
              {collapsed ? '＋' : t('+ 新建', '+ New')}
            </button>
          </div>

          <div className="space-y-1">
            {filtered.map((s) => (
              <div
                key={s.id}
                role="button"
                tabIndex={0}
                title={`${s.name} · ${s.grade} ${s.subject}`}
                className={`group nav-item ${
                  activeView === 'students' && s.id === activeStudentBundle?.student.id ? 'active' : ''
                }`}
                onClick={() => void selectStudent(s.id)}
                onKeyDown={(e) => activateOnKey(e, () => void selectStudent(s.id))}
              >
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium shrink-0"
                  style={{
                    background: 'var(--sidebar-hover)',
                    border: '1px solid var(--sidebar-border)',
                    color: 'var(--sidebar-text)'
                  }}
                >
                  {s.name.slice(0, 1)}
                </span>
                <div className="sidebar-label min-w-0 flex-1">
                  <div className="truncate text-xs font-medium">{s.name}</div>
                  <div className="truncate text-[11px]" style={{ color: 'var(--sidebar-muted)' }}>
                    {s.grade} · {s.subject}
                  </div>
                </div>
                {!collapsed && (
                  <div className="sidebar-label flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      className="px-1 py-0.5 rounded text-[11px] hover:opacity-80"
                      style={{ color: 'var(--sidebar-secondary)' }}
                      title={t(`编辑 ${s.name}`, `Edit ${s.name}`)}
                      aria-label={`Edit ${s.name}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        onEditStudent(s)
                      }}
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      className="px-1 py-0.5 rounded text-[11px] hover:opacity-80"
                      style={{ color: 'var(--alert)' }}
                      title={t(`删除 ${s.name}`, `Delete ${s.name}`)}
                      aria-label={`Delete ${s.name}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        void handleDeleteStudent(s)
                      }}
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            ))}
            {filtered.length === 0 && !collapsed ? (
              <div className="sidebar-label px-2 text-[11px]" style={{ color: 'var(--sidebar-muted)' }}>
                {t('未找到匹配的学生', 'No matching students')}
              </div>
            ) : null}
          </div>
        </div>

        <div className="pt-3 border-t space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
          <div
            role="button"
            tabIndex={0}
            title={t('API 设置', 'API Settings')}
            className={`nav-item ${activeView === 'api' ? 'active' : ''}`}
            onClick={() => goto('api')}
            onKeyDown={(e) => activateOnKey(e, () => goto('api'))}
          >
            <span aria-hidden="true" className="text-sm shrink-0">🔑</span>
            <span className="sidebar-label truncate">{t('API 设置', 'API Settings')}</span>
          </div>
          <div
            role="button"
            tabIndex={0}
            title={t('设置', 'Settings')}
            className={`nav-item ${activeView === 'settings' ? 'active' : ''}`}
            onClick={() => goto('settings')}
            onKeyDown={(e) => activateOnKey(e, () => goto('settings'))}
          >
            <span aria-hidden="true" className="text-sm shrink-0">⚙</span>
            <span className="sidebar-label truncate">{t('设置', 'Settings')}</span>
          </div>
        </div>
      </aside>
      {!collapsed && (
        <div
          className={`sidebar-resizer ${dragging ? 'dragging' : ''}`}
          title={t('左右拖动调节侧边栏宽度', 'Drag to resize sidebar')}
          onMouseDown={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
        />
      )}
    </>
  )
}
