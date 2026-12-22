import React, { useState } from 'react'
import type { Student } from '@shared/types'
import { TutorProvider, useTutor } from './state/TutorContext'
import { TopTitleBar } from './components/layout/TopTitleBar'
import { ResizableSidebar } from './components/layout/ResizableSidebar'
import { MobileBottomNav } from './components/layout/MobileBottomNav'
import { CreateStudentModal } from './components/student/CreateStudentModal'
import { ToastBar } from './components/common/ToastBar'
import { BuddyCompanion } from './components/common/BuddyCompanion'
import { LaunchSplash } from './components/common/LaunchSplash'
import { StudentProfileView } from './views/StudentProfileView'
import { ResumeView } from './views/ResumeView'
import { ApiSettingsView } from './views/ApiSettingsView'
import { SettingsView } from './views/SettingsView'
import { OverviewView } from './views/secondary/OverviewView'
import { ScheduleView } from './views/secondary/ScheduleView'
import { MistakesView } from './views/secondary/MistakesView'
import { LibraryView } from './views/secondary/LibraryView'
import { PrepEditorView } from './views/secondary/PrepEditorView'

/** Neutral building block for the boot skeleton (no colors of its own — callers hand it a CSS var). */
function skeletonBar(height: string, width = '100%', extra?: React.CSSProperties): React.CSSProperties {
  return {
    height,
    width,
    borderRadius: '8px',
    background: 'var(--bg-hover)',
    ...extra
  }
}

function WorkspaceSkeleton({ label }: { label: string }): React.ReactElement {
  return (
    <div className="app-shell" role="status" aria-busy="true" aria-label={label} data-app-loading>
      <div className="titlebar" style={{ gap: '0.75rem' }}>
        <div className="flex items-center gap-2" style={{ flex: '0 0 auto' }}>
          <div className="skeleton-pulse" style={skeletonBar('1.5rem', '1.5rem', { borderRadius: '7px' })} />
          <div className="skeleton-pulse" style={skeletonBar('0.8rem', '5.5rem')} />
        </div>
        <div
          className="skeleton-pulse hidden md:block"
          style={skeletonBar('1.65rem', 'min(22rem, 34vw)', { borderRadius: '999px', background: 'var(--bg-card-inner)' })}
        />
        <div className="flex items-center gap-2" style={{ flex: '0 0 auto' }}>
          <div className="skeleton-pulse" style={skeletonBar('1.1rem', '6.5rem', { borderRadius: '999px' })} />
          <div className="skeleton-pulse" style={skeletonBar('1.5rem', '1.5rem', { borderRadius: '999px' })} />
        </div>
      </div>

      <div className="workspace-body">
        <div
          className="sidebar skeleton-pulse"
          style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '0.875rem' }}
          aria-hidden="true"
        >
          <div style={skeletonBar('0.7rem', '3.5rem')} />
          {['7.5rem', '6.5rem', '7rem', '6rem', '7.25rem', '5.75rem'].map((w, i) => (
            <div key={i} style={skeletonBar('1.9rem', w, { background: 'var(--bg-card)' })} />
          ))}
          <div style={{ marginTop: 'auto' }}>
            <div style={skeletonBar('1.9rem', '100%', { background: 'var(--bg-card)' })} />
          </div>
        </div>

        <main style={{ flex: 1, minWidth: 0, overflow: 'hidden', padding: '1.125rem 1.5rem' }}>
          <div style={{ maxWidth: '64rem', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="skeleton-pulse" style={skeletonBar('1.35rem', '13rem')} />
              <div className="skeleton-pulse" style={skeletonBar('1.65rem', '11rem', { borderRadius: '999px' })} />
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '0.5rem',
                maxWidth: '34rem',
                margin: '0 auto',
                width: '100%'
              }}
            >
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="skeleton-pulse"
                  style={skeletonBar('clamp(8.5rem, 17vh, 11rem)', '100%', {
                    borderRadius: '12px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-subtle)'
                  })}
                />
              ))}
            </div>
            <div
              className="skeleton-pulse"
              style={skeletonBar('2.85rem', '100%', {
                borderRadius: '12px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)'
              })}
            />
          </div>
        </main>
      </div>

      <span className="sr-only">{label}</span>
    </div>
  )
}

function WorkspaceShell(): React.ReactElement {
  const { t, loading, activeView } = useTutor()
  const [studentModalOpen, setStudentModalOpen] = useState(false)
  const [editingStudent, setEditingStudent] = useState<Student | null>(null)

  const openCreateStudent = (): void => {
    setEditingStudent(null)
    setStudentModalOpen(true)
  }

  const openEditStudent = (student: Student): void => {
    setEditingStudent(student)
    setStudentModalOpen(true)
  }

  const closeStudentModal = (): void => {
    setStudentModalOpen(false)
    setEditingStudent(null)
  }

  if (loading) {
    return (
      <WorkspaceSkeleton
        label={t('正在加载本地 TutorDesk 数据库...', 'Loading local TutorDesk database...')}
      />
    )
  }

  const renderView = (): React.ReactElement => {
    switch (activeView) {
      case 'students':
        return <StudentProfileView onOpenCreateStudent={openCreateStudent} />
      case 'resume':
        return <ResumeView />
      case 'api':
        return <ApiSettingsView />
      case 'settings':
        return <SettingsView />
      case 'overview':
        return <OverviewView />
      case 'schedule':
        return <ScheduleView />
      case 'mistakes':
        return <MistakesView />
      case 'library':
        return <LibraryView />
      case 'editor':
        return <PrepEditorView />
      default:
        return <StudentProfileView onOpenCreateStudent={openCreateStudent} />
    }
  }

  // The student workspace owns its own 3-layer scroll (L1 header / L2 stage / L3 notes bar),
  // so the shell must not add a second scrollbar or outer padding around it.
  const contentWidth = activeView === 'api' || activeView === 'settings' ? '56rem' : '64rem'

  return (
    <div className="app-shell">
      <TopTitleBar />
      <div className="workspace-body" style={{ position: 'relative' }}>
        <ResizableSidebar onOpenCreateStudent={openCreateStudent} onEditStudent={openEditStudent} />
        <main
          className="main-scroll"
          style={
            activeView === 'students'
              ? { display: 'flex', flexDirection: 'column', minHeight: 0, padding: 0, overflow: 'hidden' }
              : undefined
          }
        >
          {activeView === 'students' ? (
            <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
              {renderView()}
            </div>
          ) : (
            <div
              className="mx-auto space-y-3.5"
              style={{ maxWidth: contentWidth }}
            >
              {renderView()}
            </div>
          )}
        </main>
      </div>
      <MobileBottomNav />
      <BuddyCompanion />
      <CreateStudentModal
        open={studentModalOpen}
        editingStudent={editingStudent}
        onClose={closeStudentModal}
      />
      <ToastBar />
    </div>
  )
}

export function App(): React.ReactElement {
  return (
    <TutorProvider>
      <WorkspaceShell />
      <LaunchSplash />
    </TutorProvider>
  )
}
