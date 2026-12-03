import React, { useState } from 'react'
import { TutorProvider, useTutor } from './state/TutorContext'
import { TopTitleBar } from './components/layout/TopTitleBar'
import { ResizableSidebar } from './components/layout/ResizableSidebar'
import { PaletteBar } from './components/layout/PaletteBar'
import { CreateStudentModal } from './components/student/CreateStudentModal'
import { ToastBar } from './components/common/ToastBar'
import { StudentProfileView } from './views/StudentProfileView'
import { ResumeView } from './views/ResumeView'
import { ApiSettingsView } from './views/ApiSettingsView'
import { OverviewView } from './views/secondary/OverviewView'
import { ScheduleView } from './views/secondary/ScheduleView'
import { MistakesView } from './views/secondary/MistakesView'
import { LibraryView } from './views/secondary/LibraryView'
import { PrepEditorView } from './views/secondary/PrepEditorView'

function WorkspaceShell(): React.ReactElement {
  const { loading, activeView } = useTutor()
  const [createStudentOpen, setCreateStudentOpen] = useState(false)

  if (loading) {
    return (
      <div className="app-shell items-center justify-center">
        <div className="card-surface px-6 py-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
          正在加载本地 TutorDesk 数据库...
        </div>
      </div>
    )
  }

  const renderView = (): React.ReactElement => {
    switch (activeView) {
      case 'students':
        return <StudentProfileView onOpenCreateStudent={() => setCreateStudentOpen(true)} />
      case 'resume':
        return <ResumeView />
      case 'api':
        return <ApiSettingsView />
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
        return <StudentProfileView onOpenCreateStudent={() => setCreateStudentOpen(true)} />
    }
  }

  return (
    <div className="app-shell">
      <TopTitleBar />
      <div className="workspace-body">
        <ResizableSidebar onOpenCreateStudent={() => setCreateStudentOpen(true)} />
        <main className="main-scroll">
          <div className="max-w-5xl mx-auto space-y-3.5">
            <PaletteBar />
            {renderView()}
          </div>
        </main>
      </div>
      <CreateStudentModal open={createStudentOpen} onClose={() => setCreateStudentOpen(false)} />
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
