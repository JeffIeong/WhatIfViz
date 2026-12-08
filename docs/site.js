const $ = id => document.getElementById(id)
const canvas = $('sky'), ctx = canvas.getContext('2d')
const slider = $('gravity')
let progress = null, frame = 0

// Same point-mass model as the Studio. At 3 m/s the wall spans t = 5/12 to 1/2.
function jump(ratio) {
  const g = 9.81 * ratio
  const y = t => 4*t - g*t*t/2
  const front = 1.25/3, back = 1.5/3
  const clear = Math.min(y(front),y(back)) > 1.04
  const end = clear ? 8/g : y(front) <= 1.04 ? front : (4+Math.sqrt(16-2*g*1.04))/g
  return {y, end, clear, previewTime: clear ? 4/g : end}
}

function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight
  const dpr = Math.min(devicePixelRatio, 3)
  if (canvas.width !== Math.round(w*dpr) || canvas.height !== Math.round(h*dpr)) {
    canvas.width = Math.round(w*dpr)
    canvas.height = Math.round(h*dpr)
  }
  ctx.setTransform(dpr,0,0,dpr,0,0)
  ctx.clearRect(0,0,w,h)
  const start = w*(w<600 ? .10 : .14), base = h*.94
  const dx = (w-2*start)/jump(.5).end, dy = h*.355
  const left = start + 1.25*dx/3, wall = dx*.25/3, top = base - dy*1.04
  const current = jump(+slider.value)
  function line(x,y,x2,y2,color,width) {
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(x2,y2)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  // Illustrated masonry. The cap is the top surface used by the solver.
  ctx.fillStyle = '#553944'
  ctx.fillRect(left,top,wall,base-top)
  const rows = 8, row = (base-top)/rows
  for(let i=0; i<rows; i++) {
    const widths = i%2 ? [.5,.5] : [1]
    let x = left
    for (const width of widths) {
      const y = top+i*row, size = width*wall
      ctx.fillStyle = ['#d46c47','#ed8853','#db7246'][i%3]
      ctx.fillRect(x+1,y+1,size-2,row-2)
      line(x+1,y+2,x+size-1,y+2,'#ffb875',2)
      x += size
    }
  }
  line(left,top,left+wall,top,'#ffe8ad',3)
  const gold = '#ffda55'
  function arc(model,color,weight,dashes) {
    ctx.save()
    ctx.strokeStyle = color
    ctx.lineWidth = weight
    ctx.lineCap = 'round'
    ctx.shadowColor = '#12254d'
    ctx.shadowBlur = 4
    ctx.setLineDash(dashes)
    ctx.beginPath()
    for(let i=0;i<=140;i++){
      const t = model.end*i/140
      ctx.lineTo(start+dx*t,base-dy*model.y(t))
    }
    ctx.stroke()
    ctx.setLineDash([])
    for(const t of [0,model.end]){
      ctx.beginPath()
      ctx.arc(start+dx*t, base-dy*model.y(t), weight+2, 0, Math.PI*2)
      ctx.fillStyle = color
      ctx.fill()
    }
    ctx.restore()
  }
  arc(jump(1),'#ffffff',2,[5,7])
  arc(current,gold,w<600?2.5:3.5,w<600?[6,6]:[11,10])
  // A jump can peak before impact. Preview failed jumps at the collision.
  const t = progress === null ? current.previewTime : current.end*progress
  const pose = t===current.end ? current.clear?'land':'bump' : 'jump'
  drawCat(ctx,start+dx*t,base-dy*current.y(t),h*.316,pose,t)
}
function update() {
  cancelAnimationFrame(frame)
  progress = null
  const label = Number(slider.value).toFixed(2)+' g'
  $('trial').textContent = $('value').textContent = label
  slider.setAttribute('aria-valuetext',label)
  const clear = jump(+slider.value).clear
  $('outcome').textContent = clear ? 'Clears the wall' : 'Hits the wall'
  $('outcome').classList.toggle('hit',!clear)
  draw()
}
function replay() {
  cancelAnimationFrame(frame)
  const start = performance.now(), duration = 1250*jump(+slider.value).end
  function tick(now) {
    progress = Math.max(0, Math.min(1,(now-start)/duration))
    draw()
    if (progress<1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}
slider.oninput = update
$('play').onclick = replay
$('example').onclick = () => { slider.value = .75; update() }
new ResizeObserver(draw).observe(canvas)
update()

const film = document.querySelector('iframe')
const questions = {
  gravity: $('question').textContent,
  'moon-escape': 'How much of Earth’s mass can disappear before the Moon escapes?',
  'earth-tunnel': 'How does drag change the journey through a uniform planet?',
  'ant-size': 'Who weighs more at 10.2 mm, a shrunken person or a drop of water? Try 10.3 mm next.',
  'infinite-cats': 'How many doublings can the food supply support?'
}
for (const button of document.querySelectorAll('[data-film]')) {
  button.onclick = () => {
    if (button.getAttribute('aria-pressed')==='true') return
    const id = button.dataset.film
    document.querySelector('[data-film][aria-pressed=true]').setAttribute('aria-pressed','false')
    button.setAttribute('aria-pressed','true')
    $('question').textContent = questions[id]
    $('open').href = 'films/'+id+'.html'
    film.title = button.textContent+' interactive film'
    film.src = $('open').href+'?embed=1'
  }
}
window.addEventListener('message',e=>{
  if(e.source!==film.contentWindow || (location.protocol!=="file:" && e.origin!==location.origin) || e.data?.type!=='whatifviz:resize') return
  if(Number.isFinite(e.data.height)) film.style.height = Math.min(4000,e.data.height+3)+'px'
})
function toggle(open) {
  $('links').classList.toggle('open',open)
  $('menu').setAttribute('aria-expanded',String(open))
}
$('menu').onclick = () => toggle(!$('links').classList.contains('open'))
$('links').onclick = () => toggle(false)
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && $('links').classList.contains('open')) {toggle(false); $('menu').focus()}
})
if(location.protocol!=='file:') import('./assets/moments/moments.js')
