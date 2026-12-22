import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname } from 'node:path'
import type { ApiProfile, BuddyChatInput, BuddyChatResult, BuddyEventType, StudentDetailBundle } from '@shared/types'
import { resolveInsideDataRoot } from './paths'

function normalizeChatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  if (trimmed.endsWith('/chat/completions')) return trimmed
  return `${trimmed}/chat/completions`
}

function isUsableApiKey(key: string | undefined | null): boolean {
  if (!key) return false
  const k = key.trim()
  if (!k || k.includes('••••') || k === 'sk-xxx') return false
  return true
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(raw)
  const candidate = (fenced ? fenced[1] : raw).trim()
  const firstBrace = candidate.indexOf('{')
  const lastBrace = candidate.lastIndexOf('}')
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    try {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>
    } catch {
      return null
    }
  }
  return null
}

async function callOpenAiChat(
  profile: Pick<ApiProfile, 'base_url' | 'model_name' | 'api_key'>,
  messages: Array<{ role: 'system' | 'user'; content: unknown }>,
  maxTokens = 900
): Promise<{ text: string; modelUsed: string; latencyMs: number }> {
  const url = normalizeChatCompletionsUrl(profile.base_url)
  const started = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 45000)

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${profile.api_key.trim()}`
      },
      body: JSON.stringify({
        model: profile.model_name.trim(),
        messages,
        temperature: 0.4,
        max_tokens: maxTokens
      }),
      signal: controller.signal
    })

    const latencyMs = Date.now() - started
    const bodyText = await resp.text()
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}: ${bodyText.slice(0, 240)}`)
    }

    const data = JSON.parse(bodyText) as {
      model?: string
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = data.choices?.[0]?.message?.content?.trim() || ''
    if (!content) {
      throw new Error('模型返回内容为空')
    }
    return {
      text: content,
      modelUsed: data.model || profile.model_name,
      latencyMs
    }
  } finally {
    clearTimeout(timer)
  }
}

export async function testOpenAiConnection(profile: {
  base_url: string
  model_name: string
  api_key: string
}): Promise<{ ok: boolean; message: string; model?: string; latencyMs?: number }> {
  if (!profile.base_url?.trim() || !profile.model_name?.trim()) {
    return { ok: false, message: '请填写完整的 Base URL 和模型名称' }
  }
  if (!isUsableApiKey(profile.api_key)) {
    return { ok: false, message: '请填写有效的本地 API Key 后再测试连接' }
  }

  try {
    const res = await callOpenAiChat(
      profile,
      [{ role: 'user', content: '请仅回复 OK' }],
      16
    )
    return {
      ok: true,
      message: `连接成功（响应 ${res.latencyMs}ms）`,
      model: res.modelUsed,
      latencyMs: res.latencyMs
    }
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : String(err)
    }
  }
}

export async function generatePersonaWithAi(
  bundle: StudentDetailBundle,
  profile: ApiProfile | null
): Promise<{ student_persona: string; parent_persona: string; model_used: string }> {
  const s = bundle.student
  const scoreSummary = bundle.assessments
    .slice(-5)
    .map((a) => `${a.exam_name}:${a.score}/${a.full_score}`)
    .join('，')
  const lessonSummary = bundle.lessons
    .slice(0, 5)
    .map((l) => `${l.lesson_datetime} ${l.chapter}(${l.status})`)
    .join('；')

  if (!profile || !isUsableApiKey(profile.api_key)) {
    // Local deterministic synthesis fallback when API Key is not yet configured, clearly marked
    const latest = bundle.assessments[bundle.assessments.length - 1]
    const first = bundle.assessments[0]
    const trend =
      latest && first && bundle.assessments.length > 1
        ? latest.score >= first.score
          ? `近期成绩由 ${first.score} 稳步提升至 ${latest.score}/${latest.full_score}`
          : `近期成绩在 ${latest.score}/${latest.full_score} 附近波动`
        : '处于摸底建立基线阶段'
    const weakStr = bundle.latestWeakness?.tags?.join('、') || '审题与步骤规范'
    return {
      student_persona: `[本地智能归纳 · 配置 API Key 后可调用云端大模型] ${s.name}（${s.grade}${s.subject}）${trend}；课堂推进聚焦「${weakStr}」，建议采用“先独立审题列式 + 关键易错步即时复述”的节奏。`,
      parent_persona:
        s.parent_persona ||
        '重视阶段性学习反馈与错题闭环落实，建议每 2~4 次课同步一次简明提分进展与下阶段训练重点。',
      model_used: 'local-heuristic'
    }
  }

  const prompt = `你是一位经验丰富的一对一家教老师助手。请根据以下学生档案数据，提炼：
1. student_persona：学生性格与学习习惯（60~120字，具体、务实、可直接指导备课与课堂互动）
2. parent_persona：家长沟通印象与偏好（50~100字，基于现有记录给出沟通建议）

学生：${s.name}（${s.age ?? ''}岁，${s.gender}，${s.grade}，选科：${s.electives}，辅导科目：${s.subject}）
原学生画像：${s.student_persona}
原家长画像：${s.parent_persona}
历次成绩：${scoreSummary || '暂无'}
近期排课：${lessonSummary || '暂无'}
薄弱标签：${bundle.latestWeakness?.tags.join('、') || '暂无'}
个人备注：${s.personal_memo || '暂无'}

请严格输出 JSON 格式：
{"student_persona":"...","parent_persona":"..."}`

  const res = await callOpenAiChat(profile, [
    { role: 'system', content: '你只输出合法的 JSON 对象，不要包含多余解释。' },
    { role: 'user', content: prompt }
  ])

  const parsed = extractJsonObject(res.text)
  return {
    student_persona:
      typeof parsed?.student_persona === 'string' && parsed.student_persona.trim()
        ? parsed.student_persona.trim()
        : res.text.slice(0, 240),
    parent_persona:
      typeof parsed?.parent_persona === 'string' && parsed.parent_persona.trim()
        ? parsed.parent_persona.trim()
        : s.parent_persona,
    model_used: res.modelUsed
  }
}

