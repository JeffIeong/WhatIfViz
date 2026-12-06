import { readFile } from 'node:fs/promises'
import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateModel, verifyModel } from './formula.mjs'
import { schema } from './schema.mjs'
import { validateResult } from './index.mjs'
import { checkVisualEdit, recentTurns, sceneMentions } from './story.mjs'

const readExample = async name =>
  JSON.parse(await readFile(new URL('./examples/' + name + '.json',import.meta.url),'utf8'))
const pendulum = await readExample('pendulum')
const jump = await readExample('jump')
const cloudStory = await readExample('cloud-story')

test('Stokes velocity accepts grouped viscosity units throughout creation', () => {
  const model = {
    formula:'2*r^2*d*g/(9*mu)', output:{unit:'m/s'},
    variable:{key:'r',unit:'m',min:1e-6,max:3e-6,baseline:1e-6,variant:2e-6},
    constants:[{key:'d',unit:'kg/m^3',value:900},{key:'g',unit:'m/s^2',value:10},
      {key:'mu',unit:'kg/(m*s)',value:0.001}],
    tests:[{x:1e-6,y:2e-6},{x:2e-6,y:8e-6}]
  }
  const run = () => validateResult({...pendulum,model},{mode:'create'},true)
  for (const viscosity of ['kg/(m*s)','kg/(m·s)','Pa·s','kg*m^-1*s^-1']) {
    model.constants[2].unit=viscosity
    assert.equal(run().status,'ready')
  }
  model.constants[2].unit='kg/m*s'
  assert.equal(run().status,'clarify')
  model.constants[2].unit='kg/(m*s'
  assert.match(run().answer,/Unrecognized model unit/)
})

test('replay both CLI research results without a network call', () => {
  const body = {mode:'create'}
  for (const data of [pendulum,jump]) {
    assert.equal(validateResult(data,body,false).status, 'clarify')
    assert.equal(validateResult(data,body,true).status, 'ready')
  }
  const {baseline,variant,samples} = verifyModel(pendulum.model)
  assert.ok(Math.abs(variant / baseline - Math.SQRT2) < 1e-12)
  assert.equal(samples.length,121)
})

test('reject an invalid dimension, unknown expression, singularity or failed reference case', () => {
  const {model} = pendulum
  for (const formula of ['L + g', 'sqrt(L*g)', 'Math.sqrt(L/g)', 'sqrt(L/g)/(L/L-1)']) {
    assert.throws(() => evaluateModel({...model,formula},1))
  }
  assert.throws(() => verifyModel({...model,tests:[{x:1,y:1},{x:2,y:2}]}))
})

test('parameter edits are atomic and only target the selected model', () => {
  const project = {model:pendulum.model,scenes:[]}
  const patch = {op:'param',key:'variant',value:3}
  const run = patches => validateResult({...pendulum,patches},{mode:'edit',project})
  assert.deepEqual(run([patch]).patches,[patch])
  for (const invalid of [{key:'gravityRatio'}, {value:100}, {value:'3'}]) {
    const result = run([patch,{...patch,...invalid}])
    assert.equal(result.status,'clarify')
    assert.deepEqual(result.patches,[])
  }
  assert.equal(project.model.variable.variant,2)
  assert.deepEqual(validateResult({...pendulum,patches:[patch]},{mode:'ask',project}).patches,[])
})

test('scene and object patches reference existing objects and permitted attributes', () => {
  const project = {params:jump.params,scenes:[{id:'trial',objects:{trajectory:{color:'#ffaa44'}}}]}
  const color = {op:'object',sceneId:'trial',objectId:'trajectory',key:'color',value:'#34aaff'}
  const insert = {op:'insert',sceneId:'trial',value:'contrast'}
  const run = patches => validateResult({...jump,patches},{mode:'edit',project})
  assert.deepEqual(run([color,insert]).patches,[color,insert])
  assert.deepEqual(run([color,{...insert,sceneId:'missing'}]).patches,[])
  assert.equal(run([{...color,key:'unrecognized'}]).status,'clarify')
})

test('free stories are usable without a physics formula or a citation', () => {
  const checked = validateResult(cloudStory,{mode:'create',genre:'fantasy'})
  assert.equal(checked.status,'ready')
  assert.equal(checked.story.scenes.length,2)
  assert.equal(checked.sources.length,0)
  assert.equal(validateResult(cloudStory,{mode:'research',genre:'science'}).status,'clarify')
})

test('structural patches follow explicit references in the original timeline', () => {
  const [scene,second] = cloudStory.story.scenes
  const project = {modelId:'fantasy',scenes:[{...scene,id:'one'},{...second,id:'two'}]}
  const body = {mode:'edit',project,sceneId:'one',scope:'scene',prompt:'Redraw @scene 2'}
  assert.equal(sceneMentions(body.prompt,project.scenes)[0].sceneId,'two')
  const run = (...patches) => validateResult({...cloudStory,patches},body)
  const replace = {op:'replaceScene',sceneId:'two',value:scene}
  assert.equal(run(replace).status,'ready')
  assert.equal(run({...replace,sceneId:'one'}).status,'clarify')
  assert.equal(run({...replace,value:{...second,title:'Only the title'}}).status,'clarify')
  assert.equal(run({op:'scene',sceneId:'two',key:'narration',value:'Only the script'}).status,'clarify')
  body.scope='story'
  body.prompt='Move the second scene to the opening, remove the original first scene, and insert one.'
  assert.equal(run({op:'moveScene',sceneId:'two',value:0},{op:'deleteScene',sceneId:'one'},
    {op:'insertScene',sceneId:'two',value:scene}).status,'ready')
  assert.equal(project.scenes[0].id,'one')
})

