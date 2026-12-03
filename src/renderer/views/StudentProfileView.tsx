import React, { useState } from 'react'
import { useTutor } from '@renderer/state/TutorContext'
import { BasicInfoPanel } from '@renderer/components/student/BasicInfoPanel'
import { PersonaPanel } from '@renderer/components/student/PersonaPanel'
import { ScoreChartPanel } from '@renderer/components/student/ScoreChartPanel'
import { LessonCalendarPanel } from '@renderer/components/student/LessonCalendarPanel'
import { WeaknessPanel } from '@renderer/components/student/WeaknessPanel'
import { MaterialsPanel } from '@renderer/components/student/MaterialsPanel'
import { LedgerPanel } from '@renderer/components/student/LedgerPanel'
import { MemoPanel } from '@renderer/components/student/MemoPanel'
import { RecordLessonModal } from '@renderer/components/student/RecordLessonModal'

export function StudentProfileView({
  onOpenCreateStudent
}: {
  onOpenCreateStudent: () => void
}): React.ReactElement {
  const { activeStudentBundle, openPanels, toggleAllPanels } = useTutor()
  const [recordLessonOpen, setRecordLessonOpen] = useState(false)

  if (!activeStudentBundle) {
    return (
      <div className="max-w-3xl mx-auto card-surface p-8 text-center space-y-3">
        <div className="text-base font-semibold">当前暂无在读学生档案</div>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          点击下方按钮建立第一位学生的本地档案与专属资料目录。
        </p>
        <button className="btn-primary" onClick={onOpenCreateStudent}>
          + 新建学生档案
        </button>
      </div>
    )
  }

  const s = activeStudentBundle.student
  const allOpen = Object.values(openPanels).every(Boolean)

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-semibold tracking-tight">
              {s.name} · {s.grade}
              {s.subject}
            </h1>
            <span className="pill pill-positive">{s.status === 'active' ? '在读' : s.status}</span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              编号 {s.student_code}
            </span>
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            上方可一键切换 22 套专属皮肤；下方点击任意卡片箭头即可展开详细图表与管理面板
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-ghost" onClick={toggleAllPanels}>
            {allOpen ? '全部折叠' : '全部展开'}
          </button>
          <button className="btn-primary" onClick={() => setRecordLessonOpen(true)}>
            + 记录课时
          </button>
        </div>
      </div>

      {/* 固定顺序 8 大模块 */}
      <BasicInfoPanel />
      <PersonaPanel />
      <ScoreChartPanel />
      <LessonCalendarPanel onOpenRecordLesson={() => setRecordLessonOpen(true)} />
      <WeaknessPanel />
      <MaterialsPanel />
      <LedgerPanel />
      <MemoPanel />

      <RecordLessonModal open={recordLessonOpen} onClose={() => setRecordLessonOpen(false)} />
    </div>
  )
}