export async function generateWeaknessWithAi(
  dataRootPath: string,
  bundle: StudentDetailBundle,
  profile: ApiProfile | null
): Promise<{ tags: string[]; content: string; model_used: string; source_type: 'ai' }> {
  const s = bundle.student
  const weaknessFiles = bundle.materials.filter(
    (m) => m.category === 'weakness_source' || m.category === 'exam' || m.category === 'homework' || m.category === 'mistake'
  )

  const textExcerpts: string[] = []
  for (const mf of weaknessFiles.slice(0, 5)) {
    try {
      const abs = resolveInsideDataRoot(dataRootPath, mf.relative_path)
      const ext = extname(abs).toLowerCase()
      if (existsSync(abs) && ['.md', '.txt', '.csv', '.json'].includes(ext) && statSync(abs).size < 64 * 1024) {
        const snippet = readFileSync(abs, 'utf8').slice(0, 1200)
        textExcerpts.push(`【${mf.title}】\n${snippet}`)
      } else {
        textExcerpts.push(`【附件】${mf.title}（类型：${mf.category}）`)
      }
    } catch {
      textExcerpts.push(`【附件】${mf.title}`)
    }
  }

  const scoreSummary = bundle.assessments
    .slice(-5)
    .map((a) => `${a.exam_name}:${a.score}/${a.full_score}${a.weak_points ? `(${a.weak_points})` : ''}`)
    .join('；')

  if (!profile || !isUsableApiKey(profile.api_key)) {
    const existingTags = bundle.latestWeakness?.tags?.length
      ? bundle.latestWeakness.tags
      : [`${s.subject}核心题型审题`, '步骤化简规范', '限时准确率']
    return {
      tags: existingTags,
      content: `[本地诊断摘要 · 在「API 设置」填入有效密钥后可调用大模型深度解析] 已关联 ${weaknessFiles.length} 份试卷/作业/错题资料（${weaknessFiles.map((f) => f.title).slice(0, 3).join('、') || '暂无附件'}）。结合近期成绩（${scoreSummary || '待录入'}），建议下阶段重点围绕「${existingTags.join('、')}」安排课前 15 分钟变式小测与错题重做闭环。`,
      model_used: 'local-heuristic',
      source_type: 'ai'
    }
  }

  const prompt = `请根据以下一对一辅导学生的成绩与试卷/作业资料，生成精准的薄弱知识点与能力诊断报告：
学生：${s.name}（${s.grade} · ${s.subject}）
历次成绩：${scoreSummary || '暂无'}
近期课程：${bundle.lessons.slice(0, 4).map((l) => l.chapter).join('、') || '暂无'}
既有薄弱点：${bundle.latestWeakness?.tags.join('、') || '暂无'}
上传资料摘要：
${textExcerpts.join('\n\n') || '暂无文本摘录'}

请严格返回 JSON 对象：
{
  "tags": ["薄弱点1", "薄弱点2", "薄弱点3"],
  "content": "120~220字的诊断分析与接下来2周的针对性训练建议"
}`

  const res = await callOpenAiChat(profile, [
    { role: 'system', content: '你是严谨的中高考学科诊断专家，只输出合法的 JSON 对象。' },
    { role: 'user', content: prompt }
  ])

  const parsed = extractJsonObject(res.text)
  const rawTags = Array.isArray(parsed?.tags) ? parsed!.tags.map((x) => String(x).trim()).filter(Boolean) : []
  const tags = rawTags.length > 0 ? rawTags.slice(0, 6) : bundle.latestWeakness?.tags || ['待强化专题']
  const content =
    typeof parsed?.content === 'string' && parsed.content.trim() ? parsed.content.trim() : res.text.trim()

  return {
    tags,
    content,
    model_used: res.modelUsed,
    source_type: 'ai'
  }
}

