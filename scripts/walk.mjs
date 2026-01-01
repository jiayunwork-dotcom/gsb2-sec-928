// 演练：在 Node 里加载发布目录里每个页面的脚本，把页面上能点的按钮点一遍，出错的操作照常放过。
// 用法：先 npm run build，再 npm run walk（由 npm 脚本设好 NODE_V8_COVERAGE，转储写进 logs/v8/）。
// 可选参数：发布目录，默认 dist。
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const dist = path.resolve(process.argv[2] || 'dist')
if (!existsSync(path.join(dist, 'index.html'))) {
  console.error(`walk: 找不到 ${path.relative('.', dist)}/index.html，先跑 npm run build`)
  process.exit(2)
}

// 每个页面要做的事：页面地址、先填好的输入框、按顺序要点的按钮。
const SCENES = [
  { page: 'index', query: '', clicks: ['sync'] },
  { page: 'hive', query: '?id=h05', clicks: ['frames'] },
  { page: 'honey', query: '', inputs: { amount: '1.5' }, clicks: ['add'] },
]

class Element {
  constructor(id) {
    this.id = id
    this.value = ''
    this.textContent = ''
    this.innerHTML = ''
    this.listeners = {}
  }
  addEventListener(type, fn) {
    ;(this.listeners[type] ||= []).push(fn)
  }
}

function installDom(scene) {
  const els = new Map()
  const get = (id) => {
    if (!els.has(id)) els.set(id, new Element(id))
    return els.get(id)
  }
  for (const [id, value] of Object.entries(scene.inputs || {})) get(id).value = value
  // createElement 给 Vite 注入的预加载检测用：返回的节点只需要说自己支持 modulepreload。
  const createElement = () => ({ relList: { supports: () => true } })
  globalThis.document = { getElementById: get, createElement }
  globalThis.location = { search: scene.query, pathname: '/' + scene.page + '.html' }
  globalThis.window = globalThis
  return get
}

function entryOf(html) {
  const m = /<script type="module"[^>]*src="([^"]+)"/.exec(html)
  return m && m[1]
}

for (const scene of SCENES) {
  const html = readFileSync(path.join(dist, scene.page + '.html'), 'utf8')
  const get = installDom(scene)
  await import(pathToFileURL(path.join(dist, entryOf(html))).href)
  const outcome = []
  for (const id of scene.clicks) {
    for (const handler of get(id).listeners.click || []) {
      try {
        await handler({})
        outcome.push(`${id} 正常`)
      } catch (error) {
        outcome.push(`${id} 抛出 ${error.name}`)
      }
    }
  }
  console.log(`walk: ${scene.page} 页：${outcome.join('，')}`)
}
