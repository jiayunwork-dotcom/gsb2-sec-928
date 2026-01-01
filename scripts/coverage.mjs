// 把演练留下的 V8 覆盖率转储按源文件归并，看每个 src 文件里哪些函数演练时没跑到。
// 用法：npm run coverage [-- <转储目录>] [--maps <映射所在目录>]
// 转储目录默认 logs/v8，映射目录默认 dist/assets，映射文件名是脚本名加 .map。
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { TraceMap, originalPositionFor } from '@jridgewell/trace-mapping'

const ASSET = /\/assets\/([^/]+\.js)$/

/** 每行第一个字符在全文里的偏移，用来把 V8 的偏移量换成行列。 */
export function lineStarts(text) {
  const starts = [0]
  for (let i = 0; i < text.length; i += 1) if (text[i] === '\n') starts.push(i + 1)
  return starts
}

export function lineColOf(starts, offset) {
  let lo = 0
  let hi = starts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (starts[mid] <= offset) lo = mid
    else hi = mid - 1
  }
  return { line: lo + 1, column: offset - starts[lo] }
}

/** 映射里的源文件路径常带 ../ 前缀，只留从 src 或 node_modules 起的部分。 */
export function cleanSource(source) {
  return source.replace(/^(\.\.\/)+/, '')
}

/** 把一个脚本在 V8 转储里的函数逐个对回源文件。返回 { mapped, unmapped }。 */
export function mapScript(script, text, map) {
  const starts = lineStarts(text)
  const mapped = []
  let unmapped = 0
  for (const fn of script.functions) {
    const first = fn.ranges[0]
    if (fn.functionName === '' && first.startOffset === 0) continue
    const pos = originalPositionFor(map, lineColOf(starts, first.startOffset))
    const entry = { key: `${first.startOffset}:${first.endOffset}`, ran: first.count > 0 }
    if (!pos.source) {
      unmapped += 1
      continue
    }
    mapped.push({ ...entry, src: cleanSource(pos.source), line: pos.line, name: pos.name || '' })
  }
  return { mapped, unmapped }
}

export function loadDumps(dir) {
  const dumps = []
  const bad = []
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    try {
      dumps.push(JSON.parse(readFileSync(path.join(dir, name), 'utf8')).result)
    } catch {
      bad.push(name)
    }
  }
  return { dumps, bad }
}

/** 汇总所有转储：同一个脚本的同一个函数，任何一次跑到过就算跑到过。 */
export function summarize(dumps, mapsDir) {
  const scripts = new Map()
  for (const result of dumps) {
    for (const script of result) {
      const m = ASSET.exec(script.url)
      if (!m) continue
      const entry = scripts.get(m[1]) || { url: script.url, funcs: new Map() }
      for (const fn of script.functions) {
        const first = fn.ranges[0]
        const key = `${first.startOffset}:${first.endOffset}`
        const prev = entry.funcs.get(key)
        entry.funcs.set(key, prev ? { ...prev, ranges: [{ ...prev.ranges[0], count: prev.ranges[0].count + first.count }] } : fn)
      }
      scripts.set(m[1], entry)
    }
  }
  const bySource = new Map()
  const lost = []
  for (const [name, entry] of scripts) {
    const mapFile = path.join(mapsDir, name + '.map')
    const total = [...entry.funcs.values()].filter((f) => !(f.functionName === '' && f.ranges[0].startOffset === 0))
    if (!existsSync(mapFile) || !existsSync(fileURLToPath(entry.url))) {
      lost.push({ name, total: total.length, ran: total.filter((f) => f.ranges[0].count > 0).length })
      continue
    }
    const text = readFileSync(fileURLToPath(entry.url), 'utf8')
    const { mapped, unmapped } = mapScript({ functions: [...entry.funcs.values()] }, text, new TraceMap(JSON.parse(readFileSync(mapFile, 'utf8'))))
    for (const item of mapped) {
      if (!item.src.startsWith('src/')) continue
      const list = bySource.get(item.src) || []
      list.push(item)
      bySource.set(item.src, list)
    }
    if (unmapped) lost.push({ name, total: unmapped, ran: 0, partial: true })
  }
  return { bySource, lost }
}

export function render({ bySource, lost }, bad) {
  const lines = []
  let total = 0
  let ran = 0
  for (const src of [...bySource.keys()].sort()) {
    const items = bySource.get(src)
    const notRun = items.filter((i) => !i.ran)
    total += items.length
    ran += items.length - notRun.length
    lines.push(`${src}  ${items.length} 个函数，${items.length - notRun.length} 个跑到过`)
    for (const i of notRun.sort((a, b) => a.line - b.line)) lines.push(`  没跑到：${i.name || '(匿名)'} ${src}:${i.line}`)
  }
  for (const l of lost) lines.push(`(未归并) assets/${l.name}  ${l.total} 个函数，找不到可用的映射`)
  for (const name of bad) lines.push(`(无法读取) 转储文件 ${name}`)
  lines.push(`共 ${total} 个函数，跑到 ${ran} 个，没跑到 ${total - ran} 个；未归并的脚本 ${lost.length} 个`)
  return lines
}

function main(argv) {
  const mapsAt = argv.indexOf('--maps')
  const mapsDir = path.resolve(mapsAt >= 0 ? argv[mapsAt + 1] : 'dist/assets')
  const dumpDir = path.resolve(argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--maps') || 'logs/v8')
  if (!existsSync(dumpDir)) {
    console.error('coverage: 找不到转储目录，先跑 npm run walk')
    return 2
  }
  const { dumps, bad } = loadDumps(dumpDir)
  const summary = summarize(dumps, mapsDir)
  console.log(render(summary, bad).join('\n'))
  return summary.lost.length || bad.length ? 1 : 0
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)))
