import { spawn, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { writeFile, rm } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { inferenceFor } from './model.mjs'

const execute = promisify(execFile)
const cwd = fileURLToPath(new URL('../', import.meta.url))
const cli = process.platform === 'win32' ? 'codex.exe' : 'codex'

export async function agentStatus() {
  try {
    const result = await execute(cli, ['login','status'], { cwd, windowsHide:true, timeout:10000 })
    const loggedIn = /logged in/i.test(result.stdout + result.stderr)
    const {model,source,reasoningEffort} = await inferenceFor('ask')
    return { available:true, loggedIn, inferenceModel:model, modelSource:source, reasoningEffort,
      message:loggedIn ? 'Connected to local Codex' : 'Run codex login first' }
  } catch (error) {
    const available = error.code !== 'ENOENT'
    return { available, loggedIn:false, message:available ? 'Check codex login status' : 'Codex CLI was not found' }
  }
}

async function environment() {
  const env = { ...process.env }
  if (process.platform !== 'win32' || env.HTTPS_PROXY || env.https_proxy || env.ALL_PROXY || env.all_proxy) return env
  // The desktop app can inherit a Windows proxy that the CLI does not pick up.
  try {
    const key = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'
    const query = name => execute('reg.exe', ['query',key,'/v',name], { windowsHide:true, timeout:3000 })
    const [enabled, address] = await Promise.all([query('ProxyEnable'), query('ProxyServer')])
    const proxy = address.stdout.match(/REG_SZ\s+(\S+)/)?.[1]
    if (/REG_DWORD\s+0x1\s/.test(enabled.stdout) && /^[\w.-]+:\d+$/.test(proxy)) {
      env.HTTPS_PROXY = 'http://' + proxy
    }
  } catch { /* Windows may have no configured proxy. */ }
  return env
}

export async function runCodex(prompt, schema, signal, selection) {
  const path = fileURLToPath(new URL('./.schema-' + randomUUID() + '.json', import.meta.url))
  const timeout = AbortSignal.timeout(480000)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
  const env = await environment()
  combined.throwIfAborted()
  await writeFile(path, JSON.stringify(schema), {flag:'wx'})
  try {
    const args = ['--search','exec','--ephemeral','--ignore-user-config','--skip-git-repo-check',
      '--sandbox','read-only','--disable','shell_tool','--disable','apps','--disable','multi_agent',
      ...(selection.model ? ['--model',selection.model] : []),
      '-c','model_reasoning_effort='+JSON.stringify(selection.reasoningEffort),'--output-schema',path,'--json','-']
    return await new Promise((resolve, reject) => {
      const child = spawn(cli, args, { cwd, env, windowsHide:true, signal:combined })
      let text = '', error = '', searched = false, completed = false
      let threadId = null, reportedModel = null
      const lines = createInterface({ input:child.stdout })
      lines.on('line', line => {
        let event
        try { event = JSON.parse(line) } catch { return }
        if (event.type === 'thread.started') threadId = event.thread_id
        if (event.type === 'model.rerouted' || event.type === 'model_reroute') reportedModel = event.to_model || event.toModel || reportedModel
        if (event.type === 'turn.completed' && typeof event.model === 'string') reportedModel = event.model
        if (event.type === 'turn.completed') completed = true
        if (event.type === 'turn.failed') error = event.error?.message || error
        if (event.type !== 'item.completed') return
        if (event.item.type === 'web_search') searched = true
        if (event.item.type === 'agent_message') text = event.item.text
      })
      child.stderr.on('data', chunk => { error = (error + chunk).slice(-3000) })
      child.on('error', err => reject(combined.aborted ? combined.reason : err))
      child.stdin.on('error', err => { if (err.code !== 'EPIPE') reject(err) })
      child.stdin.end(prompt)
      child.on('close', code => {
        if (!completed || code !== 0 || !text) {
          const detail = /quota|usage limit/i.test(error) ? 'the Codex usage limit was reached'
            : /unauthorized|log in|login|authentication/i.test(error) ? 'run codex login first'
            : /timed out|connect/i.test(error) ? 'check the network connection or local proxy' : 'check codex login status and the CLI version'
          reject(Error('Codex could not finish the request. Next step: ' + detail))
          return
        }
        try { resolve({ data:JSON.parse(text), searched, inference:{
          model:reportedModel || selection.model, source:selection.source, requestedModel:selection.model,
          reportedModel, threadId, reasoningEffort:selection.reasoningEffort
        } }) }
        catch { reject(Error('Codex did not return a valid structured result')) }
      })
    })
  } finally {
    await rm(path, { force:true })
  }
}
