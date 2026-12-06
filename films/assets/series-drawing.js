const root=document.getElementById('catseries'),canvas=root.querySelector('canvas'),c=canvas.getContext('2d');
const ink='#142047',cream='#fff8db',yellow='#ffe275',mint='#88f6df',blue='#a7caff'
const limit=n=>Math.min(1,Math.max(0,n)),ease=n=>limit(n)**2*(3-2*limit(n))
const fmt=n=>Number(n.toFixed(2)).toString(), times=[0,6,11.2,16.8,23.1,30.3,38,44]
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

function defaults(ep){return Object.fromEntries(ep.controls.map(s=>[s.key,s.value]))}
function paint(ep,p,time){
 const scene=Math.min(5,Math.floor(time/7)),t=time-7*scene
 c.save();sky(time);c.save();c.beginPath();c.rect(0,0,1280,630);c.clip()
 ep.draw(scene,t,p);c.restore()
 if(scene&&t<.23){c.globalAlpha=1-ease(t/.23);box(0,0,1280,630,0,'#161944');c.globalAlpha=1}
 box(0,630,1280,90,0,'#101735')
 drawCaption(ep.lines(p)[scene])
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
