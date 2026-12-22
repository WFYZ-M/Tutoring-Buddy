import type {
  AppLocale,
  BuddyAccessory,
  BuddyChatResult,
  BuddyEventType,
  BuddyMode,
  BuddyNicknames,
  BuddyRole,
  NavViewId
} from '@shared/types'

export type { BuddyRole }
export type ActiveBuddyMode = BuddyRole

export const ALL_BUDDY_ROLES: BuddyRole[] = ['turtle', 'piggy']

export function isBuddyRole(mode: string | undefined | null): mode is BuddyRole {
  return mode === 'turtle' || mode === 'piggy'
}

export type BuddyActivityState =
  | 'idle'
  | 'wandering'
  | 'curious'
  | 'stretching'
  | 'zoomies'
  | 'chasing'
  | 'fetching_treat'
  | 'typing_sync'
  | 'peeking'
  | 'flying'
  | 'charging'
  | 'shell_hide'
  | 'somersault'
  | 'dancing'
  | 'breathing'
  | 'shaking'
  | 'dozing'
  | 'sleep'

export type BuddyChoiceAction =
  | 'start_pomo_15'
  | 'start_pomo_25'
  | 'drink_water'
  | 'toss_treat'
  | 'toggle_chase'
  | 'start_breathe'
  | 'draw_fortune'
  | 'do_signature'
  | 'dismiss'

export interface BuddyChoiceOption {
  label: string
  action: BuddyChoiceAction
  accent?: boolean
}

export interface BuddyLine {
  primary: string
  poseHint?: BuddyEventType
  choices?: BuddyChoiceOption[]
}

export interface BondInfo {
  level: number
  title: string
  xp: number
  floorXp: number
  nextXp: number
  progress: number
}

export interface BuddyMoodInfo {
  label: string
  expression: BuddyEventType
}

export const ALL_BUDDY_STATES: BuddyEventType[] = [
  'idle',
  'standing',
  'thinking',
  'thunder_thinking',
  'money',
  'celebrate',
  'cheer',
  'commute',
  'archive',
  'paper_gen',
  'resume',
  'grading',
  'remind',
  'sleep'
]

export const BUDDY_STATE_LABELS: Record<BuddyEventType, { zh: string; en: string }> = {
  idle: { zh: '自由待机', en: 'Relaxed' },
  standing: { zh: '站立招手', en: 'Waving' },
  thinking: { zh: '认真思考', en: 'Thinking' },
  thunder_thinking: { zh: '灵感爆发', en: 'Brainstorm' },
  money: { zh: '开心入账', en: 'Bookkeeping' },
  celebrate: { zh: '欢呼庆祝', en: 'Celebrate' },
  cheer: { zh: '元气打气', en: 'Cheering' },
  commute: { zh: '出门上课', en: 'Commuting' },
  archive: { zh: '整理归档', en: 'Archiving' },
  paper_gen: { zh: '出卷备课', en: 'Prep & Paper' },
  resume: { zh: '打磨简历', en: 'Resume' },
  grading: { zh: '批改分析', en: 'Grading' },
  remind: { zh: '贴心提醒', en: 'Reminder' },
  sleep: { zh: '安心打盹', en: 'Napping' }
}

export const ACTIVITY_STATE_LABELS: Record<BuddyActivityState, { zh: string; en: string }> = {
  idle: { zh: '悠闲待命', en: 'Chilling' },
  wandering: { zh: '桌面散步中', en: 'Wandering' },
  curious: { zh: '好奇张望', en: 'Curious' },
  stretching: { zh: '伸个懒腰', en: 'Stretching' },
  zoomies: { zh: '开心撒欢', en: 'Zoomies!' },
  chasing: { zh: '追鼠标玩耍', en: 'Chasing Cursor' },
  fetching_treat: { zh: '冲向零食！', en: 'Fetching Treat!' },
  typing_sync: { zh: '陪你打节拍', en: 'Typing Sync' },
  peeking: { zh: '贴边偷瞄', en: 'Peeking' },
  flying: { zh: '起飞滑翔中', en: 'Gliding!' },
  charging: { zh: '蓄力大跳中…', en: 'Charging Jump...' },
  shell_hide: { zh: '害羞缩壳中', en: 'Tucked in Shell' },
  somersault: { zh: '360°翻跟头！', en: '360° Flip!' },
  dancing: { zh: '元气摇摆舞', en: 'Happy Dance' },
  breathing: { zh: '4-4-4呼吸引导', en: '4-4-4 Breathing' },
  shaking: { zh: '摇签祈福中…', en: 'Drawing Fortune...' },
  dozing: { zh: '有点犯困', en: 'Dozing' },
  sleep: { zh: '呼呼大睡', en: 'Sleeping' }
}

