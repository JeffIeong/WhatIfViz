// Estimate English speech from words, and CJK speech from written characters.
export function narrationSeconds(value = '') {
  const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu
  const text = String(value)
  const words = text.replace(cjk, ' ').match(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu) || []
  return words.length / 2.5 + (text.match(cjk) || []).length / 5.3
}

const font = size => '700 ' + size + 'px "Segoe UI","Microsoft YaHei","PingFang SC",sans-serif'

// Wrap on word boundaries and advance longer captions in two-line groups.
export function drawCaption(c, text, x, y, size, color, progress, width = 1190) {
  size = Math.min(size, 36)
  c.font = font(size)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  const lines = []
  for (const paragraph of String(text ?? '').trim().split(/\r?\n/)) {
    let line = ''
    const pieces = paragraph.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+|\s+/gu) || []
    for (const piece of pieces) {
      const next = (line + piece).trimStart()
      if (line.trim() && c.measureText(next.trimEnd()).width > width) {
        lines.push(line.trimEnd())
        line = piece.trimStart()
      } else line = next
    }
    if (line.trim()) lines.push(line.trimEnd())
  }
  const pages = Math.ceil(lines.length / 2)
  const first = 2 * Math.max(0, Math.min(pages - 1, Math.floor((progress || 0) * pages)))
  const visible = lines.slice(first, first + 2)
  visible.forEach((s,i) => c.fillText(s, x, y + (i - (visible.length - 1) / 2) * size * 1.12, width))
}

// Original Hajimi illustration layers, in 1280 × 720 logical coordinates.
export function artwork(c) {
  const cream = '#fff8db', mint = '#88f6df'
  function box(x,y,w,h,r,color){
   c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
  }
  function oval(x,y,rx,ry,color){
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()
  }
  function label(s,x,y,size,color=cream,align='left',max=1210){
   c.font='800 '+size+'px "Microsoft YaHei","PingFang SC",sans-serif'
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
  return { box, oval, label, line, star, sky, ground }
}
