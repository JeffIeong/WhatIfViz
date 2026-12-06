import { narrationSeconds } from './art.js'
import { defaults, differences, fmt, timingFor, worlds } from './physics.js'
import { cardData, recipe } from './cards.js'
import { validateRows } from './sceneTiming.js'
import { drawScene } from './render.js'
import { checkFormula, drawFormula, formulaText, formulaTitles, formulaWorlds } from './formula.js'
import { verifyModel } from '../agent/formula.mjs'
import { bindArt, drawArt, validateArt } from './scene-art.js'
import { drag as dragModel } from './render.js'
export { solve } from './physics.js'
export { defaultArtObject, validateArt } from './scene-art.js'

export function drag(project, scene, id, dx, dy, t) {
  if (!scene.art) return dragModel(project, scene, id, dx, dy, t)
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return
  bindArt(scene)
  if (!Object.hasOwn(scene.objects, id)) return
  scene.objects[id].x += dx
  scene.objects[id].y += dy
}

const titles = {
  intro: 'Can Hajimi clear the wall?', baseline: 'First jump on Earth', setup: 'Change the gravity', trial: 'A jump on Hajimi’s planet',
  compare: 'Same speed at takeoff', explain: 'Check both edges', explore: 'Your turn', contrast: 'Two paths, one starting point'
}
const source = 'https://openstax.org/books/college-physics/pages/3-4-projectile-motion'
const uid = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)
const object = color => ({ x: 0, y: 0, scale: 1, color })

export function makeScene(type, modelId = 'jump') {
  if (modelId === 'fantasy') return makeArtScene({
    type, title: 'New scene', duration: 6, narration: '', art: { background:'#23254c', showTitle:true, layers:[
      { id:'star-1', kind:'star', x:550,y:238,w:170,h:170,color:'#ffe275',motion:'pulse' }
    ] }
  }, modelId)
  if (!Object.hasOwn(titles, type)) throw new RangeError('Unknown scene type ' + type)
  const formula = modelId === 'formula'
  return {
    id: uid(), type, title: formula ? formulaTitles[type] : titles[type], duration: 6, narration: '', effect: 'draw',
    objects: {
      cat: object('#ff9941'), wall: object('#ffad70'), trajectory: object('#ffe275'),
      caption: object('#fff8db'), title: object('#fff8db'), planet: object('#80defb')
    },
    ...(type === 'compare' && !formula ? { recipe, metric: 'height' } : {}),
    bindings: {
      world: type === 'baseline' ? 'baseline' : 'trial',
      ...(formula ? { trajectory: 'model.samples' } : {
        trajectory: 'y = vy × t − gravity × t² / 2', wall: ['wallX', 'wallWidth', 'wallHeight']
      }),
      caption: type + '.narration'
    }
  }
}

export function makeArtScene(raw, modelId = 'fantasy') {
  const art = structuredClone(raw.art)
  const errors = validateArt(art)
  if (errors.length) throw Error(errors.join('. '))
  const duration = raw.duration ?? 6
  if (!Number.isFinite(duration) || duration <= 0) throw Error('Scene duration must be positive')
  const scene = {
    id:raw.id || uid(), type:raw.type || (modelId === 'fantasy' ? 'art' : 'explain'),
    title:raw.title ?? 'New scene', duration, narration:raw.narration ?? '',
    script:raw.script ?? raw.narration ?? '', effect:raw.effect ?? 'draw', art,
    objects:structuredClone(raw.objects ?? {}), bindings:{caption:'script'}
  }
  bindArt(scene)
  return scene
}

export function createFantasyProject(question, result) {
  const story = result.story ?? result.storyboard ?? result
  const items = Array.isArray(story) ? story : story.scenes
  if (!Array.isArray(items) || !items.length) throw Error('The story needs at least one scene')
  const title = story.title || result.title || question
  return syncProject({
    id:uid(), spec:'WhatIfSpec', version:'1.0', modelId:'fantasy', title, question,
    model:{id:'fantasy',name:title,title,premise:story.premise ?? '',assumptions:structuredClone(result.assumptions ?? story.assumptions ?? [])},
    params:{}, scenes:items.map(raw => makeArtScene(raw)), sources:structuredClone(result.sources ?? []), viewerControls:[]
  })
}

