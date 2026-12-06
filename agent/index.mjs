import { readFile } from 'node:fs/promises'
import { defaults, worlds } from '../engine/physics.js'
import { verifyModel, sampleModel, UnitSyntaxError } from './formula.mjs'
import { runCodex } from './cli.mjs'
import { inferenceFor } from './model.mjs'
import { schema } from './schema.mjs'
import { checkStory, checkVisualEdit, editTimeline, recentTurns, sceneMentions } from './story.mjs'
export { agentStatus } from './cli.mjs'

const types = ['intro','baseline','setup','trial','compare','explain','explore','contrast']
const isCreation = mode => mode === 'research' || mode === 'create'
const skill = new URL('../.agents/skills/whatifviz/SKILL.md', import.meta.url)

function checkParameters(params) {
  for (const [key,value] of Object.entries(params)) {
    if (!Object.hasOwn(defaults,key) || !Number.isFinite(value) || value <= 0 ||
        (key === 'gravityRatio' && (value < 0.1 || value > 3))) throw Error('Check the parameter ' + key)
  }
  const pair = worlds(params)
  for (const world of Object.values(pair)) {
    if (Object.values(world).some(v => typeof v === 'number' && !Number.isFinite(v))) throw Error('A calculated value is out of range')
  }
  return pair
}

function checkPatch(patch, project, scope) {
  const { op, key, value, sceneId, objectId } = patch
  if (op === 'project') {
    const validTitle = key === 'title' && typeof value === 'string' && value.trim() && value.length <= 240
    const validPremise = key === 'premise' && project.modelId === 'fantasy' && typeof value === 'string' && value.trim() && value.length <= 2000
    if (scope !== 'story' || !(validTitle || validPremise) || sceneId || objectId) throw Error('At story scope, change the project title or the premise of a fantasy story')
    return
  }
  if (['replaceScene','insertScene','deleteScene','moveScene'].includes(op)) {
    editTimeline(patch,project)
    return
  }
  if (op === 'param') {
    if (project.modelId === 'fantasy') throw Error('Use a scene replacement to change fantasy artwork or a scene’s premise')
    if (project.model?.formula) {
      if (!['baseline','variant'].includes(key)) throw Error('Formula models allow changes to the baseline or variant input')
      project.model.variable[key] = value
    } else {
      if (!Object.hasOwn(defaults,key)) throw Error('Unknown physics parameter')
      project.params[key] = value
    }
    return
  }
  const scene = project.scenes.find(s => s.id === sceneId)
  if (!scene) throw Error('Choose an existing scene')
  if (op === 'insert' && types.includes(value)) return
  if (op === 'scene') {
    if (key === 'duration' && Number.isFinite(value) && value > 0 && value <= 120) return
    if (['title','narration'].includes(key) && typeof value === 'string' && value.length <= 2000) return
    if (key === 'effect' && ['draw','pulse','none'].includes(value)) return
  }
  if (op === 'object' && Object.hasOwn(scene.objects || {}, objectId)) {
    if (key === 'color' && typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value)) return
    if (['x','y'].includes(key) && Number.isFinite(value) && Math.abs(value) <= 1280) return
    if (key === 'scale' && Number.isFinite(value) && value > 0 && value <= 10) return
  }
  throw Error('Specify a supported scene, object, or property value')
}

