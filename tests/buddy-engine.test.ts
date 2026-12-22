import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ALL_BUDDY_STATES,
  buildLocalBuddyReply,
  deriveBuddyMood,
  drawTutorFortune,
  getBondLevel,
  getBreakReminderLine,
  getCompanionTitle,
  getDanceLine,
  getEventBuddyLine,
  getPetReaction,
  getSignatureMoveLine,
  getSnackReaction,
  getSuperJumpLine,
  getTimeGreeting,
  getViewComment
} from '../src/renderer/components/common/buddy/buddyPersona'
import {
  stepSeekTarget,
  stepThrowPhysics,
  stepTreatBounce
} from '../src/renderer/components/common/buddy/buddyPhysics'

test('every buddy state resolves bilingual persona lines for turtle and piggy', () => {
  for (const locale of ['zh', 'en'] as const) {
    for (const role of ['turtle', 'piggy'] as const) {
      for (const state of ALL_BUDDY_STATES) {
        const line = getEventBuddyLine(role, state, locale, undefined, 0)
        assert.ok(line.primary.length > 0, `Missing primary line for ${role}/${state}/${locale}`)
        assert.equal(line.poseHint, state)
      }
    }
  }
})

test('turtle & piggy signature moves, fortune slips, dance, super-jump, and fetch combos work cleanly', () => {
  const turtleTuck = getSignatureMoveLine('turtle', 'zh')
  assert.ok(turtleTuck.choices?.some((c) => c.action === 'start_breathe'))

  const piggyFlip = getSignatureMoveLine('piggy', 'en')
  assert.ok(piggyFlip.primary.includes('360'))

  const fortune = drawTutorFortune('turtle', 'zh', 0)
  assert.ok(fortune.poseHint && fortune.choices?.some((c) => c.action === 'draw_fortune'))

  const streak = getSnackReaction('piggy', 'zh', 3)
  assert.ok(streak.primary.includes('3') && streak.choices?.some((c) => c.action === 'toss_treat'))

  assert.ok(getDanceLine('turtle', 'zh').primary.length > 0)
  assert.ok(getSuperJumpLine('piggy', 'en').primary.length > 0)
})

test('bond progression advances smoothly and clamps negative values', () => {
  const start = getBondLevel(-10, 'zh')
  assert.equal(start.level, 1)
  assert.equal(start.xp, 0)
  assert.equal(start.progress, 0)

  const mid = getBondLevel(55, 'en')
  assert.equal(mid.level, 2)
  assert.ok(mid.progress > 0 && mid.progress < 1)

  const top = getBondLevel(1200, 'zh')
  assert.equal(top.level, 7)
  assert.equal(top.progress, 1)
})

test('pet reactions escalate across combo tiers and offer treat recovery on 5+ dizzy combo', () => {
  const gentle = getPetReaction('turtle', 1, 'zh', 'head')
  assert.equal(gentle.particle, 'heart')

  const playful = getPetReaction('piggy', 3, 'en', 'body')
  assert.equal(playful.expression, 'celebrate')
  assert.equal(playful.particle, 'star')

  const dizzy = getPetReaction('piggy', 5, 'zh', 'head')
  assert.equal(dizzy.expression, 'thunder_thinking')
  assert.equal(dizzy.particle, 'dizzy')
  assert.ok(dizzy.line.choices?.some((c) => c.action === 'toss_treat'))
})

test('custom nicknames, interactive choice bubbles, moods, and offline replies stay in character', () => {
  assert.equal(getCompanionTitle('turtle', { turtle: '阿龟', piggy: '' }, 'zh'), '阿龟')
  assert.equal(getCompanionTitle('piggy', { turtle: '阿龟', piggy: '哼哼' }, 'zh'), '哼哼')

  const late = getTimeGreeting('turtle', 'zh', 23)
  assert.ok(late.choices && late.choices.length === 2)

  const editorPrompt = getViewComment('piggy', 'editor', 'zh')
  assert.ok(editorPrompt?.choices?.some((c) => c.action === 'start_pomo_25'))

  const breakPrompt = getBreakReminderLine('turtle', 'en')
  assert.ok(breakPrompt.choices?.some((c) => c.action === 'drink_water'))

  const focusMood = deriveBuddyMood('wandering', true, 'idle', 'en')
  assert.equal(focusMood.expression, 'grading')

  const zoomiesMood = deriveBuddyMood('zoomies', false, 'idle', 'zh')
  assert.equal(zoomiesMood.label, '开心撒欢')

  const tiredReply = buildLocalBuddyReply('今天备课好累啊', 'piggy', 'zh', '林同学')
  assert.equal(tiredReply.source, 'local')
  assert.equal(tiredReply.expression, 'cheer')
  assert.ok(tiredReply.reply.length > 0)
})

test('damped-spring throw physics bounces off walls and settles inside bounds', () => {
  const bounds = { minX: 100, maxX: 900, minY: 60, maxY: 700 }
  let body = { x: 880, y: 300, vx: 600, vy: -120, tilt: 0, facingLeft: false }
  let sawBounce = false
  let settled = false
  for (let i = 0; i < 400; i += 1) {
    const step = stepThrowPhysics(body, 0.016, bounds)
    body = step.body
    if (step.bounced) sawBounce = true
    if (step.settled) {
      settled = true
      break
    }
  }
  assert.ok(sawBounce, 'Fast fling toward right wall should bounce')
  assert.ok(settled, 'Flung pet should eventually settle cleanly')
  assert.ok(body.x >= bounds.minX && body.x <= bounds.maxX)
  assert.ok(body.y >= bounds.minY && body.y <= bounds.maxY)
})

test('seek target steers pet smoothly toward cursor/treat and respects stopRadius', () => {
  const bounds = { minX: 0, maxX: 1000, minY: 0, maxY: 700 }
  let body = { x: 200, y: 400, vx: 0, vy: 0, tilt: 0, facingLeft: false }
  let arrived = false
  for (let i = 0; i < 200; i += 1) {
    const res = stepSeekTarget(body, 600, 400, 0.016, bounds, { stopRadius: 70, maxSpeed: 300 })
    body = res.body
    if (res.arrived) {
      arrived = true
      break
    }
  }
  assert.ok(arrived, 'Pet should smoothly reach the stopRadius boundary')
  assert.ok(body.x <= 535, 'Pet stops respectfully outside stopRadius rather than covering cursor')
})

test('tossed treat bounces and settles on floorY', () => {
  const bounds = { minX: 0, maxX: 1000, minY: 0, maxY: 700 }
  let treat = { id: 1, x: 400, y: 300, vx: 180, vy: -220, floorY: 540, bounces: 0, settled: false }
  for (let i = 0; i < 200 && !treat.settled; i += 1) {
    treat = stepTreatBounce(treat, 0.016, bounds)
  }
  assert.equal(treat.settled, true)
  assert.equal(treat.y, 540)
  assert.ok(treat.bounces >= 1)
})
