import test from 'node:test'
import assert from 'node:assert/strict'
import { parseSync } from '../src/lib/sync.js'
import { parseAmount, totalGrams, monthlyTotals } from '../src/lib/honey.js'

test('parseSync 整包合法时返回记录', () => {
  const data = parseSync('{"device":"p","records":[{"hive":"h01","weight":100}]}')
  assert.equal(data.records.length, 1)
})

test('parseSync 有一条负重量就整包拒绝', () => {
  assert.throws(() => parseSync('{"device":"p","records":[{"hive":"a","weight":5},{"hive":"b","weight":-1}]}'), RangeError)
})

test('parseAmount 千克换成克，非数字抛 TypeError', () => {
  assert.equal(parseAmount('1.5'), 1500)
  assert.throws(() => parseAmount('abc'), TypeError)
})

test('totalGrams 求和', () => {
  assert.equal(totalGrams([1500, 250]), 1750)
})

test('monthlyTotals 按月份汇总', () => {
  const rows = monthlyTotals([
    { month: '2026-11', grams: 1000 },
    { month: '2026-12', grams: 1500 },
    { month: '2026-11', grams: 250 },
  ])
  assert.deepEqual(rows, { '2026-11': 1250, '2026-12': 1500 })
})