export const ACCESSORY_OPTIONS: Array<{ id: BuddyAccessory; zh: string; en: string }> = [
  { id: 'none', zh: '无配饰', en: 'None' },
  { id: 'grad_cap', zh: '学士角标', en: 'Scholar Pin' },
  { id: 'glasses', zh: '书卷眼镜', en: 'Glasses Pin' },
  { id: 'bow', zh: '小领结', en: 'Bow Tie' },
  { id: 'star', zh: '闪亮星光', en: 'Starlight' },
  { id: 'crown', zh: '小皇冠', en: 'Mini Crown' },
  { id: 'coffee', zh: '备课咖啡杯', en: 'Study Cup' }
]

const BOND_LEVELS: Array<{ minXp: number; zh: string; en: string }> = [
  { minXp: 0, zh: '初见搭子', en: 'New Desk Pal' },
  { minXp: 30, zh: '熟络书童', en: 'Warm Companion' },
  { minXp: 80, zh: '默契学伴', en: 'Trusted Sidekick' },
  { minXp: 160, zh: '备课知己', en: 'Prep Confidant' },
  { minXp: 280, zh: '教研拍档', en: 'Teaching Partner' },
  { minXp: 450, zh: '金牌助教', en: 'Gold Co-Pilot' },
  { minXp: 700, zh: '灵魂搭档', en: 'Soulmate Buddy' }
]

export function getBondLevel(xp: number, locale: AppLocale): BondInfo {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0))
  let idx = 0
  for (let i = 0; i < BOND_LEVELS.length; i += 1) {
    if (safeXp >= BOND_LEVELS[i].minXp) idx = i
  }
  const current = BOND_LEVELS[idx]
  const next = BOND_LEVELS[idx + 1]
  const floorXp = current.minXp
  const nextXp = next ? next.minXp : current.minXp
  const progress = next ? Math.min(1, Math.max(0, (safeXp - floorXp) / Math.max(1, nextXp - floorXp))) : 1
  return {
    level: idx + 1,
    title: locale === 'en' ? current.en : current.zh,
    xp: safeXp,
    floorXp,
    nextXp,
    progress
  }
}

export function getRoleName(role: BuddyRole, nicknames: BuddyNicknames | undefined, locale: AppLocale): string {
  const custom = nicknames?.[role]?.trim()
  if (custom) return custom
  if (locale === 'en') return role === 'piggy' ? 'Piggy' : 'Turtle'
  return role === 'piggy' ? '小猪' : '小龟'
}

export function getCompanionTitle(mode: BuddyMode, nicknames: BuddyNicknames | undefined, locale: AppLocale): string {
  const role: BuddyRole = mode === 'piggy' ? 'piggy' : 'turtle'
  return getRoleName(role, nicknames, locale)
}

function pick<T>(items: readonly T[], seed?: number): T {
  const idx = seed != null ? Math.abs(Math.floor(seed)) % items.length : Math.floor(Math.random() * items.length)
  return items[idx]
}

type RoleLineMap = Record<BuddyEventType, { zh: string[]; en: string[] }>

