import test from 'node:test'
import assert from 'node:assert/strict'
import { check, createProject, createFormulaProject, drag, makeScene, solve, syncProject, text } from './index.js'
import { validateRows } from './sceneTiming.js'

test('opening, explanation and media cues track the edited world', () => {
  const p = createProject()
  p.params.gravityRatio = 0.75
  p.scenes[3].launchAt = 0.4
  syncProject(p)
  assert.match(p.timeline[0].text, /0\.75/)
  assert.match(p.timeline[5].text, /peak is high enough/)
  assert.equal(p.timeline[3].events[0].mediaTime, p.timeline[3].start + 0.4 * 6)
  assert.equal(p.timeline[3].events[0].physicalTime, 0)
})

test('same launch, four outcomes and the exact boundary', () => {
  assert.deepEqual([1, 0.5, 0.75, 2].map(gravityRatio => solve({ gravityRatio }).contact),
    ['front', 'clear', 'front', 'short'])
  const miss = solve({ gravityRatio: 0.75 })
  assert.ok(miss.height > miss.wallHeight && miss.frontHeight < miss.wallHeight)
  assert.equal(miss.stopTime, 1.25 / 3)
  assert.equal(solve({ gravityRatio: miss.criticalRatio }).ok, false)
  assert.equal(solve({ gravityRatio: miss.criticalRatio - 1e-6 }).ok, true)
  assert.throws(() => solve({ vx: 0 }), RangeError)
})

test('first contact inside the wall ends motion on top', () => {
  const w = solve({ gravityRatio: 1, wallHeight: 0.8 })
  const end = w.events.at(-1)
  assert.equal(end.type, 'top')
  assert.ok(w.wallX < end.x && end.x < w.wallX + w.wallWidth)
  assert.ok(Math.abs(end.y - w.wallHeight) < 1e-10)
  assert.equal(w.events.some(e => e.type === 'land'), false)
  assert.equal(solve({ wallX: 0.2 }).events.some(e => e.type === 'apex'), false)
})

test('author overrides survive recomputation and conflict detection', () => {
  const p = createProject()
  const s = p.scenes.find(s => s.type === 'trial')
  s.objects.trajectory.color = '#fe5c5c'
  s.narration = 'Hajimi clears the wall!'
  p.params.gravityRatio = 0.75
  syncProject(p)
  assert.equal(text(p, s), 'Hajimi clears the wall!')
  assert.equal(s.objects.trajectory.color, '#fe5c5c')
  assert.ok(check(p).some(issue => issue.sceneId === s.id && issue.level === 'error'))
  s.narration = ''
  assert.match(text(p, s), /front edge/)
  assert.deepEqual(check(p), [])
  const params = { ...p.params }
  drag(p, s, 'title', 33, 28)
  assert.deepEqual(p.params, params)
  drag(p, s, 'wall', 20, -20)
  assert.ok(p.params.wallHeight > params.wallHeight && p.params.wallX > params.wallX)
  const afterWall = p.params.wallX
  drag(p, s, 'cat', 5, 0)
  assert.ok(p.params.wallX < afterWall)
})

test('serialized card data and story time match the scene and solver', () => {
  const p = createProject()
  const scene = p.scenes.find(s => s.type === 'compare')
  scene.metric = 'flight'
  scene.duration = 3
  const restored = JSON.parse(JSON.stringify(syncProject(p)))
  const item = restored.timeline.find(row => row.sceneId === scene.id)
  const { rows, maximum, unit } = item.card
  validateRows(rows, maximum, item.end - item.start)
  assert.equal(unit, 's')
  assert.equal(maximum, p.worlds.trial.flight)
  assert.equal(restored.timeline.at(-1).end, 39)
  assert.ok(p.differences.some(diff => diff.type === 'clear' && diff.change === 'added'))
  assert.ok(p.differences.some(diff => diff.type === 'front' && diff.change === 'removed'))
})

test('formula projects re-evaluate both worlds after editing and retain signed values', () => {
  const result = {
    model: {
      name: 'Position', description: 'Moving along a straight line', formula: 'v*t+x0',
      variable: { key: 't', label: 'Time', unit: 's', min: 0, max: 4, baseline: 0, variant: 2 },
      output: { label: 'Position', unit: 'm' },
      constants: [{ key: 'v', value: 2, unit: 'm/s' }, { key: 'x0', value: -3, unit: 'm' }],
      tests: [{ x: 0, y: -3 }, { x: 2, y: 1 }]
    },
    sources: [{ title: 'Source', url: 'https://openstax.org/', locator: 'Kinematics' }]
  }
  const p = createFormulaProject('How does the position change?', result)
  const scene = makeScene('contrast', 'formula')
  p.scenes.push(scene)
  assert.equal(p.worlds.baseline.y, -3)
  assert.equal(p.worlds.trial.y, 1)
  assert.equal(p.model.samples.length, 121)
  p.model.variable.variant = 0.5
  syncProject(p)
  assert.equal(p.differences[0].delta, 1)
  assert.equal(p.model.variant, -2)
  assert.equal(result.model.variable.variant, 2)
  assert.equal(p.timeline.at(-1).text, 'Position increases by 1 m.')
  assert.deepEqual(check(p), [])
  scene.narration = 'Position decreases.'
  assert.equal(check(p)[0].sceneId, scene.id)
  p.model.variable.variant = 6
  assert.match(check(p)[0].message, /outside the input range/)
})
