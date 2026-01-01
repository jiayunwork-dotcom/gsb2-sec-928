import { defineConfig } from 'vite'

// 三个页面各自一个入口，其余沿用 Vite 的默认设置。
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        index: 'index.html',
        hive: 'hive.html',
        honey: 'honey.html',
      },
    },
  },
})
