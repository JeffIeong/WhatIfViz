import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { chromium } from 'playwright-core'

const run = promisify(execFile)
const here = path.dirname(fileURLToPath(import.meta.url))
const fps = 25
const sampleRate = 48000
const samplesPerFrame = sampleRate / fps
const pythonRuntime = path.join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe')
const boardScript = path.join(here, 'board.py')
const json = (file, data) => writeFile(file, JSON.stringify(data, null, 2))

// Round cumulative cuts, so a sequence of fractional durations cannot accumulate frame drift.
export function makeTimeline(project) {
  if (!project.scenes?.length) throw new Error('Add a scene before exporting.')
  let seconds = 0
  let total = 0
  const lines = new Map(project.timeline?.map(s => [s.sceneId,s.text]))
  const shots = project.scenes.map((scene, index) => {
    const first = total
    seconds += Number(scene.duration)
    total = Math.ceil(seconds * fps - 1e-8)
    const len = total - first
    if (!Number.isSafeInteger(len) || len <= 0) throw new Error('Invalid scene duration: ' + scene.title)
    return {
      id: 'S' + (index + 1), sceneId: scene.id, first, len,
      key: Math.floor(len * 0.72), size: String(scene.title || scene.type || '').slice(0, 19),
      line: String(scene.spoken ?? (scene.narration?.trim() || lines.get(scene.id) || '')).trim()
    }
  })
  return { fps, total, shots, segments: shots.map(s => ({shot:s.id, a:s.first, b:s.first+s.len})) }
}

async function probe(file) {
  const {stdout} = await run('ffprobe', ['-v','error','-show_streams','-of','json',file], {windowsHide:true})
  return JSON.parse(stdout).streams
}

async function narrate(timeline, folder, timelinePath) {
  if (timeline.shots.some(s => s.line)) {
    const result = await run('powershell.exe', ['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',
      path.join(here,'narrate.ps1'),'-Timeline',timelinePath], {windowsHide:true})
    timeline.voice = result.stdout.trim()
  }
  const pcm = Buffer.alloc(timeline.total * samplesPerFrame * 2)
  for (const shot of timeline.shots) {
    if (!shot.line) continue
    const wav = path.join(folder, shot.id+'.wav')
    const [voice] = await probe(wav)
    const duration = Number(voice.duration)
    if (!(duration > 0)) throw new Error(shot.id+' produced no usable speech.')
    const room = shot.len / fps
    const pad = Math.min(.14, room * .06)
    const available = room - pad * 2
    const tempo = Math.max(1, duration / available)
    // Chain atempo filters at <= 2x to avoid FFmpeg skipping syllables.
    const steps = Math.max(1, Math.ceil(Math.log2(tempo)))
    const filters = Array(steps).fill('atempo=' + tempo ** (1 / steps))
    filters.push('loudnorm=I=-17:TP=-2:LRA=7', 'aresample='+sampleRate)
    const {stdout} = await run('ffmpeg', ['-v','error','-i',wav,'-af',filters.join(','),
      '-ac','1','-f','s16le','-'], {encoding:'buffer',maxBuffer:32*1024*1024,windowsHide:true})
    const start = shot.first * samplesPerFrame + Math.round(pad*sampleRate)
    if (!stdout.length || start + stdout.length/2 > (shot.first+shot.len)*samplesPerFrame) {
      throw new Error(shot.id+' narration runs over the cut. Extend the scene or shorten its narration.')
    }
    stdout.copy(pcm, start*2)
    shot.audio = {start:start/sampleRate, seconds:stdout.length/2/sampleRate, tempo}
  }
  await writeFile(path.join(folder,'voice.pcm'), pcm)
  await json(timelinePath,timeline)
}

