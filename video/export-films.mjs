import { mkdtemp, mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { exportVideo } from './index.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const baseUrl = process.env.WHATIFVIZ_URL || 'http://127.0.0.1:4178'
const films = ['gravity', 'moon-escape', 'earth-tunnel', 'ant-size', 'infinite-cats']
const selected = process.argv.slice(2)
const ids = selected.length ? selected : films
const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const destination = path.join(root, 'films', 'media')
await mkdir(destination, {recursive:true})

for (const id of ids) {
  if (!films.includes(id)) throw Error('Unknown film: ' + id)
  const renderPage = '/films/' + id + '.html'
  const browser = await chromium.launch({executablePath:chrome})
  let metadata
  try {
    const page = await browser.newPage()
    const response = await page.goto(new URL(renderPage,baseUrl).href)
    if (!response.ok()) throw Error('Film page unavailable: ' + renderPage)
    await page.waitForFunction(() => window.filmMetadata && typeof window.renderAt === 'function')
    metadata = await page.evaluate(() => ({...window.filmMetadata, title:document.title}))
  } finally {
    await browser.close()
  }
  const {sceneStarts, lines, duration, title} = metadata
  if (metadata.id !== id || sceneStarts.length !== lines.length || sceneStarts[0] !== 0)
    throw Error('Film metadata does not match page: ' + id)
  const scenes = lines.map((narration, i) => ({
    id: id + '-' + (i+1), title:'Scene ' + (i+1), narration,
    duration: (sceneStarts[i+1] ?? duration) - sceneStarts[i]
  }))
  const work = await mkdtemp(path.join(destination,'.film-'))
  try {
    const score = id === 'gravity' ? 'gravity.mp3' : 'series.mp3'
    const { video } = await exportVideo({title, scenes}, {
      outDir:work, baseUrl, renderPage, musicFile:path.join(root,'video','scores',score)
    })
    await rename(video,path.join(destination,id+'.mp4'))
    console.log(id + ': ' + duration + ' s, ' + lines.length + ' scenes')
  } finally {
    await rm(work, {recursive:true,force:true})
  }
}
