import { validateArt } from '../engine/scene-art.js'

const nonempty = (s,n) => typeof s === 'string' && s.trim().length > 0 && s.length <= n

export function checkArtScene(scene) {
  if (!nonempty(scene?.title,240) || !nonempty(scene.narration,2000) ||
      !Number.isFinite(scene.duration) || scene.duration <= 0 || scene.duration > 120) {
    throw Error('A scene needs a title, narration, and a positive duration of at most 120 seconds')
  }
  const errors = validateArt(scene.art)
  if (errors.length) throw Error(errors.join('. '))
}

export function checkStory(story) {
  if (!nonempty(story?.title,240) || !nonempty(story.premise,2000) || !Array.isArray(story.scenes) ||
      !story.scenes.length || story.scenes.length > 60) throw Error('A story needs a title, a premise, and 1 to 60 scenes')
  for (const scene of story.scenes) checkArtScene(scene)
}

function ordinal(value) {
  if (/^\d+$/.test(value)) return Number(value)
  const digits = '零一二三四五六七八九'
  const digit = n => n === '两' ? 2 : digits.indexOf(n)
  const split = value.split('十')
  if (split.length === 1) return digit(value)
  if (split.length === 2) return (split[0] ? digit(split[0]) : 1) * 10 + (split[1] ? digit(split[1]) : 0)
  return NaN
}

const ordinals = ['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth']

