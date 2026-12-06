import { homedir } from 'node:os'
import { join } from 'node:path'
import { readFile, readdir } from 'node:fs/promises'

const valid = slug => typeof slug === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,100}$/.test(slug)

export async function inferenceFor(mode,override) {
  if (mode !== 'ask' && mode !== 'edit') return {...await selectModel(override),reasoningEffort:'low'}
  const settings = JSON.parse(await readFile(new URL('./chat-settings.json',import.meta.url),'utf8'))
  const model = override || settings.model
  if (!valid(model) || !['low','medium','high','xhigh','ultra'].includes(settings.reasoningEffort)) {
    throw Error('Check the model and reasoning effort in agent/chat-settings.json')
  }
  return {model,source:override ? 'request' : 'chat-settings.json',reasoningEffort:settings.reasoningEffort}
}

async function desktopChatModel(home) {
  const id = process.env.CODEX_THREAD_ID
  if (!id) return null
  try {
    const files = (await readdir(home)).filter(s => /^state_\d+\.sqlite$/.test(s))
    files.sort((a,b) => Number(b.match(/\d+/)[0]) - Number(a.match(/\d+/)[0]))
    if (!files.length) return null
    const { DatabaseSync } = await import('node:sqlite')
    const db = new DatabaseSync(join(home, files[0]), {readOnly:true})
    try {
      return db.prepare('select model from threads where id = ?').get(id)?.model
    } finally { db.close() }
  } catch { return null }
}

export async function selectModel(override) {
  const env = process.env.WHATIFVIZ_MODEL
  for (const [model,source] of [[override,'request'],[env,'WHATIFVIZ_MODEL']]) {
    if (model == null || model === '') continue
    if (!valid(model)) throw Error('Enter a valid Codex model ID')
    return {model,source}
  }
  const home = process.env.CODEX_HOME || join(homedir(),'.codex')
  const current = await desktopChatModel(home)
  if (valid(current)) return {model:current,source:'desktop-chat'}
  try {
    const config = await readFile(join(home,'config.toml'),'utf8')
    const top = config.split(/^\s*\[/m)[0]
    const configured = top.match(/^\s*model\s*=\s*["']([^"']+)["']/m)?.[1]
    if (valid(configured)) return {model:configured,source:'config.toml'}
  } catch { /* The CLI has its own default when no configuration file exists. */ }
  return {model:null,source:'cli-default'}
}
