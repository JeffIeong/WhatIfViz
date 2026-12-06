import { narrationSeconds } from '/engine/art.js'
import {createProject,createFormulaProject,createFantasyProject,syncProject,makeScene,makeArtScene,defaultArtObject,render,text,drag} from '/engine/index.js'
import {$,el,button,fmt,clock,progress,readTime,speak,silence,parameterPanel,assignParam,syncFields,values} from './common.js'
import {verifyEditedFrames,UnchangedFrame} from './edit-preview.js'
const ctx=$('film').getContext('2d'),modal=$('modal'),body=$('content')
// Previously served clients may still be attached to the old local backend.
if(location.port==='4177' && !(await fetch('/api/version').then(r=>r.ok).catch(()=>false))){
 const next=new URL(location.href);next.port='4178'
 if(!next.searchParams.has('project')&&localStorage.getItem('whatif-project'))next.searchParams.set('project',localStorage.getItem('whatif-project'))
 location.replace(next)
 await new Promise(()=>{})
}
let p,index=0,time=0,mode='canvas',objectId='',hits=[],playing=false,voice=true,last=0
let undo=[],redo=[],before=null,sequence=0,dirty=false,saving=null,saveTimer,toastTimer,thumbTimer
const scene=()=>p.scenes[index],duration=()=>p.timeline.at(-1).end
const icons=()=>lucide.createIcons()
function icon(name){const node=el('i');node.dataset.lucide=name;return node}
function toast(message){
 $('toast').textContent=message;$('toast').hidden=false
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4000)
}
function fail(e){
 if(modal.open)body.append(el('p',e.message,'error'));else toast(e.message)
}
window.addEventListener('unhandledrejection',e=>fail(e.reason))
async function request(url,data,signal){
 const res=await fetch(url,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal}:{signal})
 const result=await res.json()
 if(!res.ok||(url==='/api/agent'&&result?.error))throw Error(result?.error||'Request failed (HTTP '+res.status+')')
 return result
}
function dialog(title){
 pause();$('modalTitle').textContent=title;body.replaceChildren()
 if(!modal.open)modal.showModal()
}
$('close').onclick=()=>modal.close()
const snapshot=()=>({data:structuredClone(p),index,time})
function begin(){if(!before)before=snapshot()}
function changed(){
 dirty=true;sequence++;$('saved').textContent='Saving…'
 clearTimeout(saveTimer);saveTimer=setTimeout(()=>save().catch(fail),450)
}
async function save(){
 clearTimeout(saveTimer)
 if(saving)await saving
 if(!dirty)return
 const id=p.id,version=sequence
 saving=request('/api/save',p).then(result=>{
  if(id!==p.id)return
  Object.assign(p,result)
  if(sequence===version){dirty=false;$('saved').textContent='Saved'}
 }).catch(e=>{$('saved').textContent='Save failed';throw e}).finally(()=>saving=null)
 await saving
 if(dirty)await save()
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
function commit(){
 if(!before)return
 undo.push(before);if(undo.length>60)undo.shift()
 before=null;redo=[];changed();refresh()
}
function edit(fn){
 pause();begin()
 try{fn();syncProject(p);commit()}catch(e){const state=before;before=null;if(state)restore(state);throw e}
}
function restore(state){
 pause();const revision=p.revision;p=state.data;p.revision=revision
 index=state.index;time=state.time;objectId='';setupFields();refresh();feed()
}
function history(from,to){
 if(!from.length)return
 to.push(snapshot());restore(from.pop());changed()
}
$('undo').onclick=()=>history(undo,redo)
$('redo').onclick=()=>history(redo,undo)
document.addEventListener('keydown',e=>{
 if(modal.open||['TEXTAREA','INPUT','SELECT'].includes(e.target.tagName))return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?$('redo').click():$('undo').click()}
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();$('play').click()}
})
function projectFrom(question,r){
 const proj=r.modelId==='fantasy'?createFantasyProject(question,r):r.modelId==='formula'?createFormulaProject(question,r):createProject(question)
 if(r.modelId==='jump'){
  Object.assign(proj.params,r.params)
  assignParam(proj,'gravityRatio',proj.params.gravityRatio)
  proj.sources.push(...r.sources)
 }
 proj.research={answer:r.answer,assumptions:r.assumptions||[],checks:r.checks||[],inference:r.inference,retrievedAt:r.retrievedAt||new Date().toISOString()}
 proj.initial=structuredClone(values(proj))
 if(proj.modelId==='jump'){
  const {baseline,trial}=syncProject(proj).worlds
  if(trial.contact===baseline.contact||trial.height>trial.wallHeight&&!trial.ok){
   const slot=proj.scenes.findIndex(s=>s.type==='compare')
   proj.scenes.splice(slot,0,makeScene('contrast'))
  }
  if(trial.contact==='short')proj.scenes.find(s=>s.type==='compare').metric='range'
 }
 if(proj.modelId!=='fantasy')for(const s of proj.scenes)s.duration=Math.max(s.duration,Math.ceil(narrationSeconds(text(proj,s)) + 0.5))
 return syncProject(proj)
}
async function openProject(project,isNew=false){
 if(p)await save()
 pause();p=syncProject(project);index=0;time=0;objectId='';mode='canvas';undo=[];redo=[];before=null;sequence++
 localStorage.setItem('whatif-project',p.id)
 window.history.replaceState(null,'','?project='+p.id)
 $('saved').textContent='Saved'
 if(isNew){changed();await save()}
 modal.close();setupFields();refresh();feed();tab(false);recent()
}
async function recent(){
 const data=await request('/api/projects')
 $('recent').replaceChildren(...data.slice(0,6).map(projectButton))
 icons()
}
function projectButton(item){
 const b=button(item.title,async()=>openProject(await request('/api/project/'+item.id)),item.id===p.id?'projectRow active':'projectRow')
 b.prepend(icon('clapperboard'));return b
}
$('projects').onclick=async()=>{
 dialog('My projects')
 const title=el('input');title.value=p.title;title.maxLength=60;title.setAttribute('aria-label','Project name')
 body.append(title,button('Save name',()=>{if(title.value.trim()){edit(()=>p.title=title.value.trim());modal.close();save().then(recent)}},'primary'),el('h3','Open a project'))
 const list=el('div');body.append(list)
 list.append(...(await request('/api/projects')).map(projectButton));icons()
}
function setupFields(){
 parameterPanel(p,(key,value)=>{
  pause();begin()
  try{
   assignParam(p,key,value);syncProject(p)
   if(!['trial','explore','explain','contrast','compare','setup'].includes(scene().type)){
    const i=p.scenes.findIndex(s=>s.type==='trial')
    if(i>=0){index=i;objectId=''}
   }
   time=scene().duration*.84
   syncFields(p);display();fields();scheduleStrip()
  }catch(e){syncFields(p);toast(e.message)}
 },commit)
}
$('reset').onclick=()=>edit(()=>{
 Object.assign(values(p),p.initial||createProject().params)
 p.startOffset=0
})
function refresh(){
 syncProject(p)
 const free=p.modelId==='fantasy'
 $('modelHeading').textContent=free?'Story mode':'Science model'
 $('worldHeading').textContent=free?'World building':'Compare scenarios'
 $('parameterSection').hidden=free
 $('modes').querySelector('[data-mode="simulation"]').hidden=free
 $('projectName').textContent=p.title;$('question').textContent=p.question
 $('modelName').textContent=free?'Fantasy story · View premise':p.model.name||'Projectile motion · Model and sources'
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
 $('seek').max=duration()
 time=Math.min(scene().duration,time)
 syncFields(p);display();strip();fields()
 if(!$('inspector').hidden)inspect()
 if(mode==='script')scriptView()
}
function display(){
 hits=render(ctx,p,scene(),time)
 const pos=p.timeline[index].start+time
 $('seek').value=pos;progress($('seek'));$('clock').textContent=clock(pos)+' / '+clock(duration())
 const selected=hits.find(h=>h.id===objectId)
 $('selection').hidden=!selected||playing
 if(selected)Object.assign($('selection').style,{left:selected.x/12.8+'%',top:selected.y/7.2+'%',width:selected.w/12.8+'%',height:selected.h/7.2+'%'})
}
function fields(){
 const s=scene()
 $('num').textContent=String(index+1).padStart(2,'0')
 $('sceneTitle').value=s.title;$('duration').value=s.duration;$('effect').value=s.effect
 const originalScript=s.art&&!s.boundTemplate
 $('narration').value=text(p,s);$('auto').textContent=originalScript?'Restore draft':s.narration?'Use model text':'Model narration';$('auto').disabled=!s.narration||(originalScript&&s.narration===s.script)
 $('warning').textContent=[...(s.art&&p.modelId!=='fantasy'?['This scene uses authored animation. Model parameters only affect the simulation.']:[]),...p.validation.filter(v=>v.sceneId===s.id).map(v=>v.message)].join(' ')
 $('validate').replaceChildren(icon(p.validation.length?'alert-triangle':'circle-check'),p.validation.length?p.validation.length+' to review':'Checks passed')
 $('validate').classList.toggle('warn',!!p.validation.length)
 $('delete').disabled=p.scenes.length===1;$('moveL').disabled=!index;$('moveR').disabled=index===p.scenes.length-1
 $('context').textContent=($('scope').value==='story'?'Entire story · Scene '+(index+1):'Scene '+(index+1))+'  ·  '+(hits.find(h=>h.id===objectId)?.label||s.title)
 $('count').textContent=p.scenes.length+(p.scenes.length===1?' scene':' scenes')
 for(const [i,b] of Array.from($('strip').children).entries())b.classList.toggle('active',i===index)
 for(const b of $('modes').children)b.classList.toggle('active',b.dataset.mode===mode)
 $('script').hidden=mode!=='script';$('frame').hidden=mode==='script'
 $('events').hidden=mode!=='simulation'
 if(mode==='simulation')eventPanel()
 icons()
}
function eventPanel(){
 const panel=$('events'),item=p.timeline[index],w=p.worlds.trial
 panel.replaceChildren()
 if(scene().art){panel.append(el('b','Authored scene'),el('span','The scene controls layer motion. See the model panel for experimental values.'));return}
 if(p.modelId==='formula'){
  const v=p.model.variable
  panel.append(el('b',p.model.formula),el('span',v.label+' '+fmt(v.variant)+' '+v.unit+' → '+w.outcome))
  return
 }
 if(item.events?.length){
  panel.append(el('b','Simulation time'))
  for(const event of item.events){
   const source=p.events[event.world].find(e=>e.type===event.type)
   const tag=scene().type==='contrast'?(event.world==='trial'?'Trial · ':'Earth · '):''
   panel.append(button(tag+source.label+' '+fmt(event.physicalTime)+'s',()=>select(index,event.mediaTime-item.start),'outline'))
  }
 }else panel.append(button('View trial events',()=>{const i=p.scenes.findIndex(s=>s.type==='trial');if(i>=0)select(i);else toast('Add a trial scene first.')},'outline'))
 const limit=w.criticalRatio>0?'The jump clears the wall below '+fmt(w.criticalRatio)+' g':'The wall cannot be cleared with the current speed and dimensions'
 panel.append(el('small',limit+' (approx.)'))
}
function strip(){
 clearTimeout(thumbTimer)
 const old=$('strip').scrollLeft
 $('strip').replaceChildren(...p.scenes.map((s,i)=>{
  const b=button('',()=>select(i),i===index?'active':'')
  b.title=s.title;b.draggable=true
  const img=el('canvas');img.width=280;img.height=158
  const g=img.getContext('2d');g.scale(280/1280,158/720);render(g,p,s,s.duration*.62)
  b.append(img,el('span',(i+1)+'  '+s.title),el('em',fmt(s.duration)+'s'))
  b.ondragstart=e=>e.dataTransfer.setData('text/plain',s.id)
  b.ondragover=e=>{e.preventDefault();b.classList.add('over')}
  b.ondragleave=()=>b.classList.remove('over')
  b.ondrop=e=>{e.preventDefault();b.classList.remove('over');move(p.scenes.findIndex(s=>s.id===e.dataTransfer.getData('text/plain')),i)}
  return b
 }))
 $('strip').scrollLeft=old
}
function scheduleStrip(){clearTimeout(thumbTimer);thumbTimer=setTimeout(strip,100)}
function select(i,t=0,keep=false){
 if(!keep)pause()
 index=i;time=t;objectId=''
 display();fields()
 if(!$('inspector').hidden)inspect()
 const b=$('strip').children[i]
 if(b)$('strip').scrollLeft=Math.max(0,b.offsetLeft-$('strip').children[0].offsetLeft-$('strip').clientWidth/2+b.clientWidth/2)
}
function move(from,to){
 if(from<0||to<0||to>=p.scenes.length||from===to)return
 edit(()=>{p.scenes.splice(to,0,p.scenes.splice(from,1)[0]);index=to;time=0;objectId=''})
}
function insert(s,at=index){
 p.scenes.splice(at+1,0,s);index=at+1;time=0;objectId=''
}
$('moveL').onclick=()=>move(index,index-1)
$('moveR').onclick=()=>move(index,index+1)
$('delete').onclick=()=>edit(()=>{p.scenes.splice(index,1);index=Math.min(index,p.scenes.length-1);objectId='';time=0})
$('duplicate').onclick=()=>edit(()=>insert({...structuredClone(scene()),id:crypto.randomUUID()}))
$('add').onclick=()=>{
 dialog('Insert after this scene')
 if(p.modelId==='fantasy'){
  const s=makeScene('art',p.modelId)
  body.append(button('Insert a blank scene',()=>{edit(()=>insert(s));modal.close();select(index)},'choice'))
  body.append(button('Describe a new scene…',()=>{modal.close();tab(false);$('task').value='edit';$('prompt').value='After this scene, add a shot showing ';$('prompt').focus()},'choice'))
  return
 }
 for(const type of ['intro','baseline','setup','trial','contrast','compare','explain','explore']){
  const s=makeScene(type,p.modelId)
  body.append(button(s.title,()=>{edit(()=>insert(s));modal.close();select(index)},'choice'))
 }
}
for(const [id,key] of Object.entries({sceneTitle:'title',duration:'duration',effect:'effect',narration:'narration'})){
 $(id).onchange=e=>edit(()=>{
  const value=e.target.value.trim()
  scene()[key]=key==='duration'?Math.min(120,Math.max(2,Number(value)||6)):key==='title'?value||scene().title:value
 })
}
$('auto').onclick=()=>edit(()=>{scene().narration='';if(scene().boundTemplate)scene().script=''})
function scriptView(){
 $('script').replaceChildren(...p.scenes.map((s,i)=>{
  const b=button(text(p,s),()=>{mode='canvas';select(i)})
  b.prepend(el('b',(i+1)+' · '+s.title));return b
 }))
}
for(const b of $('modes').children)b.onclick=()=>{
 pause();mode=b.dataset.mode
 if(mode==='script')scriptView()
 if(mode==='simulation'){
  const i=p.scenes.findIndex(s=>s.type==='trial')
  if(i>=0)select(i,p.scenes[i].duration*.48)
  else toast('Add a trial scene to watch the simulated motion.')
 }
 fields()
}
function pause(){
 playing=false;silence()
 $('play').replaceChildren(icon('play'));$('play').setAttribute('aria-label','Play');icons()
}
function narrate(){if(voice)speak(text(p,scene()),scene().duration-time)}
$('play').onclick=()=>{
 if(playing){pause();return}
 if(mode==='script'){mode='canvas';fields()}
 if(time>=scene().duration-.02)select((index+1)%p.scenes.length)
 playing=true;last=performance.now();$('play').replaceChildren(icon('pause'));$('play').setAttribute('aria-label','Pause');icons();narrate()
}
function tick(stamp){
 if(playing){
  time+=Math.max(0,stamp-last)/1000;last=stamp
  if(time>=scene().duration){
   if(index===p.scenes.length-1){time=scene().duration;pause()}
   else{select(index+1,0,true);narrate()}
  }
  display()
 }
 requestAnimationFrame(tick)
}
$('prev').onclick=()=>select(Math.max(0,index-1))
$('next').onclick=()=>select(Math.min(p.scenes.length-1,index+1))
$('seek').oninput=e=>{const pos=+e.target.value,i=readTime(p,pos);select(i,pos-p.timeline[i].start)}
$('sound').onclick=()=>{voice=!voice;silence();$('sound').replaceChildren(icon(voice?'volume-2':'volume-x'));icons();if(playing)narrate()}
$('expand').onclick=()=>{if(!playing)$('play').click();$('film').requestFullscreen()}


