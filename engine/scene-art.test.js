import test from 'node:test'
import assert from 'node:assert/strict'
import { createFantasyProject, createProject, defaultArtObject, drag, makeArtScene, makeScene, render, syncProject, text, validateArt } from './index.js'
import { drawCaption, narrationSeconds } from './art.js'
import { artFrame } from './scene-art.js'

const stage = {
  background:'#272633', layers: [
    {id:'comet',kind:'star',x:200,y:120,w:120,h:100,color:'#ffe255',toX:800,toY:420,motion:'move'},
    {id:'river',kind:'path',x:112,y:402,w:700,h:46,color:'#22bbaa',points:[[0,0],[300,40],[700,0]],motion:'still'}
  ]
}
const raw = { title:'A comet crosses the river',duration:7,narration:'A comet skims the river.',art:stage }

test('fantasy shots retain actual story art, narration, identity and author overrides', () => {
  const p = createFantasyProject('What if a comet could hear?',{story:{title:'The Listening Comet',premise:'The comet can hear the river.',scenes:[raw]}})
  const scene = p.scenes[0]
  assert.equal(p.modelId,'fantasy')
  assert.equal(p.title,'The Listening Comet')
  assert.equal(p.model.premise,'The comet can hear the river.')
  assert.deepEqual(p.validation,[])
  assert.equal(p.timeline[0].text,raw.narration)
  assert.equal(p.timeline[0].events[0].objectId,'comet')
  assert.equal(makeArtScene({...raw,id:scene.id}).id,scene.id)
  drag(p,scene,'comet',35,-18,3.5)
  scene.objects.comet.color='#ffaa00'
  scene.objects.comet.scale=1.4
  scene.narration='It listens to the current.'
  const reopened=syncProject(JSON.parse(JSON.stringify(p)))
  assert.equal(text(reopened,reopened.scenes[0]),'It listens to the current.')
  assert.deepEqual(reopened.scenes[0].objects.comet,{x:35,y:-18,scale:1.4,color:'#ffaa00'})
  assert.equal(defaultArtObject(scene,'comet').color,'#ffe255')
  assert.equal(stage.layers[0].x,200)
  assert.ok(makeScene('art','fantasy').art.layers.length)
})

test('time interpolation shares a transform with hit testing, including strokes of zero height', () => {
  const p = createProject()
  const scene = makeArtScene({...raw,type:'trial'},'jump')
  const layer = scene.art.layers[0]
  assert.equal(artFrame(layer,scene.objects.comet,0,7).x,200)
  assert.equal(artFrame(layer,scene.objects.comet,3.5,7).x,500)
  assert.equal(artFrame(layer,scene.objects.comet,7,7).x,800)
  const initialParams={...p.params}
  drag(p,scene,'comet',3,4,3.5)
  assert.deepEqual(p.params,initialParams)
  const c=new Proxy({measureText:() => ({width:99})},{get:(obj,key)=>obj[key] ?? (()=>{})})
  const hits=render(c,p,scene,3.5)
  assert.deepEqual(hits[0],{id:'comet',label:'Star',x:503,y:274,w:120,h:100})
  assert.equal(hits.at(-1).label,'Captions')
  const line = {...stage.layers[0],kind:'line',h:0,x:84,y:122,motion:'still'}
  const flat=makeArtScene({...raw,art:{...stage,layers:[line]}})
  assert.ok(render(c,p,flat,0)[0].h>0)
})

test('malformed generated art is rejected before rendering', () => {
  for (const changed of [{id:'caption'},{id:'constructor'},{kind:'path',points:[]},
    {motion:'move',toY:null},{kind:'text',text:''},{color:'transparent'}, {x:Infinity}]) {
    assert.ok(validateArt({...stage,layers:[{...stage.layers[0],...changed}]}).length)
  }
  assert.throws(()=>makeArtScene({...raw,art:{...stage,layers:[stage.layers[0],stage.layers[0]]}}),/duplicate/)
  assert.throws(()=>createFantasyProject('?',{story:{title:'Empty',scenes:[]}}),/at least one scene/)
})

test('captions wrap English words and paginate inside the subtitle band', () => {
  const calls = []
  const c = { measureText:s=>({width:s.length*10}), fillText:(...args)=>calls.push(args) }
  const sentence = 'One small cat waits for a cloud'
  drawCaption(c,sentence,640,675,32,'#ffffff',0,100)
  assert.deepEqual(calls.map(call=>call[0]),['One small','cat waits'])
  assert.ok(calls.every(([,x,y])=>x===640 && y>630 && y<720))
  calls.length=0
  drawCaption(c,sentence,640,675,32,'#ffffff',1,100)
  assert.deepEqual(calls.map(call=>call[0]),['for a','cloud'])
})

test('speech time counts English words and retains CJK timing in imported projects', () => {
  assert.equal(narrationSeconds('Wait for the silver cloud.'),2)
  assert.equal(narrationSeconds('等云来'),3/5.3)
  assert.equal(narrationSeconds('Go, 哈基米!'),1/2.5+3/5.3)
})