const ROLE_EVENT_BANKS: Record<BuddyRole, RoleLineMap> = {
  turtle: {
    idle: { zh: ['我在桌角慢悠悠陪着你呢。', '长按我可以蓄力大跳，或者点我缩壳玩哦！'], en: ['Strolling quietly beside your desk.', 'Hold me to charge a super jump, or try shell-tuck!'] },
    standing: { zh: ['嗯？找我呀，随时待命。', '信息更新好了，稳稳当当！'], en: ['Hmm? Right here whenever you need.', 'All updated and neatly in place.'] },
    thinking: { zh: ['让我慢慢理一理头绪……', '把关键步骤拆开来看会清晰很多。'], en: ['Let me sort this out step by step...', 'Breaking it down makes it much clearer.'] },
    thunder_thinking: { zh: ['灵感来了！正在全力深度梳理中…', '大脑高频运转中，马上给你结果。'], en: ['Spark incoming—analyzing at full focus...', 'Deep-thinking gears are spinning!'] },
    money: { zh: ['这一笔也稳稳记进账本啦。', '细水长流，辛苦付出都有回响。'], en: ['Logged cleanly into the ledger.', 'Every lesson counts—steady harvest!'] },
    celebrate: { zh: ['太棒了，这一步走得特别扎实！', '值得好好给自己点个赞。'], en: ['Splendid! That was solid progress.', 'You truly earned a quiet cheer today.'] },
    cheer: { zh: ['稳住节奏，你和学生都在慢慢变强。', '没关系，一点点打牢基础就够了。'], en: ['Steady rhythm—you and your student are growing.', 'One solid step at a time, you got this.'] },
    commute: { zh: ['出门上课注意安全，带齐讲义和水杯。', '路线记妥了，路上放宽心别赶。'], en: ['Safe commute! Double-check handouts and water.', 'Route saved—leave a gentle buffer.'] },
    archive: { zh: ['资料都收整得服服帖帖啦。', '按学生归好档，下次翻找一眼就见。'], en: ['Filed neatly right where it belongs.', 'Archived cleanly for next lesson.'] },
    paper_gen: { zh: ['这份讲义/题单打磨得很用心呢。', '备课越细，课堂越从容。'], en: ['Thoughtfully crafted prep material.', 'Calm prep leads to effortless teaching.'] },
    resume: { zh: ['简历又精致了一分，实力藏不住。', '这些教学成果摆出来真有说服力。'], en: ['Your teaching profile looks sharper already.', 'Those milestones speak for themselves.'] },
    grading: { zh: ['批改分析完成，薄弱点一目了然。', '找准症结，下节课就能精准突破。'], en: ['Diagnosis ready—weak spots are crystal clear.', 'Clear insight for the next session.'] },
    remind: { zh: ['记在心里了，到点我替你盯紧。', '小提醒已收好，放心交给我。'], en: ['Noted carefully—I will keep an eye on it.', 'Reminder tucked safely away.'] },
    sleep: { zh: ['先眯一会儿…有需要轻戳我就醒。', 'zzZ…夜深了，老师也早点歇息呀。'], en: ['Taking a tiny nap... poke me anytime.', 'zzZ... getting late, rest your eyes too.'] }
  },
  piggy: {
    idle: { zh: ['今天也要元气满满地冲鸭！', '长按我可以蓄力起飞，或者点我看 360° 翻跟头！'], en: ['Full energy mode—ready whenever you are!', 'Hold me for a spring super-jump, or watch my 360° flip!'] },
    standing: { zh: ['嘿！我在这儿呢，有什么新安排？', '搞定！资料刷新得亮晶晶！'], en: ['Hey! Right here—what are we tackling next?', 'Done and dusted, shiny and fresh!'] },
    thinking: { zh: ['唔…让我的小猪脑瓜转两圈！', '我想想哈，肯定有更巧的办法！'], en: ['Hmm... spinning up the piggy brain!', 'There is definitely a clever angle here!'] },
    thunder_thinking: { zh: ['哇！电光火石！AI 超级大脑启动！', '灵感雷暴来袭，坐稳等好消息！'], en: ['Whoa! Lightning brainstorm engaged!', 'Super-brain charging—hang tight!'] },
    money: { zh: ['叮咚！小金库又胖了一圈耶！', '入账啦！今天可以奖励自己一杯好喝的！'], en: ['Cha-ching! The piggy bank just got happier!', 'Logged! Treat yourself to something nice!'] },
    celebrate: { zh: ['耶！！太争气啦，撒花庆祝！！', '大胜利！给老师和学生都比大拇指！'], en: ['Woohoo!! Toss the confetti!!', 'Big win! High-fives all around!'] },
    cheer: { zh: ['别气馁，下一次肯定蹭蹭往上涨！', '冲鸭！我在场边摇旗呐喊！'], en: ['Keep going—the next jump is right ahead!', 'Cheering loudest from the desk corner!'] },
    commute: { zh: ['出发上课去咯，路上顺顺利利！', '记得穿舒服的鞋，祝这节课超开心！'], en: ['Off to teach! Smooth travels ahead!', 'Have a great commute and a fun class!'] },
    archive: { zh: ['咻——文件稳稳吞进资料袋啦！', '整理完超治愈，桌面清清爽爽！'], en: ['Whoosh—safely tucked into the folder!', 'So tidy! Instant desk satisfaction!'] },
    paper_gen: { zh: ['新题单出炉！学生看到肯定直呼专业！', '备课小能手上线，这波稳赢！'], en: ['Fresh practice sheet ready to shine!', 'Prep master at work—this lesson will rock!'] },
    resume: { zh: ['哇，这份简历闪闪发光！家长一眼就心动！', '履历升级完毕，太优秀啦！'], en: ['Ooh, that resume sparkles! Parents will love it!', 'Profile leveled up—looking stellar!'] },
    grading: { zh: ['诊断出炉！痛点全抓现行！', '分析完啦，下节课直接精准拿捏！'], en: ['Review complete—every gap spotted!', 'Locked onto the target for next class!'] },
    remind: { zh: ['火速记在小本本上，绝不漏掉！', '收到收到！备忘亮红灯我都帮你看着！'], en: ['Jotted down super fast—won’t forget!', 'Got it! Watching your reminders closely!'] },
    sleep: { zh: ['呼噜噜…梦里都在数满分试卷…', '先打个小盹，戳我马上满血复活！'], en: ['Snore... dreaming of 100% test scores...', 'Quick power nap—tap to wake me right up!'] }
  }
}

export function getEventBuddyLine(
  role: ActiveBuddyMode,
  type: BuddyEventType,
  locale: AppLocale,
  customMessage?: string,
  seed?: number
): BuddyLine {
  if (customMessage?.trim()) {
    return { primary: customMessage.trim(), poseHint: type }
  }
  const lang = locale === 'en' ? 'en' : 'zh'
  return { primary: pick(ROLE_EVENT_BANKS[role][type][lang], seed), poseHint: type }
}

