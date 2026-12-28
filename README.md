# 星星学堂 · kids-learn

简体中文 ｜ [设计文档](docs/DESIGN.md) ｜ [在线体验](https://sisumind.org/kids-learn/)

**做练习，攒星星，陪伙伴慢慢长大。**

面向 5–8 岁孩子的轻量视频学习网站。家长把 YouTube / B 站的课程链接（支持整段播放列表）导入并编排成分类与合集、配置知识点题与每日任务；孩子每天看视频、做小测赚星星，再用星星兑换水和食物照顾自己的虚拟宠物，并在成长画像里看见自己一点点的进步。

免登录 · 无后端 · 不上传孩子数据 · 浏览器本地保存 · MIT 开源

## 功能一览

| 模块 | 说明 |
| --- | --- |
| 我的课程表 | 首页查看今日安排，课表页查看、打印整周。头像 → 家长中心 → 课程安排 → 我的课程表可为每个孩子切换寒假、暑假和上学期间，编辑后保存即启用。可逐日增删任务、调整时间或留出休息日。三套安排独立保存，首页提示当前或下一项，按日期打勾，不计星星。 |
| 今日任务 | 优先推荐学过集数较少的课程，安排每天 1–4 个视频与 0–4 次小测，当天看完保留完成进度，次日更新；可设每日星星上限 |
| 课程 | 每门课是有序剧集列表，**按顺序解锁**：只能看已完成集与下一集，看完给出「下一集」按钮 |
| 视频库 | 课程卡片显示进度，剧集网格按集序号排列，未解锁的集不可点击；按分类筛选，分页加载 |
| 站内播放 | 只用官方 iframe 嵌入（`youtube-nocookie.com` / `player.bilibili.com`）或本站 MP4；**不传 `list=`、不显示任何源站链接**，播完自动用站内界面接管，避免结束页推荐视频把孩子带离站点 |
| 知识点小测 | 内置课程每集 3 道主题练习，包含英语或绘画知识和芬兰语词汇，支持读题、解析与错题次日回访；按最佳成绩提升补差发星 |
| 星星与宠物 | 观看只记进度。独立小测每组最多 3 星，每天首次订正到期错题可再得 1 星。星星可兑换清泉水、苹果片、小鱼干等投喂宠物；宠物按本地日历日变化，分四个阶段且不会死亡 |
| 成长画像 | 学习天数、连续天数、累计星星、学科掌握度、近 7 天活动、10 枚勋章，可导出 PNG 成长海报 |
| 多孩子与家长 PIN | 每个孩子独立星星、任务、宠物与勋章；导入、任务设置与备份需家长 PIN（默认 `1234`，进入后请修改） |
| 共享 / 私密目录 | 可把部分课程公开共享，另一部分仅保存在家长本机，不进入仓库与站点 |

## 快速开始

零后端，本地只需 Node 22+：

```bash
npm install
npm run dev          # 打开终端显示的本地地址
npm test             # 纯逻辑回归测试
npm run build        # tsc --noEmit && vite build → dist/
npm run preview -- --port 4173 --host 127.0.0.1
```

## 共享视频与私密视频

本项目 MIT 开源、部署在公开 GitHub Pages 上，因此按「代码公开、目录分级」设计：

- **可共享**：`src/data/defaultCatalog.ts` 中的条目带 `visibility: 'shared'`，随仓库发布，所有人可见。家长中心导入时选择「可共享」并导出 `catalog.json`，把内容并入该文件后提交推送，即可同步给所有设备。
- **仅本机私密**：家长中心默认选择「仅本机私密」（`visibility: 'private'`），只写入当前浏览器；导出的共享目录会自动剔除这些视频。「全部进度备份」包含私密视频与孩子成长记录，仅用于换设备迁移，**请勿提交到仓库**。`.gitignore` 已拦截 `catalog.json`、`private-catalog*.json`、`kids-learn-backup-*.json`、`data/private/`。

## Sisu Pals · 极光森林

- 在 Finnish Learn「我的」领养后，点击「邀请 Kids Learn 连接」。在本应用「家长中心 → 孩子档案」确认新建档案，原有孩子不受影响。

- 在「头像 → 我的伙伴」选择八种动物，包括考拉、驯鹿和猫头鹰。每个伙伴独立保存名字、阶段、配色和照顾记录，休息期间不会消耗状态。旧档案沿用原有进度，默认显示为小狐狸。
- 衣柜里的极光、莓果分别用 4 和 6 颗学习星星解锁，不涉及现金。角色和吉祥物由美术仓库发布到 `public/pals/`，家园背景在 `src/assets/`。请勿手改发布副本。
- 在今日、课表和视频库轻点悬浮伙伴即可互动。拖到边缘半隐藏，再点一下探出。物品可点击或拖到伙伴身上。长按调整大小和显示方式，在「伙伴 → 伙伴陪伴」可重新开启。视频、测验和家长中心会自动隐藏伙伴。
- 在「家长中心 → 伙伴设置」可分别控制每个孩子能否显示悬浮伙伴、播放伙伴音效或与 Finnish Learn 共享。关闭悬浮后仍可进入极光森林。位置和个人静音偏好保存在当前浏览器，家长限制随档案备份。
- 伙伴引擎采用随应用发布的 `src/vendor/pals/`，不需要私有仓库凭据。水和食物只在主要属性需要补充时扣星，陪伴免费。花园小径、森林树屋、极光之夜分别需要 20、40、80 星。设置目标不扣星，兑换后可随时切换。
- 「家长中心 → 伙伴设置」为当前孩子开启共享。用同源、同浏览器的 Finnish Learn → 我的，选择接收下一次新组奖励的伙伴，或主动记住本机选择。回到星星学堂后按完成日结算最多 2 颗星。多孩子建议使用容易区分的伙伴昵称。不要把昵称设成真实姓名。
- 两个应用分别维护学习数据。共享键为 `sisumind:pals:v1`，新组完成后产生 `:fi:` 前缀的待结算事件，主档保存成功才确认。撤销共享会清除该孩子的待结算事件。换设备需要重新开启共享。离线容器可能隔离存储。

## 插画格式

项目插画仅使用 WebP 或 SVG。复杂的全彩场景、带纹理的角色插画使用 WebP，优先从原始无损素材导出。图标、简单矢量角色、需要按状态变化的宠物使用 SVG，可直接用 React 渲染。请勿将位图封装进 SVG。手机安装图标 `public/star-192.png` 和 `public/star-512.png` 单独保留，页面仍使用 `star.svg`。

## 内容维护

1. **课程与剧集**：课程数据在 `src/data/courses.json`（课程 id、标题、分类、播放列表 ID、有序剧集）。当前内置四门课：Peter Rabbit 1 - Little Fox、零基础学绘画 Learn To Draw、西瓜宝宝学画画、绿色大森林（英语，B 站 24 集）。
2. **同步播放列表**：在 GitHub → Actions → **Sync course playlist** 手动运行，填 `course_id` / `playlist_id` / `limit`，云端会抓取逐集数据写回 `courses.json` 并提交；本地也可用 `node scripts/sync-playlist.mjs --course <id> --playlist <PL...> --limit 201`（需要能访问 YouTube）。
3. **临时添加视频**：家长中心 → 导入视频，每行一条 `链接 | 自定义标题`，选择分类、合集与共享范围。
4. **顺序解锁与题库**：「课程管理」可关闭某门课的顺序解锁；主题练习在 `src/data/practice.ts` 维护，`npm test` 会校验分类、合集与剧集引用一致性。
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

## 家庭使用

- 家长中心 → 时间管理，可按孩子设置每日播放器前台时间，默认不限时。启用后，页面可见时暂停也计时，后台不计时。按本地日期重置。
- 家长中心 → 备份与安全，可导出完整 JSON。在另一台设备导入时，可选择替换所有数据或仅追加不同编号的孩子。追加保留本机 PIN 和课程，同编号档案不会自动合并。私密课程请使用完整迁移。
- 本机保留上一次有效保存。写入失败或页面间进度冲突时，先导出当前备份再刷新。清除网站数据会同时清除本机历史。
- 正式构建包含离线首页、练习、宠物与成长页。首次联网加载完成后可添加到手机主屏幕。更新按钮只在新版准备好后出现，建议完成当前任务后再刷新。第三方视频仍需联网。

## 部署

仓库 `main` 分支推送后自动触发 `.github/workflows/deploy.yml`（`npm ci` → `npm test` → `npm run build` → `actions/deploy-pages@v4`）。Pages Source 为 GitHub Actions，线上地址 <https://sisumind.org/kids-learn/>。

本机若 HTTPS 代理不稳定，使用 SSH 推送：`git push git@github.com:SisuMind/kids-learn.git main`（不改动 origin 配置）。

## 隐私与版权

- 无账号、无服务端、无分析埋点；视频播放请求直接发往原平台，YouTube 使用隐私增强模式 `youtube-nocookie.com`。
- 孩子的星星、错题、宠物与成长记录只保存在当前浏览器的 `localStorage`，不随仓库提交；家长 PIN 仅为界面防误触，不是加密保护。
- 第三方视频、标题与封面版权归原权利人，本项目仅通过平台官方嵌入引用，不下载、不转存、不代理；MIT 许可不覆盖第三方内容。面向儿童的 YouTube 嵌入应按 YouTube 政策自行标识 Made for Kids。

## 已知限制

- 无云同步，换设备靠「全部进度备份」JSON。
- YouTube 与 MP4 能获取时长时，前台累计播放达 80% 或播完后可确认。B 站或 YouTube 接口不可用时，前台停留 15 秒后自评。无法验证实际专注程度。
- 视频能否嵌入受 UP 主权限、年龄/地区限制与网络环境影响。
- 官方播放器右下角的 YouTube 水印仍是外链，无法从站内移除；若要彻底阻止孩子访问 YouTube，请在路由器 / DNS 屏蔽 `youtube.com`（保留 `youtube-nocookie.com`）并开启 YouTube 家长控制。
- 课程剧集数据依赖 Invidious 实例或 YouTube 页面结构，同步脚本失效时需更新。
- 题库当前在 `defaultCatalog.ts` 中维护，尚未提供家长端可视化出题表单。

## 许可

[MIT License](LICENSE) © 2026 SisuMind

### 伙伴联合回归

把 `finnish-learn` 与本仓库放在同一父目录下，使用 Node 22 和 Chrome 或 Chromium。先执行 `npm run build`，再执行 `node scripts/test-companions.mjs`。该检查在临时浏览器档案里运行两个应用，覆盖投喂扣星、切换孩子、家长限制、跨应用结算和撤销共享。使用 `CHROME` 可指定浏览器路径。
