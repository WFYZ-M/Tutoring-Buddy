import React, { useState } from 'react'
import type { Student } from '@shared/types'
import { TutorProvider, useTutor } from './state/TutorContext'
import { TopTitleBar } from './components/layout/TopTitleBar'
import { ResizableSidebar } from './components/layout/ResizableSidebar'
import { CreateStudentModal } from './components/student/CreateStudentModal'
import { ToastBar } from './components/common/ToastBar'
import { StudentProfileView } from './views/StudentProfileView'
import { ResumeView } from './views/ResumeView'
import { ApiSettingsView } from './views/ApiSettingsView'
import { SettingsView } from './views/SettingsView'
import { OverviewView } from './views/secondary/OverviewView'
import { ScheduleView } from './views/secondary/ScheduleView'
import { MistakesView } from './views/secondary/MistakesView'
import { LibraryView } from './views/secondary/LibraryView'
import { PrepEditorView } from './views/secondary/PrepEditorView'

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
      <div className="app-shell items-center justify-center">
        <div className="card-surface px-6 py-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
          {t('正在加载本地 TutorDesk 数据库...', 'Loading local TutorDesk database...')}
        </div>
      </div>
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

  return (
    <div className="app-shell">
      <TopTitleBar />
      <div className="workspace-body">
        <ResizableSidebar onOpenCreateStudent={openCreateStudent} onEditStudent={openEditStudent} />
        <main className="main-scroll">
          <div className="max-w-5xl mx-auto space-y-3.5">{renderView()}</div>
        </main>
      </div>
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
    </TutorProvider>
  )
}
