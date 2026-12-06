import { artwork, drawCaption } from './art.js'
import { drawCat } from './hajimi-cat.js'
import { drawPlanet } from './hajimi-planet.js'

const names = {
  cat: 'Hajimi', planet: 'Planet', wall: 'Wall', ellipse: 'Ellipse', rect: 'Rectangle',
  text: 'Text', star: 'Star', line: 'Line', path: 'Path', polygon: 'Polygon'
}
const hex = value => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
const cleanId = id => typeof id === 'string' && id.trim().length > 0 && id.length <= 100 &&
  !['caption', '__proto__', 'prototype', 'constructor'].includes(id) && !Object.hasOwn(Object.prototype, id)
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const defaultColor = layer => hex(layer?.color) ? layer.color : '#fff3cb'
const defaultPose = motion => ({ move: 'jump', bounce: 'cheer' })[motion] ?? 'idle'
export function defaultArtObject(scene, id) {
  const layer = scene.art?.layers?.find(item => item.id === id)
  return { x: 0, y: 0, scale: 1, color: layer ? defaultColor(layer) : '#fff8db' }
}

export function bindArt(scene) {
  if (!scene.art) return
  scene.objects ??= {}
  for (const layer of scene.art.layers ?? []) {
    if (cleanId(layer.id) && !Object.hasOwn(scene.objects, layer.id)) {
      scene.objects[layer.id] = defaultArtObject(scene, layer.id)
    }
  }
  scene.objects.caption ??= defaultArtObject(scene, 'caption')
  if (scene.art.showTitle) scene.objects.title ??= defaultArtObject(scene, 'title')
}

export function validateArt(art) {
  const errors = []
  if (!art || !Array.isArray(art.layers) || !art.layers.length || art.layers.length > 128) return ['Each scene needs 1 to 128 layers']
  if (!hex(art.background)) errors.push('The background needs a six-digit hex color')
  const ids = new Set()
  for (const layer of art.layers) {
    if (!layer || !Object.hasOwn(names, layer.kind)) { errors.push('Unknown layer type'); continue }
    const id = layer.id
    if (!cleanId(id) || ids.has(id) || (id === 'title' && art.showTitle)) errors.push('Invalid or duplicate layer ID: ' + id)
    ids.add(id)
    if (!hex(layer.color)) errors.push(id + ' has an invalid color')
    const isPath = ['line','path','polygon'].includes(layer.kind)
    if (![layer.x, layer.y, layer.w, layer.h].every(Number.isFinite) || layer.w < 0 || layer.h < 0 ||
        (!isPath && (!layer.w || !layer.h))) {
      errors.push(id + ' has an invalid position or size')
    }
    if (!['still', 'move', 'pulse', 'bounce'].includes(layer.motion ?? 'still')) errors.push(id + ' has an invalid motion')
    if (layer.motion === 'move' && ![layer.toX, layer.toY].every(Number.isFinite)) errors.push(id + ' needs an end position')
    if (['polygon', 'path', 'line'].includes(layer.kind)) {
      const minimum = layer.kind === 'polygon' ? 3 : 2
      if (layer.kind !== 'line' || layer.points?.length) {
        if (!Array.isArray(layer.points) || layer.points.length < minimum || layer.points.length > 500 ||
            layer.points.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) {
          errors.push(id + ' has invalid path vertices')
        }
      }
    }
    if (layer.kind === 'text' && !layer.text?.trim()) errors.push(id + ' needs text')
  }
  return errors
}

function hue(hexColor) {
  const [r,g,b] = hexColor.slice(1).match(/../g).map(v => parseInt(v, 16))
  const max = Math.max(r,g,b), diff = max - Math.min(r,g,b)
  return !diff ? 0 : 60 * (max === r ? (g-b)/diff : max === g ? 2+(b-r)/diff : 4+(r-g)/diff)
}

// Every shape uses local coordinates; author offsets translate its entire motion path.
export function artFrame(layer, style, seconds, duration, effect = 'draw') {
  const u = effect === 'none' ? 1 : clamp(seconds / duration, 0, 1)
  const travel = u * u * (3 - 2 * u)
  const wave = effect === 'none' ? 0 : Math.sin(u * Math.PI * 4)
  const baseScale = style.scale
  const scale = baseScale * (layer.motion === 'pulse' ? 1 + 0.12 * wave : 1)
  const finishX = Number.isFinite(layer.toX) ? layer.toX : layer.x
  const finishY = Number.isFinite(layer.toY) ? layer.toY : layer.y
  let x = layer.x + style.x + (1 - scale) * layer.w / 2
  let y = layer.y + style.y + (1 - scale) * layer.h / 2
  if (layer.motion === 'move') {
    x += (finishX - layer.x) * travel
    y += (finishY - layer.y) * travel
  } else if (layer.motion === 'bounce') y -= Math.abs(wave) * Math.min(100, layer.h * 0.42)
  return { x, y, scale, w: layer.w * scale, h: layer.h * scale }
}

