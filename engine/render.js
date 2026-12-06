import { artwork, drawCaption } from './art.js'
import { drawCat } from './hajimi-cat.js'
import { drawPlanet } from './hajimi-planet.js'
import { at, fmt, timingFor, worlds } from './physics.js'
import { cardData, rankedReveal } from './cards.js'

const cream = '#fff8db', mint = '#88f6df', blue = '#a7caff', ink = '#142047'
const bound = (n, min, max) => Math.max(min, Math.min(max, n))
const motion = ['baseline', 'trial', 'contrast']
const isTrial = scene => motion.includes(scene.type)

function view(project, scene) {
  const pair = worlds(project.params)
  const main = scene.type === 'baseline' ? pair.baseline : pair.trial
  const visible = scene.type === 'contrast' ? [pair.baseline, pair.trial] : [main]
  const distance = Math.max(2.45, main.wallX + main.wallWidth, ...visible.map(w => w.stopTime * w.vx))
  const height = Math.max(main.wallHeight, ...visible.map(w => at(w, w.vx * Math.min(w.stopTime, w.flight / 2))))
  const scale = Math.min(213, 970 / distance, 303 / height)
  const origin = bound(130 + (project.startOffset || 0), 70, 1205 - distance * scale)
  return { main, visible, scale, origin }
}

export function drag(project, scene, id, dx, dy) {
  const o = scene.objects[id]
  if (!o || !Number.isFinite(dx) || !Number.isFinite(dy)) return
  if (project.modelId !== 'formula' && isTrial(scene) && (id === 'wall' || id === 'cat')) {
    const { scale, origin } = view(project, scene)
    const p = project.params
    if (id === 'wall') {
      p.wallX = bound(p.wallX + dx / scale, 0.2, 5)
      p.wallHeight = bound(p.wallHeight - dy / scale, 0.1, 3)
    } else {
      const newX = bound(p.wallX - Math.max(70 - origin, dx) / scale, 0.2, 5)
      project.startOffset = origin - 130 + (p.wallX - newX) * scale
      p.wallX = newX
    }
    return
  }
  o.x += dx
  o.y += dy
}

function hue(color) {
  const [r, g, b] = color.match(/[0-9a-f]{2}/gi).map(n => parseInt(n, 16))
  const max = Math.max(r, g, b), diff = max - Math.min(r, g, b)
  if (!diff) return 0
  return 60 * (max === r ? (g - b) / diff : max === g ? 2 + (b - r) / diff : 4 + (r - g) / diff)
}

