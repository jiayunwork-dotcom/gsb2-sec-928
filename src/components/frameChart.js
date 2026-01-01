// 详情页按需加载：把各层巢脾的封盖数画成一行行方块。
export function renderFrames(frames) {
  return frames.map((count) => '■'.repeat(count)).join('\n')
}
