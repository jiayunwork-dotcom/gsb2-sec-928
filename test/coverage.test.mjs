import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { TraceMap } from '@jridgewell/trace-mapping'
import { lineStarts, lineColOf, cleanSource, declaredNameAt, mapScript, loadDumps, summarize, render } from '../scripts/coverage.mjs'

const TEXT = 'function a(){}\nfunction b(){}\n'
const MAP = { version: 3, sources: ['../../src/lib/x.js'], names: ['alpha', 'beta'], mappings: 'AAAAA;AAIAC' }
const SCRIPT = {
  url: 'file:///site/assets/x-1.js',
  functions: [
    { functionName: '', ranges: [{ startOffset: 0, endOffset: 30, count: 1 }] },
    { functionName: 'a', ranges: [{ startOffset: 0, endOffset: 14, count: 2 }] },
    { functionName: 'b', ranges: [{ startOffset: 15, endOffset: 29, count: 0 }] },
  ],
}

test('lineColOf 把偏移量换成从 1 起的行和从 0 起的列', () => {
  const starts = lineStarts(TEXT)
  assert.deepEqual(lineColOf(starts, 0), { line: 1, column: 0 })
  assert.deepEqual(lineColOf(starts, 15), { line: 2, column: 0 })
  assert.deepEqual(lineColOf(starts, 20), { line: 2, column: 5 })
})

test('cleanSource 去掉前面的 ../', () => {
  assert.equal(cleanSource('../../src/lib/x.js'), 'src/lib/x.js')
})

test('declaredNameAt 找到具名函数的名字标识符，匿名写法返回 -1', () => {
  assert.equal(declaredNameAt('function r(e){}', 0), 9)
  assert.equal(declaredNameAt('x();async function q(){}', 4), 19)
  assert.equal(declaredNameAt('function* g(){}', 0), 10)
  assert.equal(declaredNameAt('()=>{r()}', 0), -1)
  assert.equal(declaredNameAt('async()=>{r()}', 0), -1)
  assert.equal(declaredNameAt('function (){}', 0), -1)
})

test('mapScript 跳过整个模块的外层函数，其余函数对回源文件行和名字', () => {
  const { mapped, unmapped } = mapScript(SCRIPT, TEXT, new TraceMap(MAP))
  assert.equal(unmapped, 0)
  assert.deepEqual(mapped.map((m) => [m.src, m.line, m.name, m.ran]), [
    ['src/lib/x.js', 1, 'alpha', true],
    ['src/lib/x.js', 5, 'beta', false],
  ])
})

test('mapScript 从标识符映射拿回压缩前的函数名', () => {
  // 压过的产物里 function 关键字那一格没有名字，名字挂在后面的标识符上。
  const text = 'function r(e){return e}\n'
  const map = new TraceMap({ version: 3, sources: ['../../src/lib/honey.js'], names: ['monthlyTotals'], mappings: 'AAcA,SAAgBA' })
  const script = { functions: [{ functionName: 'r', ranges: [{ startOffset: 0, endOffset: 24, count: 0 }] }] }
  const { mapped, unmapped } = mapScript(script, text, map)
  assert.equal(unmapped, 0)
  assert.deepEqual(mapped.map((m) => [m.src, m.line, m.name, m.ran]), [['src/lib/honey.js', 15, 'monthlyTotals', false]])
})

test('mapScript 不把箭头函数的参数名当成函数名', () => {
  const text = 'on(`click`,()=>{r()})\n'
  const map = new TraceMap({ version: 3, sources: ['../../src/pages/honey.js'], names: ['count'], mappings: 'AAAA,WAAAA' })
  const script = { functions: [{ functionName: '', ranges: [{ startOffset: 11, endOffset: 20, count: 0 }] }] }
  const { mapped } = mapScript(script, text, map)
  assert.deepEqual(mapped.map((m) => [m.src, m.line, m.name]), [['src/pages/honey.js', 1, '']])
})

test('loadDumps 读不了的转储文件单独记下来', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'cov-'))
  writeFileSync(path.join(dir, 'a.json'), JSON.stringify({ result: [SCRIPT] }))
  writeFileSync(path.join(dir, 'b.json'), '{坏的')
  const { dumps, bad } = loadDumps(dir)
  assert.equal(dumps.length, 1)
  assert.deepEqual(bad, ['b.json'])
})

