// Deterministic UI regression for the render retry and undo boundaries.
// Requests use fixtures; separate fantasy-browser.mjs exercises the live model.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {createFantasyProject} from '../engine/index.js'

const base=process.env.QA_BASE||'http://127.0.0.1:4178'
const sample=JSON.parse(await readFile(new URL('../agent/examples/cloud-story.json',import.meta.url)))
const project=createFantasyProject('What if the clouds became paper airplanes?',sample)
project.id='qa-preview'
const a=project.scenes[0],layer=a.art.layers.find(l=>l.kind!=='text')
const scene={title:'After the Storm',narration:'Sunlight turns the sky gold.',duration:5,art:{background:'#fed75a',layers:[{id:'sun',kind:'ellipse',x:620,y:90,w:200,h:200,color:'#ef9911',motion:'still'}]}}
const ready=patches=>({status:'ready',answer:'Edit applied',sources:[],patches,inference:{requestedModel:'fixture',source:'test'}})
let calls=0,cache=structuredClone(project)
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-gpu']})
try{
 const page=await browser.newPage({viewport:{width:1500,height:900}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const json=(route,data)=>route.fulfill({json:data})
 await page.route('**/api/project/qa-preview',r=>json(r,cache))
 await page.route('**/api/projects',r=>json(r,[]))
 await page.route('**/api/save',r=>{cache=r.request().postDataJSON();return json(r,{revision:(cache.revision||0)+1})})
 await page.route('**/api/agent',async r=>{
  const data=r.request().postDataJSON();calls++
  if(calls===1)return json(r,ready([{op:'object',key:'color',value:layer.color,sceneId:a.id,objectId:layer.id}]))
  if(calls===2){
   assert.match(data.renderFeedback,/no visible changes/)
   assert.equal(data.project.scenes[0].art.background,a.art.background)
   return json(r,ready([{op:'replaceScene',sceneId:a.id,value:scene}]))
  }
  assert.equal(data.scope,'story')
  return json(r,ready([{op:'project',key:'title',value:'The New Sky'}, {op:'moveScene',sceneId:project.scenes[1].id,value:0}]))
 })
 await page.goto(base+'/?project=qa-preview')
 await page.locator('#strip button').first().waitFor()
 const change=async prompt=>{await page.fill('#prompt',prompt);await page.click('#send')}
 await change('Redraw this scene in golden daylight.')
 await page.waitForFunction(()=>document.querySelector('#sceneTitle').value==='After the Storm')
 assert.equal(calls,2)
 await page.click('#undo')
 assert.equal(await page.locator('#sceneTitle').inputValue(),a.title)
 assert.ok(await page.locator('#undo').isDisabled())
 await page.click('#redo')
 assert.equal(await page.locator('#sceneTitle').inputValue(),scene.title)
 await change('Rename the entire story The New Sky and put the second scene first.')
 await page.waitForFunction(()=>document.querySelector('#projectName').textContent==='The New Sky')
 assert.equal(await page.locator('#strip button').first().getAttribute('title'),project.scenes[1].title)
 await page.click('#undo')
 assert.equal(await page.locator('#strip button').first().getAttribute('title'),scene.title)
 await page.waitForFunction(()=>document.querySelector('#saved').textContent==='Saved')
 assert.deepEqual(errors,[])
 console.log('Invisible style edit retried, real visual replacement applied, undo/redo atomic, story title and move applied together.')
}finally{await browser.close()}
