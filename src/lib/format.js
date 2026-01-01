// 首页和详情页共用的数字格式化。

/** 克换成千克，保留两位小数。负数和非数字都不合法。 */
export function formatWeight(grams) {
  assertWeight(grams)
  return (grams / 1000).toFixed(2) + ' kg'
}

export function assertWeight(grams) {
  if (typeof grams !== 'number' || Number.isNaN(grams)) {
    throw new TypeError('重量必须是数字：' + String(grams))
  }
  if (grams < 0) {
    throw new RangeError('重量不能为负：' + grams)
  }
}

/** 日期串 YYYY-MM-DD 之间相差的整天数。 */
export function daysBetween(from, to) {
  const a = Date.UTC(...from.split('-').map((v, i) => (i === 1 ? v - 1 : +v)))
  const b = Date.UTC(...to.split('-').map((v, i) => (i === 1 ? v - 1 : +v)))
  return Math.round((b - a) / 86400000)
}