export function createProject(question = 'If gravity were cut in half, could Hajimi jump over this wall?') {
  return syncProject({
    id: uid(), spec: 'WhatIfSpec', version: '1.0', modelId: 'jump', title: 'Hajimi’s Planet Lab', question,
    params: { ...defaults }, sources: [{ id: 'projectile', title: 'OpenStax · College Physics §3.4 Projectile Motion', url: source, locator: '§3.4 · Motion in Two Dimensions' }],
    model: { id: 'projectile', version: '1.0', source: 'projectile',
      assumptions: ['Treat the feet as a single point.', 'Gravity is constant. Ignore air resistance.', 'Launch and landing heights match. The trial stops on contact with the wall.', 'Launch velocity is the same in both trials.'],
      units: { gravity: 'm/s²', vx: 'm/s', vy: 'm/s', wallX: 'm', wallWidth: 'm', wallHeight: 'm', flight: 's' },
      equations: ['g = 9.81 × gravityRatio', 'x = vx × t', 'y = vy × t − g × t² / 2', 'H = vy² / (2g)', 'T = 2vy / g', 'R = vx × T'] },
    scenes: ['intro', 'baseline', 'setup', 'trial', 'compare', 'explain', 'explore'].map(type => makeScene(type)),
    viewerControls: ['gravityRatio', 'wallHeight', 'wallX', 'vx', 'vy']
  })
}

export function createFormulaProject(question, result) {
  const model = verifyModel(structuredClone(result.model))
  model.assumptions = [...(result.assumptions ?? [])]
  const scenes = ['intro', 'setup', 'baseline', 'trial', 'compare', 'explore'].map(type => makeScene(type, 'formula'))
  scenes[0].title = model.name
  return syncProject({
    id: uid(), spec: 'WhatIfSpec', version: '1.0', title: model.name, question, modelId: 'formula',
    params: {}, model, sources: structuredClone(result.sources ?? []), scenes,
    viewerControls: ['baseline', 'variant']
  })
}

const verdict = {
  clear: 'clears the wall!', front: 'hits the front edge.', top: 'lands on top of the wall.', short: 'lands short of the wall.'
}
export function text(project, scene) {
  if (scene.narration?.trim()) return scene.narration.trim()
  if (scene.art && (scene.script || project.modelId === 'fantasy')) return scene.script ?? ''
  if (project.modelId === 'formula') return formulaText(project, scene)
  const { baseline, trial } = worlds(project.params)
  const ratio = fmt(trial.gravityRatio)
  switch (scene.type) {
    case 'intro': {
      const original = project.initial ?? defaults
      if (['gravityRatio','wallHeight','wallX','wallWidth','vx','vy'].every(k => original[k] === trial[k])) return project.question
      return `At ${ratio} g, can Hajimi clear a ${fmt(trial.wallHeight)} m wall?`
    }
    case 'baseline': return 'On Earth, Hajimi ' + verdict[baseline.contact]
    case 'setup': return `Set gravity to ${ratio} g and keep the launch speed the same.`
    case 'trial': return `At ${ratio} g, Hajimi ${verdict[trial.contact]}`
    case 'compare': return `Without a wall, ${cardData({ baseline, trial }, scene).metricLabel.toLowerCase()} reaches ${fmt(1 / trial.gravityRatio)} times Earth’s value.`
    case 'explain':
      if (trial.contact === 'short') return 'Without the wall, Hajimi travels just ' + fmt(trial.range) + ' m, too short to reach it.'
      if (trial.contact === 'top') return 'Hajimi clears the front edge and lands on top before reaching the far edge.'
      if (trial.ok) return 'Hajimi’s feet pass above both edges and clear the entire wall.'
      if (trial.height > trial.wallHeight) return 'The peak is high enough. At the front edge, Hajimi reaches only ' + fmt(trial.frontHeight) + ' m.'
      return 'Hajimi’s feet reach the front edge at ' + fmt(trial.frontHeight) + ' m and hit the ' + fmt(trial.wallHeight) + ' m wall.'
    case 'contrast': return 'On Earth, Hajimi ' + verdict[baseline.contact] + ' On the test planet, Hajimi ' + verdict[trial.contact]
    case 'explore': return 'Can you change the outcome by adjusting gravity or wall height?'
  }
}

