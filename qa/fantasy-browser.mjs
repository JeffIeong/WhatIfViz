import assert from 'node:assert/strict'
import {execFile,spawn} from 'node:child_process'
import {promisify} from 'node:util'
import {once} from 'node:events'
import {cp,mkdtemp,mkdir,readFile,rm,symlink} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {createServer} from 'node:net'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'

// Run explicitly with node qa/fantasy-browser.mjs. Uses the configured model through the real website.
// QA_MP4=1 also decodes both MP4 scenes. KEEP_QA=1 retains temporary files.
// QA_RESUME=<project.json> continues from a saved one-scene edit. QA_EXPORT_ONLY=1 checks a finished two-scene project.
const repo=fileURLToPath(new URL('../',import.meta.url))
const temp=await mkdtemp(path.join(tmpdir(),'whatifviz-fantasy-'))
const site=path.join(temp,'WhatIfViz')
const question='If the night sky on Planet Hajimi were a sea you could swim through, how would a cat mail carrier deliver the last letter? Make three six-second scenes.'
const rewrite='Turn this scene into golden daylight. Show the cat waiting for a letter beside a purple submarine, draw the sun, and rewrite the narration.'
const whole='Rebuild the entire story in two six-second scenes. In daylight the cat rides a purple submarine through a garden. At dusk the cat delivers a letter by a lighthouse. Redraw both scenes and rewrite both narrations.'
const deadline=500000
let server,browser
try {
  await mkdir(site)
  for(const item of ['server.mjs','package.json','web','engine','agent','.agents','video']){
    await cp(path.join(repo,item),path.join(site,item),{recursive:true})
  }
  await symlink(path.join(repo,'node_modules'),path.join(site,'node_modules'),'junction')
  let resume
  if(process.env.QA_RESUME){
    resume=JSON.parse(await readFile(process.env.QA_RESUME,'utf8'))
    assert.equal(resume.modelId,'fantasy')
    await mkdir(path.join(site,'projects'))
    await cp(process.env.QA_RESUME,path.join(site,'projects',resume.id+'.json'))
  }
  const probe=createServer().listen(0,'127.0.0.1')
  await once(probe,'listening')
  const port=probe.address().port
  await new Promise(resolve=>probe.close(resolve))
  const base='http://127.0.0.1:'+port
  server=spawn(process.execPath,['server.mjs'],{cwd:site,env:{...process.env,PORT:String(port)},windowsHide:true})
  server.stderr.on('data',m=>process.stderr.write(m))
  await once(server.stdout,'data')
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-gpu']})
  const ctx=await browser.newContext({viewport:{width:1600,height:1000}})
  const page=await ctx.newPage()
  const errors=[]
  ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(25000)
  await page.goto(resume?base+'/?project='+resume.id:base)
  await page.locator('#strip button').first().waitFor()
  const requestProject=async()=>{
    const id=new URL(page.url()).searchParams.get('project')
    assert.ok(id)
    return (await page.request.get(base+'/api/project/'+id)).json()
  }
  async function createOrEdit(action,expectedRequest){
    const response=page.waitForResponse(r=>r.url()===base+'/api/agent'&&r.request().method()==='POST',{timeout:deadline})
    const save=page.waitForResponse(r=>r.url()===base+'/api/save'&&r.request().method()==='POST',{timeout:deadline})
    save.catch(()=>{})
    await action()
    const res=await Promise.race([response, page.waitForEvent('requestfailed',{predicate:r=>r.url()===base+'/api/agent',timeout:deadline}).then(r=>{throw Error('Agent request failed: '+r.failure()?.errorText)})])
    const sent=res.request().postDataJSON()
    for(const [key,value] of Object.entries(expectedRequest))assert.equal(sent[key],value,'Outgoing request field '+key)
    const data=await res.json()
    assert.equal(res.ok(),true,JSON.stringify(data))
    assert.equal(data.status,'ready',JSON.stringify(data))
    assert.ok(data.inference?.model, 'Inference metadata is missing')
    console.log('Inference',data.inference.model,data.inference.source)
    assert.ok((await save).ok())
    await page.waitForFunction(()=>document.querySelector('#saved')?.textContent==='Saved')
    const project=await requestProject()
    return {data,project}
  }
  function sample(p,selector){
    return p.locator(selector).evaluate(canvas=>{
      const ctx=canvas.getContext('2d')
      const {data}=ctx.getImageData(0,120,1280,500)
      const out=[]
      for(let y=0;y<500;y+=8)for(let x=0;x<1280;x+=8){
        const i=(1280*y+x)*4
        out.push(data[i],data[i+1],data[i+2])
      }
      return out
    })
  }
  function difference(before,after){
    assert.equal(before.length,after.length)
    let n=0
    for(let i=0;i<before.length;i+=3){
      if(Math.max(...[0,1,2].map(k=>Math.abs(before[i+k]-after[i+k])))>20)n++
    }
    return n/(before.length/3)
  }
  const fixedTime=async(p,t)=>{
    await p.locator('#seek').evaluate((input,value)=>{
      input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}))
    },t)
  }
  async function chat(scope,message) {
    await page.click('#assistant')
    await chooseScope(page,scope)
    await page.fill('#prompt',message)
    return createOrEdit(()=>page.click('#send'),{mode:'edit',scope})
  }
  const modal=page.locator('#content')
  let beforeRebuild=resume
  if(!resume){
    await page.click('#new')
    await chooseFantasy(modal)
    await modal.locator('textarea').first().fill(question)
    const created=await createOrEdit(()=>modal.getByRole('button',{name:/Generate story/}).first().click(),{mode:'create',genre:'fantasy'})
    assert.equal(created.project.modelId,'fantasy')
    assert.ok(created.project.scenes.length>=2)
    assert.ok(created.project.scenes.every(s=>s.art?.layers?.length))
    const original=created.project
    const target=original.scenes[0]
    await fixedTime(page,1)
    const originalImage=await sample(page,'#film')
    await page.locator('#film').screenshot({path:path.join(temp,'created.png')})
    const single=await chat('scene',rewrite)
    const modified=single.project.scenes[0]
    assert.equal(modified.id,target.id)
    assert.equal(single.project.scenes.length,original.scenes.length)
    assert.deepEqual(single.project.scenes.slice(1),original.scenes.slice(1))
    assert.notDeepEqual(modified.art,target.art)
    assert.notEqual(modified.narration,target.narration)
    await fixedTime(page,1)
    const singleImage=await sample(page,'#film')
    await page.locator('#film').screenshot({path:path.join(temp,'redrawn.png')})
    const imageChange=difference(originalImage,singleImage)
    assert.ok(imageChange>.03,'Main image changed by only '+imageChange)
    console.log('Edited scene changed',Math.round(imageChange*10000)/100,'% of sampled pixels outside captions and titles')
    await page.reload()
    await page.locator('#strip button').first().waitFor()
    await fixedTime(page,1)
    assert.equal(difference(singleImage,await sample(page,'#film')),0)
    beforeRebuild=single.project
  }
  const recheck=resume && process.env.QA_EXPORT_ONLY==='1'
  const remade=recheck?{project:resume}:await chat('story',whole)
  assert.equal(remade.project.scenes.length,2)
  assert.ok(remade.project.scenes.every(s=>s.art?.layers?.length && s.narration))
  if(!recheck) assert.notDeepEqual(remade.project.scenes.map(s=>s.art),beforeRebuild.scenes.map(s=>s.art))
  console.log('Rebuilt scenes:',remade.project.scenes.map(s=>s.title))
  for(const s of remade.project.scenes) console.log('  ',s.narration)
  const expected=[]
  for(const [i,item] of remade.project.timeline.entries()){
    await fixedTime(page,item.start+1)
    expected.push(await sample(page,'#film'))
    await page.locator('#film').screenshot({path:path.join(temp,'remade-'+i+'.png')})
  }
  await page.click('#export')
  await modal.getByRole('button',{name:/HTML/i}).click()
  const download=page.waitForEvent('download')
  await modal.getByRole('button',{name:/Download.*html/i}).click()
  const dest=path.join(temp,'standalone.html')
  await (await download).saveAs(dest)
  const viewer=await ctx.newPage()
  await viewer.goto(pathToFileURL(dest).href)
  await viewer.locator('nav button').first().waitFor()
  for(const [i,item] of remade.project.timeline.entries()){
    await fixedTime(viewer,item.start+1)
    assert.equal(difference(expected[i],await sample(viewer,'canvas')),0)
  }
  if(process.env.QA_MP4==='1'){
    await page.click('#close')
    await page.click('#export')
    await modal.getByRole('button',{name:/MP4/i}).click()
    const mp4=page.waitForEvent('download',{timeout:deadline})
    await modal.getByRole('button',{name:/Download.*mp4/i}).click({timeout:deadline})
    const movie=path.join(temp,'edited.mp4')
    await (await mp4).saveAs(movie)
    // Read an exact H.264 frame through FFmpeg so browser YUV video color
    // management does not add its own conversion when comparing RGB samples.
    const decoder=await ctx.newPage()
    await decoder.setContent('<canvas width="1280" height="720"></canvas>')
    for(const [i,item] of remade.project.timeline.entries()){
      const frame=Math.round((item.start+1)*25)
      const time=frame/25
      await fixedTime(viewer,time)
      const {stdout}=await promisify(execFile)('ffmpeg',['-v','error','-i',movie,'-vf','trim=start_frame='+frame,
        '-frames:v','1','-f','image2pipe','-vcodec','png','-'],{encoding:'buffer',maxBuffer:16*1024*1024,windowsHide:true})
      await decoder.evaluate(async encoded=>{
        const image=new Image()
        image.src='data:image/png;base64,'+encoded
        await image.decode()
        document.querySelector('canvas').getContext('2d').drawImage(image,0,0)
      },stdout.toString('base64'))
      const reference=await sample(viewer,'canvas'),actual=await sample(decoder,'canvas')
      const changed=difference(reference,actual)
      const mae=actual.reduce((sum,value,k)=>sum+Math.abs(value-reference[k]),0)/actual.length
      console.log('MP4 scene',i+1,'mean RGB error:',mae,'/ 255; fraction of pixels exceeding 20:',changed)
      assert.ok(mae < 5 && changed < .08,'MP4 diverged from the exported story')
    }
  }
  assert.deepEqual(errors,[])
  console.log('Verified reopened project; each exported HTML scene matched author canvas at the same media time.')
} finally {
  await browser?.close()
  if(server&&server.exitCode===null){const stopped=once(server,'exit');server.kill();await stopped}
  if(process.env.KEEP_QA) console.log('Test workspace',temp)
  else await rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:180})
}

async function chooseFantasy(modal){
  const selects=modal.locator('select').filter({has:modal.page().locator('option[value="fantasy"]')})
  if(await selects.count())return selects.first().selectOption('fantasy')
  const button=modal.getByRole('button',{name:/Fantasy/}).first()
  await button.click()
}
async function chooseScope(page,value){
  const dropdown=page.locator('select').filter({has:page.locator('option[value="'+value+'"]')}).first()
  if(await dropdown.count())return dropdown.selectOption(value)
  await page.getByRole('button',{name:value==='story'?/Entire story/:/This scene/}).first().click()
}