const FORTUNE_SLIPS: Array<{ zh: string; en: string; pose: BuddyEventType }> = [
  { zh: '【上上签 · 破冰妙招】开课前 2 分钟让学生当“小老师”复述一道上节错题，专注力秒回满格！', en: '[Lucky Slip · Warm-up] Let your student play "mini-teacher" and explain 1 past mistake for 2 minutes—instant focus!', pose: 'paper_gen' },
  { zh: '【夸夸金句】与其只说“你真聪明”，试试夸“你刚才自己停下来检查步骤特别稳”，孩子更爱思考！', en: '[Praise Tip] Praise the specific habit ("Love how you paused to check step 2!") instead of just "smart"!', pose: 'cheer' },
  { zh: '【家长沟通签】课后反馈用「1个小亮点 + 1个本节攻克点 + 1句下周预告」，简短又显专业！', en: '[Parent Note] Try "1 win + 1 concept unlocked + 1 peek at next week"—concise and reassuring!', pose: 'remind' },
  { zh: '【提分小窍门】把学生总错的同类题收成 3 道迷你变式，连对 2 道就当场打勾庆祝！', en: '[Mastery Trick] Group recurring mistakes into 3 mini-variants—celebrate as soon as 2 in a row land!', pose: 'grading' },
  { zh: '【今日好运签】今天的讲解会出奇顺畅，学生眼睛一亮说“原来这么简单”的概率 +99%！', en: '[Daily Luck] Today’s explanations will click effortlessly—99% chance of an "Oh, that’s so easy!" moment!', pose: 'celebrate' },
  { zh: '【课间护嗓签】讲完一节记得喝两口温水、松一松肩膀，声音状态好，讲课更有感染力！', en: '[Self-Care] Take two sips of warm water and drop your shoulders between lessons—your voice will thank you!', pose: 'remind' },
  { zh: '【注意力召回签】发现学生走神时，把题目主角名字悄悄换成他喜欢的动漫/球星，立刻笑醒！', en: '[Focus Spark] Spot wandering eyes? Swap a word-problem character for their favorite game or athlete!', pose: 'thinking' },
  { zh: '【复盘宝藏签】随手记下今天学生卡壳的那一句话，下个月回头看，会是超棒的成长证据！', en: '[Note Gem] Jot down one phrase where your student hesitated today—next month it becomes proof of growth!', pose: 'archive' },
  { zh: '【财运亨通签】用心备的每一份讲义都在替你积攒口碑，好家长会源源不断来敲门！', en: '[Prosperity] Every thoughtful lesson builds word-of-mouth—great referrals are on the way!', pose: 'money' },
  { zh: '【灵感大吉签】卡壳的题换个生活小例子打比方，思路瞬间豁然开朗！', en: '[Eureka Slip] Reframe a sticky concept with a tiny everyday analogy—watch the lightbulb turn on!', pose: 'thunder_thinking' }
]

export function drawTutorFortune(role: ActiveBuddyMode, locale: AppLocale, seed?: number): BuddyLine {
  const slip = pick(FORTUNE_SLIPS, seed)
  const isEn = locale === 'en'
  const prefix = role === 'piggy' ? (isEn ? 'Piggy drew: ' : '小猪帮你摇到：') : (isEn ? 'Turtle drew: ' : '小龟为你抽到：')
  return {
    primary: `${prefix}${isEn ? slip.en : slip.zh}`,
    poseHint: slip.pose,
    choices: [
      { label: isEn ? 'Draw Another' : '再抽一签', action: 'draw_fortune', accent: true },
      { label: isEn ? 'Nice!' : '收下好运', action: 'dismiss' }
    ]
  }
}

export function getSignatureMoveLine(role: ActiveBuddyMode, locale: AppLocale): BuddyLine {
  const isEn = locale === 'en'
  if (role === 'turtle') {
    return {
      primary: isEn
        ? 'Tucking safely into my cozy shell for a moment... tap me to peek back out!'
        : '咻——缩进圆滚滚的龟壳里躲会儿清静…轻戳我就探出头哦！',
      poseHint: 'sleep',
      choices: [{ label: isEn ? '4-4-4 Breathe Together' : '一起做呼吸放松', action: 'start_breathe', accent: true }]
    }
  }
  return {
    primary: isEn
      ? 'Ta-da!! 360° Piggy Somersault!! 10/10 landing!'
      : '哒哒——小猪 360° 空中翻跟头！！完美落地满分！',
    poseHint: 'celebrate',
    choices: [{ label: isEn ? 'Toss a Treat!' : '奖励一颗零食', action: 'toss_treat', accent: true }]
  }
}

export function getDanceLine(role: ActiveBuddyMode, locale: AppLocale): BuddyLine {
  const isEn = locale === 'en'
  return {
    primary:
      role === 'piggy'
        ? isEn ? 'Wiggle left, bounce right! Teacher pep-dance in progress♪' : '左扭扭右蹦蹦♪ 小猪专属打气舞上线，坏心情退散！'
        : isEn ? 'Slow groovy turtle sway♪ Relax your shoulders with me!' : '慢悠悠摇摆舞步♪ 老师也跟着晃晃肩膀松松筋骨吧！',
    poseHint: 'cheer'
  }
}