export function validateResult(data, body, searched = false) {
  const checks = []
  const result = { ...data, patches:[], params:{}, model:null, story:null, checks }
  if (searched) result.retrievedAt = new Date().toISOString()
  result.sources = data.sources.filter(source => {
    try {
      const url = new URL(source.url)
      return ['https:','http:'].includes(url.protocol) && source.title.trim() && source.locator.trim()
    } catch { return false }
  })
  if (data.status !== 'ready') return result
  try {
    if (isCreation(body.mode)) {
      if (body.genre === 'fantasy' && data.modelId !== 'fantasy') throw Error('This request requires fantasy storyboards')
      if (data.modelId === 'fantasy') {
        if (body.genre === 'science' || body.mode === 'research') throw Error('Identify the scientific findings and the fictional assumptions')
        checkStory(data.story)
        checks.push({name:'Scene artwork',ok:true,detail:data.story.scenes.length + ' scenes checked for layers, paths, motion, and timing.'})
        result.story = data.story
        return result
      }
      if (!searched || !result.sources.length) throw Error('No traceable search record or source location was provided')
      checks.push({name:'Source search', ok:true, detail:'Search results include links and section references. Check scientific claims against the originals.'})
      if (data.modelId === 'formula') {
        if (!data.model) throw Error('A computable expression is required')
        result.model = verifyModel(data.model)
        checks.push({name:'Dimensions',ok:true,detail:'The expression and operators match the output units.'},
          {name:'Reference cases',ok:true,detail:data.model.tests.length + ' reference cases passed the numerical check.'},
          {name:'Range sampling',ok:true,detail:'All 121 samples, including both endpoints, and both comparison values are finite.'})
      } else {
        const params = Object.fromEntries(Object.entries(data.params).filter(([,v]) => v !== null))
        const {baseline,trial} = checkParameters(params)
        result.params = { ...defaults, ...params }
        checks.push({name:'Scenario results',ok:true,detail:'Earth: ' + baseline.outcome + '. Test planet: ' + trial.outcome})
      }
    } else if (body.mode === 'edit') {
      if (!data.patches.length) throw Error('Specify the object or property to change')
      const draft = structuredClone(body.project)
      const mentions = sceneMentions(body.prompt || '',draft.scenes)
      const targets = mentions.map(m => m.sceneId)
      const marked = mentions.filter(m => m.marked).map(m => m.sceneId)
      const scoped = body.scope !== 'story' && (body.scope === 'scene' || mentions.length > 0)
      const allowed = new Set(targets.length ? targets : [body.sceneId])
      for (const patch of data.patches) {
        if (!['param','project'].includes(patch.op) && scoped && allowed.size && !allowed.has(patch.sceneId)) throw Error('The edit targets a different scene from the request or selection')
        checkPatch(patch,draft,body.scope)
      }
      checkVisualEdit(data.patches,body.project,body.prompt || '')
      if (!draft.scenes.length && data.patches.some(p => p.op === 'deleteScene')) throw Error('Keep at least one scene')
      if (marked.length && marked.every(id => !data.patches.some(p => !['param'].includes(p.op) && p.sceneId === id)) &&
          data.patches.some(p => p.op !== 'param')) throw Error('The edit did not target the scene named with @')
      // A direct batch edit names every target. Do not treat references used
      // as examples, sources, or insertion anchors as required modifications.
      const batch = mentions.filter(m => m.marked &&
        /(?:edit|redraw|repaint|illustrate|update|revise|rewrite|rename|retitle|recolou?r|change)\s*$/i.test((body.prompt || '').split(m.reference)[0]) &&
        mentions.filter(other => other.reference === m.reference).length > 1)
      if (batch.length && data.patches.some(p => !['param','project'].includes(p.op)) &&
          batch.some(m => !data.patches.some(p => p.sceneId === m.sceneId))) {
        throw Error('Apply the requested edit to every scene in the marked range')
      }
      if (data.patches.some(p => p.op === 'param')) {
        if (draft.model?.formula) sampleModel(draft.model)
        else checkParameters(draft.params)
      }
      result.patches = data.patches
      checks.push({name:'Edit scope',ok:true,detail:data.patches.length + ' changes checked for valid targets and values.'})
    }
    return result
  } catch (error) {
    checks.push({name:'Validation',ok:false,detail:error.message})
    const answer = error instanceof UnitSyntaxError
      ? error.message + '. Retry with the original question so the model can look up the units again.'
      : 'Generation paused. ' + error.message + '. Please clarify or revise the request.'
    return { ...result, status:'clarify', model:null, params:{}, patches:[], answer }
  }
}

