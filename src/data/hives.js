// 巡检样例数据：蜂箱编号、位置、上次开箱日期和蜂箱净重（克）。
export const HIVES = [
  { id: 'h01', yard: '南坡', lastOpened: '2026-11-02', weight: 28400, frames: [8, 7, 9, 6] },
  { id: 'h02', yard: '南坡', lastOpened: '2026-11-20', weight: 31250, frames: [9, 9, 8, 8, 7] },
  { id: 'h03', yard: '溪边', lastOpened: '2026-10-28', weight: 22900, frames: [6, 5, 7] },
  { id: 'h04', yard: '溪边', lastOpened: '2026-12-01', weight: 26100, frames: [8, 8, 8, 7] },
  // 新分出来的蜂箱，还没有记过巢脾。
  { id: 'h05', yard: '溪边', lastOpened: '2026-12-10', weight: 18200 },
]

// 手机端离线记录，同步时一次性上传。
export const PENDING_SYNC = JSON.stringify({
  device: 'phone-2',
  records: [
    { hive: 'h01', weight: 28650 },
    { hive: 'h03', weight: -120 },
  ],
})
