import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'

// 把构建出的 sourcemap 从 dist 挪到 maps/：dist 里不放 .map、也不带 sourceMappingURL，
// 映射留给 npm run walk 做演练快照、npm run coverage 把覆盖率对回 src 用。
function relocateSourcemaps(target = 'maps') {
  let outDir = ''
  let mapsAt = ''
  const collect = (dir, found = []) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const at = path.join(dir, entry.name)
      if (entry.isDirectory()) collect(at, found)
      else if (entry.name.endsWith('.map')) found.push(at)
    }
    return found
  }
  return {
    name: 'relocate-sourcemaps',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
      mapsAt = path.resolve(config.root, target)
    },
    closeBundle() {
      if (!existsSync(outDir)) return
      const found = collect(outDir)
      rmSync(mapsAt, { recursive: true, force: true })
      if (!found.length) return
      mkdirSync(mapsAt, { recursive: true })
      for (const file of found) renameSync(file, path.join(mapsAt, path.basename(file)))
    },
  }
}

// 三个页面各自一个入口；sourcemap 用 hidden（产物里不带 sourceMappingURL 注释），
// 其余沿用 Vite 的默认设置。
export default defineConfig({
  plugins: [relocateSourcemaps()],
  build: {
    sourcemap: 'hidden',
    rollupOptions: {
      input: {
        index: 'index.html',
        hive: 'hive.html',
        honey: 'honey.html',
      },
    },
  },
})