export async function runAgent(body, signal) {
  const {mode, prompt, project, sceneId, objectId} = body
  if (!isCreation(mode) && !['ask','edit'].includes(mode)) throw Error('Unknown request type')
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 8000) throw Error('Enter a question between 1 and 8,000 characters')
  if (!isCreation(mode) && !project?.scenes) throw Error('Open a project first')
  const genre = body.genre || 'auto'
  const scope = body.scope || 'scene'
  if (!['auto','science','fantasy'].includes(genre) || !['story','scene'].includes(scope)) throw Error('Unknown story type or edit scope')
  const task = {mode,prompt,sceneId,objectId,genre,scope,defaults}
  if (typeof body.renderFeedback === 'string' && body.renderFeedback.trim()) {
    task.previousUnappliedRenderFailure = body.renderFeedback.slice(0,350)
  }
  if (project && !isCreation(mode)) {
    const { id,title,question,params,model,scenes,sources,modelId } = project
    task.project = {id,title,question,params,model,scenes,sources,modelId}
    task.previousCompletedTurns = recentTurns(body.history || project.chat)
    task.sceneIndex = scenes.map(({id,title},i) => ({number:i+1,id,title}))
    if (mode === 'edit' || mode === 'ask') {
      try { task.referencedScenes = sceneMentions(prompt,scenes) }
      catch (error) { return {status:'clarify',modelId,answer:error.message,patches:[],checks:[],sources:[],params:{},model:null,story:null,inference:null} }
    }
    if (model?.formula) {
      const {baseline,variant} = sampleModel(model)
      task.project.model = {...model,samples:undefined,baseline,variant}
      task.computed = {baseline,variant,delta:variant-baseline}
    } else if (modelId !== 'fantasy') task.computed = worlds(params)
  }
  const instructions = await readFile(skill, 'utf8')
  const request = instructions + `
Complete this web request. Do not run shell commands or invoke other agents. Return the structured result only.
Write answers, titles, narration, checks and drawing labels in English by default. Keep user-authored content outside the requested edit unchanged.
For science research or creation, use web_search and consult primary sources. For fiction, use fantasy and story, and design the art for each scene.
Set all params fields to null for formula and fantasy projects. Use null for model when no formula applies and for story unless creating a fantasy story.
Use previousCompletedTurns only to resolve references. previousUnappliedRenderFailure describes an unapplied draft. Perform only the current prompt using the current project.
For edits, return patches. Use [] for unused arrays and empty strings for unused text fields. Scene types: ${types.join(', ')}.
Objects support x, y, scale and color (#rrggbb). Scenes support title, narration, duration in seconds, and effect (draw, pulse, none).
For a formula project, op=param may change only baseline or variant within the units and range of model.variable.
Gravity ratios range from 0.1 to 3. Keep the answer concise. Number source references and put URLs in sources.
Request data follows.
` + JSON.stringify(task)
  const selection = await inferenceFor(mode,body.inferenceModel)
  const invocation = await runCodex(request,schema,signal,selection)
  let checked = validateResult(invocation.data,{...body,scope},invocation.searched)
  const repairable = invocation.data.status === 'ready' && checked.checks.some(c => !c.ok) &&
    (mode === 'edit' || invocation.data.modelId === 'fantasy')
  if (!repairable) return {...checked,inference:invocation.inference}
  const reason = checked.checks.find(c => !c.ok).detail
  const correction = request + '\nThe previous response was not applied. Validation reported: ' + reason +
    '. Preserve the current request and project goals. Return a corrected, complete result using the available data.' +
    '\nPrevious storyboard or edit draft: ' + JSON.stringify({patches:invocation.data.patches,story:invocation.data.story})
  const retry = await runCodex(correction,schema,signal,selection)
  checked = validateResult(retry.data,{...body,scope},retry.searched)
  if (checked.status !== 'ready') {
    const issue = checked.checks.find(c => !c.ok)?.detail || checked.answer
    checked.answer = 'No changes were applied. The corrected result still failed validation:' + issue
  }
  return {...checked,inference:retry.inference,attempts:[invocation.inference,retry.inference]}
}
