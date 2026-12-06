const root=document.getElementById('hajimi'), el=id=>root.querySelector('#'+id)
const canvas=root.querySelector('canvas'), c=canvas.getContext('2d')
const ink='#142047',cream='#fff8db',yellow='#ffe275',mint='#88f6df',blue='#a7caff'
const limit=n=>Math.min(1,Math.max(0,n)),ease=n=>limit(n)**2*(3-2*limit(n))
const fmt=n=>Number(n.toFixed(2)).toString(), times=[0,6,11.2,16.8,23.1,30.3,38,44]
const gravityText=n=>n===1/6?'⅙':String(Number(n.toFixed(3)))
let mass=.5,radius=1,q=.5,now=0,playing=false,sound=true,short=false,last=0,spoken=-1
const nameOf=()=>el('name').value.trim()||"Hajimi Planet"
function box(x,y,w,h,r,color){
 c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function oval(x,y,rx,ry,color){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()
}
function label(s,x,y,size,color=cream,align='left',max=1210){
 c.font='800 '+size+'px Arial,sans-serif'
 c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y,max)
}
function line(x,y,a,b,color,width){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
}
function star(x,y,r,color){
 c.fillStyle=color;c.beginPath()
 for(let i=0;i<8;i++){let a=i*Math.PI/4,d=i%2?r*.29:r;c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d*1.25)}c.closePath();c.fill()
}
function planet(x,y,r,t){
 drawPlanet(c,x,y,r,+el('hue').value,el('pattern').value,el('ears').checked,el('ring').checked,t)
}
function sky(t){
 const grad=c.createLinearGradient(0,0,120,720)
 ;['#101939','#252763','#584394','#ba78ac','#ffb98d'].forEach((s,i)=>grad.addColorStop([0,.36,.65,.83,1][i],s))
 box(0,0,1280,720,0,grad)
 const halo=c.createRadialGradient(970,186,0,970,186,470)
 halo.addColorStop(0,'#758cfa66');halo.addColorStop(1,'#708df000');box(0,0,1280,720,0,halo)
 for(let i=0;i<157;i++){
 const x=(i*313.3+i*i*12.21)%1280,y=(47*i*i+41*i+21)%550
 c.globalAlpha=.52+.32*Math.sin(i+t*2)
 if(i%10===2)star(x,y,4+i%6,i%3?cream:mint)
 else oval(x,y,1+i%3*.55,1+i%3*.55,cream)
 }
 c.globalAlpha=1
 for(let i=0;i<3;i++){
 const x=(1120+310*i-t*65+5200)%1550-110,y=54+77*i+(.2*(1280-x))
 const g=c.createLinearGradient(x,y,x+110,y-24);g.addColorStop(0,'#b5faffaa');g.addColorStop(1,'#b5faff00')
 line(x,y,x+110,y-24,g,3);oval(x,y,3,3,cream)
 }
}
function ground(t){
 for(let layer=0;layer<3;layer++){
 c.beginPath();c.moveTo(0,610)
 for(let x=0;x<=1290;x+=6){
 let y=487+layer*39+38*Math.sin(x*.009+layer*9)+14*Math.sin(x*.02+layer)+5*Math.cos(x*.045+layer)
 c.lineTo(x,y)}
 c.lineTo(1290,640);c.lineTo(0,640);c.fillStyle=['#7164b0','#5653a0','#393c7c'][layer];c.fill()
 }
 for(const [x,y,r] of [[81,535,42],[112,545,22],[1198,555,34],[1150,562,17],[1024,566,9]]){
 c.save();c.translate(x,y);c.rotate(-.32);box(-r*.4,-r,r*.8,r*2,r*.3,'#8c80d3');box(-r*.35,-r,r*.27,r*1.45,r*.12,'#bbadef');c.restore()}
 box(0,565,1280,155,0,'#61578f');box(0,565,1280,12,0,'#deaece');box(0,577,1280,13,0,'#aa87bb')
 for(let i=0;i<28;i++){const x=i*179%1280,y=604+(i*81)%112;oval(x,y,10+i%5*7,3+i%4,'#484477');oval(x,y-2,8+i%5*7,2,'#8273aa')}
}
function wall(x,w,h){
 box(x-3,565-h-3,w+6,h+5,5,ink)
 const rows=6
 for(let j=0;j<rows;j++){
 const bh=h/rows,y=565-h+j*bh
 box(x,y,w,bh-1,2,j%2?'#e8875c':'#ffad70')
 box(x,y,w,Math.min(4,bh*.22),1,'#ffdb9a')
 box(x+w*.76,y,w*.24,bh-1,1,'#bf6060')
 if(j%2===0)line(x+w*.42,y,x+w*.42,y+bh,ink,1.5)
 }
}
function model(v){
 const g=9.81*v,flight=8/g,range=flight*3,h=8/g,at=x=>4*x/3-g*x*x/18
 const ok=Math.min(at(1.25),at(1.5))>1.04
 return {g,flight,range,h,ok,hit:!ok&&range>=1.25,at,drop:Math.sqrt(4/g)}
}
function lines(){
 const {ok,hit}=model(q), normal=mass===.5&&radius===1
 return [normal?"If gravity dropped by half, could Hajimi jump this wall?":"Could Hajimi clear this wall on another planet?",
 "First, a jump on Earth. Ouch! Just short.",
 normal?"Now halve the mass of the planet and keep its radius the same.":"Surface gravity here is "+(q===1/6?"one sixth of Earth's.":gravityText(q)+" times the value on Earth."),
 ok?"Same takeoff speed. This time Hajimi sails over the wall!":hit?"Same takeoff speed. Ouch! Hajimi still hits the wall.":"Same takeoff speed. Hajimi lands before reaching the wall.",
 normal?"Half the gravity doubles the height, flight time and range.":"Without a wall, height, flight time and range are each "+fmt(1/q)+" times their values on Earth.",
 normal?"But a ball dropped from the same height takes only about 1.41 times as long to fall.":"From the same height, the ball takes "+fmt(1/Math.sqrt(q))+" times as long to fall.",
 "Try a different mass or radius. Can Hajimi still clear the wall?"]
}
function title(t){
 ground(t);planet(960,260+7*Math.sin(t*1.4),170,t)
 label("WHAT IF   /   HAJIMI PLANET",78,94,26,mint)
 label(mass===.5&&radius===1?"Half the gravity.":"A new planet.",70,208,72,cream,'left',582)
 label("Clear the wall?",68,323,74,yellow,'left',584)
 c.save();c.setLineDash([8,14]);c.lineWidth=5;c.strokeStyle=cream;c.beginPath();c.moveTo(302,550);c.quadraticCurveTo(605,240,908,550);c.stroke();c.restore()
 wall(580,64,115)
 oval(245,569,77,11,'#32285c88');drawCat(c,245,566,185,'idle',t)
 star(718,392,15,mint);star(1154,92,13,yellow)
}
function trial(v,t,earth){
 const m=model(v),k=Math.min(185,945/Math.max(m.range,2.6),316/m.h)
 const x0=earth?260:Math.max(115,(1280-Math.max(m.range,2.7)*k)/2)
 const tick=limit((t-(earth?1:1.2))/(earth?3:3.55)),s=tick*m.flight
 const x=m.hit?Math.min(3*s,1.25):3*s,y=Math.max(0,4*s-m.g*s*s/2)
 const wx=x0+k*1.25,wy=565-k*1.04
 ground(t)
 if(!earth)planet(1110,124,72,t)
 else{oval(1100,126,71,71,'#649dfd');c.save();c.beginPath();c.arc(1100,126,70,0,7);c.clip()
 for(const [a,b,d] of [[1060,82,38],[1081,116,26],[1120,154,30],[1118,178,19],[1160,113,17]])oval(a,b,d,d*.75,'#7de3b0')
 oval(1124,80,32,5,cream);oval(1064,143,32,5,cream);c.restore()}
 label(earth?"First jump on Earth":nameOf(),61,68,47,cream,'left',650)
 label(gravityText(v)+' g   ·   '+fmt(m.g)+' m/s²',64,126,28,mint)
 const size=Math.min(127,Math.max(39,k*.7))
 c.save();c.setLineDash([6,12]);c.lineCap='round'
 for(let i=0;i<2;i++){
 c.strokeStyle=i?yellow:'#ffffff70';c.lineWidth=i?5:3;c.beginPath()
 for(let j=0;j<=100;j++){
 const f=j/100*(i?tick:1),xx=m.hit?Math.min(1.25,m.range*f):m.range*f
 c.lineTo(x0+xx*k,565-k*4*m.h*f*(1-f))}
 c.stroke()}c.restore()
 wall(wx,.25*k,1.04*k)
 label('1.04 m',wx+.25*k+15,wy+19,23,cream)
 const px=x0+x*k,py=565-y*k,hit=m.hit&&s>=1.25/3
 oval(px,569,size*.39,7,'#211c4999')
 drawCat(c,px,py,size,tick===0?'idle':tick===1?(m.ok?'cheer':'land'):hit?'bump':'jump',t)
 if(hit&&tick<.74){star(wx,py-16,19,yellow);star(wx+24,py-41,10,cream)}
 if(tick>.81){
 const word=m.ok?"Made it!":m.hit?"Hit the wall!":"Fell short!"
 box(737,66,226,65,33,m.ok?mint:yellow);label(word,850,100,36,ink,'center')
 if(m.ok)for(let i=0;i<18;i++){const a=i*2.4;star(px+Math.cos(a)*(75+i*3),py-size*.55+Math.sin(a)*(70+i*3),5+i%5,i%2?mint:yellow)}
 }
 label("Takeoff",x0,602,22,cream,'center')
 label("Flight time   "+s.toFixed(2)+' s',1212,602,21,cream,'right')
}
function design(t){
 planet(328,309+6*Math.sin(t),175*radius**.4,t)
 label(nameOf(),650,124,55,cream,'left',553)
 label("Mass",652,222,30,blue);label(gravityText(mass)+" × Earth",1174,222,36,cream,'right')
 label("Radius",652,298,30,blue);label(fmt(radius)+" × Earth",1174,298,36,cream,'right')
 line(652,355,1174,355,'#b4b9ee88',2)
 label("Surface gravity",652,418,30,mint);label(gravityText(q)+' g',1174,412,68,yellow,'right')
 label("Gravity ratio = mass ratio ÷ radius ratio²",652,501,26,cream,'left',530)
}
function compare(t){
 box(0,0,1280,630,0,'#13183155')
 label("How far without the wall?",65,76,53)
 label("Same takeoff speed and landing height",68,139,25,blue)
 const a=model(1),b=model(q)
 ;["Height","Flight time","Range"].forEach((s,i)=>{
 let y=212+i*131
 label(s,69,y+28,32,cream,'left',155);label(fmt(1/q)+' ×',1208,y+25,40,yellow,'right')
 const unit=i===1?' s':' m',key=['h','flight','range'][i]
 ;[a,b].forEach((m,j)=>{
 const width=568*m[key]/Math.max(a[key],b[key])*ease((t-.22*i)/1.25)
 label(j?"Here":"Earth",239,y+j*48,21,j?mint:blue,'left',68)
 box(321,y-10+j*48,width,20,10,j?mint:blue)
 label(fmt(m[key])+unit,337+width,y+j*48,23,cream)
 })
 })
 planet(1115,98,58,t)
}
function drop(t){
 label("Does the ball take twice as long?",65,76,51)
 label("Drop both balls from two meters",68,139,26,blue)
 const a=model(1),b=model(q),sec=limit((t-1.186)/3.414)*Math.max(a.drop,b.drop)
 ;[a,b].forEach((m,i)=>{
 const x=258+i*335,f=limit(sec/m.drop),col=i?mint:yellow
 label(i?"Here":"Earth",x,207,30,col,'center')
 line(x,259,x,507,'#ccd1ed66',3)
 for(let j=0;j<=4;j++)line(x-8,259+62*j,x+8,259+62*j,cream,2)
 box(x-100,528,200,9,5,col)
 oval(x,259+248*f*f,21,21,col);oval(x-7,252+248*f*f,6,6,'white')
 label(Math.min(sec,m.drop).toFixed(2)+' s',x,578,32,cream,'center')
 })
 label("Time to land",991,260,32,cream,'center')
 label(fmt(1/Math.sqrt(q))+' ×',991,355,73,mint,'center')
 label("Time ratio = 1 / √gravity ratio",991,447,25,cream,'center',470)
 label("Fall distance grows with time squared",991,505,24,cream,'center',480)
}
function finish(t){
 ground(t);planet(924,271,171,t)
 label("Your turn!",66,147,78,yellow)
 label(nameOf(),70,257,49,cream,'left',555)
 label("Surface gravity   "+gravityText(q)+' g',72,341,37,mint)
 drawCat(c,279,565,176,'cheer',t)
}
const indexOf=t=>times.findLastIndex((n,i)=>i<7&&n<=t)
function draw(t){
 const i=indexOf(t),u=t-times[i]
 c.save();sky(t)
 ;[title,u=>trial(1,u,true),design,u=>trial(q,u,false),compare,drop,finish][i](u)
 box(0,630,1280,90,0,'#0e1536ed')
 let caption=lines()[i]
 if(i===1&&u<2.54)caption="First, a jump on Earth."
 if(i===3&&u<2.7)caption="Same takeoff speed."
 drawCaption(caption)
 if(i&&u<.28){c.globalAlpha=1-ease(u/.28);box(0,0,1280,720,0,'#1c214b')}
 c.restore()
}


function drawCaption(text) {
 const size=31, max=1170;
 c.font='800 '+size+'px Arial,sans-serif';
 if(c.measureText(text).width<=max){ label(text,640,675,size,cream,'center',max); return; }
 const words=text.split(' '); let best=1, min=Infinity;
 for(let i=1;i<words.length;i++){
  const left=c.measureText(words.slice(0,i).join(' ')).width,right=c.measureText(words.slice(i).join(' ')).width;
  if(Math.max(left,right)<min){min=Math.max(left,right);best=i;}
 }
 label(words.slice(0,best).join(' '),640,654,size,cream,'center',max);
 label(words.slice(best).join(' '),640,691,size,cream,'center',max);
}