export function getSuperJumpLine(role: ActiveBuddyMode, locale: AppLocale): BuddyLine {
  const isEn = locale === 'en'
  return {
    primary:
      role === 'piggy'
        ? isEn ? 'BOING!! Super Spring Piggy liftoff!!' : '嗖——超级弹簧小猪起飞啦！！'
        : isEn ? 'Charged turtle leap!! Steady takeoff, soft landing!' : '蓄力大跳！！小龟也是隐藏的跳高选手哦！',
    poseHint: 'celebrate'
  }
}

export function getTimeGreeting(role: ActiveBuddyMode, locale: AppLocale, hour = new Date().getHours()): BuddyLine {
  const isEn = locale === 'en'
  const bucket = hour < 6 ? 'late' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : hour < 23 ? 'evening' : 'late'
  if (bucket === 'late') {
    return {
      primary:
        role === 'piggy'
          ? isEn ? 'Whoa, midnight owl! How much prep is left tonight?' : '哇都这么晚啦，夜猫子老师今晚还剩多少呀？'
          : isEn ? 'It is getting late—wrap up soon or one last 15m sprint?' : '夜深啦，备完这一小节就歇息，还是再来 15 分钟收尾？',
      poseHint: 'sleep',
      choices: [
        { label: isEn ? '15m Sprint' : '再冲 15 分钟', action: 'start_pomo_15', accent: true },
        { label: isEn ? 'Wrapping up' : '马上收工', action: 'dismiss' }
      ]
    }
  }
  const turtleMap = {
    morning: isEn ? 'Good morning—fresh tea and a calm start.' : '早安呀，喝口温水，慢慢开启今天的教学吧。',
    afternoon: isEn ? 'Good afternoon. Keep a steady pace between lessons.' : '下午好，课间记得伸个懒腰，别一口气绷太紧。',
    evening: isEn ? 'Good evening. Wrapping up notes calmly?' : '晚上好，正在整理课后反馈吗？我陪你慢慢收尾。'
  }
  const piggyMap = {
    morning: isEn ? 'Morning!! Ready to make today awesome?' : '早安鸭！今天也要元气满满把课上得超精彩！',
    afternoon: isEn ? 'Afternoon boost! Toss me a treat if you need a break!' : '下午好呀！累了就抛颗小零食跟我玩一会儿！',
    evening: isEn ? 'Evening! You worked super hard today!' : '晚上好！今天也超棒的，辛苦啦大老师！'
  }
  return { primary: role === 'piggy' ? piggyMap[bucket] : turtleMap[bucket], poseHint: 'standing' }
}

export function getPetReaction(
  role: ActiveBuddyMode,
  combo: number,
  locale: AppLocale,
  zone: 'head' | 'body' = 'head'
): { line: BuddyLine; expression: BuddyEventType; particle: 'heart' | 'sparkle' | 'dizzy' | 'star' } {
  const isEn = locale === 'en'
  if (combo >= 5) {
    return {
      line: {
        primary:
          role === 'piggy'
            ? isEn ? 'Ack, dizzy piggy! Toss me a treat to recover!' : '哎呀戳晕啦！抛颗小零食给我才能恢复！'
            : isEn ? 'Whoa—tucking into my cozy shell to recover!' : '哎呀戳太快啦，小龟先害羞缩进壳里缓三秒！',
        poseHint: 'thunder_thinking',
        choices: [{ label: isEn ? 'Toss Treat' : '抛颗零食补偿', action: 'toss_treat', accent: true }]
      },
      expression: 'thunder_thinking',
      particle: 'dizzy'
    }
  }

  if (combo >= 3) {
    return {
      line: {
        primary:
          role === 'piggy'
            ? isEn ? 'Haha that tickles! Doing a happy flip for you!' : '哈哈好痒！给你表演一个开心翻跟头！'
            : isEn ? 'You seem in a playful mood today—nice!' : '看来今天心情不错呀，我也跟着蹦跶起来了。',
        poseHint: 'celebrate'
      },
      expression: 'celebrate',
      particle: 'star'
    }
  }

  const headLines = {
    turtle: isEn
      ? ['Mmm, gentle head pats are the best.', 'Warm hand—instant calm restored.', 'Pat received! Hold me long to try a super jump!']
      : ['嗯～摸摸头好舒服，瞬间踏实了。', '收到顺毛！继续稳稳陪你备课。', '长按我可以蓄力大跳哦，试试看？'],
    piggy: isEn
      ? ['Hehe~ love head pats! Instant +100 morale!', 'Yay! Happiness bar is full!', 'Try holding me down for a springy super jump!']
      : ['嘿嘿～最喜欢被摸头啦，幸福值拉满！', '蹭蹭老师手心！好运分你一半！', '长按我可以蓄力弹簧起飞哦！']
  }
  const bodyLines = {
    turtle: isEn
      ? ['Hey, that’s my shell—very sturdy!', 'Poke received. Want to draw a teaching fortune?']
      : ['咚咚，龟壳很结实哦，要不要抽张教学幸运签？', '戳到我啦～要缩壳玩还是做 4-4-4 呼吸引导？'],
    piggy: isEn
      ? ['Boop! Soft and bouncy, right?', 'Hehe, poking my tummy brings good grades!']
      : ['啵唧！软乎乎的吧，捏一下解压！', '戳戳肚皮，今天讲题一遍就通！']
  }

  const pool = zone === 'head' ? headLines : bodyLines
  return {
    line: { primary: pick(pool[role]), poseHint: zone === 'head' ? 'cheer' : 'standing' },
    expression: zone === 'head' ? 'cheer' : 'standing',
    particle: zone === 'head' ? 'heart' : 'sparkle'
  }
}

