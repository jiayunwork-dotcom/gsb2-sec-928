import { HIVES, PENDING_SYNC } from '../data/hives.js'
import { formatWeight } from '../lib/format.js'
import { dueHives, daysUntilNext } from '../lib/schedule.js'
import { parseSync } from '../lib/sync.js'


const today = '2026-12-12'
const due = dueHives(HIVES, today)
document.getElementById('summary').textContent = `共 ${HIVES.length} 箱，${due.length} 箱到期`
document.getElementById('hives').innerHTML = HIVES.map(
  (h) => `<li>${h.id} ${h.yard} ${formatWeight(h.weight)}，${daysUntilNext(h, today)} 天后开箱</li>`,
).join('')

document.getElementById('sync').addEventListener('click', () => {
  const data = parseSync(PENDING_SYNC)
  document.getElementById('sync-status').textContent = `已同步 ${data.records.length} 条`
})
