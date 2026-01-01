import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { TraceMap } from '@jridgewell/trace-mapping'
import { lineStarts, lineColOf, cleanSource, mapScript, loadDumps, render } from '../scripts/coverage.mjs'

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

test('mapScript 跳过整个模块的外层函数，其余函数对回源文件行和名字', () => {
  const { mapped, unmapped } = mapScript(SCRIPT, TEXT, new TraceMap(MAP))
  assert.equal(unmapped, 0)
  assert.deepEqual(mapped.map((m) => [m.src, m.line, m.name, m.ran]), [
    ['src/lib/x.js', 1, 'alpha', true],
    ['src/lib/x.js', 5, 'beta', false],
  ])
})

test('loadDumps 读不了的转储文件单独记下来', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'cov-'))
  writeFileSync(path.join(dir, 'a.json'), JSON.stringify({ result: [SCRIPT] }))
  writeFileSync(path.join(dir, 'b.json'), '{坏的')
  const { dumps, bad } = loadDumps(dir)
  assert.equal(dumps.length, 1)
  assert.deepEqual(bad, ['b.json'])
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