export function getTossBounceLine(role: ActiveBuddyMode, hard: boolean, locale: AppLocale): BuddyLine {
  const isEn = locale === 'en'
  if (hard) {
    return {
      primary:
        role === 'piggy'
          ? isEn ? 'Wheeee—boing!! What a flight!' : '哇呼——咚！起飞着陆超刺激！'
          : isEn ? 'Whoa—good thing my shell is shock-absorbing!' : '哎呀——幸好龟壳自带减震，稳稳落地！',
      poseHint: 'celebrate'
    }
  }
  return {
    primary:
      role === 'piggy'
        ? isEn ? 'Hop! Nice spot over here!' : '蹦！换到这边风景真不错！'
        : isEn ? 'Settled neatly in the new corner.' : '稳稳落脚，新位置也很舒服。',
    poseHint: 'standing'
  }
}

export function getSnackReaction(role: ActiveBuddyMode, locale: AppLocale, combo = 1): BuddyLine {
  const isEn = locale === 'en'
  if (combo >= 3) {
    return {
      primary:
        role === 'piggy'
          ? isEn ? `${combo}x Catch Streak!! Unstoppable Snack Piggy!!` : `${combo} 连击神接球！！小猪接零食战神模式！！`
          : isEn ? `${combo}x Catch Streak! Quietly proud of these reflexes!` : `${combo} 连击稳稳接住！小龟反应力隐藏王者！`,
      poseHint: 'celebrate',
      choices: [{ label: isEn ? 'Keep Streak!' : '再来一颗续连击！', action: 'toss_treat', accent: true }]
    }
  }
  if (combo === 2) {
    return {
      primary:
        role === 'piggy'
          ? isEn ? '2x Combo Catch! Keep ’em coming!' : '2 连击接住！趁热再来一颗！'
          : isEn ? '2x Combo! Caught cleanly again!' : '2 连击！又稳稳接住啦！',
      poseHint: 'cheer'
    }
  }
  const p = isEn
    ? ['Nom nom! Caught it mid-bounce! Energy 1000%!', 'Yum!! Best snack ever—thank you!!']
    : ['啊呜！一口叼住小饼干！干劲瞬间爆棚！', '嚼嚼嚼～超甜超香，老师最好啦！']
  const t = isEn
    ? ['Caught it! Crisp & sweet—thank you so much.', 'Slowly savoring this treat. Ready to focus!']
    : ['稳稳接住！咔嚓咔嚓真香，谢谢投喂。', '细嚼慢咽，精神又满满当当啦！']
  return { primary: pick(role === 'piggy' ? p : t), poseHint: 'celebrate' }
}

export function getWakeFromNapLine(role: ActiveBuddyMode, locale: AppLocale): BuddyLine {
  const isEn = locale === 'en'
  return {
    primary:
      role === 'piggy'
        ? isEn ? 'Whoa—I’m up! Ready to roll!' : '唔呀～满血醒来，继续开工！'
        : isEn ? 'Yawn... awake and listening.' : '呼…揉揉眼睛，醒过来陪你啦。',
    poseHint: 'standing'
  }
}

export function getViewComment(role: ActiveBuddyMode, view: NavViewId, locale: AppLocale): BuddyLine | null {
  const isEn = locale === 'en'
  if (view === 'editor' || view === 'mistakes') {
    return {
      primary:
        role === 'piggy'
          ? isEn ? 'Prep studio open! Start a 25-min focus round together?' : '进入备课/错题战场！要不要开个 25 分钟番茄钟一起冲？'
          : isEn ? 'Quiet focus mode. Want a calm 25-min timer beside you?' : '备课节奏已就绪，需要我帮你开个 25 分钟安静番茄钟吗？',
      poseHint: 'paper_gen',
      choices: [
        { label: isEn ? 'Start 25m' : '开 25 分钟', action: 'start_pomo_25', accent: true },
        { label: isEn ? 'Draw Fortune' : '抽个备课灵感签', action: 'draw_fortune' }
      ]
    }
  }
  const comments: Partial<Record<NavViewId, { turtle: string; piggy: string; pose: BuddyEventType }>> = {
    schedule: {
      turtle: isEn ? 'Checking the schedule—leave breathing room between classes.' : '看排课表啦，课与课之间记得留点喘气时间。',
      piggy: isEn ? 'Schedule check! Every slot is a tiny adventure!' : '来看看课表！每一节课都要漂漂亮亮拿下！',
      pose: 'commute'
    },
    resume: {
      turtle: isEn ? 'Polishing your teaching story—highlight real student growth.' : '打磨简历时，把真实提分案例放前头最有分量。',
      piggy: isEn ? 'Show off those awesome teaching wins!' : '把你的高光战绩统统晒出来，超亮眼！',
      pose: 'resume'
    }
  }
  const hit = comments[view]
  if (!hit) return null
  return { primary: hit[role], poseHint: hit.pose }
}

