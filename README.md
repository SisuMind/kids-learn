# 星星学堂 · kids-learn

简体中文 ｜ [设计文档](docs/DESIGN.md) ｜ [在线体验](https://sisumind.org/kids-learn/)

**看视频，攒星星，陪宠物慢慢长大。**

面向 5–8 岁孩子的轻量视频学习网站。家长把 YouTube / B 站的课程链接（支持整段播放列表）导入并编排成分类与合集、配置知识点题与每日任务；孩子每天看视频、做小测赚星星，再用星星兑换水和食物照顾自己的虚拟宠物，并在成长画像里看见自己一点点的进步。

免登录 · 无后端 · 不上传孩子数据 · 浏览器本地保存 · MIT 开源

## 功能一览

| 模块 | 说明 |
| --- | --- |
| 今日任务 | 按目录顺序确定性推荐每天 1–4 个视频与 0–4 次小测，只呈现当天要做的事；可设每日星星上限 |
| 课程 | 每门课是有序剧集列表，**按顺序解锁**：只能看已完成集与下一集，看完给出「下一集」按钮 |
| 视频库 | 课程卡片显示进度，剧集网格按集序号排列，未解锁的集不可点击；按分类筛选，分页加载 |
| 站内播放 | 只用官方 iframe 嵌入（`youtube-nocookie.com` / `player.bilibili.com`）或本站 MP4；**不传 `list=`、不显示任何源站链接**，播完自动用站内界面接管，避免结束页推荐视频把孩子带离站点 |
| 知识点小测 | 每个视频可配 2–5 道选择 / 判断题，支持读题、解析与错题次日回访；按首次正确率补差发星 |
| 星星与宠物 | 看完视频 +1★，小测全对最多再 +2★；同视频每天只计一次。星星可兑换清泉水、苹果片、小鱼干等投喂宠物；宠物按本地日历日变化，分四个阶段且不会死亡 |
| 成长画像 | 学习天数、连续天数、累计星星、学科掌握度、近 7 天活动、10 枚勋章，可导出 PNG 成长海报 |
| 多孩子与家长 PIN | 每个孩子独立星星、任务、宠物与勋章；导入、任务设置与备份需家长 PIN（默认 `1234`，进入后请修改） |
| 共享 / 私密目录 | 可把部分课程公开共享，另一部分仅保存在家长本机，不进入仓库与站点 |

## 快速开始

零后端，本地只需 Node 22+：

```bash
npm install
npm run dev          # 打开终端显示的本地地址
npm test             # 12 项纯逻辑单测
npm run build        # tsc --noEmit && vite build → dist/
npm run preview -- --port 4173 --host 127.0.0.1
```

## 共享视频与私密视频

本项目 MIT 开源、部署在公开 GitHub Pages 上，因此按「代码公开、目录分级」设计：

- **可共享**：`src/data/defaultCatalog.ts` 中的条目带 `visibility: 'shared'`，随仓库发布，所有人可见。家长中心导入时选择「可共享」并导出 `catalog.json`，把内容并入该文件后提交推送，即可同步给所有设备。
- **仅本机私密**：家长中心默认选择「仅本机私密」（`visibility: 'private'`），只写入当前浏览器；导出的共享目录会自动剔除这些视频。「全部进度备份」包含私密视频与孩子成长记录，仅用于换设备迁移，**请勿提交到仓库**。`.gitignore` 已拦截 `catalog.json`、`private-catalog*.json`、`kids-learn-backup-*.json`、`data/private/`。

## 内容维护

1. **课程与剧集**：课程数据在 `src/data/courses.json`（课程 id、标题、分类、播放列表 ID、有序剧集）。当前内置三门课：Peter Rabbit 1 - Little Fox、零基础学绘画 Learn To Draw、西瓜宝宝学画画。
2. **同步播放列表**：在 GitHub → Actions → **Sync course playlist** 手动运行，填 `course_id` / `playlist_id` / `limit`，云端会抓取逐集数据写回 `courses.json` 并提交；本地也可用 `node scripts/sync-playlist.mjs --course <id> --playlist <PL...> --limit 201`（需要能访问 YouTube）。
3. **临时添加视频**：家长中心 → 导入视频，每行一条 `链接 | 自定义标题`，选择分类、合集与共享范围。
4. **顺序解锁与题库**：「课程管理」可关闭某门课的顺序解锁；题库在 `src/data/defaultCatalog.ts` 的 `quiz` 字段维护，`npm test` 会校验分类、合集与剧集引用一致性。
5. **发布**：推送 `main` 后由 GitHub Actions 自动测试、构建并部署。发布前请点开确认允许嵌入；视频实际可用性取决于网络与 UP 主设置。

完整设计、数据模型、核心规则与发布检查清单见 **[docs/DESIGN.md](docs/DESIGN.md)**。每次修改功能或内容时请同步更新设计文档与变更记录。

## 技术栈与结构

Vite 6 + React 19 + TypeScript（strict）+ Vitest 3，纯前端静态站点，`base: '/kids-learn/'`，通过 GitHub Actions 发布到 GitHub Pages（自定义域 `sisumind.org`）。

```text
src/
  data/courses.json         课程与有序剧集（由同步脚本维护）
  data/defaultCatalog.ts    由课程生成合集与视频条目，并定义分类 / 商店
  lib/engine.ts             纯领域逻辑：任务、计星防刷、宠物、成长、勋章、共享目录过滤
  lib/urlParser.ts          平台白名单链接解析与 embed / source URL 生成
  lib/date.ts               本地日历日工具
  lib/storage.ts            localStorage 持久化与备份导入导出
  state/AppContext.tsx      全局状态与按日衰减
  components/               今日 / 视频库 / 播放器 / 小测 / 宠物 / 成长 / 家长中心
  styles/app.css            设计 token、响应式与无障碍
tests/engine.test.ts        领域逻辑回归
scripts/sync-playlist.mjs   抓取播放列表逐集数据
docs/DESIGN.md              设计真相源与维护约定
.github/workflows/deploy.yml 测试 + 构建 + Pages 部署
.github/workflows/sync-courses.yml 手动同步课程剧集并提交
```

## 部署

仓库 `main` 分支推送后自动触发 `.github/workflows/deploy.yml`（`npm ci` → `npm test` → `npm run build` → `actions/deploy-pages@v4`）。Pages Source 为 GitHub Actions，线上地址 <https://sisumind.org/kids-learn/>。

本机若 HTTPS 代理不稳定，使用 SSH 推送：`git push git@github.com:SisuMind/kids-learn.git main`（不改动 origin 配置）。

## 隐私与版权

- 无账号、无服务端、无分析埋点；视频播放请求直接发往原平台，YouTube 使用隐私增强模式 `youtube-nocookie.com`。
- 孩子的星星、错题、宠物与成长记录只保存在当前浏览器的 `localStorage`，不随仓库提交；家长 PIN 仅为界面防误触，不是加密保护。
- 第三方视频、标题与封面版权归原权利人，本项目仅通过平台官方嵌入引用，不下载、不转存、不代理；MIT 许可不覆盖第三方内容。面向儿童的 YouTube 嵌入应按 YouTube 政策自行标识 Made for Kids。

## 已知限制

- 无云同步，换设备靠「全部进度备份」JSON。
- 跨域 iframe 无法读取真实观看进度，完成判定为「最短停留 + 自评完成 + 小测」。
- 视频能否嵌入受 UP 主权限、年龄/地区限制与网络环境影响。
- 官方播放器右下角的 YouTube 水印仍是外链，无法从站内移除；若要彻底阻止孩子访问 YouTube，请在路由器 / DNS 屏蔽 `youtube.com`（保留 `youtube-nocookie.com`）并开启 YouTube 家长控制。
- 课程剧集数据依赖 Invidious 实例或 YouTube 页面结构，同步脚本失效时需更新。
- 题库当前在 `defaultCatalog.ts` 中维护，尚未提供家长端可视化出题表单。

## 许可

[MIT License](LICENSE) © 2026 SisuMind
