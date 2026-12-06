import { narrationSeconds } from '../engine/art.js'
export const $=id=>document.getElementById(id)
export const fmt=x=>String(Number(x.toFixed(4)))
export const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
export function el(tag,content,cls){
 const e=document.createElement(tag)
 if(content!==undefined)e.textContent=content
 if(cls)e.className=cls
 return e
}
export function button(label,fn,cls){
 const b=el('button',label,cls);b.onclick=fn;return b
}
export function progress(input){
 const ratio=(Number(input.value)-Number(input.min))/(Number(input.max)-Number(input.min))
 input.style.setProperty('--pos',ratio*100+'%')
}
export function controls(p){
 if(p.modelId==='fantasy')return []
 if(p.modelId==='formula'){
  const v=p.model.variable
  return ['variant','baseline'].map((key,i)=>[key,(i?'Baseline ':'Trial ')+v.label,v.min,v.max,(v.max-v.min)/200,v.unit])
 }
 return [['gravityRatio','Surface gravity',.1,3,.001,'g'],['wallHeight','Wall height',.1,3,.01,'m'],['wallX','Distance to wall',.2,5,.01,'m'],['wallWidth','Wall width',.05,2,.01,'m'],['vx','Horizontal launch speed',1,6,.01,'m/s'],['vy','Vertical launch speed',1,8,.01,'m/s'],['mass','Planet mass',.025,12,.001,'× Earth'],['radius','Planet radius',.5,2,.01,'× Earth']]
}
export function values(p){return p.modelId==='formula'?p.model.variable:p.params}
export function assignParam(p,key,value){
 const v=values(p)
 if(!Number.isFinite(value)||!Object.hasOwn(v,key))throw Error('Invalid parameter')
 if(p.modelId==='formula'){v[key]=value;return}
 if(key==='mass'||key==='radius'){
  const g=key==='mass'?value/v.radius**2:v.mass/value**2
  if(g<.1||g>3)throw Error('Keep surface gravity between 0.1 and 3 g.')
  v.gravityRatio=g
 }
 v[key]=value
 if(key==='gravityRatio')v.mass=v.gravityRatio*v.radius**2
}
export function parameterPanel(p,change,commit){
 const block=$('params');block.replaceChildren()
 const more=el('details');more.append(el('summary','More parameters'))
 for(const [index,[key,label,min,max,step,unit]] of controls(p).entries()){
  const node=el('div',undefined,'param'),head=el('div',undefined,'row'),field=el('span')
  const number=el('input'),slider=el('input')
  for(const [input,type] of [[number,'number'],[slider,'range']]){
   Object.assign(input,{type,min,max,step:type==='number'?'any':step,id:key+'-'+type})
   input.setAttribute('aria-label',label+(type==='number'?' value':' slider'))
  }
  number.onchange=()=>{
   if(number.value===''||!number.checkValidity()){syncFields(p);return}
   change(key,Number(number.value));commit()
  }
  slider.oninput=()=>change(key,Number(slider.value));slider.onchange=commit
  field.append(number,unit);head.append(label,field);node.append(head,slider)
  ;(index<3?block:more).append(node)
 }
 if(more.children.length>1)block.append(more)
 syncFields(p)
}
export function syncFields(p){
 for(const [key] of controls(p)){
  const v=values(p)[key],range=$(key+'-range')
  range.value=v;progress(range);$(key+'-number').value=Number(v.toPrecision(6))
 }
 const {baseline,trial}=p.worlds
 const list=$('worlds');list.replaceChildren()
 if(p.modelId==='fantasy'){
  list.append(el('p',p.model.premise||p.question))
  return
 }
 for(const [i,w] of [baseline,trial].entries()){
  const row=el('div',undefined,'row'),name=el('span')
  name.append(el('i',undefined,i?'dot trial':'dot'),i?'Trial':'Baseline')
  row.append(name,el('b',w.outcome));list.append(row)
 }
}
export function readTime(p,time){
 const i=p.timeline.findIndex(s=>s.end>time)
 return i===-1?p.scenes.length-1:i
}
export function silence(){window.speechSynthesis?.cancel()}
export function speak(line,duration){
 silence()
 if(!window.speechSynthesis||!line)return
 const u=new SpeechSynthesisUtterance(line)
 u.lang='en-US'
 const voices=window.speechSynthesis.getVoices()
 const preferred=voices.find(v=>/^en-US$/i.test(v.lang))||voices.find(v=>/^en(?:-|$)/i.test(v.lang))
 if(preferred){u.lang=preferred.lang;u.voice=preferred}
 u.rate=Math.min(1.8,Math.max(1,narrationSeconds(line)/Math.max(0.1,duration)))
 window.speechSynthesis.speak(u)
}
