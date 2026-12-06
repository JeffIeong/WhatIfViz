// Package two real studio captures in a portable comparison page.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {basename,dirname,resolve} from 'node:path'
const [before,after,destination]=process.argv.slice(2)
if(!destination)throw Error('Usage: node qa/compare-frames.mjs before.png after.png destination.html')
const pictures=await Promise.all([before,after].map(async file=>'data:image/png;base64,'+(await readFile(file)).toString('base64')))
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>The Cat Courier · Before and After</title><style>*{box-sizing:border-box}body{margin:0;background:#faf9f6;color:#232338;font:16px/1.65 system-ui,sans-serif}main{width:min(1400px,94%);margin:5vh auto}small{font-weight:650;letter-spacing:.08em;color:#4d5575}h1{line-height:1.2;font-size:clamp(25px,3.5vw,52px);margin:16px 0}blockquote{border-left:3px solid #6c5bd4;margin:20px 0 35px;padding:3px 14px;color:#3e405f}.pair{display:grid;grid-template-columns:1fr 1fr;gap:20px}figure{margin:0}img{width:100%;height:auto;border-radius:10px;display:block}figcaption{margin-top:8px;font-weight:650}footer{margin-top:24px;color:#5d5f73;font-size:14px}@media(max-width:720px){.pair{grid-template-columns:1fr}}</style>
<main><small>WhatIfViz / Studio capture</small><h1>The cat courier’s opening scene</h1>
<blockquote>Turn this scene into golden daylight. Show the cat waiting for a letter beside a purple submarine, draw the sun, and rewrite the narration.</blockquote>
<section class="pair"><figure><img src="${pictures[0]}" alt="The cat courier leaps from a night sea into the stars"><figcaption>Before · Crossing the night sea</figcaption></figure>
<figure><img src="${pictures[1]}" alt="The cat waits beside a purple submarine at a sunlit dock"><figcaption>After · Waiting at the dock</figcaption></figure></section>
<footer>Both frames show the same scene at the same instant in the editor. The two later scenes remain unchanged.</footer></main></html>`
await mkdir(dirname(resolve(destination)),{recursive:true})
await writeFile(destination,html)
console.log(basename(destination))