function tab(props){
 $('assistant').classList.toggle('active',!props);$('properties').classList.toggle('active',props)
 $('chat').hidden=props;$('inspector').hidden=!props
 if(props)inspect()
}
$('assistant').onclick=()=>tab(false)
$('properties').onclick=()=>tab(true)
function inspect(){
 const target=$('inspector'),s=scene()
 target.replaceChildren(el('h2','Canvas objects'))
 const list=el('select');list.setAttribute('aria-label','Canvas objects')
 for(const h of hits)list.add(new Option(h.label,h.id))
 if(!hits.some(h=>h.id===objectId))objectId=hits[0]?.id||''
 list.value=objectId;list.onchange=()=>{objectId=list.value;display();fields();inspect()}
 target.append(list)
 if(!objectId)return
 const o=s.objects[objectId]
 const physical=!s.art&&p.modelId==='jump'&&['trial','baseline','contrast'].includes(s.type)
 const row=(name,input)=>{
  const l=el('label',name,'row');l.append(input);target.append(l)
 }
 if(physical&&objectId==='wall'){
  target.append(el('p','Drag vertically to change wall height or horizontally to move the wall.'))
  target.append(el('p',fmt(p.params.wallHeight)+' m high · '+fmt(p.params.wallX)+' m from launch'))
 }
 if(physical&&objectId==='cat')target.append(el('p','Drag Hajimi sideways to move the launch point in both scenarios.'))
 if(physical&&objectId==='trajectory')target.append(el('p','Change launch speed or gravity in the parameter panel to adjust the trajectory.'))
 if(physical&&s.effect!=='none'){
  const delay=el('input')
  Object.assign(delay,{type:'number',min:0,max:70,step:1,value:Math.round((s.launchAt??.12)*100)})
  delay.onchange=()=>edit(()=>{s.launchAt=Math.min(70,Math.max(0,Number(delay.value)))/100;time=s.duration*s.launchAt})
  row('Launch time (% of scene)',delay)
 }
 {
  const color=el('input');color.type='color';color.value=o.color
  color.oninput=()=>{begin();o.color=color.value;display()}
  color.onchange=commit;row('Color',color)
 }
 if(!(physical&&objectId==='wall')){
  const range=el('input');Object.assign(range,{type:'range',min:.35,max:2,step:.05,value:o.scale})
  range.oninput=()=>{begin();o.scale=+range.value;progress(range);display()};range.onchange=commit
  progress(range);row(objectId==='trajectory'&&(physical||p.modelId==='formula'&&s.type!=='setup')?'Line width':'Scale',range)
 }
 if(s.art){
  const bg=el('input');bg.type='color';bg.value=s.art.background
  bg.oninput=()=>{begin();s.art.background=bg.value;display()};bg.onchange=commit;row('Background',bg)
  const layer=s.art.layers.find(l=>l.id===objectId)
  if(layer){
   const motion=el('select')
   for(const [k,label] of [['still','Still'],['move','Move'],['pulse','Pulse'],['bounce','Bounce']])motion.add(new Option(label,k))
   motion.value=layer.motion||'still'
   motion.onchange=()=>edit(()=>{layer.motion=motion.value;if(motion.value==='move'){if(!Number.isFinite(layer.toX)||layer.toX===layer.x)layer.toX=Math.min(1220,layer.x+130);layer.toY??=layer.y}})
   row('Layer motion',motion)
   if(layer.kind==='text'){
    const copy=el('input');copy.value=layer.text;copy.onchange=()=>{if(copy.value.trim())edit(()=>layer.text=copy.value.trim())};row('On-screen text',copy)
   }
  }
 }
 if(!s.art&&s.type==='compare'&&p.modelId==='jump'){
  const metric=el('select')
  for(const [k,l] of [['height','Peak height'],['flight','Time aloft'],['range','Range without wall']])metric.add(new Option(l,k))
  metric.value=s.metric;metric.onchange=()=>edit(()=>s.metric=metric.value);row('Chart metric',metric)
 }
 target.append(button('Reset object style',()=>edit(()=>s.objects[objectId]=s.art?defaultArtObject(s,objectId):makeScene(s.type,p.modelId).objects[objectId]),'outline'))
 target.append(el('h3',s.art?'Scene layers':'Data bindings'))
 target.append(el('p',s.bindings?.[objectId] instanceof Array?s.bindings[objectId].join(' · '):s.bindings?.[objectId]||s.title))
 target.append(button('Edit with assistant',()=>{tab(false);$('task').value='edit';$('task').onchange();$('scope').value='scene';$('prompt').focus();fields()},'tint'))
 display();fields()
}
function point(e){
 const rect=$('film').getBoundingClientRect()
 return [(e.clientX-rect.left)*1280/rect.width,(e.clientY-rect.top)*720/rect.height]
}
function hit([x,y]){return hits.findLast(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h)}
let pointer
$('film').onpointerdown=e=>{
 pause();const pos=point(e);objectId=hit(pos)?.id||''
 if(objectId){pointer=pos;$('film').setPointerCapture(e.pointerId);tab(true)}
 display();fields()
}
$('film').onpointermove=e=>{
 const pos=point(e)
 if(!pointer){$('film').style.cursor=hit(pos)?'grab':'default';return}
 if(!scene().art&&objectId==='trajectory'&&p.modelId==='jump'&&['baseline','trial','contrast'].includes(scene().type))return
 begin();drag(p,scene(),objectId,pos[0]-pointer[0],pos[1]-pointer[1],time)
 pointer=pos;syncProject(p);syncFields(p);display()
}
$('film').onlostpointercapture=()=>{pointer=null;commit()}
function sources(container,items){
 for(const s of items||[]){
  if(!/^https?:\/\//i.test(s.url))continue
  const a=el('a',s.title);a.href=s.url;a.target='_blank';a.rel='noreferrer'
  const block=el('p');block.append(a,el('br'),el('small',s.locator||''));container.append(block)
 }
}
$('science').onclick=()=>{
 dialog(p.modelId==='fantasy'?'Story premise':'Model and sources')
 if(p.modelId==='fantasy'){body.append(el('h3',p.title),el('p',p.model.premise||p.question),...(p.model.assumptions||[]).map(a=>el('p',a)));return}
 body.append(el('h3',p.model.name||'Projectile motion under constant gravity'))
 for(const equation of p.model.equations||[p.model.formula])body.append(el('div',equation))
 for(const a of p.model.assumptions)body.append(el('p',a))
 if(p.research){
  body.append(el('h3','Research notes'),el('p',p.research.answer))
  for(const check of p.research.checks||[])body.append(el('p',check.name+' · '+check.detail))
 }
 sources(body,p.sources)
}
$('validate').onclick=()=>{
 dialog(p.modelId==='fantasy'?'Scene checks':'Model and playback checks')
 body.append(el('p',p.validation.length?'Review the following items.':p.modelId==='fantasy'?'Layers, timing and narration passed the structural checks.':'Model parameters, events and linked narration passed the checks.'))
 for(const v of p.validation){
  const i=p.scenes.findIndex(s=>s.id===v.sceneId)
  body.append(button((i<0?'Project':'Scene '+(i+1))+' · '+v.message,()=>{modal.close();if(i>=0)select(i)},'choice'))
 }
 if(p.modelId==='fantasy'){body.append(el('p','Physics checks apply only to science projects.'));return}
 body.append(el('h3','Scenario differences'))
 for(const d of p.differences)body.append(el('div',d.label+' · '+({added:'Added',removed:'Removed',changed:'Changed'}[d.change])+(d.deltaTime!=null?' '+fmt(d.deltaTime)+' s':'')+(d.delta!=null?' '+fmt(d.delta):'')))
 body.append(el('p','Custom narration is checked against known events and values. Video export measures the recorded speech duration.'))
}
let busy=null
function inferenceLabel(meta){
 const name=meta?.reportedModel?'Model '+meta.reportedModel:meta?.requestedModel?'Requested model '+meta.requestedModel:'Default Codex CLI model (name unavailable)'
 const effort={low:'low',medium:'medium',high:'high',xhigh:'very high',ultra:'maximum'}[meta?.reasoningEffort]
 return name+(effort?' · Reasoning effort · '+effort:'')
}
function feed(){
 const f=$('feed');f.replaceChildren()
 const message=el('div',undefined,'bot'),line=el('div',undefined,'row'),logo=el('span',undefined,'aiLogo')
 logo.append(icon('sparkles'));line.append(logo,'WhatIfViz assistant');message.append(line,'Describe a change to a character, setting or action. Choose Entire story to edit several scenes together. Undo restores the previous version.')
 const ideas=el('div',undefined,'suggestions')
 const formula=p.modelId==='formula',free=p.modelId==='fantasy'
 for(const [symbol,name,prompt,task] of [
  ['palette','Redraw this scene','Redraw this scene as a wide shot at dusk. Show the setting sun and silhouettes. Bring the main character in from the left and update the narration.','edit'],
  ['message-circle-question',free?'Explore the premise':'Explain the results',free?'What rules make this world unusual?':formula?'Why do the two calculations give different results?':'How can the cat hit the wall if its peak height is above the top?','ask'],
  ['list-plus','Add the next scene','Add a close-up after this scene. Show the character reacting to the outcome and write one line of narration.','edit']]){
  const b=button(name,()=>{$('prompt').value=prompt;$('task').value=task;$('task').onchange();$('prompt').focus()})
  b.prepend(icon(symbol));ideas.append(b)
 }
 f.append(message,ideas)
 for(const msg of p.chat||[]){
  const item=el('div',msg.text,msg.role);sources(item,msg.sources)
  if(msg.receipt)item.append(el('small',msg.receipt,'modelStamp'))
  if(msg.inference)item.append(el('small',inferenceLabel(msg.inference),'modelStamp'))
  f.append(item)
 }
 if(busy)f.append(el('p','Codex is working…'))
 f.scrollTop=f.scrollHeight;icons()
}
function applyPatch(patch){
 const {op,key,value,sceneId,objectId:oid}=patch
 const i=p.scenes.findIndex(s=>s.id===sceneId),s=p.scenes[i]
 if(op==='param'){assignParam(p,key,value);return null}
 if(op==='project'){
  if(key==='title'){p.title=value;if(p.modelId==='fantasy'){p.model.name=value;p.model.title=value}}
  else if(key==='premise'&&p.modelId==='fantasy')p.model.premise=value
  else throw Error('This project field cannot be edited.')
  return null
 }
 if(i<0)throw Error('That scene no longer exists. Select a scene and try again.')
 if(op==='insert'||op==='insertScene'){
  const created=op==='insertScene'?makeArtScene(value,p.modelId):makeScene(value,p.modelId)
  p.scenes.splice(i+1,0,created);return created.id
 }
 if(op==='replaceScene'){
  const replacement=makeArtScene({...value,id:s.id,type:s.type},p.modelId)
  if(p.modelId!=='fantasy'&&(!s.art||s.boundTemplate)){
   replacement.boundTemplate=true
   if(s.metric)replacement.metric=s.metric
   if(s.recipe)replacement.recipe=s.recipe
   const normalize=line=>line.replace(/[\p{P}\s]/gu,'')
   if(!s.narration&&!s.script&&normalize(value.narration)===normalize(text(p,s))){
    replacement.narration='';replacement.script=''
   }
  }
  p.scenes[i]=replacement
 }
 else if(op==='deleteScene'){p.scenes.splice(i,1);return null}
 else if(op==='moveScene')p.scenes.splice(value,0,p.scenes.splice(i,1)[0])
 else if(op==='scene')s[key]=value
 else if(op==='object')s.objects[oid][key]=value
 else throw Error('This scene edit could not be applied.')
 return sceneId
}
$('scope').onchange=()=>fields()
$('task').onchange=()=>{$('scope').hidden=$('task').value==='ask'}
function requestScope(prompt){
 // Respect an explicitly film-wide instruction even with one shot selected.
 if(/\b(?:only|just)\s+(?:(?:edit|change|update|redraw)\s+)?(?:this|the current|the selected)\s+(?:scene|shot|page)\b/i.test(prompt))return 'scene'
 if(/\b(?:the (?:entire|whole) (?:story|film|video|animation|short)|all (?:the )?(?:scenes|shots|pages)|every (?:scene|shot|page))\b/i.test(prompt))return 'story'
 return $('scope').value
}
function applyEdits(patches,selected){
 let receipt=''
 edit(()=>{
  const affected=patches.map(applyPatch).filter(Boolean)
  if(!p.scenes.length)throw Error('Keep at least one scene in the story.')
  syncProject(p)
  verifyEditedFrames(before.data,p,patches)
  const first=affected.find(id=>p.scenes.some(s=>s.id===id))
  const next=p.scenes.findIndex(s=>s.id===(first||selected))
  index=next>=0?next:Math.min(index,p.scenes.length-1)
  time=scene().duration*.5;objectId='';mode='canvas'
  const names={replaceScene:'Redrawn',insertScene:'Added',insert:'Added',deleteScene:'Deleted',moveScene:'Move',object:'Object style',param:'Model parameters',scene:'Scene properties',project:'Project settings'}
  const counts=new Map()
  for(const {op} of patches){const label=names[op];counts.set(label,(counts.get(label)||0)+1)}
  receipt=Array.from(counts,([label,n])=>label+' × '+n).join(' · ')+' · Undo available'
 })
 return receipt
}
async function send(){
 if(busy){busy.abort();return}
 const prompt=$('prompt').value.trim(),task=$('task').value
 if(!prompt)return
 pause();busy=new AbortController();$('prompt').value=''
 const id=p.id,version=sequence,selected=scene().id,scope=requestScope(prompt)
 $('send').replaceChildren(icon('square'))
 p.chat??=[];p.chat.push({role:'human',text:prompt});feed()
 try{
  const selectedObject=objectId
  let result,receipt='',renderFeedback=''
  for(let attempt=0;attempt<2;attempt++){
   result=await request('/api/agent',{mode:task,prompt,project:p,sceneId:selected,objectId:selectedObject,scope,renderFeedback},busy.signal)
   if(id!==p.id)return
   if(result.patches.length&&(sequence!==version||before))throw Error('The project changed during this edit. Send the request again.')
   try{
    if(result.status==='ready'&&result.patches.length)receipt=applyEdits(result.patches,selected)
    break
   }catch(e){
    if(!(e instanceof UnchangedFrame)||attempt>0)throw e
    renderFeedback=e.message;toast('No visible change in the first draft. Redrawing…')
   }
  }
  p.chat.push({role:'bot',text:result.answer,sources:result.sources,inference:result.inference,receipt,applied:!!receipt,status:result.status==='ready'?(receipt?'applied':'answered'):result.status})
  if(result.inference)$('connection').textContent='Local Codex · '+inferenceLabel(result.inference)
 }catch(e){
  if(id===p.id){p.chat.push({role:'bot',text:busy.signal.aborted?'Request stopped.':e.message,status:'failed'});$('prompt').value=prompt}
 }finally{
  busy=null;$('send').replaceChildren(icon('arrow-up'))
  if(id===p.id)changed()
  feed()
 }
}
$('send').onclick=send
$('prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}}
$('new').onclick=()=>{
 dialog('New story')
 const genre=el('select');genre.id='genre';genre.setAttribute('aria-label','Story mode')
 for(const [k,label] of [['auto','Automatic'],['science','Science'],['fantasy','Fantasy']])genre.add(new Option(label,k))
 const hint=el('small'),prompt=el('textarea');prompt.rows=4
 genre.onchange=()=>{
  hint.textContent={auto:'Let the prompt determine whether to use a model or a fantasy storyboard.',science:'Find sources, check the model and build scenes you can recalculate.',fantasy:'Describe the rules of an imaginary world to create its scenes and narration.'}[genre.value]
  prompt.placeholder=genre.value==='science'?'What happens to a pendulum’s period if its length doubles?':'If the night sky were an ocean, how would a cat deliver the mail?'
 };genre.onchange()
 const status=el('p'),start=button('Generate story',async()=>{
  if(!prompt.value.trim())return prompt.focus()
  const ctl=new AbortController()
  modal.addEventListener('close',()=>ctl.abort(),{once:true})
  const q=prompt.value.trim();start.disabled=true;prompt.disabled=true;genre.disabled=true
  status.textContent=genre.value==='fantasy'?'Designing characters and composing scenes…':genre.value==='science'?'Finding sources, checking the model and calculating both scenarios…':'Reading the prompt and choosing a story mode…'
  try{
   const r=await request('/api/agent',{mode:'create',prompt:q,genre:genre.value},ctl.signal)
   if(!modal.open||ctl.signal.aborted)return
   if(r.status!=='ready'){status.textContent=r.answer;sources(status,r.sources);return}
   await openProject(projectFrom(q,r),true)
   toast(r.modelId==='fantasy'?'Your fantasy story is ready to edit.':'Story created. Open the model to see its formula and sources.')
  }catch(e){status.textContent=e.message}
  finally{start.disabled=false;prompt.disabled=false;genre.disabled=false}
 },'primary')
 body.append(genre,hint,prompt,start,status,el('h3','Start from an example'))
 for(const [id,name,fallback] of [['cloud-story','Fantasy · The Moon Sneezes','If the Moon sneezes, what happens to the clouds?'],['jump','Science · Hajimi’s Gravity Jump'],['pendulum','Science · A Longer Pendulum']]){
  body.append(button(name,async()=>{
   if(start.disabled)return
   const r=await request('/agent/examples/'+id+'.json')
   await openProject(projectFrom(r.question||fallback,r),true)
  },'choice'))
 }
 const file=el('input');file.type='file';file.accept='.json'
 file.onchange=async()=>{
  if(!file.files[0])return
  const data=JSON.parse(await file.files[0].text())
  if(data.spec!=='WhatIfSpec'||!data.scenes?.length)throw Error('Select a WhatIfSpec project file.')
  const copy=syncProject({...data,id:crypto.randomUUID(),revision:0})
  await openProject(copy,true)
 }
 body.append(el('h3','Import a WhatIfSpec project'),file);prompt.focus()
}
function download(url,name){
 const a=el('a');a.href=url;a.download=name;a.click()
}
let videoJob
async function output(kind,preview=false){
 if(p.validation.some(v=>v.level==='error'))return $('validate').click()
 await save()
 let job=kind==='video'&&videoJob?.revision===p.revision&&videoJob?.project===p.id?videoJob:null
 if(!job){
  const project=structuredClone(p)
  delete project.chat
  if(project.research)delete project.research.inference
  const result=await request('/api/export',{kind,project})
  job={id:result.id,revision:p.revision,project:p.id,name:p.title}
  if(kind==='video')videoJob=job
 }
 const heading=kind==='video'?'Export MP4':'Build interactive story'
 dialog(heading)
 const bar=el('progress');bar.max=100
 const status=el('p','Preparing scenes and narration…')
 body.append(bar,status)
 for(;;){
  const state=await request('/api/job/'+job.id)
  if(state.error){if(kind==='video')videoJob=null;throw Error(state.error)}
  bar.value=state.progress;status.textContent=heading+' · '+bar.value+'%'
  if(state.url){
   if(!status.isConnected||!modal.open){toast('Export complete. Open Export to see the result.');return}
   if(preview){
    modal.classList.add('wide');$('modalTitle').textContent='Viewer preview'
    const frame=el('iframe');frame.src=state.url;frame.title='Viewer preview'
    body.replaceChildren(frame)
   }else{
    status.textContent='Created '+job.name
    const name=job.name+(kind==='video'?'.mp4':'.html')
    body.append(button('Download '+name,()=>download(state.url,name),'primary'))
    if(state.board)body.append(button('Download storyboard',()=>download(state.board,job.name+'.jpg'),'outline'))
    else {const a=el('a','Open interactive story','link');a.target='_blank';a.href=state.url;body.append(a)}
   }
   return
  }
  await new Promise(resolve=>setTimeout(resolve,kind==='video'?750:130))
 }
}
modal.addEventListener('close',()=>{modal.classList.remove('wide');body.replaceChildren();silence()})
$('preview').onclick=()=>output('html',true)
$('export').onclick=()=>{
 dialog('Export project')
 body.append(button('Interactive story · Standalone HTML',()=>output('html'),'choice'),button('Narrated film · English MP4 and storyboard',()=>output('video'),'choice'),button('Editable project · WhatIfSpec JSON',()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}))
  download(url,p.title+'.json');setTimeout(()=>URL.revokeObjectURL(url),5000)
 },'choice'))
}
icons()
request('/api/status').then(r=>{$('connection').textContent=r.message+(r.loggedIn?' · '+inferenceLabel({requestedModel:r.inferenceModel,reasoningEffort:r.reasoningEffort}):'')})
const previous=new URLSearchParams(location.search).get('project')||localStorage.getItem('whatif-project')
const existing=previous?await request('/api/project/'+previous):null
if(existing)await openProject(existing)
else{
 const sample=await request('/agent/examples/jump.json')
 await openProject(projectFrom(sample.question,sample),true)
}
requestAnimationFrame(tick)