export function drawScene(c, project, scene, time, subtitle) {
  const art = artwork(c)
  const { sky, ground, box, label, oval, star, line } = art
  const { type, objects, duration, effect } = scene
  const t = bound(time, 0, duration)
  const ratio = t / duration
  const phase = effect === 'none' ? 0 : t
  const pulse = effect === 'pulse' ? 1 + 0.045 * Math.sin(t * 5) : 1
  const pair = worlds(project.params)
  const w = pair.trial
  const hits = []
  const add = (id, label, x, y, w, h) => hits.push({ id, label, x, y, w, h })
  const accent = objects.trajectory.color
  function title(x, y, size, max = 900) {
    const o = objects.title
    x += o.x
    y += o.y
    const font = size * o.scale
    label(scene.title, x, y, font, o.color, 'left', max)
    add('title', 'Title', x, y - font * 0.57, Math.min(max, c.measureText(scene.title).width), font * 1.14)
  }
  function planet(x, y, radius) {
    const o = objects.planet
    x += o.x
    y += o.y + 6 * Math.sin(phase * 1.4)
    const r = radius * o.scale * pulse
    drawPlanet(c, x, y, r, hue(o.color), 'stripe', true, true, phase)
    add('planet', 'Planet', x - 1.6 * r, y - 1.26 * r, 3.2 * r, 2.3 * r)
  }
  function cat(x, y, size, pose) {
    const o = objects.cat
    if (!isTrial(scene)) { x += o.x; y += o.y }
    size *= o.scale
    drawCat(c, x, y, size, pose, phase, o.color)
    add('cat', isTrial(scene) ? 'Hajimi · drag to change the starting point' : 'Hajimi', x - size * 0.51, y - size, size * 1.02, size)
  }
  function wall(x, width, height) {
    const o = objects.wall
    if (!isTrial(scene)) { x += o.x; width *= o.scale; height *= o.scale }
    const bottom = 565 + (isTrial(scene) ? 0 : o.y)
    box(x - 3, bottom - height - 3, width + 6, height + 6, 4, ink)
    const rows = bound(Math.round(height / 25), 1, 10)
    const bh = height / rows
    for (let i = 0; i < rows; i++) {
      const y = bottom - height + i * bh
      box(x, y, width, Math.max(1, bh - 1), 1, o.color)
      if (i % 2) box(x, y, width, bh, 1, '#8c241a33')
      box(x, y, width, Math.min(4, bh * 0.21), 1, '#fff8db80')
      box(x + width * 0.76, y, width * 0.24, bh, 1, '#74323e55')
      if (i % 2 === 0) line(x + width * 0.42, y, x + width * 0.42, y + bh, ink, 1.5)
    }
    add('wall', 'Wall', x - 6, bottom - height - 5, width + 12, height + 10)
  }
  function demo() {
    const motionTiming = timingFor(scene)
    const { main, visible, scale, origin } = view(project, scene)
    const wx = origin + scale * main.wallX, wh = main.wallHeight * scale
    const progress = effect === 'none' ? 1 : bound((ratio - motionTiming.start) / motionTiming.span, 0, 1)
    const elapsed = progress * Math.max(...visible.map(model => model.stopTime))
    ground(phase)
    title(60, 68, 51, 740)
    if (type === 'contrast') {
      label('Earth', 63, 132, 27, blue)
      label('Test planet', 167, 132, 27, accent)
    } else label(fmt(main.gravityRatio) + ' g   ·   ' + fmt(main.gravity) + ' m/s²', 63, 132, 27, mint)
    if (type !== 'contrast') planet(1111, 113, 67)
    const track = (model, end, color, dashed) => {
      c.save()
      c.lineCap = 'round'
      c.strokeStyle = color
      c.lineWidth = (dashed ? 3 : 6) * objects.trajectory.scale * pulse
      if (dashed) c.setLineDash([7, 13])
      c.beginPath()
      for (let i = 0; i <= 100; i++) {
        const x = model.vx * end * i / 100
        c.lineTo(origin + x * scale, 565 - at(model, x) * scale)
      }
      c.stroke()
      c.restore()
    }
    for (const model of visible) {
      track(model, model.stopTime, '#ffffff5c', true)
      track(model, Math.min(model.stopTime, elapsed), model === main ? accent : blue, false)
    }
    const top = 565 - scale * at(main, main.vx * Math.min(main.flight / 2, main.stopTime))
    add('trajectory', 'Trajectory', origin, top - 12, main.stopTime * main.vx * scale, 577 - top)
    wall(wx, main.wallWidth * scale, wh)
    const align = wx > 1010 ? 'right' : 'left'
    label(fmt(main.wallHeight) + ' m', align === 'right' ? wx - 12 : wx + main.wallWidth * scale + 12, 565 - wh + 13, 22, cream, align)
    if (type === 'contrast') {
      const base = visible[0], x = base.vx * Math.min(base.stopTime, elapsed)
      oval(origin + x * scale, 565 - at(base, x) * scale, 10, 10, blue)
    }
    const sec = Math.min(elapsed, main.stopTime), x = sec * main.vx
    const px = origin + x * scale, py = 565 - Math.max(0, at(main, x)) * scale
    const done = elapsed >= main.stopTime
    const size = bound(scale * 0.65, 44, 120)
    oval(px, 569, size * 0.39, 7, '#32285c88')
    cat(px, py, size, !sec ? 'idle' : !done ? 'jump' : main.ok ? 'cheer' : main.hit ? 'bump' : 'land')
    oval(px, py, 5, 5, cream)
    if (done) {
      box(763, 50, 217, 63, 32, main.ok ? mint : accent)
      label(main.outcome, 872, 82, 27, ink, 'center', 196)
      if (main.hit) star(px + 14, py - 23, 16, accent)
    }
    label('Takeoff', origin, 602, 22, cream, 'center')
    label('Foot position  ·  ' + fmt(sec) + ' s', 1210, 602, 22, cream, 'right')
  }
  c.save()
  c.beginPath()
  c.rect(0, 0, 1280, 720)
  c.clip()
  sky(phase)
  if (isTrial(scene)) {
    demo()
  } else if (type === 'intro') {
    ground(phase)
    planet(962, 260, 172)
    label('WHAT IF   /   HAJIMI’S PLANET LAB', 74, 88, 27, mint)
    label(w.gravityRatio === 0.5 ? 'Half the gravity' : fmt(w.gravityRatio) + ' × Earth gravity', 69, 199, 91, accent, 'left', 650)
    title(67, 316, 98, 650)
    const o = objects.trajectory
    c.save()
    c.translate(o.x, o.y)
    c.setLineDash([9, 15])
    c.lineDashOffset = -phase * 23
    c.lineWidth = 5 * o.scale
    c.strokeStyle = accent
    c.beginPath()
    c.moveTo(302, 550)
    c.quadraticCurveTo(605, 235, 908, 550)
    c.stroke()
    c.restore()
    add('trajectory', 'Illustrated path', 302 + o.x, 380 + o.y, 606, 180)
    wall(580, 64, 115)
    cat(245, 566, 185, 'idle')
    star(720, 393, 15, mint)
    star(1154, 92, 13, cream)
  } else if (type === 'setup') {
    planet(316, 326, 162)
    title(634, 104, 54, 573)
    for (const [i, key, value] of [[0, 'Horizontal launch speed', w.vx], [1, 'Vertical launch speed', w.vy]]) {
      label(key, 645, 213 + i * 75, 30, blue, 'left', 373)
      label(fmt(value) + ' m/s', 1182, 213 + i * 75, 36, cream, 'right')
    }
    line(646, 350, 1184, 350, '#ffffff66', 2)
    label('Surface gravity', 645, 425, 33, mint)
    label(fmt(w.gravityRatio) + ' g', 1182, 417, 70, accent, 'right')
    label('Gravitational acceleration  ' + fmt(w.gravity) + ' m/s²', 645, 527, 30)
  } else if (type === 'compare') {
    title(64, 85, 56)
    const o = objects.trajectory
    c.save()
    c.translate(o.x, o.y)
    c.translate(640, 335)
    c.scale(o.scale, o.scale)
    c.translate(-640, -335)
    const card = cardData(pair, scene)
    card.source = project.sources?.[0]?.title ?? 'Constant-gravity projectile model'
    rankedReveal(art, card, t, duration, effect)
    c.restore()
    add('trajectory', 'DataMagic · Ranked reveal', 640 + o.x - 66 * o.scale, 335 + o.y - 206 * o.scale, 647 * o.scale, 412 * o.scale)
  } else if (type === 'explain') {
    title(61, 77, 56)
    const values = [['Peak without wall', w.height], ['At front edge', w.frontHeight], ['At far edge', w.backHeight]]
    const maximum = Math.max(w.height, w.wallHeight)
    const threshold = 554 - 310 * w.wallHeight / maximum
    box(54, 157, 1170, 445, 28, '#101939cc')
    for (const [i, [name, value]] of values.entries()) {
      const x = 247 + 313 * i
      const height = 310 * Math.max(0, value) / maximum
      const progress = effect === 'none' ? 1 : bound(ratio * 4 - i * 0.35, 0, 1)
      if (height > 0) box(x - 62, 554 - height * progress, 124, height * progress, 10, i === 0 ? blue : value > w.wallHeight ? mint : accent)
      label(value < 0 ? 'Landed' : fmt(value) + ' m', x, 520 - height * progress, 28, cream, 'center')
      label(name, x, 576, 24, cream, 'center')
    }
    c.save()
    c.setLineDash([8, 9])
    line(84, threshold, 1022, threshold, '#ff997d', 3)
    c.restore()
    label('Wall height ' + fmt(w.wallHeight) + ' m', 1197, threshold, 24, '#ffba99', 'right')
    label('Unobstructed trajectory', 1189, 190, 22, blue, 'right')
  } else {
    ground(phase)
    planet(929, 268, 166)
    title(67, 144, 79, 536)
    label('Gravity ' + fmt(w.gravityRatio) + ' g   ·   Wall height ' + fmt(w.wallHeight) + ' m', 71, 245, 34, mint)
    label(w.outcome, 69, 329, 55, accent)
    cat(279, 565, 180, w.ok ? 'cheer' : 'idle')
  }
  const cap = objects.caption
  const cy = 675 + cap.y, cx = 640 + cap.x
  box(0, 630 + cap.y, 1280, 90, 0, '#0e1536ed')
  drawCaption(c, subtitle, cx, cy, 33 * cap.scale, cap.color, ratio)
  add('caption', 'Captions', cx - 595, cy - 40, 1190, 80)
  c.restore()
  return hits
}