/** 造一个演练快照目录：assets/<脚本> 加 maps/<脚本>.map。 */
function makeSnapshot(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'snap-'))
  mkdirSync(path.join(dir, 'assets'))
  mkdirSync(path.join(dir, 'maps'))
  for (const [name, content] of Object.entries(files.assets || {})) writeFileSync(path.join(dir, 'assets', name), content)
  for (const [name, content] of Object.entries(files.maps || {})) writeFileSync(path.join(dir, 'maps', name), JSON.stringify(content))
  return dir
}

test('summarize 对照演练快照归并，dist 重建后位置不漂', () => {
  // 快照里是演练那一版：monthlyTotals 在 src/lib/honey.js 第 15 行。
  const snapshot = makeSnapshot({
    assets: { 'honey-1.js': 'function r(e){return e}\n' },
    maps: { 'honey-1.js.map': { version: 3, sources: ['../../src/lib/honey.js'], names: ['monthlyTotals'], mappings: 'AAcA,SAAgBA' } },
  })
  // 转储里的脚本地址指向一个已经不在的 dist（演练后重新构建过），归并必须走快照。
  const dumps = [[{
    url: 'file:///tmp/已经重建掉的目录/dist/assets/honey-1.js',
    functions: [
      { functionName: '', ranges: [{ startOffset: 0, endOffset: 25, count: 1 }] },
      { functionName: 'r', ranges: [{ startOffset: 0, endOffset: 24, count: 0 }] },
    ],
  }]]
  const { bySource, lost } = summarize(dumps, snapshot)
  assert.deepEqual(lost, [])
  const items = bySource.get('src/lib/honey.js')
  assert.equal(items.length, 1)
  assert.equal(items[0].name, 'monthlyTotals')
  assert.equal(items[0].line, 15)
  assert.equal(items[0].ran, false)
})

test('summarize 跳过对不回源文件的注入函数，不算未归并', () => {
  // 第二行的注入函数没有任何映射；第一行的函数对回 src/lib/ok.js 第 2 行。
  const snapshot = makeSnapshot({
    assets: { 'ok-1.js': 'function e(){}\n(function(){})\n' },
    maps: { 'ok-1.js.map': { version: 3, sources: ['../../src/lib/ok.js'], names: [], mappings: 'AACA' } },
  })
  const dumps = [[{
    url: 'file:///site/dist/assets/ok-1.js',
    functions: [
      { functionName: 'e', ranges: [{ startOffset: 0, endOffset: 14, count: 3 }] },
      { functionName: '', ranges: [{ startOffset: 15, endOffset: 29, count: 1 }] },
    ],
  }]]
  const { bySource, lost, skipped } = summarize(dumps, snapshot)
  assert.deepEqual(lost, [])
  assert.equal(skipped, 1)
  assert.equal(bySource.get('src/lib/ok.js').length, 1)
})

test('summarize 快照里缺脚本或映射时记为未归并', () => {
  const snapshot = makeSnapshot({ assets: { 'ok-1.js': 'function e(){}\n' }, maps: {} })
  const dumps = [[{ url: 'file:///site/dist/assets/ok-1.js', functions: [{ functionName: 'e', ranges: [{ startOffset: 0, endOffset: 14, count: 1 }] }] }]]
  const { lost } = summarize(dumps, snapshot)
  assert.equal(lost.length, 1)
  assert.equal(lost[0].name, 'ok-1.js')
})

test('render 列出没跑到的函数和汇总', () => {
  const bySource = new Map([['src/lib/x.js', [
    { ran: true, line: 1, name: 'alpha' },
    { ran: false, line: 5, name: 'beta' },
  ]]])
  const lines = render({ bySource, lost: [] }, [])
  assert.ok(lines.includes('src/lib/x.js  2 个函数，1 个跑到过'))
  assert.ok(lines.includes('  没跑到：beta src/lib/x.js:5'))
  assert.ok(lines.at(-1).startsWith('共 2 个函数，跑到 1 个'))
})
