// 演练：在 Node 里加载发布目录里每个页面的脚本，把页面上能点的按钮点一遍，出错的操作照常放过。
// 用法：先 npm run build，再 npm run walk（由 npm 脚本设好 NODE_V8_COVERAGE，转储写进 logs/v8/）。
// 可选参数：发布目录，默认 dist。
// 演练前会清掉上次的转储，并把本次演练的脚本和 sourcemap 快照存进 logs/walk/，
// 之后源码再改、dist 再重建，npm run coverage 报的还是这次演练跑到的版本。
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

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

/** 把本次演练用的脚本和映射收进快照目录，供 npm run coverage 对照；先清掉上一次的快照。 */
export function snapshotBuild(dist, mapsDir, snapshotDir) {
  rmSync(snapshotDir, { recursive: true, force: true })
  mkdirSync(path.join(snapshotDir, 'assets'), { recursive: true })
  mkdirSync(path.join(snapshotDir, 'maps'), { recursive: true })
  let scripts = 0
  for (const name of readdirSync(path.join(dist, 'assets')).filter((f) => f.endsWith('.js'))) {
    copyFileSync(path.join(dist, 'assets', name), path.join(snapshotDir, 'assets', name))
    scripts += 1
  }
  let maps = 0
  if (existsSync(mapsDir)) {
    for (const name of readdirSync(mapsDir).filter((f) => f.endsWith('.map'))) {
      copyFileSync(path.join(mapsDir, name), path.join(snapshotDir, 'maps', name))
      maps += 1
    }
  }
  return { scripts, maps }
}

async function main() {
  const dist = path.resolve(process.argv[2] || 'dist')
  if (!existsSync(path.join(dist, 'index.html'))) {
    console.error(`walk: 找不到 ${path.relative('.', dist)}/index.html，先跑 npm run build`)
    return 2
  }

  // 只留这一次演练的转储；NODE_V8_COVERAGE 由 npm 脚本设好，V8 会在退出时重新写。
  const dumpDir = process.env.NODE_V8_COVERAGE
  if (dumpDir) rmSync(dumpDir, { recursive: true, force: true })
  else console.error('walk: 提示：未设 NODE_V8_COVERAGE，这次演练不会写转储（请用 npm run walk）')

  const snap = snapshotBuild(dist, path.resolve('maps'), path.resolve('logs/walk'))
  console.log(`walk: 已把 ${snap.scripts} 个脚本、${snap.maps} 个映射快照到 logs/walk/`)
  if (!snap.maps) console.error('walk: 警告：maps/ 里没有映射，npm run coverage 归并不了；先跑 npm run build')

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
  return 0
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(await main())
