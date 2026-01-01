# 养蜂场巡检看板
养蜂场日常用的网页：今日巡检（`index.html`）、蜂箱详情（`hive.html`）和采蜜记录（`honey.html`）。详情页的巢脾图在点击后才按需加载。
## 命令
- `npm run dev`：本地开发。
- `npm run build`：生产构建，输出到 `dist/`，整个目录同步到站点根目录。
- `npm run preview`：在本机 4173 端口预览 `dist/`。
- `npm run walk`：演练。在 Node 里加载 `dist/` 里每个页面的脚本，把页面上能点的按钮点一遍，V8 覆盖率转储写进 `logs/v8/`。
- `npm run coverage`：把 `logs/v8/` 里的转储按 `src` 源文件归并，列出每个文件里演练时没跑到的函数，用来看演练漏掉了哪些功能。
- `npm test`：单元测试。
## 目录
- `src/pages/`：各页面入口。
- `src/lib/`：格式化、巡检周期、同步包解析和采蜜汇总。
- `src/components/`：按需加载的组件。
- `src/data/`：样例蜂箱数据。
- `scripts/`：演练和覆盖率脚本。
