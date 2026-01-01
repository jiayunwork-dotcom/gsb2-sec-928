import { daysBetween } from './format.js'

// 冬季（12 月到 2 月）少开箱，其余月份每两周一次。
export function intervalDays(today) {
  const month = Number(today.split('-')[1])
  return month === 12 || month <= 2 ? 30 : 14
}

/** 距离下次开箱还有几天；已逾期返回负数。 */
export function daysUntilNext(hive, today) {
  const elapsed = daysBetween(hive.lastOpened, today)
  return intervalDays(today) - elapsed
}

export function dueHives(hives, today) {
  return hives.filter((h) => daysUntilNext(h, today) <= 0).map((h) => h.id)
}