export function getPrivacyLine(role: ActiveBuddyMode, hidden: boolean, locale: AppLocale): BuddyLine {
  const isEn = locale === 'en'
  if (hidden) {
    return {
      primary:
        role === 'piggy'
          ? isEn ? 'Shhh—covering my eyes! Your numbers are top secret!' : '嘘——捂住眼睛啦，金额藏得严严实实！'
          : isEn ? 'Privacy shield on. Ledger figures safely tucked away.' : '隐私遮罩已开启，账目数字放心交给我挡着。',
      poseHint: 'remind'
    }
  }
  return {
    primary:
      role === 'piggy'
        ? isEn ? 'Peekaboo! Ledger numbers are back in view!' : '探头！账目数字又回来啦！'
        : isEn ? 'Numbers visible again—all neat and clear.' : '数字已恢复显示，清清楚楚。',
    poseHint: 'money'
  }
}

export function getBreakReminderLine(role: ActiveBuddyMode, locale: AppLocale): BuddyLine {
  const isEn = locale === 'en'
  return {
    primary:
      role === 'piggy'
        ? isEn ? '45 mins of focus! Sip water or do a 4-4-4 breathing break with me!' : '专注满 45 分钟啦！喝口水，或者跟我一起做 3 轮呼吸放松吧！'
        : isEn ? 'Your eyes worked hard—sip water or try a calm breathing break together.' : '用眼 45 分钟啦，望望远处，或者跟我一起做 4-4-4 呼吸引导放松一下？',
    poseHint: 'remind',
    choices: [
      { label: isEn ? '4-4-4 Breathe' : '一起呼吸放松', action: 'start_breathe', accent: true },
      { label: isEn ? 'Stretched! +5XP' : '已喝水 +5XP', action: 'drink_water' }
    ]
  }
}

export function getIdleChatterLine(
  role: ActiveBuddyMode,
  locale: AppLocale,
  context: { studentName?: string; pendingReminders: number; todayLessons: number }
): { line: BuddyLine; expression: BuddyEventType } {
  const isEn = locale === 'en'
  if (context.pendingReminders > 0 && context.studentName && Math.random() < 0.38) {
    return {
      line: {
        primary:
          role === 'piggy'
            ? isEn ? `${context.studentName} still has ${context.pendingReminders} reminder(s)!` : `${context.studentName} 还有 ${context.pendingReminders} 条小提醒没划掉呢！`
            : isEn ? `Gentle note: ${context.pendingReminders} open reminder(s) for ${context.studentName}.` : `轻声提醒：${context.studentName} 还有 ${context.pendingReminders} 项待办提醒哦。`,
        poseHint: 'remind'
      },
      expression: 'remind'
    }
  }
  if (context.todayLessons > 0 && Math.random() < 0.3) {
    return {
      line: {
        primary:
          role === 'piggy'
            ? isEn ? `${context.todayLessons} lesson(s) today—let’s crush it!` : `今天排了 ${context.todayLessons} 节课，老师一定稳稳拿下！`
            : isEn ? `${context.todayLessons} session(s) today. Have your handouts ready and breathe easy.` : `今天有 ${context.todayLessons} 节安排，提前备好讲义就能从容上课。`,
        poseHint: 'commute'
      },
      expression: 'standing'
    }
  }
  if (Math.random() < 0.45) {
    return {
      line: {
        primary:
          role === 'piggy'
            ? isEn ? 'Bored for a sec! Wanna play fetch, see a flip, or draw a lucky slip?' : '活动爪子时间～想抛零食连击、看我翻跟头，还是抽张幸运签？'
            : isEn ? 'Take a 10-second breather? Draw a teaching fortune or breathe together!' : '备课间隙想换换脑子吗？抽张教学幸运签或做个呼吸放松吧！',
        poseHint: 'cheer',
        choices: [
          { label: isEn ? 'Draw Fortune' : '抽教学幸运签', action: 'draw_fortune', accent: true },
          { label: role === 'piggy' ? (isEn ? '360° Flip!' : '看360°翻滚') : (isEn ? 'Toss Treat' : '抛颗零食'), action: role === 'piggy' ? 'do_signature' : 'toss_treat' }
        ]
      },
      expression: 'standing'
    }
  }
  const idlePool = ROLE_EVENT_BANKS[role].idle[isEn ? 'en' : 'zh']
  return {
    line: { primary: pick(idlePool), poseHint: 'standing' },
    expression: 'standing'
  }
}

