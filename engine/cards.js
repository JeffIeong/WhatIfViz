// Canvas adaptation of DataMagic cards/templates/ranked-reveal/RankedReveal.tsx,
// commit 3a66365. See DataMagic-LICENSE.txt and cards/recipes/RankedReveal.md.
import { activeRow, reveal, validateRows } from './sceneTiming.js'
import { fmt } from './physics.js'

export const recipe = 'RankedReveal'
const metrics = {
  height: ['Jump height', 'm'], range: ['Horizontal range', 'm'], flight: ['Time in the air', 's']
}
export function cardData(worlds, scene) {
  const metric = scene.metric ?? 'height'
  const [metricLabel, unit] = metrics[metric] ?? metrics.height
  const rows = Object.entries(worlds).map(([id, world]) => {
    const label = id === 'baseline' ? 'Earth' : 'Test planet'
    const value = world[metric]
    return { id, label, value, caption: label + ' · ' + fmt(value) + ' ' + unit,
      color: id === 'baseline' ? '#a7caff' : scene.objects.trajectory.color }
  })
  rows.sort((a, b) => a.value - b.value || a.id.localeCompare(b.id))
  rows.forEach((row, index) => { row.at = index * Math.max(0.8, scene.duration * 0.26) })
  return { title: scene.title, metricLabel, unit, rows, maximum: Math.max(...rows.map(row => row.value)),
    question: 'Same launch speed. What changes without a wall?', source: 'Constant-gravity projectile model · OpenStax §3.4',
    takeaway: 'Test planet / Earth = ' + fmt(1 / worlds.trial.gravityRatio) + '×' }
}

export function rankedReveal(art, props, seconds, duration, effect) {
  const { label, box, line } = art
  // A short preview can still be scrubbed. check() flags unusable timings.
  validateRows(props.rows, props.maximum, Math.max(1.6, duration))
  const sorted = [...props.rows].sort((a, b) => b.value - a.value || a.id.localeCompare(b.id))
  const active = activeRow(props.rows, seconds)
  const end = Math.max(...props.rows.map(row => row.at)) + 1.2
  const settled = seconds >= end || effect === 'none'
  label(props.metricLabel, 66, 225, 51, '#ffe275', 'left', 480)
  line(69, 304, 507, 304, '#ffffff70', 2)
  label(settled ? props.takeaway : active?.caption ?? props.question, 70, 361, 36, '#88f6df', 'left', 485)
  label(props.source, 70, 494, 23, '#fff8db', 'left', 454)
  box(574, 129, 647, 412, 32, '#101939cc')
  label('0 – ' + fmt(props.maximum) + ' ' + props.unit, 1172, 173, 24, '#c9d8ff', 'right')
  sorted.forEach((row, index) => {
    const progress = effect === 'none' ? 1 : reveal(seconds, row.at, 0.8)
    const visible = effect === 'none' || seconds >= row.at
    const rank = sorted.findIndex(other => other.value === row.value) + 1
    const highlight = settled ? rank === 1 : active?.id === row.id
    const y = 242 + index * 151
    label(String(rank).padStart(2, '0'), 620, y, 26, '#becbe9')
    label(visible ? row.label : 'Coming up', 691, y, 32, highlight ? row.color : '#fff8db')
    if (visible) label(fmt(row.value) + ' ' + props.unit, 1171, y, 37, row.color, 'right', 242)
    box(623, y + 49, 548, 25, 12, '#384575')
    if (progress > 0) box(623, y + 49, 548 * row.value / props.maximum * progress, 25, 12, row.color)
  })
}
