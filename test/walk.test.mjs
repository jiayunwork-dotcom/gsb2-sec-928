import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { snapshotBuild } from '../scripts/walk.mjs'

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), 'walk-'))
  const dist = path.join(root, 'dist')
  mkdirSync(path.join(dist, 'assets'), { recursive: true })
  writeFileSync(path.join(dist, 'assets', 'a-1.js'), 'console.log(1)\n')
  writeFileSync(path.join(dist, 'assets', 'b-2.js'), 'console.log(2)\n')
  writeFileSync(path.join(dist, 'assets', 'c-3.css'), 'body{}\n')
  const maps = path.join(root, 'maps')
  mkdirSync(maps)
  writeFileSync(path.join(maps, 'a-1.js.map'), '{"version":3}')
  writeFileSync(path.join(maps, 'b-2.js.map'), '{"version":3}')
  writeFileSync(path.join(maps, 'note.txt'), '不是映射')
  const snapshot = path.join(root, 'logs', 'walk')
  return { dist, maps, snapshot }
}

test('snapshotBuild 把脚本和映射收进快照，并清掉上一次的快照', () => {
  const { dist, maps, snapshot } = fixture()
  mkdirSync(snapshot, { recursive: true })
  writeFileSync(path.join(snapshot, 'stale.json'), '{}')
  const result = snapshotBuild(dist, maps, snapshot)
  assert.deepEqual(result, { scripts: 2, maps: 2 })
  assert.deepEqual(readdirSync(path.join(snapshot, 'assets')).sort(), ['a-1.js', 'b-2.js'])
  assert.deepEqual(readdirSync(path.join(snapshot, 'maps')).sort(), ['a-1.js.map', 'b-2.js.map'])
  assert.equal(readFileSync(path.join(snapshot, 'assets', 'a-1.js'), 'utf8'), 'console.log(1)\n')
  assert.ok(!readdirSync(snapshot).includes('stale.json'))
})

test('snapshotBuild 找不到映射目录时照常用空快照兜底', () => {
  const { dist, snapshot } = fixture()
  const result = snapshotBuild(dist, path.join(path.dirname(dist), '没有 maps'), snapshot)
  assert.deepEqual(result, { scripts: 2, maps: 0 })
  assert.deepEqual(readdirSync(path.join(snapshot, 'maps')), [])
})
