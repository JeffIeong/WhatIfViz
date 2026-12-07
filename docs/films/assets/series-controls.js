const get=id=>root.querySelector('#'+id)
const filmId = document.body.dataset.film
const filmIndex = ['moon-escape','ant-size','earth-tunnel','infinite-cats'].indexOf(filmId)
const chapters=[
 ["Question","First orbit","Mass loss","New orbit","Three outcomes","Escape speed"],
 ["Breakfast table","Compare heights","Area and volume","On the scales","Meet the drop","Tip the balance"],
 ["The tunnel","Falling","At the center","The far side","Double density","Add drag"],
 ["Meet the cats","Full sofa","A thousand cats","Doubling","Food for a day","Enough to eat?"]
]
const samples=[
 [["Keep 75%",75],["Keep 50%",50],["Keep 30%",30]],
 [['5 mm',5],['10.2 mm',10.2],['10.3 mm',10.3],['11 mm',11]],
 [["No drag",0],["Light drag",.1],["Strong drag",.7]],
 [["Back to one",0],["Pet once",null],["Pet 20 times",20]]
]
let tab=0,ep,params,sec=0,running=false,stamp=0,muted=false,reading=-1,audio=null,paused=false,preview=false
const state=defaults(episode)
const scene=()=>Math.min(5,Math.floor(sec/7))
function stopSound(){
 if(audio)audio.pause()
 audio=null
 if(reading>=0&&window.speechSynthesis){window.speechSynthesis.cancel();if(window.speechSynthesis.paused)window.speechSynthesis.resume()}
 reading=-1;paused=false
}
function speak(){
 stopSound()
 const i=scene(),text=ep.lines(params)[i]
 reading=i
 if(muted)return
 const synth=()=>{
 if(running&&!muted&&scene()===i&&window.speechSynthesis&&window.SpeechSynthesisUtterance){
 const u=new SpeechSynthesisUtterance(text)
 u.lang='en-US';u.rate=1.12;window.speechSynthesis.speak(u)
 }}
 synth()
}
function refresh(){
 paint(ep,params,sec)
 get('timeline').value=sec
 get('time').textContent='0:'+String(Math.floor(sec)).padStart(2,'0')+' / 0:42'
 get('play').textContent=running?"Pause":sec>=42?"Replay":preview?"Play this scene":"Play"
 ;[...get('chapters').children].forEach((b,i)=>b.setAttribute('aria-pressed',scene()===i))
}
function seek(to,auto=false,isPreview=false){
 preview=isPreview
 stopSound();sec=to;running=auto;stamp=performance.now()
 if(running)speak()
 refresh()
}
function tick(ts){
 if(running){
 sec=Math.min(42,sec+Math.max(0,ts-stamp)/1000);stamp=ts
 if(sec>=42){running=false;stopSound()}
 else if(scene()!==reading)speak()
 refresh()
 }
 requestAnimationFrame(tick)
}
function info(){
 const p=params
 if(tab===0)return p.mass===100?"The original circular orbit is unchanged.":p.mass>50?"The orbit is an ellipse. The Moon will return.":p.mass===50?"Right at the threshold: the Moon is moving at escape speed.":"The orbit is a hyperbola. The Moon escapes."
 if(tab===1){
 const m=65e6*(p.height/1700)**3
 return "Your mass is "+fmt(m)+" mg. The drop is 14.14 mg. "+(m<4.5*Math.PI?"The drop is heavier.":"You are heavier.")}
 if(tab===2)return "One way without drag takes about "+(Math.PI*Math.sqrt(6371000/(9.81*p.density))/60).toFixed(1)+" minutes. "+(p.drag?"The swings get smaller in the final scene.":"In the final scene, the motion continues indefinitely.")
 const n=2**p.n
 return n.toLocaleString('en-US')+" cats need "+(n*50).toLocaleString('en-US')+" g of food a day. At doubling "+(Math.floor(Math.log2(p.food*20000))+1)+" the food first runs short."
}
function updateLabels(){
 for(const [i,s] of ep.controls.entries()){
 const input=get('setting'+i)
 input.value=params[s.key]
 input.previousElementSibling.textContent=params[s.key]+' '+s.unit
 }
 get('readout').textContent=info()
 if(tab===3)get('options').children[1].disabled=params.n>=40
}
function edit(key,value){
 params[key]=value;updateLabels()
 const heightScene=[1,4,5].includes(scene())?scene():4
 const focus=[3,heightScene,key==='density'?4:5,key==='food'?5:3][tab]
 const moment=[3.8,5.7,4.4,5.4][tab]
 seek(7*focus+moment,false,true)
}
function button(parent,name,fn){
 const b=document.createElement('button');b.className='btn';b.textContent=name;b.onclick=fn;parent.append(b)
}
function select(index){
 stopSound();tab=index;ep=episode;params=state

 get('heading').textContent=ep.title
 get('facts').textContent=ep.facts
 canvas.setAttribute('aria-label',ep.title)
 for(const id of ['settings','chapters','options'])get(id).replaceChildren()
 chapters[tab].forEach((name,i)=>button(get('chapters'),name,()=>seek(i*7+.25,true)))
 for(const [i,s] of ep.controls.entries()){
 const wrap=document.createElement('label'),out=document.createElement('output'),input=document.createElement('input')
 wrap.textContent=s.label
 Object.assign(input,{type:'range',id:'setting'+i,min:s.min,max:s.max,step:s.step,value:params[s.key]})
 input.setAttribute('aria-label',s.label)
 input.oninput=()=>edit(s.key,Number(input.value))
 wrap.append(out,input);get('settings').append(wrap)
 }
 samples[tab].forEach(([name,v])=>button(get('options'),name,()=>edit(ep.controls[tab===2?1:0].key,v??Math.min(40,params.n+1))))
 updateLabels();seek(0)
}

get('play').onclick=()=>{
 if(running){
 running=false;paused=true
 if(audio)audio.pause()
 else if(!muted)window.speechSynthesis?.pause()
 }else if(paused){
 running=true;paused=false;stamp=performance.now()
 if(audio)audio.play().catch(()=>{})
 else if(!muted)window.speechSynthesis?.resume()
 }else seek(preview?scene()*7:sec>=42?0:sec,true)
 refresh()
}
get('restart').onclick=()=>seek(0,true)
get('timeline').oninput=e=>seek(+e.target.value)
get('voice').onclick=()=>{
 muted=!muted;get('voice').textContent=muted?"Narration off":"Narration on";get('voice').setAttribute('aria-pressed',!muted)
 if(running)speak()
 else stopSound()
}
select(filmIndex);requestAnimationFrame(tick)
window.renderAt = t => paint(episode,params, Math.min(42,Math.max(0,t)))
window.filmMetadata = {id:filmId,duration:42,sceneStarts:[0,7,14,21,28,35],lines:episode.lines(defaults(episode))}
