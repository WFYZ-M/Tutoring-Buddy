export type BuddySoundKind = 'pet' | 'poke' | 'celebrate' | 'coin' | 'chime' | 'pop' | 'snack' | 'boing' | 'rattle'

let sharedCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    if (!sharedCtx) sharedCtx = new Ctor()
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {})
    }
    return sharedCtx
  } catch {
    return null
  }
}

function playTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  delaySec = 0,
  type: OscillatorType = 'sine',
  peakGain = 0.05
): void {
  const now = ctx.currentTime + delaySec
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freqStart, now)
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec)
  }
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.018, durationSec * 0.3))
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + durationSec + 0.02)
}

/** Play an ultra-soft synthesized UI sound; always safe & non-throwing. */
export function playBuddySound(kind: BuddySoundKind, enabled: boolean): void {
  if (!enabled) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    switch (kind) {
      case 'pet':
        playTone(ctx, 520, 740, 0.11, 0, 'sine', 0.045)
        playTone(ctx, 680, 880, 0.1, 0.06, 'triangle', 0.035)
        break
      case 'poke':
        playTone(ctx, 360, 560, 0.09, 0, 'triangle', 0.048)
        break
      case 'boing':
        playTone(ctx, 260, 780, 0.18, 0, 'sine', 0.05)
        playTone(ctx, 620, 880, 0.1, 0.12, 'triangle', 0.03)
        break
      case 'rattle':
        playTone(ctx, 620, 480, 0.05, 0, 'triangle', 0.038)
        playTone(ctx, 740, 560, 0.05, 0.07, 'triangle', 0.038)
        playTone(ctx, 880, 1040, 0.14, 0.15, 'sine', 0.045)
        break
      case 'snack':
        playTone(ctx, 440, 620, 0.08, 0, 'sine', 0.045)
        playTone(ctx, 560, 780, 0.08, 0.08, 'sine', 0.045)
        playTone(ctx, 740, 960, 0.12, 0.16, 'triangle', 0.04)
        break
      case 'coin':
        playTone(ctx, 988, 988, 0.08, 0, 'sine', 0.045)
        playTone(ctx, 1318, 1318, 0.18, 0.07, 'sine', 0.045)
        break
      case 'celebrate':
        playTone(ctx, 523, 523, 0.09, 0, 'triangle', 0.045)
        playTone(ctx, 659, 659, 0.09, 0.075, 'triangle', 0.045)
        playTone(ctx, 784, 784, 0.11, 0.15, 'triangle', 0.045)
        playTone(ctx, 1046, 1046, 0.2, 0.23, 'sine', 0.05)
        break
      case 'chime':
        playTone(ctx, 660, 660, 0.16, 0, 'sine', 0.04)
        playTone(ctx, 880, 880, 0.22, 0.12, 'sine', 0.035)
        break
      case 'pop':
      default:
        playTone(ctx, 420, 640, 0.07, 0, 'sine', 0.04)
        break
    }
  } catch {
    /* ignore audio policy restrictions */
  }
}
