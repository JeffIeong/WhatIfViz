let clip=null,resumeVoice=false
function stopVoice(){
 if(clip){clip.pause();clip=null}
 if(window.speechSynthesis&&spoken>=0)window.speechSynthesis.cancel()
 spoken=-1
}
function say(i){
 stopVoice();spoken=i
 if(!sound)return
 const speak=()=>{
 if(window.speechSynthesis&&window.SpeechSynthesisUtterance){
 const u=new SpeechSynthesisUtterance(lines()[i]);u.lang='en-US';u.rate=1.18;window.speechSynthesis.speak(u)
 }}
 speak()
}
function refresh(){
 draw(now);el('seek').value=now
 el('clock').textContent='0:'+String(Math.floor(now)).padStart(2,'0')+' / 0:44'
 el('play').textContent=playing?"Pause":now>=44?"Replay story":now===0||short?"Play story":"Resume"
}
function pause(){
 playing=false;resumeVoice=false;stopVoice();refresh()
}
function toggle(){
 if(playing){
  playing=false;resumeVoice=true
  if(clip)clip.pause()
  else if(sound&&window.speechSynthesis)window.speechSynthesis.pause()
  refresh()
 }else if(resumeVoice){
  playing=true;last=performance.now();resumeVoice=false
  if(clip&&sound)clip.play().catch(()=>say(indexOf(now)))
  else if(sound&&window.speechSynthesis)window.speechSynthesis.resume()
  refresh()
 }else begin(false)
}
function begin(test){
 resumeVoice=false
 if(window.speechSynthesis?.paused)window.speechSynthesis.resume()
 if(test)now=16.8
 else if(short||now>=44)now=0
 short=test;playing=true;last=performance.now()
 say(indexOf(now));refresh()
}
function frame(stamp){
 if(playing){
 now=Math.min(short?23.08:44,now+Math.max(0,stamp-last)/1000);last=stamp
 if(now>=(short?23.08:44))pause()
 else{if(indexOf(now)!==spoken)say(indexOf(now));refresh()}
 }
 requestAnimationFrame(frame)
}
function update(){
 q=mass/(radius*radius)
 const m=model(q)
 el('mo').textContent=(mass===1/6?'⅙':Number(mass.toFixed(3)))+" × Earth"
 el('ro').textContent=fmt(radius)+" × Earth"
 el('outcome').textContent="Surface gravity "+gravityText(q)+' g  ·  '+fmt(m.g)+' m/s²  ·  '+(m.ok?"clears the wall":m.hit?"hits the wall":"lands short")
 root.querySelectorAll('[data-q]').forEach(b=>b.setAttribute('aria-pressed',Math.abs(q-Number(b.dataset.q))<1e-8))
 el('stats').innerHTML=["Jump height","Flight time","Unobstructed range","Ball drop time"].map((s,i)=>'<div>'+s+'<strong>'+fmt([m.h,m.flight,m.range,m.drop][i])+[' m',' s',' m',' s'][i]+"</strong><small>"+fmt(i===3?1/Math.sqrt(q):1/q)+" × Earth</small></div>").join('')
 refresh()
}
function change(){
 pause();short=true;now=16.8+.35;update()
}
el('play').onclick=toggle
el('test').onclick=()=>begin(true)
el('voice').onclick=()=>{
 sound=!sound;el('voice').textContent=sound?"Narration on":"Narration off";el('voice').setAttribute('aria-pressed',sound)
 if(playing)say(indexOf(now))
 else if(resumeVoice){stopVoice();resumeVoice=false}
}
el('seek').oninput=e=>{now=+e.target.value;short=false;pause()}
el('mass').oninput=e=>{mass=+e.target.value;change()}
el('radius').oninput=e=>{radius=+e.target.value;change()}
root.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{
 mass=+b.dataset.q;radius=1;el('mass').value=mass;el('radius').value=1;change()
})
function styleChange(){pause();now=13;short=true;update()}
for(const id of ['hue','name','pattern','ears','ring'])el(id).oninput=styleChange
el('shuffle').onclick=()=>{
 el('hue').value=Math.floor(360*Math.random());el('pattern').selectedIndex=Math.floor(Math.random()*3)
 el('ears').checked=Math.random()>.25;el('ring').checked=Math.random()>.45;styleChange()
}
update();requestAnimationFrame(frame)


window.renderAt = t => draw(Math.min(44,Math.max(0,t)))
window.filmMetadata = {id:'gravity',duration:44,sceneStarts:times.slice(0,-1),lines:lines()}
