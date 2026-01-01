import test from 'node:test'
import assert from 'node:assert/strict'
import { intervalDays, daysUntilNext, dueHives } from '../src/lib/schedule.js'
import { HIVES } from '../src/data/hives.js'

test('冬季间隔 30 天，其余月份 14 天', () => {
  assert.equal(intervalDays('2026-12-12'), 30)
  assert.equal(intervalDays('2026-02-28'), 30)
  assert.equal(intervalDays('2026-06-01'), 14)
})

test('daysUntilNext 逾期时为负', () => {
  const hive = { lastOpened: '2026-05-01' }
  assert.equal(daysUntilNext(hive, '2026-05-20'), -5)
})

test('dueHives 只列到期的蜂箱，边界当天算到期', () => {
  assert.deepEqual(dueHives(HIVES, '2026-12-12'), ['h01', 'h03'])
  assert.deepEqual(dueHives([{ id: 'x', lastOpened: '2026-05-01' }], '2026-05-15'), ['x'])
})
