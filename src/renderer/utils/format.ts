import type { ReminderItem, Student, UploadedFilePayload } from '@shared/types'

export function isHighSchoolGrade(grade: string | null | undefined): boolean {
  if (!grade) return false
  const g = grade.trim()
  if (!g) return false
  return /高[中一二三四复]|senior|high\s*school|(?:\bg(?:rade)?\s*(?:10|11|12)\b)|(?:^(?:10|11|12)(?:年级|th)?$)/i.test(g)
}

export function parseStudentReminders(
  student: Pick<Student, 'reminders_json' | 'personal_memo'>
): ReminderItem[] {
  if (student.reminders_json) {
    try {
      const parsed = JSON.parse(student.reminders_json)
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item, idx) => ({
          id: String(item.id || `rem_${idx}`),
          text: String(item.text || ''),
          done: Boolean(item.done)
        })).filter((x) => x.text.trim().length > 0)
      }
    } catch {
      // fall through
    }
  }
  if (student.personal_memo && student.personal_memo.trim()) {
    return student.personal_memo
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text, idx) => ({
        id: `legacy_${idx}`,
        text,
        done: false
      }))
  }
  return []
}

export function formatMoney(val: number, hideMoney = false): string {
  if (hideMoney) return '¥****'
  const rounded = Math.round(val * 100) / 100
  return '¥' + rounded.toLocaleString('zh-CN')
}

export async function filesToUploadedPayloads(fileList: FileList | File[]): Promise<UploadedFilePayload[]> {
  const arr = Array.from(fileList)
  const results: UploadedFilePayload[] = []

  for (const file of arr) {
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(reader.error || new Error('读取文件失败'))
      reader.readAsDataURL(file)
    })
    results.push({ name: file.name, base64 })
  }

  return results
}

export function buildMiniSparklinePoints(
  scores: Array<{ score: number; full_score: number }>,
  width = 68,
  height = 20
): string {
  if (!scores || scores.length < 2) return ''
  const vals = scores.map((s) => (s.score / (s.full_score || 100)) * 100)
  const min = Math.min(...vals) - 4
  const max = Math.max(...vals) + 4
  return vals
    .map((v, i) => {
      const x = (i / (vals.length - 1)) * (width - 4) + 2
      const y = height - ((v - min) / (max - min || 1)) * (height - 4) - 2
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}
