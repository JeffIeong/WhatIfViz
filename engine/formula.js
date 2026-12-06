import { evaluateModel, sampleModel } from '../agent/formula.mjs'
import { artwork, narrationSeconds, drawCaption } from './art.js'
import { drawCat } from './hajimi-cat.js'
import { reveal } from './sceneTiming.js'

export const formulaTitles = {
  intro: 'What if one input changes?', baseline: 'Start with the baseline', setup: 'How does the model work?',
  trial: 'Change one input', compare: 'How far apart are the results?', contrast: 'Compare the two scenarios',
  explain: 'Read the curve', explore: 'Make a prediction'
}
const number = n => Number(n.toPrecision(5)).toString()
const unit = symbol => symbol === '1' ? '' : ' ' + symbol
const quantity = (n, symbol) => number(n) + unit(symbol)

export function formulaWorlds(model) {
  const sample = sampleModel(model)
  const make = (x, y) => {
    const outcome = quantity(y, model.output.unit)
    return { x, y, outcome, events: [{ type: 'evaluate', label: outcome, x, y }] }
  }
  const baseline = make(model.variable.baseline, sample.baseline)
  const trial = make(model.variable.variant, sample.variant)
  const delta = trial.y - baseline.y
  if (!Number.isFinite(delta)) throw Error('The difference exceeds the model’s numeric range')
  return { sample, baseline, trial, delta }
}

export function formulaText(project, scene) {
  const { baseline, trial, delta } = formulaWorlds(project.model)
  const { variable, output } = project.model
  const input = x => quantity(x, variable.unit)
  switch (scene.type) {
    case 'intro':
      if (project.initial && (baseline.x !== project.initial.baseline || trial.x !== project.initial.variant)) {
        return `If ${variable.label} changes from ${input(baseline.x)} to ${input(trial.x)}, what happens to ${output.label}?`
      }
      return project.question
    case 'setup': return `Use ${variable.label} in the formula to calculate ${output.label}.`
    case 'baseline': return `At ${variable.label} = ${input(baseline.x)}, ${output.label} is ${baseline.outcome}.`
    case 'trial': return `Change ${variable.label} to ${input(trial.x)}. The result is ${trial.outcome}.`
    case 'explain': return `The horizontal axis shows ${variable.label}. The vertical axis shows ${output.label}.`
    case 'explore': return `Pick a new input. How will ${output.label} change?`
    default: return delta === 0 ? 'Both inputs give the same result.'
      : output.label + (delta > 0 ? ' increases by ' : ' decreases by ') + quantity(Math.abs(delta), output.unit) + '.'
  }
}

