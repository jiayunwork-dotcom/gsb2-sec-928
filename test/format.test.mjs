import test from 'node:test'
import assert from 'node:assert/strict'
import { formatWeight, assertWeight, daysBetween } from '../src/lib/format.js'

test('formatWeight 把克换成千克并保留两位', () => {
  assert.equal(formatWeight(28400), '28.40 kg')
  assert.equal(formatWeight(0), '0.00 kg')
})

test('assertWeight 拒绝负数', () => {
  assert.throws(() => assertWeight(-1), RangeError)
})

test('assertWeight 拒绝非数字', () => {
  assert.throws(() => assertWeight('12'), TypeError)
  assert.throws(() => assertWeight(NaN), TypeError)
})

test('daysBetween 跨月和跨年', () => {
  assert.equal(daysBetween('2026-11-30', '2026-12-02'), 2)
  assert.equal(daysBetween('2026-12-30', '2027-01-02'), 3)
})
