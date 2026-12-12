// 把演练留下的 V8 覆盖率转储按源文件归并，看每个 src 文件里哪些函数演练时没跑到。
// 用法：npm run coverage [-- <转储目录>] [--snapshot <演练快照目录>]
// 转储目录默认 logs/v8；快照目录默认 logs/walk（npm run walk 时存下的脚本和映射），
// 因为对照的是演练时的快照，之后改源码、重新构建都不会让结果漂移。
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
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

/** 具名函数声明/表达式里函数名标识符的偏移；箭头函数等匿名写法返回 -1。 */
export function declaredNameAt(text, offset) {
  const head = /^(?:async\s+)?function\s*\*?\s*/.exec(text.slice(offset, offset + 64))
  if (!head) return -1
  const at = offset + head[0].length
  return /[A-Za-z_$]/.test(text[at] || '') ? at : -1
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
    if (!pos.source) {
      unmapped += 1
      continue
    }
    // 函数名在映射里挂在标识符上，函数起始位置（function 关键字）拿不到名字；
    // 匿名写法（箭头、回调）保持匿名，不把参数名错当成函数名。
    let name = ''
    const nameAt = declaredNameAt(text, first.startOffset)
    if (nameAt >= 0) {
      const named = originalPositionFor(map, lineColOf(starts, nameAt))
      if (named.source === pos.source && named.name) name = named.name
    }
    mapped.push({ key: `${first.startOffset}:${first.endOffset}`, ran: first.count > 0, src: cleanSource(pos.source), line: pos.line, name })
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
export function summarize(dumps, snapshotDir) {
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
  let skipped = 0
  for (const [name, entry] of scripts) {
    const scriptFile = path.join(snapshotDir, 'assets', name)
    const mapFile = path.join(snapshotDir, 'maps', name + '.map')
    const total = [...entry.funcs.values()].filter((f) => !(f.functionName === '' && f.ranges[0].startOffset === 0))
    if (!existsSync(scriptFile) || !existsSync(mapFile)) {
      lost.push({ name, total: total.length, ran: total.filter((f) => f.ranges[0].count > 0).length })
      continue
    }
    const text = readFileSync(scriptFile, 'utf8')
    const { mapped, unmapped } = mapScript({ functions: [...entry.funcs.values()] }, text, new TraceMap(JSON.parse(readFileSync(mapFile, 'utf8'))))
    // 对不回任何源文件的是打包器和 Vite 注入的辅助代码，不算进覆盖率。
    skipped += unmapped
    for (const item of mapped) {
      if (!item.src.startsWith('src/')) continue
      const list = bySource.get(item.src) || []
      list.push(item)
      bySource.set(item.src, list)
    }
  }
  return { bySource, lost, skipped }
}

export function render({ bySource, lost, skipped = 0 }, bad) {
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
  for (const l of lost) lines.push(`(未归并) assets/${l.name}  ${l.total} 个函数，演练快照里找不到脚本或映射`)
  for (const name of bad) lines.push(`(无法读取) 转储文件 ${name}`)
  lines.push(`共 ${total} 个函数，跑到 ${ran} 个，没跑到 ${total - ran} 个；未归并的脚本 ${lost.length} 个；跳过的注入函数 ${skipped} 个`)
  return lines
}

function main(argv) {
  const snapAt = argv.indexOf('--snapshot')
  const snapshotDir = path.resolve(snapAt >= 0 ? argv[snapAt + 1] : 'logs/walk')
  const dumpDir = path.resolve(argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--snapshot') || 'logs/v8')
  if (!existsSync(dumpDir)) {
    console.error('coverage: 找不到转储目录，先跑 npm run walk')
    return 2
  }
  if (!existsSync(snapshotDir)) {
    console.error('coverage: 找不到演练快照，先跑 npm run walk')
    return 2
  }
  const { dumps, bad } = loadDumps(dumpDir)
  const summary = summarize(dumps, snapshotDir)
  console.log(render(summary, bad).join('\n'))
  return summary.lost.length || bad.length ? 1 : 0
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)))