const VALID_BUDDY_EXPRESSIONS: BuddyEventType[] = [
  'standing', 'thinking', 'thunder_thinking', 'money', 'celebrate',
  'cheer', 'commute', 'archive', 'paper_gen', 'resume', 'grading', 'remind'
]

export async function chatWithBuddyWithAi(
  input: BuddyChatInput,
  bundle: StudentDetailBundle | null,
  profile: ApiProfile | null
): Promise<BuddyChatResult | null> {
  if (!profile || !isUsableApiKey(profile.api_key)) return null
  const isEn = input.locale === 'en'
  const personaMap: Record<BuddyChatInput['role'], { zh: string; en: string }> = {
    turtle: {
      zh: '你是“小乌龟”桌宠助手，陪伴一对一家教老师。性格沉稳、细心、温柔靠谱，擅长安抚节奏和给实用小建议，回复 1~2 句简短自然的话。',
      en: 'You are Turtle, a calm, observant, reliable desk mascot for a private 1-on-1 tutor. Speak gently, concisely, and reassuringly (1–2 short sentences).'
    },
    piggy: {
      zh: '你是“小猪”桌宠助手，陪伴一对一家教老师。性格元气、热心、爱给老师打气夸夸，说话自然亲切，不端着，回复 1~2 句简短有温度的话。',
      en: 'You are Piggy, a warm, upbeat, energetic desk mascot for a private 1-on-1 tutor. Speak concisely, cheerfully, and affectionately (1–2 short sentences).'
    }
  }
  const personaPrompt = isEn ? personaMap[input.role].en : personaMap[input.role].zh

  const contextLines: string[] = []
  if (input.nickname) contextLines.push(isEn ? `Nickname: ${input.nickname}` : `用户给你的昵称：${input.nickname}`)
  if (input.activeView) contextLines.push(isEn ? `Current page: ${input.activeView}` : `当前页面：${input.activeView}`)
  if (bundle?.student) {
    const s = bundle.student
    const latestScore = bundle.assessments[bundle.assessments.length - 1]
    contextLines.push(
      isEn
        ? `Current student: ${s.name} (${s.grade} ${s.subject}), latest score: ${latestScore ? `${latestScore.score}/${latestScore.full_score}` : 'none'}, weaknesses: ${bundle.latestWeakness?.tags?.join(', ') || 'none'}`
        : `当前学生：${s.name}（${s.grade}·${s.subject}），最近成绩：${latestScore ? `${latestScore.score}/${latestScore.full_score}` : '暂无'}，薄弱点：${bundle.latestWeakness?.tags?.join('、') || '暂无'}`
    )
  }

  const formatGuide = '{"reply":"一句简短自然的回复(<=60字)","expression":"cheer|thinking|celebrate|remind|grading|standing|money"}'

  try {
    const res = await callOpenAiChat(
      profile,
      [
        {
          role: 'system',
          content: `${personaPrompt}\nStrictly reply with one valid JSON object matching: ${formatGuide}`
        },
        {
          role: 'user',
          content: `${contextLines.length ? `${contextLines.join('\n')}\n\n` : ''}${input.prompt.trim().slice(0, 300)}`
        }
      ],
      220
    )
    const parsed = extractJsonObject(res.text)
    const reply = typeof parsed?.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : res.text.trim().slice(0, 120)
    const exprCandidate = typeof parsed?.expression === 'string' ? (parsed.expression as BuddyEventType) : 'cheer'
    const expression: BuddyEventType = VALID_BUDDY_EXPRESSIONS.includes(exprCandidate) ? exprCandidate : 'cheer'
    return {
      reply,
      expression,
      source: 'ai',
      modelUsed: res.modelUsed
    }
  } catch {
    return null
  }
}