test('follow-up context excludes failed turns and the trailing user prompt', () => {
  const messages = [
    {role:'human',text:'Turn the cloud into a paper plane'}, {role:'bot',status:'applied',text:'The plane has been drawn'},
    {role:'human',text:'Make it a ball'}, {role:'bot',status:'failed',text:'Connection timed out'},
    {role:'user',text:'Why does it fly?'}, {role:'bot',status:'answered',applied:false,text:'The wind lifts its paper wings'},
    {role:'user',text:'Change that'}, {role:'bot',status:'clarify',text:'Please specify the location'},
    {role:'human',text:'Make it fly a little higher'}
  ]
  assert.deepEqual(recentTurns(messages),[{user:'Turn the cloud into a paper plane',assistant:'The plane has been drawn'},
    {user:'Why does it fly?',assistant:'The wind lifts its paper wings'}])
})

test('mixed redraw and narration requires graphics; background recoloring counts as graphics', () => {
  const scene = {...cloudStory.story.scenes[0],id:'a'}
  const project = {scenes:[scene]}
  const recaption = {op:'scene',sceneId:'a',key:'narration',value:'New narration'}
  assert.throws(() => checkVisualEdit([recaption],project,'Redraw the scene and update the narration'))
  const repaint = {op:'replaceScene',sceneId:'a',value:{...scene,art:{...scene.art,background:'#1100ff'}}}
  assert.doesNotThrow(() => checkVisualEdit([repaint],project,'Change the background color and update the narration'))
  assert.doesNotThrow(() => checkVisualEdit([recaption],project,'Update the narration'))
})

test('project patches only change the current title or fictional premise at story scope', () => {
  const project = {modelId:'fantasy',scenes:cloudStory.story.scenes.map((s,i) => ({...s,id:String(i)}))}
  const patch = {op:'project',key:'premise',value:'The cloud borrowed the moon’s umbrella.',sceneId:'',objectId:''}
  const run = (value,scope) => validateResult({...cloudStory,patches:[value]},{mode:'edit',scope,project})
  assert.equal(run(patch,'story').status,'ready')
  assert.equal(run(patch,'scene').status,'clarify')
  assert.equal(run({...patch,sceneId:'foreign'},'story').status,'clarify')
  project.modelId='jump'
  assert.equal(run(patch,'story').status,'clarify')
  assert.equal(run({...patch,key:'title'},'story').status,'ready')
})

test('scene references accept ranges, lists, ordinals, marked and legacy references', () => {
  const scenes = Array.from({length:7},(_,i)=>({id:'s'+(i+1)}))
  const refs = sceneMentions('Draw @scenes 5–7, then the 2nd page and the fourth shot.', scenes)
  assert.deepEqual(refs.map(m=>m.sceneId),['s5','s6','s7','s2','s4'])
  assert.deepEqual(refs.map(m=>m.marked),[true,true,true,false,false])
  assert.deepEqual(sceneMentions('pages 1, 3 and 5',scenes).map(m=>m.index),[0,2,4])
  assert.equal(sceneMentions('@第二幕',scenes)[0].sceneId,'s2')
  assert.throws(()=>sceneMentions('pages 1–8',scenes),/does not exist/)
})

test('the CLI schema can preserve editable labels and title visibility in a replacement', () => {
  const art = schema.properties.story.anyOf[0].properties.scenes.items.properties.art
  assert.ok(art.required.includes('showTitle'))
  assert.ok(art.properties.layers.items.required.includes('label'))
  const patchScene = schema.properties.patches.items.properties.value.anyOf.find(v=>v.type==='object')
  assert.deepEqual(patchScene.properties.art, art)
})

test('changing the draw animation effect does not require repainting the scene', () => {
  const p = {scenes:[{id:'a',...cloudStory.story.scenes[0]}]}
  const patches = [{op:'scene',key:'effect',value:'draw',sceneId:'a'}]
  for(const instruction of ['Set the effect to draw','Apply the draw effect']){
    assert.doesNotThrow(()=>checkVisualEdit(patches,p,instruction))
  }
  assert.throws(()=>checkVisualEdit(patches,p,'Set the effect to draw and draw a small sun'))
})

test('a direct edit of a marked range must cover the range', () => {
  const scenes = ['one','two','three'].map(id=>({...cloudStory.story.scenes[0],id}))
  const body = {mode:'edit',project:{modelId:'fantasy',scenes},sceneId:'one',scope:'scene',prompt:'Retitle @scenes 2–3'}
  const change = sceneId=>({op:'scene',sceneId,key:'title',value:'A day in orbit'})
  assert.equal(validateResult({...cloudStory,patches:[change('two')]},body).status,'clarify')
  assert.equal(validateResult({...cloudStory,patches:[change('two'),change('three')]},body).status,'ready')
})
