import { HIVES } from '../data/hives.js'
import { formatWeight } from '../lib/format.js'


const id = new URLSearchParams(location.search).get('id')
const hive = HIVES.find((h) => h.id === id)
document.getElementById('title').textContent = hive ? `蜂箱 ${hive.id}` : '没有这个蜂箱'
document.getElementById('weight').textContent = hive ? formatWeight(hive.weight) : ''

document.getElementById('frames').addEventListener('click', async () => {
  const { renderFrames } = await import('../components/frameChart.js')
  document.getElementById('frame-chart').textContent = renderFrames(hive.frames)
})
