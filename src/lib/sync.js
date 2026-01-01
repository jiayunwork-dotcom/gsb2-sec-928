import { assertWeight } from './format.js'

/** 解析手机端同步包，返回 { device, records }。任何一条记录不合法整包拒绝。 */
export function parseSync(text) {
  const data = JSON.parse(text)
  for (const record of data.records) {
    assertWeight(record.weight)
  }
  return data
}
