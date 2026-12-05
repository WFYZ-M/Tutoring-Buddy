import React, { useEffect, useMemo, useRef, useState } from 'react'
import Chart from 'chart.js/auto'
import { useTutor } from '../../state/TutorContext'
import { AlertIcon, ChartIcon, CloseIcon, PlusIcon } from '../common/Icons'

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const PASS_RATIO = 0.6

export function ScoreChartPanel(): React.ReactElement | null {
  const { t, activeStudentBundle, refreshActiveStudent, showToast, settings, emitBuddyEvent } = useTutor()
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
  const [error, setError] = useState<{ message: string; retry: () => Promise<void> } | null>(null)

  useEffect(() => {
    chartRef.current?.destroy()
    chartRef.current = null
    const canvas = canvasRef.current
    if (!canvas || assessments.length === 0) return

    const styles = getComputedStyle(document.documentElement)
    const lineColor = styles.getPropertyValue('--chart-line').trim() || 'currentColor'
    const fillColor = styles.getPropertyValue('--chart-fill').trim()
    const textColor = styles.getPropertyValue('--text-muted').trim() || 'currentColor'
    const gridColor = styles.getPropertyValue('--border-subtle').trim()

    const single = assessments.length === 1
    const only = assessments[0]
    const fullScores = assessments.map((a) => a.full_score || 100)
    const maxFull = Math.max(...fullScores)
    const scores = assessments.map((a) => a.score)
    const labels = single
      ? ['', only.exam_name, '']
      : assessments.map((a) => a.exam_name)
    const data: Array<number | null> = single ? [null, only.score, null] : scores
    const passLine = Math.round((maxFull || 100) * PASS_RATIO)

    const datasets: Chart['data']['datasets'] = [
      {
        label: t('成绩得分', 'Score'),
        data,
        borderColor: lineColor,
        backgroundColor: fillColor || 'transparent',
        fill: !single,
        tension: 0.32,
        pointRadius: single ? 6 : 4,
        pointHoverRadius: single ? 8 : 6,
        pointBackgroundColor: lineColor,
        pointBorderColor: lineColor,
        borderWidth: 2.3,
        showLine: !single,
        spanGaps: false
      }
    ]

    if (single) {
      datasets.push({
        label: t('参考线', 'Reference'),
        data: [passLine, passLine, passLine],
        borderColor: gridColor || lineColor,
        borderDash: [4, 4],
        borderWidth: 1,
        pointRadius: 0,
        pointHitRadius: 0,
        fill: false,
        tension: 0
      })
    }

    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: true,
            filter: (item) => item.datasetIndex === 0,
            callbacks: {
              label: (ctx) => {
                const item = single ? only : assessments[ctx.dataIndex]
                if (!item) return ''
                return `${t('得分', 'Score')}: ${ctx.parsed.y} / ${item.full_score}`
              }
            }
          }
        },
        scales: {
          x: {
            offset: true,
            grid: { display: false },
            ticks: {
              color: textColor,
              font: { size: 12 },
              maxRotation: 0,
              autoSkip: true,
              callback: (_value, index) => (single && index !== 1 ? '' : labels[index] ?? '')
            }
          },
          y: {
            grid: { color: gridColor },
            ticks: { color: textColor, font: { size: 11 } },
            suggestedMin: single ? 0 : Math.max(0, Math.min(...scores) - 15),
            suggestedMax: maxFull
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

  const latest = assessments[assessments.length - 1]
  const previous = assessments[assessments.length - 2]

  const addScore = async (): Promise<void> => {
    const val = parseFloat(score)
    const full = parseFloat(fullScore)
    const safeFull = Number.isNaN(full) || full <= 0 ? 150 : full
    if (!examName.trim() || Number.isNaN(val)) {
      showToast(t('请填写考试名称和有效分数', 'Please enter exam name and valid score'))
      return
    }
    setSaving(true)
    setError(null)
    try {
      await window.tutorApi.createAssessment({
        student_id: student.id,
        exam_name: examName.trim(),
        exam_date: examDate || today(),
        subject: student.subject,
        score: val,
        full_score: safeFull
      })
      await refreshActiveStudent()
      const pct = val / safeFull
      const prevPct = previous ? previous.score / (previous.full_score || 100) : null
      if (pct >= 0.9 || (prevPct !== null && pct > prevPct)) {
        emitBuddyEvent({ type: 'celebrate', priority: 'high' })
      } else if (prevPct !== null && pct < prevPct) {
        emitBuddyEvent({ type: 'cheer' })
      } else {
        emitBuddyEvent({ type: 'grading' })
      }
      showToast(t(`已录入「${examName.trim()}」成绩：${val}`, `Added score: ${examName.trim()} (${val})`))
      setExamName('')
      setScore('')
    } catch (err) {
      const message = `${t('录入失败', 'Failed')}: ${err instanceof Error ? err.message : String(err)}`
      setError({ message, retry: addScore })
      showToast(message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: number): Promise<void> => {
    setError(null)
    try {
      await window.tutorApi.deleteAssessment(id)
      await refreshActiveStudent()
      showToast(t('已删除该条成绩', 'Score deleted'))
    } catch (err) {
      const message = `${t('删除失败', 'Delete failed')}: ${err instanceof Error ? err.message : String(err)}`
      setError({ message, retry: () => remove(id) })
      showToast(message)
    }
  }

  return (
    <div className="space-y-3">
      {error ? (
        <div
          className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-xs"
          style={{ background: 'var(--alert-soft)', color: 'var(--alert)', border: '1px solid var(--alert)' }}
          role="alert"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <AlertIcon size={14} className="shrink-0" />
            <span className="truncate">{error.message}</span>
          </span>
          <button
            type="button"
            className="btn-ghost py-0.5 px-2 text-xs shrink-0"
            onClick={() => void error.retry()}
          >
            {t('重试', 'Retry')}
          </button>
        </div>
      ) : null}

      {assessments.length > 0 ? (
        <div className="relative h-52 w-full">
          <canvas ref={canvasRef} aria-label={t('成绩折线图', 'Score Line Chart')} role="img" />
          {latest ? (
            <div className="absolute right-2 top-1 flex items-center gap-1.5">
              <span className="pill pill-accent tabular-nums" title={t('最新成绩', 'Latest score')}>
                {latest.score}/{latest.full_score}
              </span>
              {previous ? (
                <span
                  className={`pill tabular-nums ${latest.score >= previous.score ? 'pill-positive' : 'pill-alert'}`}
                  title={t('较上次变化', 'Change vs. previous')}
                >
                  {latest.score >= previous.score ? '+' : ''}
                  {latest.score - previous.score}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <div
          className="relative h-40 w-full rounded-lg flex flex-col items-center justify-center gap-2 text-center px-4"
          style={{
            border: '1px dashed var(--border-subtle)',
            background: 'color-mix(in srgb, var(--bg-card-inner) 55%, transparent)',
            color: 'var(--text-muted)'
          }}
        >
          <ChartIcon size={24} className="opacity-60" />
          <span className="text-xs">
            {t('暂无成绩记录，请在下方录入第一次考试成绩', 'No scores recorded yet. Add your first score below.')}
          </span>
        </div>
      )}

      {assessments.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 max-h-[7.5rem] overflow-y-auto pr-1">
          {assessments.map((a) => (
            <span key={a.id} className="card-inner inline-flex items-center gap-1.5 px-2.5 py-1 text-xs">
              <span className="font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {a.exam_date}
              </span>
              <span className="font-medium">{a.exam_name}</span>
              <span className="tabular-nums" style={{ color: 'var(--chart-line)' }}>
                {a.score}/{a.full_score}
              </span>
              <button
                type="button"
                className="leading-none inline-flex items-center"
                style={{ color: 'var(--text-muted)' }}
                aria-label={`Delete ${a.exam_name}`}
                title={t('删除该条成绩', 'Delete score')}
                onClick={() => void remove(a.id)}
              >
                <CloseIcon size={12} />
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
          className="input-dark text-xs !w-20 tabular-nums"
          placeholder={t('得分', 'Score')}
          value={score}
          onChange={(e) => setScore(e.target.value)}
        />
        <input
          type="number"
          className="input-dark text-xs !w-20 tabular-nums"
          placeholder={t('满分', 'Full')}
          value={fullScore}
          onChange={(e) => setFullScore(e.target.value)}
        />
        <input
          type="date"
          className="input-dark text-xs !w-36 tabular-nums"
          value={examDate}
          onChange={(e) => setExamDate(e.target.value)}
        />
        <button
          type="button"
          className="btn-primary text-xs py-1.5 inline-flex items-center gap-1"
          disabled={saving}
          onClick={() => void addScore()}
        >
          <PlusIcon size={13} />
          {t('录入成绩', 'Add Score')}
        </button>
      </div>
    </div>
  )
}
