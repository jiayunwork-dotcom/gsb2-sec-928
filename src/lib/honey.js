/** 把输入框里的采蜜量（千克）解析成克。 */
export function parseAmount(text) {
  const kg = Number.parseFloat(text)
  if (Number.isNaN(kg)) {
    throw new TypeError('采蜜量不是数字：' + text)
  }
  return Math.round(kg * 1000)
}

export function totalGrams(records) {
  return records.reduce((sum, grams) => sum + grams, 0)
}

/** 按月份汇总采蜜量（克）。 */
export function monthlyTotals(records) {
  const out = {}
  for (const record of records) {
    out[record.month] = (out[record.month] ?? 0) + record.grams
  }
  return out
}