export function checkFormula(project, warn) {
  try {
    const { baseline, trial } = formulaWorlds(project.model)
    if (baseline.x === trial.x) warn(null, 'Both scenarios use the same input.', 'warning')
    for (const test of project.model.tests) {
      const actual = evaluateModel(project.model, test.x)
      if (Math.abs(actual - test.y) > 1e-5 * Math.max(Math.abs(test.y), 1e-12)) {
        warn(null, 'Reference case failed at input ' + test.x)
      }
    }
    if (!project.sources?.some(s => /^https?:\/\//.test(s.url) && s.locator)) warn(null, 'Add a scientific source and identify the relevant section')
    for (const scene of project.scenes) {
      if (!(scene.duration > 0 && Number.isFinite(scene.duration))) warn(scene, 'Duration must be positive')
      const line = scene.narration?.trim() || formulaText(project, scene)
      if (narrationSeconds(line) > scene.duration || scene.audioDuration > scene.duration) {
        warn(scene, 'The narration may run long. Extend the scene or shorten the text.', 'warning')
      }
      if (scene.narration && ['contrast', 'compare'].includes(scene.type)) {
        if ((trial.y <= baseline.y && /增加|上升|增大|\b(?:increases?|rises?|grows?|increased|rose|grew)\b/i.test(line)) ||
            (trial.y >= baseline.y && /减少|下降|减小|\b(?:decreases?|falls?|drops?|decreased|fell|dropped)\b/i.test(line))) warn(scene, 'The narration describes a change opposite to the calculated results.')
      }
    }
  } catch (error) { warn(null, error.message) }
}

export function drawFormula(c, project, scene, t, subtitle) {
  const { sample, baseline, trial, delta } = formulaWorlds(project.model)
  const { variable, output, samples } = sample
  const { type, objects, effect } = scene
  const { sky, ground, box, label, line, oval, star } = artwork(c)
  const cream = '#fff8db', blue = '#a7caff', mint = '#88f6df', accent = objects.trajectory.color
  const phase = effect === 'none' ? 0 : t
  const progress = effect === 'none' ? 1 : reveal(t, 0, scene.duration * 0.78)
  const hits = []
  function area(id, label, x, y, w, h) {
    const o = objects[id]
    hits.push({ id, label, x: x + o.x, y: y + o.y, w, h })
  }
  function cat(x, y, size) {
    const o = objects.cat
    size *= o.scale
    drawCat(c, x + o.x, y + o.y, size, type === 'intro' ? 'cheer' : 'idle', phase, o.color)
    area('cat', 'Hajimi', x - size / 2, y - size, size, size)
  }
  function chart() {
    const o = objects.trajectory
    const min = Math.min(baseline.y, trial.y, ...samples.map(p => p.y))
    const max = Math.max(baseline.y, trial.y, ...samples.map(p => p.y))
    const span = max - min
    const px = x => 598 + (x - variable.min) / (variable.max - variable.min) * 531
    const py = y => span ? 479 - (y - min) / span * 270 : 344
    c.save()
    c.translate(o.x, o.y)
    box(482, 142, 731, 431, 33, '#101939db')
    label(output.label + unit(output.unit), 532, 174, 24, blue, 'left', 600)
    for (let i = 0; i <= 3; i++) {
      const y = 479 - i * 90
      line(598, y, 1129, y, '#ffffff35', 2)
      if (span) label(number(min + span * (i / 3)), 581, y, 19, blue, 'right', 89)
    }
    if (!span) label(number(min), 581, 344, 19, blue, 'right', 89)
    label(number(variable.min), 598, 511, 21, cream, 'center', 115)
    label(number(variable.max), 1129, 511, 21, cream, 'center', 115)
    label(variable.label + unit(variable.unit), 861, 532, 25, cream, 'center', 371)
    c.beginPath()
    for (const point of samples.slice(0, 1 + Math.round(progress * 120))) c.lineTo(px(point.x), py(point.y))
    c.strokeStyle = accent
    c.lineWidth = o.scale * 5
    c.lineJoin = 'round'
    c.stroke()
    for (const [point, color] of [[baseline, blue], [trial, mint]]) {
      if (type === 'baseline' && point === trial) continue
      const x = px(point.x), y = py(point.y)
      c.setLineDash([5, 8])
      line(x, 479, x, y, color, 2)
      c.setLineDash([])
      oval(x, y, 12 + (effect === 'pulse' ? 3 * Math.sin(phase * 5) : 0), 12, color)
      oval(x, y, 5, 5, '#222349')
    }
    c.restore()
    area('trajectory', 'Model curve', 482, 142, 731, 431)
  }
  c.save()
  sky(phase)
  const title = objects.title
  label(scene.title, 66 + title.x, 81 + title.y, 57 * title.scale, title.color, 'left', 1130)
  area('title', 'Title', 66, 42, Math.min(1130, c.measureText(scene.title).width), 76)
  if (type === 'intro' || type === 'explore') {
    ground(phase)
    label(variable.label, 64, 216, 71, blue, 'left', 395)
    label('↓', 72, 307, 59, accent)
    label(output.label, 64, 390, 69, cream, 'left', 390)
    chart()
    cat(345, 569, 150)
    star(151, 505, 14, mint)
  } else if (type === 'setup') {
    box(66, 167, 1141, 164, 27, '#101939cc')
    const o = objects.trajectory
    label(output.label + ' = ' + sample.formula, 108 + o.x, 249 + o.y, 48 * o.scale, accent, 'left', 1058)
    area('trajectory', 'Formula', 95, 182, 1080, 139)
    label(variable.key + '   ' + variable.label + '  ' + unit(variable.unit), 80, 403, 34, mint, 'left', 880)
    label(sample.constants.map(item => item.key + ' = ' + quantity(item.value, item.unit)).join('    '), 80, 482, 28, cream, 'left', 883)
    label(project.sources[0]?.title ?? '', 80, 560, 21, blue, 'left', 880)
    cat(1070, 552, 163)
  } else {
    chart()
    const single = type === 'baseline' || type === 'trial'
    if (single) {
      const point = type === 'baseline' ? baseline : trial
      label(variable.label, 71, 202, 30, blue, 'left', 370)
      label(quantity(point.x, variable.unit), 67, 272, 53, cream, 'left', 370)
      label(output.label, 71, 385, 30, blue, 'left', 370)
      label(point.outcome, 67, 461, 57, type === 'baseline' ? blue : mint, 'left', 370)
    } else {
      for (const [j, point] of [baseline, trial].entries()) {
        const color = j === 0 ? blue : mint
        const y = 191 + 145 * j
        label((j ? 'Trial' : 'Baseline') + '  ·  ' + quantity(point.x, variable.unit), 69, y, 27, color, 'left', 365)
        label(point.outcome, 66, y + 60, 46, cream, 'left', 368)
      }
      label('Difference  ' + quantity(delta, output.unit), 69, 524, 36, accent, 'left', 370)
    }
  }
  const cap = objects.caption
  box(0, 630 + cap.y, 1280, 90, 0, '#0e1536ed')
  drawCaption(c, subtitle, 640 + cap.x, 675 + cap.y, 33 * cap.scale, cap.color, t / scene.duration)
  area('caption', 'Captions', 45, 635, 1190, 80)
  c.restore()
  return hits
}