function drawShape(c, layer, color, time) {
  const { w, h } = layer
  c.fillStyle = c.strokeStyle = color
  c.lineJoin = c.lineCap = 'round'
  switch (layer.kind) {
    case 'cat':
      c.scale(w / 100, h / 100)
      drawCat(c, 50, 100, 100, layer.pose || defaultPose(layer.motion), time, color)
      break
    case 'planet':
      c.scale(w / 2, h / 2)
      drawPlanet(c, 1, 1.1, layer.ring ? 0.6 : 0.82, hue(color), layer.pattern || 'crater', layer.ears !== false, !!layer.ring, time)
      break
    case 'wall':
      c.fillRect(0, 0, w, h)
      c.save()
      c.beginPath(); c.rect(0,0,w,h); c.clip()
      c.lineWidth = Math.max(1.5, Math.min(h / 36, 4))
      c.strokeStyle = '#39243c80'
      const bh = h / Math.max(1, Math.min(8, Math.round(h / 28)))
      const bw = Math.max(bh * 2.1, w / 15)
      c.beginPath()
      for (let row = 0; row * bh < h; row++) {
        const y = row * bh
        c.moveTo(0,y); c.lineTo(w,y)
        for (let x = row % 2 ? bw / 2 : bw; x < w; x += bw) { c.moveTo(x,y); c.lineTo(x,y+bh) }
      }
      c.stroke()
      c.strokeRect(0,0,w,h)
      c.restore()
      break
    case 'ellipse':
      c.beginPath(); c.ellipse(w/2,h/2,w/2,h/2,0,0,2*Math.PI); c.fill()
      break
    case 'rect':
      c.beginPath(); c.roundRect(0,0,w,h,clamp(layer.radius ?? 0,0,Math.min(w,h)/2)); c.fill()
      break
    case 'star':
      c.beginPath()
      for (let j=0; j<10; j++) {
        const a = -Math.PI/2 + j*Math.PI/5, r = j%2 ? 0.43 : 1
        c.lineTo((1 + Math.cos(a)*r)*w/2,(1 + Math.sin(a)*r)*h/2)
      }
      c.closePath(); c.fill()
      break
    case 'text': {
      const lines = String(layer.text ?? '').split('\n')
      const size = Math.min(h / lines.length * 0.82, layer.fontSize || 78)
      c.font = '800 ' + size + 'px "Microsoft YaHei","PingFang SC",sans-serif'
      c.textAlign = 'left'; c.textBaseline = 'middle'
      lines.forEach((line,i) => c.fillText(line, 0, (i + 0.5) * h / lines.length, w))
      break
    }
    default: {
      const points = layer.points?.length ? layer.points : [[0,0],[w,h]]
      c.beginPath()
      for (const [x,y] of points) c.lineTo(x,y)
      if (layer.kind === 'polygon') { c.closePath(); c.fill() }
      else { c.lineWidth = clamp(layer.lineWidth ?? 5, 1, 64); c.stroke() }
    }
  }
}

export function drawArt(c, scene, time, subtitle) {
  const { art, objects } = scene, hits = []
  const t = clamp(time, 0, scene.duration)
  const { label, box } = artwork(c)
  const caption = objects.caption ?? defaultArtObject(scene, 'caption')
  c.save()
  box(0,0,1280,720,0,art.background)
  c.save()
  c.beginPath(); c.rect(0,0,1280,630); c.clip()
  for (const layer of art.layers) {
    const style = Object.hasOwn(objects,layer.id) ? objects[layer.id] : defaultArtObject(scene,layer.id)
    const frame = artFrame(layer, style, t, scene.duration, scene.effect)
    c.save()
    c.translate(frame.x,frame.y)
    c.scale(frame.scale,frame.scale)
    drawShape(c,layer,style.color,scene.effect === 'none' ? 0 : t)
    c.restore()
    let { x, y, w, h } = frame
    if (['line','path','polygon'].includes(layer.kind)) {
      const coords = layer.points?.length ? layer.points : [[0,0],[layer.w,layer.h]]
      const xs = coords.map(p => p[0]), ys = coords.map(p => p[1])
      const pad = layer.kind === 'polygon' ? 0 : Math.max(5, (layer.lineWidth ?? 5) / 2) * frame.scale
      x += Math.min(...xs) * frame.scale - pad
      y += Math.min(...ys) * frame.scale - pad
      w = (Math.max(...xs) - Math.min(...xs)) * frame.scale + 2 * pad
      h = (Math.max(...ys) - Math.min(...ys)) * frame.scale + 2 * pad
    }
    const left = Math.max(0,x), top = Math.max(0,y), right = Math.min(1280,x+w), bottom = Math.min(630,y+h)
    if (right>left && bottom>top) hits.push({ id:layer.id, label:layer.label || layer.text || names[layer.kind], x:left,y:top,w:right-left,h:bottom-top })
  }
  if (art.showTitle) {
    const s = objects.title ?? defaultArtObject(scene,'title'), x = 57+s.x, y=69+s.y, size=49*s.scale
    label(scene.title,x,y,size,s.color,'left',1140)
    hits.push({id:'title',label:'Title',x,y:y-size/2,w:Math.min(1140,c.measureText(scene.title).width),h:size})
  }
  c.restore()
  box(0,630+caption.y,1280,90,0,'#101529')
  drawCaption(c,subtitle,640+caption.x,675+caption.y,32*caption.scale,caption.color,t / scene.duration)
  hits.push({id:'caption',label:'Captions',x:45+caption.x,y:635+caption.y,w:1190,h:80})
  c.restore()
  return hits
}
