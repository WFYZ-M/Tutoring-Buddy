import React, { useEffect, useMemo, useRef, useState } from 'react'
import Chart from 'chart.js/auto'
import { useTutor } from '../../state/TutorContext'

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function ScoreChartPanel(): React.ReactElement | null {
  const { t, activeStudentBundle, refreshActiveStudent, showToast, settings } = useTutor()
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

  useEffect(() => {
    chartRef.current?.destroy()
    chartRef.current = null
    const canvas = canvasRef.current
    if (!canvas || assessments.length === 0) return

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
            label: t('成绩得分', 'Score'),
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
              label: (ctx) => `${t('得分', 'Score')}: ${ctx.parsed.y} / ${assessments[ctx.dataIndex].full_score}`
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
  }, [assessments, settings.theme, settings.uiScale, t])

  if (!student) return null

  const addScore = async (): Promise<void> => {
    const val = parseFloat(score)
    const full = parseFloat(fullScore)
    if (!examName.trim() || Number.isNaN(val)) {
      showToast(t('请填写考试名称和有效分数', 'Please enter exam name and valid score'))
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
      showToast(t(`已录入「${examName.trim()}」成绩：${val}`, `Added score: ${examName.trim()} (${val})`))
      setExamName('')
      setScore('')
    } catch (err) {
      showToast(`${t('录入失败', 'Failed')}: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: number): Promise<void> => {
    try {
      await window.tutorApi.deleteAssessment(id)
      await refreshActiveStudent()
      showToast(t('已删除该条成绩', 'Score deleted'))
    } catch (err) {
      showToast(`${t('删除失败', 'Delete failed')}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <div className="space-y-3">
      {assessments.length > 0 ? (
        <div className="relative h-52 w-full">
          <canvas ref={canvasRef} aria-label={t('成绩折线图', 'Score Line Chart')} role="img" />
        </div>
      ) : (
        <div className="text-xs py-6 text-center" style={{ color: 'var(--text-muted)' }}>
          {t('暂无成绩记录，请在下方录入第一次考试成绩', 'No scores recorded yet.')}
        </div>
      )}

      {assessments.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {assessments.map((a) => (
            <span key={a.id} className="card-inner inline-flex items-center gap-1.5 px-2.5 py-1 text-xs">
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
                aria-label={`Delete ${a.exam_name}`}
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
          className="input-dark text-xs flex-1 min-w-[130px]"
          placeholder={t('考试名称（如：12月月考）', 'Exam name')}
          value={examName}
          onChange={(e) => setExamName(e.target.value)}
        />
        <input
          type="number"
          className="input-dark text-xs !w-20"
          placeholder={t('得分', 'Score')}
          value={score}
          onChange={(e) => setScore(e.target.value)}
        />
        <input
          type="number"
          className="input-dark text-xs !w-20"
          placeholder={t('满分', 'Full')}
          value={fullScore}
          onChange={(e) => setFullScore(e.target.value)}
        />
        <input
          type="date"
          className="input-dark text-xs !w-36"
          value={examDate}
          onChange={(e) => setExamDate(e.target.value)}
        />
        <button type="button" className="btn-primary text-xs py-1.5" disabled={saving} onClick={() => void addScore()}>
          {t('+ 录入成绩', '+ Add Score')}
        </button>
      </div>
    </div>
  )
}
