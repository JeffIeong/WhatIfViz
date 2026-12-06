import {render,syncProject,text} from '../engine/index.js'
import {$,button,parameterPanel,assignParam,syncFields,readTime,clock,speak,silence} from './common.js'
const ctx=document.querySelector('canvas').getContext('2d'),nav=document.querySelector('nav')
const authored=story.scenes.map(s=>s.narration)
let time=0,playing=false,last=0,sound=true,spoken=-1
const total=story.timeline.at(-1).end
$('title').textContent=story.title
if(story.modelId==='fantasy'){
 $('factLabel').textContent='Story notes';$('sideLabel').textContent='In this world';$('again').hidden=true
}
$('facts').textContent=[story.question,...story.model.assumptions,...story.sources.map(s=>s.title+' '+s.url)].join('\n')
$('seek').max=total
function show(){
 const i=readTime(story,time),scene=story.scenes[i]
 render(ctx,story,scene,time-story.timeline[i].start)
 $('time').textContent=clock(time)+' / '+clock(total);$('seek').value=time
 $('play').textContent=playing?'Pause':time>=total?'Replay':'Play'
 Array.from(nav.children).forEach((b,k)=>b.classList.toggle('active',k===i))
 if(playing&&sound&&spoken!==i){spoken=i;speak(text(story,scene),story.timeline[i].end-time)}
}
function go(t,play){
 silence();playing=play;time=t;last=performance.now();spoken=-1;show()
}
function tick(ts){
 if(playing){
 time=Math.min(total,time+Math.max(0,ts-last)/1000);last=ts
 if(time>=total)go(total,false);else show()
 }
 requestAnimationFrame(tick)
}
function trial(){
 const i=story.scenes.findIndex(s=>['trial','contrast','explore'].includes(s.type))
 return Math.max(0,i)
}
story.scenes.forEach((s,i)=>nav.append(button(s.title,()=>go(story.timeline[i].start,true))))
parameterPanel(story,(key,value)=>{
 try{
 assignParam(story,key,value)
 story.scenes.forEach((s,i)=>s.narration=authored[i])
 syncProject(story)
 for(const issue of story.validation.filter(v=>v.level==='error')){
 const s=story.scenes.find(x=>x.id===issue.sceneId)
 if(s)s.narration=''
 }
 syncProject(story);$('error').textContent=''
 const i=trial();go(story.timeline[i].start+story.scenes[i].duration*.87,false)
 }catch(e){$('error').textContent=e.message}
 syncFields(story)
},()=>{})
$('play').onclick=()=>go(time===total?0:time,!playing)
$('again').onclick=()=>go(story.timeline[trial()].start,true)
$('reset').onclick=()=>go(0,true)
$('seek').oninput=e=>go(+e.target.value,false)
$('voice').onclick=()=>{sound=!sound;$('voice').textContent=sound?'Narration on':'Narration off';go(time,playing)}
show();requestAnimationFrame(tick)