export function deriveBuddyMood(
  activity: BuddyActivityState,
  pomodoroRunning: boolean,
  displayState: BuddyEventType,
  locale: AppLocale
): BuddyMoodInfo {
  const isEn = locale === 'en'
  if (pomodoroRunning) return { label: isEn ? 'Deep Focus' : '陪你专注备课', expression: 'grading' }
  if (activity !== 'idle') {
    return {
      label: isEn ? ACTIVITY_STATE_LABELS[activity].en : ACTIVITY_STATE_LABELS[activity].zh,
      expression: activity === 'sleep' || activity === 'dozing' ? 'sleep' : displayState
    }
  }
  if (displayState === 'celebrate' || displayState === 'money') {
    return { label: isEn ? 'Overjoyed' : '替你开心', expression: displayState }
  }
  if (displayState === 'thunder_thinking' || displayState === 'thinking') {
    return { label: isEn ? 'Brainstorming' : '头脑风暴中', expression: displayState }
  }
  const hour = new Date().getHours()
  if (hour >= 23 || hour < 6) return { label: isEn ? 'Night Watch' : '深夜轻陪伴', expression: 'remind' }
  return { label: isEn ? 'Cheerful & Ready' : '元气待命', expression: 'cheer' }
}

export function buildLocalBuddyReply(
  prompt: string,
  role: ActiveBuddyMode,
  locale: AppLocale,
  studentName?: string
): BuddyChatResult {
  const text = prompt.trim().toLowerCase()
  const isEn = locale === 'en'
  const who = studentName || (isEn ? 'your student' : '学生')

  const respond = (
    turtleZh: string,
    piggyZh: string,
    turtleEn: string,
    piggyEn: string,
    expression: BuddyEventType
  ): BuddyChatResult => ({
    reply: role === 'piggy' ? (isEn ? piggyEn : piggyZh) : (isEn ? turtleEn : turtleZh),
    expression,
    source: 'local'
  })

  if (/(累|疲惫|困|不想动|烦|压力|tired|exhaust|stress|burnout)/.test(text)) {
    return respond(
      '辛苦啦，点我做一个 4-4-4 呼吸引导松松气，剩下的我们拆成最小一步慢慢做。',
      '抱抱大老师！你已经超厉害了，先歇五分钟喝口甜的再继续！',
      'You have done plenty today. Let’s do a quick 4-4-4 breathing break together first.',
      'Big hug! You are doing amazing—take a 5-minute break and grab a warm drink first!',
      'cheer'
    )
  }
  if (/(家长|沟通|反馈|话术|parent|message|feedback)/.test(text)) {
    return respond(
      `给${who}家长反馈时，可以先肯定 1 个具体进步，再点出 1 个下周小目标，家长最容易安心。`,
      `夸夸 + 干货最管用！先夸${who}今天最亮眼的一处，再附一句回家小练习，沟通超顺！`,
      `For ${who}’s parent: lead with one concrete win, then share one clear focus for next week.`,
      `Start with a genuine win for ${who}, then add one tiny home tip—parents love that clarity!`,
      'thinking'
    )
  }
  if (/(备课|讲义|题|教案|课|lesson|prep|exam|quiz)/.test(text)) {
    return respond(
      `给${who}备课可以从上次错题里挑 2 道变式热身，再用核心例题推进，节奏最稳。`,
      `开个 25 分钟番茄钟，先定${who}本节 3 个核心考点，剩下的我陪你一起攻克！`,
      `Warm up ${who} with 2 variations of past mistakes, then build into one anchor example.`,
      `Start a 25-min focus timer and lock in 3 key takeaways for ${who}—I’ll cheer you on!`,
      'paper_gen'
    )
  }
  if (/(钱|课费|收入|账|money|fee|income|ledger)/.test(text)) {
    return respond(
      '每一笔课时费都是实打实的用心付出，定期核对账本最安心。',
      '小金库稳步增长中！记得给自己留一份快乐预算呀！',
      'Every fee logged reflects real dedication—keeping the ledger neat brings peace of mind.',
      'Piggy bank growing strong! Don’t forget a tiny treat budget for yourself!',
      'money'
    )
  }
  if (/(夸|鼓励|加油|cheer|praise|motivate|luck)/.test(text)) {
    return respond(
      '你认真对待每一次备课和复盘，本身就是特别了不起的老师。',
      '超棒的老师认证！耐心又有方法，学生遇到你简直太幸运啦！',
      'The care you put into every lesson makes you a truly remarkable tutor.',
      'Certified superstar tutor! Your students are lucky to have someone so dedicated!',
      'celebrate'
    )
  }

  return respond(
    `收到啦！我一直在桌角陪着你${studentName ? `和${studentName}的学习计划` : ''}；想聊更深也可以在「API 设置」连上大模型哦。`,
    `收到收到！举双手赞成！${studentName ? `一起把${studentName}的课上得漂漂亮亮！` : '今天也一起闪闪发光！'}（配好 API 后我还能跟你自由深聊哦）`,
    `Heard you loud and clear! Right here by your desk—connect an API profile in Settings anytime for deeper AI chats.`,
    `Gotcha! 100% in your corner! (Hook up an API key in Settings whenever you want full AI banter too!)`,
    'standing'
  )
}
