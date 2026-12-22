export interface PhysicsBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export interface PetBodyState {
  x: number
  y: number
  vx: number
  vy: number
  tilt: number
  facingLeft: boolean
}

export interface ThrowStepResult {
  body: PetBodyState
  bounced: boolean
  bounceSpeed: number
  settled: boolean
}

export interface TreatToyState {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  floorY: number
  bounces: number
  settled: boolean
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max)
}

/**
 * Damped-spring inertia & elastic wall bounce for tossing the desktop pet.
 * Feels crisp and responsive like Obsidian Prism's damped-spring choreography.
 */
export function stepThrowPhysics(
  body: PetBodyState,
  dtSec: number,
  bounds: PhysicsBounds
): ThrowStepResult {
  const dt = Math.min(0.05, Math.max(0.001, dtSec))
  const drag = Math.exp(-3.1 * dt)
  const gravity = 420 // gentle desk-space gravity

  let vx = body.vx * drag
  let vy = body.vy * drag + gravity * dt
  let x = body.x + vx * dt
  let y = body.y + vy * dt
  let bounced = false
  let bounceSpeed = 0

  if (x <= bounds.minX) {
    x = bounds.minX
    bounceSpeed = Math.max(bounceSpeed, Math.abs(vx))
    vx = Math.abs(vx) * 0.56
    bounced = true
  } else if (x >= bounds.maxX) {
    x = bounds.maxX
    bounceSpeed = Math.max(bounceSpeed, Math.abs(vx))
    vx = -Math.abs(vx) * 0.56
    bounced = true
  }

  if (y <= bounds.minY) {
    y = bounds.minY
    bounceSpeed = Math.max(bounceSpeed, Math.abs(vy))
    vy = Math.abs(vy) * 0.48
    bounced = true
  } else if (y >= bounds.maxY) {
    y = bounds.maxY
    bounceSpeed = Math.max(bounceSpeed, Math.abs(vy))
    vy = -Math.abs(vy) * 0.42
    vx *= 0.78
    bounced = bounceSpeed > 110
  }

  const speed = Math.hypot(vx, vy)
  const nearFloor = Math.abs(y - bounds.maxY) < 2
  const settled = speed < 26 && (nearFloor || Math.abs(vy) < 18)
  if (settled) {
    vx = 0
    vy = 0
  }

  const tilt = settled ? 0 : clamp(vx * 0.022, -16, 16)
  const facingLeft = Math.abs(vx) > 20 ? vx < 0 : body.facingLeft

  return {
    body: { x, y, vx, vy, tilt, facingLeft },
    bounced,
    bounceSpeed,
    settled
  }
}

/**
 * Smooth critically-damped spring steering toward a target (cursor, snack, or wander waypoint).
 */
export function stepSeekTarget(
  body: PetBodyState,
  targetX: number,
  targetY: number,
  dtSec: number,
  bounds: PhysicsBounds,
  options?: { stopRadius?: number; maxSpeed?: number; stiffness?: number; damping?: number }
): { body: PetBodyState; arrived: boolean; distance: number } {
  const dt = Math.min(0.05, Math.max(0.001, dtSec))
  const stopRadius = options?.stopRadius ?? 8
  const maxSpeed = options?.maxSpeed ?? 260
  const stiffness = options?.stiffness ?? 16
  const damping = options?.damping ?? 7.2

  const dx = targetX - body.x
  const dy = targetY - body.y
  const distance = Math.hypot(dx, dy)

  if (distance <= stopRadius) {
    const slow = Math.exp(-10 * dt)
    const vx = body.vx * slow
    const vy = body.vy * slow
    const still = Math.hypot(vx, vy) < 8
    return {
      body: {
        x: clamp(body.x + (still ? 0 : vx * dt), bounds.minX, bounds.maxX),
        y: clamp(body.y + (still ? 0 : vy * dt), bounds.minY, bounds.maxY),
        vx: still ? 0 : vx,
        vy: still ? 0 : vy,
        tilt: still ? 0 : clamp(vx * 0.025, -10, 10),
        facingLeft: Math.abs(dx) > 6 ? dx < 0 : body.facingLeft
      },
      arrived: true,
      distance
    }
  }

  // Pull toward boundary of stopRadius so it stops smoothly beside the cursor
  const pullDist = distance - stopRadius
  const ux = dx / distance
  const uy = dy / distance
  const ax = ux * pullDist * stiffness - body.vx * damping
  const ay = uy * pullDist * stiffness - body.vy * damping

  let vx = body.vx + ax * dt
  let vy = body.vy + ay * dt
  const speed = Math.hypot(vx, vy)
  if (speed > maxSpeed) {
    vx = (vx / speed) * maxSpeed
    vy = (vy / speed) * maxSpeed
  }

  const x = clamp(body.x + vx * dt, bounds.minX, bounds.maxX)
  const y = clamp(body.y + vy * dt, bounds.minY, bounds.maxY)
  const tilt = clamp(vx * 0.032, -12, 12)
  const facingLeft = Math.abs(vx) > 12 ? vx < 0 : body.facingLeft

  return {
    body: { x, y, vx, vy, tilt, facingLeft },
    arrived: false,
    distance
  }
}

/**
 * Simple playful bouncing physics for a tossed snack/star treat on the workspace.
 */
export function stepTreatBounce(
  treat: TreatToyState,
  dtSec: number,
  bounds: PhysicsBounds
): TreatToyState {
  if (treat.settled) return treat
  const dt = Math.min(0.05, Math.max(0.001, dtSec))
  let vx = treat.vx * Math.exp(-2.2 * dt)
  let vy = treat.vy + 780 * dt
  let x = clamp(treat.x + vx * dt, bounds.minX, bounds.maxX)
  let y = treat.y + vy * dt
  let bounces = treat.bounces

  if (y >= treat.floorY) {
    y = treat.floorY
    if (Math.abs(vy) > 95 && bounces < 2) {
      vy = -Math.abs(vy) * 0.45
      vx *= 0.72
      bounces += 1
    } else {
      vy = 0
      vx = 0
      return { ...treat, x, y, vx, vy, bounces, settled: true }
    }
  }

  return { ...treat, x, y, vx, vy, bounces, settled: false }
}
