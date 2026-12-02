import React, { useEffect, useMemo, useRef, useState } from 'react'
import Chart from 'chart.js/auto'
import { useTutor } from '../../state/TutorContext'
import { ChevronIcon } from '../common/Icons'
import { buildMiniSparklinePoints } from '../../utils/format'

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function ScoreChartPanel(): React.ReactElement | null {
  const { activeStudentBundle, openPanels, togglePanel, refreshActiveStudent, showToast, settings } = useTutor()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const chartRef = useRef<Chart | null>(null)

  const student = activeStudentBundle?.student ?? null
  const rawAssessments = activeStudentBundle?.assessments
  const assessments = useMemo(
    () =>
      [...(rawAssessments ?? [])].sort(
        (a, b) => a.exam_date.localeCompare(b.exam_date) || a.id - b.id
      ),
    [rawAssessments]
  )

  const [examName, setExamName] = useState('')
  const [score, setScore] = useState('')
  const [fullScore, setFullScore] = useState('150')
  const [examDate, setExamDate] = useState(today())
  const [saving, setSaving] = useState(false)

  const isOpen = openPanels.scores

  useEffect(() => {
    chartRef.current?.destroy()
    chartRef.current = null
    const canvas = canvasRef.current
    if (!isOpen || !canvas || assessments.length === 0) return

    const styles = getComputedStyle(document.documentElement)
    const lineColor = styles.getPropertyValue('--chart-line').trim()
    const fillColor = styles.getPropertyValue('--chart-fill').trim()
    const textColor = styles.getPropertyValue('--text-secondary').trim()
    const gridColor = styles.getPropertyValue('--border-subtle').trim()
    const scores = assessments.map((a) => a.score)

    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: {
        labels: assessments.map((a) => a.exam_name),
        datasets: [
          {
            label: '成绩得分',
            data: scores,
            borderColor: lineColor,
            backgroundColor: fillColor,
            fill: true,
            tension: 0.32,
            pointRadius: 4,
            pointBackgroundColor: lineColor,
            borderWidth: 2.3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `得分：${ctx.parsed.y} / ${assessments[ctx.dataIndex].full_score}`
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: textColor, font: { size: 12 } } },
          y: {
            grid: { color: gridColor },
            ticks: { color: textColor, font: { size: 11 } },
            suggestedMin: Math.max(0, Math.min(...scores) - 15),
            suggestedMax: Math.max(...assessments.map((a) => a.full_score))
          }
        }
      }
    })

    return () => {
      chartRef.current?.destroy()
      chartRef.current = null
    }
  }, [isOpen, assessments, settings.theme, settings.uiScale])

  if (!student) return null

  const latest = assessments[assessments.length - 1]
  const prev = assessments.length > 1 ? assessments[assessments.length - 2] : latest
  const delta = latest ? Math.round((latest.score - prev.score) * 100) / 100 : 0
  const sparkPoints = buildMiniSparklinePoints(assessments)

  const addScore = async (): Promise<void> => {
    const val = parseFloat(score)
    const full = parseFloat(fullScore)
    if (!examName.trim() || Number.isNaN(val)) {
      showToast('请填写考试名称和有效分数')
      return
    }
    setSaving(true)
    try {
      await window.tutorApi.createAssessment({
        student_id: student.id,
        exam_name: examName.trim(),
        exam_date: examDate || today(),
        subject: student.subject,
        score: val,
        full_score: Number.isNaN(full) || full <= 0 ? 150 : full
      })
      await refreshActiveStudent()
      showToast(`已录入「${examName.trim()}」成绩：${val}`)
      setExamName('')
      setScore('')
    } catch (err) {
      showToast(`录入失败：${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: number): Promise<void> => {
    try {
      await window.tutorApi.deleteAssessment(id)
      await refreshActiveStudent()
      showToast('已删除该条成绩')
    } catch (err) {
      showToast(`删除失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <section
      className={`card-surface accordion-item ${isOpen ? 'open' : ''}`}
      style={{ borderLeft: '3px solid var(--chart-line)' }}
    >
      <div
        className="accordion-header"
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={() => togglePanel('scores')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            togglePanel('scores')
          }
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span aria-hidden="true">📈</span>
          <span className="font-medium text-sm">成绩折线图</span>
          {sparkPoints ? (
            <svg width="68" height="20" viewBox="0 0 68 20" className="hidden sm:block" aria-hidden="true">
              <polyline
                points={sparkPoints}
                fill="none"
                stroke="var(--chart-line)"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : null}
        </div>
        <div className="flex items-center gap-2.5">
          <span className={`pill ${delta >= 0 ? 'pill-positive' : 'pill-alert'}`}>
            {latest ? `${delta >= 0 ? '+' : ''}${delta}分 · ${latest.score}/${latest.full_score}` : '暂无成绩'}
          </span>
          <ChevronIcon />
        </div>
      </div>
      <div className="accordion-body pt-4 space-y-3">
        {assessments.length > 0 ? (
          <div className="relative h-56 w-full">
            <canvas ref={canvasRef} aria-label="成绩折线图" role="img" />
          </div>
        ) : (
          <div className="text-xs py-6 text-center" style={{ color: 'var(--text-muted)' }}>
            暂无成绩记录，请在下方录入第一次考试成绩
          </div>
        )}

        {assessments.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {assessments.map((a) => (
              <span key={a.id} className="card-inner inline-flex items-center gap-2 px-2.5 py-1 text-xs">
                <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
                  {a.exam_date}
                </span>
                <span className="font-medium">{a.exam_name}</span>
                <span style={{ color: 'var(--chart-line)' }}>
                  {a.score}/{a.full_score}
                </span>
                <button
                  type="button"
                  className="leading-none"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label={`删除成绩 ${a.exam_name}`}
                  onClick={() => void remove(a.id)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        ) : null}

        <div
          className="flex flex-wrap items-center gap-2 pt-2 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <input
            type="text"
            aria-label="考试名称"
            className="input-dark text-xs flex-1 min-w-[140px]"
            placeholder="考试名称（如：12月月考）"
            value={examName}
            onChange={(e) => setExamName(e.target.value)}
          />
          <input
            type="number"
            aria-label="得分"
            className="input-dark text-xs w-24"
            placeholder="得分"
            value={score}
            onChange={(e) => setScore(e.target.value)}
          />
          <input
            type="number"
            aria-label="满分"
            className="input-dark text-xs w-24"
            placeholder="满分"
            value={fullScore}
            onChange={(e) => setFullScore(e.target.value)}
          />
          <input
            type="date"
            aria-label="考试日期"
            className="input-dark text-xs w-36"
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
          />
          <button type="button" className="btn-primary text-xs py-1.5" disabled={saving} onClick={() => void addScore()}>
            + 录入成绩
          </button>
        </div>
      </div>
    </section>
  )
}
