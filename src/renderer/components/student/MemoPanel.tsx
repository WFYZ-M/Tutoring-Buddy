import React, { useEffect, useState } from 'react'
import { useTutor } from '../../state/TutorContext'
import { ChevronIcon } from '../common/Icons'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export function MemoPanel(): React.ReactElement | null {
  const { activeStudentBundle, openPanels, togglePanel, refreshActiveStudent } = useTutor()
  const student = activeStudentBundle?.student
  const [memo, setMemo] = useState('')
  const [status, setStatus] = useState<SaveState>('idle')

  const studentId = student?.id
  const serverMemo = student?.personal_memo ?? ''
  useEffect(() => {
    setMemo(serverMemo)
  }, [studentId, serverMemo])

  if (!student) return null

  const save = async (): Promise<void> => {
    if (memo === student.personal_memo) return
    setStatus('saving')
    try {
      await window.tutorApi.updateStudent(student.id, { personal_memo: memo })
      await refreshActiveStudent()
      setStatus('saved')
    } catch {
      setStatus('error')
    }
  }

  const statusText =
    status === 'saving' ? '保存中…' : status === 'saved' ? '已保存' : status === 'error' ? '保存失败' : ''

  return (
    <section className={`card-surface memo-card accordion-item ${openPanels.memo ? 'open' : ''}`}>
      <div className="accordion-header" onClick={() => togglePanel('memo')}>
        <div className="flex items-center gap-2.5">
          <span>📌</span>
          <span className="font-medium text-sm" style={{ color: 'var(--accent)' }}>
            个人备注与提醒
          </span>
        </div>
        <div className="flex items-center gap-2">
          {statusText && (
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }} role="status">
              {statusText}
            </span>
          )}
          <button
            type="button"
            className="btn-ghost py-0.5 px-2 text-xs"
            onClick={(e) => {
              e.stopPropagation()
              void save()
            }}
          >
            保存备注
          </button>
          <ChevronIcon />
        </div>
      </div>
      <div className="accordion-body pt-3">
        <textarea
          rows={2}
          className="input-dark text-xs leading-relaxed"
          placeholder="记录注意事项、下次课需带的资料或沟通提醒..."
          value={memo}
          onChange={(e) => {
            setMemo(e.target.value)
            setStatus('idle')
          }}
          onBlur={() => void save()}
        />
      </div>
    </section>
  )
}