export function sceneMentions(prompt, scenes) {
  const matches = []
  function add(m, value) {
    const index = value - 1
    if (!scenes[index]) throw Error('Scene reference does not exist: ' + m[0])
    matches.push({at:m.index, reference:m[0], marked:m[0].startsWith('@'), index, sceneId:scenes[index].id})
  }
  for (const m of prompt.matchAll(/(@\s*)?第\s*(\d+|[零一二两三四五六七八九十]+)\s*(?:幕|个?镜头|个?场景|页)/g)) add(m,ordinal(m[2]))
  for (const m of prompt.matchAll(/(?:@\s*)?\b(?:scenes?|shots?|pages?|slides?)\s*#?\s*(\d+)((?:\s*(?:[-–—,]|\bto\b|\bthrough\b|\band\b)\s*#?\s*\d+)*)\b/gi)) {
    let n = Number(m[1])
    add(m,n)
    for (const part of m[2].matchAll(/([-–—,]|to|through|and)\s*#?\s*(\d+)/gi)) {
      const end = Number(part[2])
      if (/^[-–—]$|^to$|^through$/i.test(part[1])) {
        const step = n <= end ? 1 : -1
        while (n !== end) { n += step; add(m,n) }
      } else { n=end; add(m,n) }
    }
  }
  for (const m of prompt.matchAll(/(?:@\s*)?\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|last|final|\d+(?:st|nd|rd|th))\s+(?:scene|shot|page|slide)\b/gi)) {
    const num = m[1].toLowerCase()
    add(m,/^(last|final)$/.test(num) ? scenes.length : /^\d/.test(num) ? parseInt(num,10) : ordinals.indexOf(num) + 1)
  }
  return matches.sort((a,b) => a.at-b.at).map(({at,...ref})=>ref)
}

// Keep completed user–assistant turns. Older saved projects have only role and text.
export function recentTurns(messages) {
  if (!Array.isArray(messages)) return []
  const pairs = []
  let lastHuman = null
  for (const msg of messages) {
    if (!msg || typeof msg.text !== 'string') continue
    const skipped = ['failed','error','pending','cancelled','canceled','stopped','rejected','unapplied','draft','clarify'].includes(msg.status) ||
      (msg.applied === false && msg.status !== 'answered') || msg.executed === false
    if (['user','human'].includes(msg.role)) {
      lastHuman = skipped ? null : msg.text
    } else if (lastHuman && ['bot','assistant'].includes(msg.role)) {
      const legacyFailure = !msg.status && /^(已停止|请求失败|操作失败|Codex 未|服务器错误|Request failed|Operation failed|Generation paused|No changes were applied|Codex could not|Server error|Stopped|Failed to fetch|AbortError)/i.test(msg.text)
      if (!skipped && !legacyFailure) pairs.push({
        user:lastHuman.slice(0,1500), assistant:msg.text.slice(0,1800)
      })
      lastHuman = null
    }
  }
  return pairs.slice(-5)
}

export function checkVisualEdit(patches, project, prompt) {
  // Remove only the text-only directive, retaining co-occurring requests for new artwork.
  const visual = prompt.replace(/(?:重[画绘]|修改|改写|替换)(?:这段|这句|一下)?(?:字幕|文字|旁白|台词|标题)/g,'')
  const background = /背景(?:颜色|色|改|换|变)|(?:改|换|变).{0,5}背景/.test(visual) ||
    /\b(?:change|replace|recolou?r|paint|set|make|update)\b[^.!?\n]{0,50}\bbackground\b|\bbackground colou?r\b/i.test(visual)
  const en = visual.replace(/\b(?:redraw|paint|illustrate)\s+(?:the\s+)?(?:subtitles?|captions?|text|narration|dialogue|title)\b/gi,'')
  // “Set the effect to draw” changes a supported animation property, not the geometry.
  const drawing = en.replace(/\b(?:set|switch|change|use)\s+(?:the\s+)?(?:animation\s+)?effect\s+(?:to\s+)?['"“”]?draw\b|\b(?:use|select|apply)\s+(?:the\s+)?['"“”]?draw['"“”]?\s+effect\b/gi,'')
  const englishRedraw = /\b(?:redraw|draw|repaint|reillustrate|illustrate|close[- ]up|aerial view|wide shot)\b|\b(?:change|replace|update|redo|rework)\b[^.!?\n]{0,40}\b(?:illustrations?|artwork|visuals?|graphics?|picture|chart)\b/i.test(drawing)
  if (!background && !englishRedraw && !/(?:重画|重绘|画出|画成|画上|绘制|重新绘|改画|近景|远景|特写|航拍|分镜.{0,4}画面|画面.{0,4}(?:改|换|变)|(?:幕|场景|镜头).{0,8}(?:换成|改成|替换为|换为))/.test(visual)) return
  const geometry = scene => scene?.art?.layers?.filter(layer => layer.kind !== 'text') || []
  const drew = patches.some(p => {
    if (p.op === 'object') return !['caption','title'].includes(p.objectId) &&
      !project.scenes.find(s => s.id === p.sceneId)?.art?.layers?.some(l => l.id === p.objectId && l.kind === 'text')
    if (!['replaceScene','insertScene'].includes(p.op)) return false
    const incoming = geometry(p.value)
    const original = project.scenes.find(scene => scene.id === p.sceneId)
    if (background && original?.art?.background !== p.value.art?.background) return true
    const previous = geometry(original)
    return incoming.length > 0 && (p.op === 'insertScene' || JSON.stringify(incoming) !== JSON.stringify(previous))
  })
  if (!drew) throw Error('Redrawing a scene requires changes to its graphics or new editable layers')
}

export function editTimeline(patch, project) {
  const {op, sceneId, value} = patch
  const at = project.scenes.findIndex(scene => scene.id === sceneId)
  if (at < 0) throw Error('An existing scene ID is required')
  if (op === 'replaceScene' || op === 'insertScene') {
    checkArtScene(value)
    project.scenes.splice(at + (op === 'insertScene' ? 1 : 0), op === 'insertScene' ? 0 : 1,
      {...value,id:op === 'replaceScene' ? sceneId : globalThis.crypto.randomUUID()})
  } else if (op === 'deleteScene') {
    project.scenes.splice(at,1)
  } else if (op === 'moveScene') {
    if (!Number.isInteger(value) || value < 0 || value >= project.scenes.length) throw Error('The destination is outside the timeline')
    const [scene] = project.scenes.splice(at,1)
    project.scenes.splice(value,0,scene)
  } else return false
  return true
}
