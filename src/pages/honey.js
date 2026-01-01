import { parseAmount, totalGrams, monthlyTotals } from '../lib/honey.js'
import { formatWeight } from '../lib/format.js'

const records = []
document.getElementById('add').addEventListener('click', () => {
  records.push({ month: '2026-12', grams: parseAmount(document.getElementById('amount').value) })
  const total = totalGrams(records.map((r) => r.grams))
  document.getElementById('total').textContent = '累计 ' + formatWeight(total)
})

document.getElementById('month').addEventListener('click', () => {
  const rows = monthlyTotals(records)
  document.getElementById('months').textContent = Object.entries(rows)
    .map(([month, grams]) => `${month}  ${formatWeight(grams)}`)
    .join('\n')
})
