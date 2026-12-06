export const defaults = {
  gravityRatio: 0.5, mass: 0.5, radius: 1,
  vx: 3, vy: 4, wallX: 1.25, wallWidth: 0.25, wallHeight: 1.04
}
export const fmt = (n, digits = 3) => String(Number(n.toFixed(digits)))
export const at = (world, x) => world.vy * x / world.vx - world.gravity * (x / world.vx) ** 2 / 2
export const motionTiming = { start: 0.12, span: 0.67 }
export function timingFor(scene) {
  const start = scene.launchAt ?? motionTiming.start
  return { start, span: Math.min(motionTiming.span, 0.94 - start) }
}

export function solve(params = {}) {
  const input = { ...defaults, ...params }
  for (const key of Object.keys(defaults)) {
    if (!Number.isFinite(input[key]) || input[key] <= 0) throw new RangeError(key + ' must be positive')
  }
  const { gravityRatio, vx, vy, wallX, wallWidth, wallHeight } = input
  const gravity = 9.81 * gravityRatio
  const flight = 2 * vy / gravity
  const range = flight * vx
  const height = vy ** 2 / (2 * gravity)
  const world = { ...input, gravity, flight, height, range }
  const backX = wallX + wallWidth
  const frontHeight = at(world, wallX)
  const backHeight = at(world, backX)
  // A concave parabola attains its minimum over the wall at an endpoint.
  const clearance = Math.min(frontHeight, backHeight) - wallHeight
  const eps = 1e-9
  const short = range < wallX - eps
  const ok = clearance > eps
  const front = !short && frontHeight <= wallHeight + eps
  const hit = !ok && !short
  const contact = short ? 'short' : ok ? 'clear' : front ? 'front' : 'top'
  const outcome = { short: 'Landed short', clear: 'Cleared the wall', front: 'Hit front edge', top: 'Landed on the wall' }[contact]
  const stopTime = front ? wallX / vx : hit
    ? (vy + Math.sqrt(Math.max(0, vy ** 2 - 2 * gravity * wallHeight))) / gravity
    : flight
  const event = (type, time, label) => ({
    type, time, label, x: vx * time, y: Math.max(0, at(world, vx * time))
  })
  const events = [event('launch', 0, 'Takeoff')]
  if (flight / 2 <= stopTime + eps) events.push(event('apex', flight / 2, 'Peak'))
  if (ok || contact === 'top') events.push(event('enter', wallX / vx, 'Passed front edge'))
  if (ok) events.push(event('clear', backX / vx, outcome))
  events.push(event(ok ? 'land' : contact, stopTime, ok ? 'Landing' : outcome))
  events.sort((a, b) => a.time - b.time)
  const criticalRatio = Math.min(...[wallX, backX].map(x =>
    2 * (vy * x / vx - wallHeight) / (9.81 * (x / vx) ** 2)))
  return { ...world, ok, hit, contact, outcome, frontHeight, backHeight,
    clearance, stopTime, criticalRatio, events, drop: Math.sqrt(4 / gravity) }
}

export function worlds(params) {
  return {
    baseline: solve({ ...params, gravityRatio: 1, mass: 1, radius: 1 }),
    trial: solve(params)
  }
}

export function differences({ baseline, trial }) {
  const types = new Set([...baseline.events, ...trial.events].map(event => event.type))
  return [...types].flatMap(type => {
    const before = baseline.events.find(event => event.type === type) ?? null
    const after = trial.events.find(event => event.type === type) ?? null
    if (JSON.stringify(before) === JSON.stringify(after)) return []
    return [{ type, before, after, label: (after ?? before).label,
      change: !before ? 'added' : !after ? 'removed' : 'changed',
      deltaTime: before && after ? after.time - before.time : null }]
  })
}
