import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {cp,mkdtemp,rm,symlink} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'node:net'
import {chromium} from 'playwright-core'

// The server writes only under this temporary directory. All three bundled
// examples and the standalone HTML exporter run offline without generation.
const root=fileURLToPath(new URL('../',import.meta.url))
const dir=await mkdtemp(path.join(tmpdir(),'whatif-english-ui-'))
let server,browser
try{
 for(const file of ['server.mjs','package.json'])await cp(path.join(root,file),path.join(dir,file))
 for(const name of ['agent','engine','web','video','films','.agents','node_modules'])await symlink(path.join(root,name),path.join(dir,name),'junction')
 const probe=createServer().listen(0,'127.0.0.1')
 await once(probe,'listening')
 const port=probe.address().port
 await new Promise(resolve=>probe.close(resolve))
 server=spawn(process.execPath,['server.mjs'],{cwd:dir,windowsHide:true,env:{...process.env,PORT:String(port)}})
 server.stderr.pipe(process.stderr)
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Temporary server exited')})])
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-gpu']})
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.route('**/api/status',r=>r.fulfill({json:{message:'Local Codex',loggedIn:false}}))
 await page.goto('http://127.0.0.1:'+port)
 await page.locator('#strip button').first().waitFor()
 const lang=await page.locator('html').getAttribute('lang')
 assert.equal(lang,'en')
 assert.equal(await page.locator('#film-gallery').getAttribute('href'),'/films/')
 await page.click('#film-gallery')
 assert.equal(await page.locator('main article h2').count(),5)
 assert.doesNotMatch(await page.locator('body').innerText(),/\p{Script=Han}/u)
 await page.goBack()
 await page.locator('#strip button').first().waitFor()
 for(const width of [360,390,768,1024,1440]){
  await page.setViewportSize({width,height:900})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow at '+width)
 }
 for(const id of ['science','validate','add','export','projects']){
  await page.click('#'+id)
  assert.doesNotMatch(await page.locator('#modal').innerText(),/\p{Script=Han}/u,'Untranslated dialog '+id)
  await page.click('#close')
 }
 for(const example of ['A Longer Pendulum','The Moon Sneezes','Hajimi’s Gravity Jump']){
  await page.click('#new')
  await page.getByRole('button',{name:new RegExp(example)}).click()
  await page.locator('dialog').waitFor({state:'hidden'})
  assert.doesNotMatch(await page.locator('body').innerText(),/\p{Script=Han}/u)
 }
 await page.click('#preview')
 const viewer=page.frameLocator('#content iframe')
 await viewer.locator('nav button').first().waitFor()
 assert.equal(await viewer.locator('html').getAttribute('lang'),'en')
 assert.equal(await viewer.locator('#voice').textContent(),'Narration on')
 assert.doesNotMatch(await viewer.locator('body').innerText(),/\p{Script=Han}/u)
 const voice=await viewer.locator('body').evaluate(body=>{
  let spoken
  const w=body.ownerDocument.defaultView
  w.speechSynthesis.speak=u=>{spoken=u.lang}
  body.querySelector('#play').click()
  return spoken
 })
 assert.match(voice,/^en(?:-|$)/i)
 assert.deepEqual(errors,[])
 console.log('English UI verified at five widths, all three starter projects loaded, standalone preview played with English speech.')
}finally{
 await browser?.close()
 if(server&&server.exitCode===null){const exited=once(server,'exit');server.kill();await exited}
 await rm(dir,{recursive:true,force:true,maxRetries:3,retryDelay:200})
}
