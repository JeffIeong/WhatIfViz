import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { mkdir, rename, readFile, writeFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { build } from 'esbuild'
import { agentStatus, runAgent } from './agent/index.mjs'
import { exportVideo } from './video/index.mjs'
import { syncProject } from './engine/index.js'

const root=fileURLToPath(new URL('.',import.meta.url))
process.chdir(root)
const port=Number(process.env.PORT||4178)
const baseUrl='http://127.0.0.1:'+port
const jobs=new Map()
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.mp4':'video/mp4','.jpg':'image/jpeg','.json':'application/json'}
await mkdir('projects',{recursive:true})
function file(id){
 if(!/^[a-z0-9-]{1,75}$/i.test(id))throw Error('Invalid project ID.')
 return 'projects/'+id+'.json'
}
async function load(id){
 try{return JSON.parse(await readFile(file(id),'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e}
}
let writes=Promise.resolve()
async function save(p){
 const existing=await load(p.id)
 if((existing?.revision??0)!==(p.revision??0))throw Error('Another window saved a newer revision. Download your current project as a backup and reopen the saved version.')
 syncProject(p)
 p.revision=(p.revision||0)+1
 p.updated=new Date().toISOString()
 const tmp=file(p.id)+'.tmp'
 await writeFile(tmp,JSON.stringify(p,null,2))
 await rename(tmp,file(p.id))
 return {revision:p.revision,updated:p.updated}
}
async function publish(p){
 const {outputFiles}=await build({entryPoints:['web/viewer.js'],bundle:true,write:false,minify:true,format:'iife'})
 const source=await readFile('web/viewer.html','utf8')
 const data=JSON.stringify(p).replaceAll('<','\\u003c')
 return source+'<script>const story='+data+';'+outputFiles[0].text+'</script></body></html>'
}
async function runExport(id,project,kind){
 const job=jobs.get(id),outDir=path.resolve('exports',id)
 try{
  syncProject(project)
  if(project.validation.some(v=>v.level==='error'))throw Error('Resolve the model validation errors before exporting.')
  await mkdir(outDir,{recursive:true})
  if(kind==='html'){
   await writeFile(path.join(outDir,'story.html'),await publish(project))
   job.url='/exports/'+id+'/story.html'
  }else{
   await exportVideo(project,{outDir,baseUrl,onProgress:n=>{job.progress=n}})
   job.url='/exports/'+id+'/story.mp4'
   job.board='/exports/'+id+'/storyboard.jpg'
  }
  job.progress=100
 }catch(e){job.error=e.message}
}
const server=http.createServer(async(req,res)=>{
 const json=(value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value))}
 try{
  if(req.headers.host!=='127.0.0.1:'+port && req.headers.host!=='localhost:'+port)return json({error:'Use the local server address.'},403)
  if(req.headers.origin && req.headers.origin!=='http://'+req.headers.host)return json({error:'Open the studio on this server to submit a request.'},403)
  const route=new URL(req.url,baseUrl).pathname
  if(req.method==='POST'){
   if(!req.headers['content-type']?.startsWith('application/json'))return json({error:'Expected a JSON request body.'},400)
   let data=''
   req.setEncoding('utf8')
   for await(const s of req){data+=s;if(data.length>4000000)throw Error('Project exceeds the request size limit.')}
   const body=JSON.parse(data)
   if(route==='/api/save'){
    const op=writes.then(()=>save(body));writes=op.catch(()=>{})
    return json(await op)
   }
   if(route==='/api/agent'){
    const ctl=new AbortController()
    res.on('close',()=>{if(!res.writableEnded)ctl.abort()})
    // Whole-story rewrites may outlast an idle HTTP connection. Whitespace
    // between the headers and the final JSON value is valid JSON framing.
    const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}
    const heartbeat=setInterval(()=>{
     if(res.destroyed||res.writableEnded)return
     if(!res.headersSent)res.writeHead(200,headers)
     res.write(' \n')
    },10000)
    try{
     const data=await runAgent(body,ctl.signal)
     if(!res.destroyed){if(!res.headersSent)res.writeHead(200,headers);res.end(JSON.stringify(data))}
    }catch(error){
     if(!res.destroyed){if(!res.headersSent)res.writeHead(400,headers);res.end(JSON.stringify({error:error.message}))}
    }finally{clearInterval(heartbeat)}
    return
   }
   if(route==='/api/export'){
    const id=randomUUID()
    jobs.set(id,{progress:0})
    void runExport(id,body.project,body.kind)
    return json({id})
   }
   return json({error:'Unknown operation.'},404)
  }
  if(route==='/api/version')return json({app:'WhatIfViz',editor:3})
  if(route==='/api/status')return json(await agentStatus())
  if(route==='/api/projects'){
   const items=[]
   for(const name of await readdir('projects')){
    if(!name.endsWith('.json'))continue
    const p=await load(name.slice(0,-5))
    if(p)items.push({id:p.id,title:p.title,updated:p.updated,modelId:p.modelId})
   }
   return json(items.sort((a,b)=>String(b.updated).localeCompare(a.updated)))
  }
  if(route.startsWith('/api/project/'))return json(await load(route.split('/').at(-1)))
  if(route.startsWith('/api/job/'))return json(jobs.get(route.split('/').at(-1))||{error:'This export job has expired.'})
  let resource=route==='/'?'web/index.html':'web'+route
  if(route === '/films'){res.writeHead(302,{Location:'/films/'});return res.end()}
  if(route === '/films/')resource='films/index.html'
  if(/^\/films\/(?:[\w-]+\.html|assets\/[\w.-]+\.(?:js|css|jpg)|media\/[\w-]+\.mp4)$/.test(route))resource=route.slice(1)
  if(route==='/icons.js')resource='node_modules/lucide/dist/umd/lucide.min.js'
  if(/^\/(engine\/[\w-]+\.js|agent\/formula\.mjs|agent\/examples\/(jump|pendulum|cloud-story)\.json|exports\/[\w-]+\/(story\.mp4|storyboard\.jpg|story\.html|timeline\.json))$/.test(route))resource=route.slice(1)
  if(!/^[\w./-]+$/.test(resource)||resource.includes('..'))throw Error('Invalid filename.')
  const buf=await readFile(resource)
  const headers={'Content-Type':types[path.extname(resource)]||'application/octet-stream','Cache-Control':'no-store'}
  if(route.startsWith('/exports/') && route.endsWith('.mp4'))headers['Content-Disposition']='attachment; filename="WhatIfViz.mp4"'
  res.writeHead(200,headers);res.end(buf)
 }catch(error){if(!res.destroyed)json({error:error.message},error.code==='ENOENT'?404:400)}
})
server.listen(port,'127.0.0.1',()=>console.log('WhatIfViz Studio  '+baseUrl))