async function renderFrames(project, baseUrl, timeline, work, onProgress, renderPage) {
  const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  const browser = await chromium.launch({executablePath:chrome, args:['--disable-gpu']})
  let ff
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}})
    let failure
    page.on('pageerror', err => { failure = err })
    await page.goto(new URL(renderPage || '/render.html', baseUrl).href)
    if (!renderPage) await page.evaluate(project => window.loadProject(project), project)
    await page.evaluate(async () => {
      await document.fonts.ready
      const canvas = document.querySelector('canvas')
      if (canvas.width !== 1280 || canvas.height !== 720) throw new Error('The export canvas must be 1280 × 720.')
    })
    ff = spawn('ffmpeg', ['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','-',
      '-c:v','libx264','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','silent.mp4'],
      {cwd:work,stdio:['pipe','ignore','pipe'],windowsHide:true})
    const closed = once(ff,'close')
    let log = ''
    ff.stderr.on('data', data => { log += data })
    ff.stdin.on('error', err => { failure = err })
    const keys = new Map(timeline.shots.map(s => [s.first+s.key, s.id]))
    for (let frame=0; frame<timeline.total; frame++) {
      if (failure) throw failure
      const id = keys.get(frame)
      const {jpeg,png} = await page.evaluate(async ({time,key}) => {
        await window.renderAt(time)
        const canvas = document.querySelector('canvas')
        return {
          jpeg:canvas.toDataURL('image/jpeg',.955).split(',')[1],
          png:key ? canvas.toDataURL('image/png').split(',')[1] : null
        }
      }, {time:frame/fps+1e-9,key:!!id})
      if (id) await writeFile(path.join(work,'out/story/board',id+'.png'),Buffer.from(png,'base64'))
      if (!ff.stdin.write(Buffer.from(jpeg,'base64'))) await once(ff.stdin,'drain')
      if (frame%fps===0) onProgress(12+Math.floor(78*frame/timeline.total))
    }
    ff.stdin.end()
    const [code] = await closed
    if (code || failure) throw failure || new Error(log || 'FFmpeg encoding failed.')
  } finally {
    if (ff && ff.exitCode === null) ff.kill()
    await browser.close()
  }
}

// Use the original What If board generator with a private studio for each export.
async function storyboard(work, timeline) {
  const python = process.env.WHATIF_PYTHON || (existsSync(pythonRuntime) ? pythonRuntime : 'python')
  await run(python, ['-B',boardScript,'story','--cols',String(Math.min(3,timeline.shots.length))],
    {cwd:work,windowsHide:true})
}

export async function exportVideo(project, {outDir,baseUrl,onProgress=()=>{},renderPage,musicFile}) {
  const timeline = makeTimeline(project)
  const dir = path.resolve(outDir)
  const work = await mkdtemp(path.join(dir,'.render-'))
  const source = path.join(work,'src/episodes/story')
  const timelinePath = path.join(source,'timeline.json')
  const video = path.join(dir,'story.mp4')
  const board = path.join(dir,'storyboard.jpg')
  try {
    await mkdir(source,{recursive:true})
    await mkdir(path.join(work,'out/story/board'),{recursive:true})
    await json(path.join(source,'episode.json'),{topic:String(project.title||project.question||'WhatIfViz').slice(0,32)})
    await json(timelinePath,timeline)
    onProgress(2)
    await narrate(timeline,source,timelinePath)
    onProgress(12)
    await renderFrames(project,baseUrl,timeline,work,onProgress,renderPage)
    onProgress(91)
    await storyboard(work,timeline)
    const mix = musicFile ? ['-i',musicFile,'-filter_complex',
      '[1:a][2:a]amix=inputs=2:duration=first:normalize=0[mixed]','-map','0:v','-map','[mixed]'] : []
    await run('ffmpeg',['-v','error','-y','-i','silent.mp4','-f','s16le','-ar',String(sampleRate),
      '-ac','1','-i',path.join(source,'voice.pcm'),...mix,'-c:v','copy','-c:a','aac','-b:a','128k',
      '-movflags','+faststart','story.mp4'],{cwd:work,windowsHide:true})
    const encoded = path.join(work,'story.mp4')
    const [v,a] = await probe(encoded)
    if (+v.nb_frames!==timeline.total || v.codec_name!=='h264' || a.codec_name!=='aac' ||
        Math.abs(+a.duration-timeline.total/fps)>.025) throw new Error('The exported frame count or audio duration does not match the timeline.')
    await rename(path.join(work,'out/story/storyboard.jpg'),board)
    await rename(timelinePath,path.join(dir,'timeline.json'))
    await rename(encoded,video)
    onProgress(100)
    return {video,board}
  } finally {
    await rm(work,{recursive:true,force:true,maxRetries:3})
  }
}