export function render(ctx, project, scene, t) {
  if (scene.art) return drawArt(ctx,scene,t,text(project,scene))
  if (project.modelId === 'formula') return drawFormula(ctx, project, scene, t, text(project, scene))
  return drawScene(ctx, project, scene, t, text(project, scene))
}

export function check(project) {
  const issues = []
  const warn = (scene, message, level = 'error') => issues.push({ sceneId: scene?.id ?? null, message, level })
  if (!project.scenes.length) warn(null, 'Add a scene')
  const artIds = new Set()
  for (const s of project.scenes) {
    if (!s.art) continue
    if (artIds.has(s.id)) warn(s, 'Duplicate scene ID')
    artIds.add(s.id)
    for (const message of validateArt(s.art)) warn(s, message)
  }
  if (project.modelId === 'fantasy') {
    for (const s of project.scenes) {
      if (!s.art) warn(s, 'This scene needs artwork')
      if (!Number.isFinite(s.duration) || s.duration <= 0) warn(s, 'Scene duration must be positive')
      if (narrationSeconds(text(project,s)) > s.duration || s.audioDuration > s.duration) warn(s,'The narration may run past the end of the scene.','warning')
    }
    return issues
  }
  if (project.modelId === 'formula') {
    checkFormula(project, warn)
    return issues
  }
  let pair
  try { pair = worlds(project.params) } catch (error) {
    warn(null, error.message)
    return issues
  }
  if (!project.sources?.some(item => (item.id === project.model?.source || (!item.id && item.locator)) && /^https?:\/\//.test(item.url))) warn(null, 'Add a link to the model source')
  const ids = new Set()
  for (const scene of project.scenes) {
    if (ids.has(scene.id)) warn(scene, 'Duplicate scene ID')
    ids.add(scene.id)
    if (!(Number.isFinite(scene.duration) && scene.duration > 0)) warn(scene, 'Duration must be positive')
    if (scene.type === 'compare' && !scene.art) {
      try {
        const props = cardData(pair, scene)
        validateRows(props.rows, props.maximum, scene.duration)
      } catch (error) { warn(scene, 'Check the RankedReveal data and allow at least 1.6 seconds. ' + error.message) }
    }
    const line = text(project, scene)
    if (narrationSeconds(line) > scene.duration || scene.audioDuration > scene.duration) {
      warn(scene, 'The narration may run long. Extend the scene or shorten the text.', 'warning')
    }
    if (!scene.narration?.trim()) continue
    const world = scene.type === 'baseline' ? pair.baseline : pair.trial
    const enFail = /\b(?:fails? to|failed to|cannot|can’t|can't|couldn’t|couldn't|doesn’t|doesn't|didn’t|didn't)\s+(?:clear|jump over)\b/i.test(line)
    const success = (!enFail && /\b(?:clears?|cleared|jumps? over|jumped over)\s+(?:the |this )?wall\b/i.test(line)) || /成功越|顺利越|越墙成功|跳过了墙|飞过了墙|跳得过|可以越墙/.test(line)
    const fail = enFail || /\b(?:hits?|hit|strikes?|struck)\s+(?:the |this )?(?:wall|front edge)|\bland(?:s|ed)?\s+(?:short|on (?:top of )?the wall)\b/i.test(line) || /碰壁|碰到.{0,3}墙|撞墙|撞上|没能越|无法越|跳不过|过不了|提前落地|落在墙顶/.test(line)
    if ((!world.ok && success) || (world.ok && fail) ||
        (world.contact !== 'short' && /提前落地|\bland(?:s|ed)? short\b/i.test(line)) ||
        (world.contact !== 'top' && /落在墙顶|\bland(?:s|ed)? on (?:top of )?the wall\b/i.test(line))) {
      warn(scene, 'The narration conflicts with the calculated outcome, “' + world.outcome + '”. Clear the custom narration to restore the automatic version.')
    }
    const englishValues = /\b(wall height|peak height|horizontal range|range|flight time|gravitational acceleration|gravity)(?:\s+(?:is|was|of|about))?\s*[=:]?\s*([\d.]+)\s*(m\/s²|m\/s\^2|m\/s|met(?:er|re)s?|seconds?|[msg])(?=\s|[.,!?)]|$)/gi
    for (const [, key, number, unit] of [...line.matchAll(englishValues), ...line.matchAll(/(墙高|最高点|射程|滞空时间|重力加速度|重力)(?:是|为|约|有|\s)*([\d.]+)\s*(米每二次方秒|m\/s²|m\/s|米|秒|倍|m|s|g)/g)]) {
      const [value, units] = {
        'wall height':[world.wallHeight,['m','meter','meters','metre','metres']],
        'peak height':[world.height,['m','meter','meters','metre','metres']],
        'horizontal range':[world.range,['m','meter','meters','metre','metres']],
        range:[world.range,['m','meter','meters','metre','metres']],
        'flight time':[world.flight,['s','second','seconds']],
        'gravitational acceleration':[world.gravity,['m/s²','m/s^2']],
        gravity:[world.gravityRatio,['g']],
        墙高: [world.wallHeight, ['米', 'm']], 最高点: [world.height, ['米', 'm']],
        射程: [world.range, ['米', 'm']], 滞空时间: [world.flight, ['秒', 's']],
        重力加速度: [world.gravity, ['m/s²', '米每二次方秒']], 重力: [world.gravityRatio, ['倍', 'g']]
      }[key.toLowerCase()]
      if (!units.includes(unit) || Math.abs(Number(number) - value) > 0.005) {
        warn(scene, key + ' disagrees with the model. Expected ' + fmt(value) + ' ' + units[0])
      }
    }
  }
  return issues
}

export function syncProject(project) {
  const formula = project.modelId === 'formula'
  const fantasy = project.modelId === 'fantasy'
  if (fantasy) {
    project.worlds = { baseline:{outcome:'Story premise',events:[]}, trial:{outcome:'Imagined outcome',events:[]} }
    project.differences = []
  } else if (formula) {
    const { sample, baseline, trial, delta } = formulaWorlds(project.model)
    Object.assign(project.model, sample)
    project.worlds = { baseline, trial }
    project.differences = baseline.x === trial.x ? [] : [{
      type: 'evaluate', label: project.model.output.label, before: baseline.events[0],
      after: trial.events[0], change: 'changed', delta
    }]
  } else {
    project.worlds = worlds(project.params)
    project.differences = differences(project.worlds)
  }
  project.events = { baseline: project.worlds.baseline.events, trial: project.worlds.trial.events }
  let start = 0
  project.timeline = project.scenes.map(scene => {
    if (scene.art) bindArt(scene)
    const item = { sceneId: scene.id, start, end: start + scene.duration, text: text(project, scene) }
    if (scene.art) {
      item.events = (scene.art.layers ?? []).filter(layer => layer.motion && layer.motion !== 'still').map(layer => ({
        type:layer.motion, objectId:layer.id, mediaTime:start, endTime:start+scene.duration
      }))
    } else if (scene.type === 'compare' && !formula && !fantasy) {
      item.card = cardData(project.worlds, scene)
      item.card.source = project.sources?.[0]?.title ?? 'Constant-gravity projectile model'
    }
    if (!scene.art && !formula && !fantasy && ['baseline', 'trial', 'contrast'].includes(scene.type)) {
      const motionTiming = timingFor(scene)
      const keys = scene.type === 'contrast' ? ['baseline', 'trial'] : [scene.type]
      const physicalDuration = Math.max(...keys.map(key => project.worlds[key].stopTime))
      item.events = keys.flatMap(key => project.worlds[key].events.map(event => ({
        world: key, type: event.type, physicalTime: event.time,
        mediaTime: scene.effect === 'none' ? start : start + scene.duration * (motionTiming.start + motionTiming.span * event.time / physicalDuration)
      }))).sort((a, b) => a.mediaTime - b.mediaTime)
    }
    start = item.end
    return item
  })
  project.validation = check(project)
  return project
}
