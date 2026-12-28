# 星星学堂（kids-learn）设计文档

> 本文档是项目的**设计真相源**，与代码一同版本管理。
> **维护约定**：后续每次修改功能、数据模型、界面规则、内容目录或部署配置时，必须同步更新本文档对应章节，并在文末「变更记录」追加一条记录。文档版本与站点版本保持同步。
>
> 当前设计修订：2026-12-28 ｜ 线上地址：<https://sisumind.org/kids-learn/> ｜ 仓库：<https://github.com/SisuMind/kids-learn> ｜ 许可：MIT

---

## 1. 产品定位与用户场景

### 1.1 定位

面向 **5–8 岁儿童**的轻量视频学习网站：家长把 YouTube / B 站等学习视频（含整段播放列表）导入并编排成分类与合集，孩子每天可以直接做独立小测获得星星，用星星兑换水与食物照顾虚拟宠物，并通过成长画像看见自己的积累。免登录、无后端、无广告位、无账号体系。

### 1.2 角色与场景

| 角色 | 核心诉求 | 界面范围 |
| --- | --- | --- |
| 孩子 | 每天只面对 1–3 件明确的小任务，点开即看、答完得星、喂宠物、看成长 | 今日 / 课表 / 视频库，悬浮伙伴与成长面板；大字、图标辅助、题目可朗读 |
| 家长 | 批量贴链接建合集、配知识点题、设定每日任务与星上限、切换/新增孩子、查看成长、区分共享与私密资源 | 家长中心（PIN 门禁）、顶部孩子档案切换 |

支持**多孩子档案**：每个孩子独立星星账本、每日任务设置、错题队列、宠物与勋章。

### 1.3 核心闭环

```
家长导入链接 → 分类 / 合集 / 配题 / 每日目标
      ↓
孩子「今日任务」→ 站内播放视频 → 自评「我看完了」→ +1★
      ↓
知识点小测（2–5 题）→ 按正确率补差最多 +2★，错题次日回访
      ↓
星星商店兑换水 / 食物 → 投喂宠物（按日成长、不死亡）
      ↓
成长画像（天数 / 连续 / 学科分布 / 掌握度 / 勋章 / 海报）
      ↓
家长查看后调整下周任务与目录
```

### 1.4 顺序学习与不跳源站（v0.3.0 强化）

- **课程顺序解锁**：每门课是一个有序剧集列表（`Collection.sequential = true`）。孩子只能看「已完成集 + 第一个未完成集」，其余显示为未解锁；看完当前集后播放器给出「下一集」。
- **不提供源站入口**：孩子端不主动提供平台跳转按钮，也不传 `list=`（避免播放列表面板跳集）。
- B 站按官方 p 分集，默认显示封面、点按有声播放，关闭弹幕。iPhone 会转到 www.bilibili.com 的移动播放器，媒体权限覆盖两个官方来源。主动兼容重试时重建同集 iframe，请求静音启动并跳过封面，移动播放器可能忽略这些参数，仍需手动点播。iframe load 前不计时，load 只说明文档加载事件已触发。iframe 沙箱仅放行脚本和来源权限，不授权弹窗及顶层导航。站内不能控制其框内推荐。YouTube 官方嵌入保留自身链接，使用 ENDED、onError、就绪超时卸载播放器。不可通过登录提示推断播放完成。


### 1.5 设计原则

1. **儿童友好**：大点击区（按钮 ≥44px）、少字多图、宠物不会生病或死亡、无倒计时压力与惩罚、尊重 `prefers-reduced-motion`。
2. **诚实反馈**：跨域 iframe 无法可靠获知真实观看进度，YouTube 可用时累计前台播放至时长的 80% 或结束后自评，本机与本站文件按实际覆盖 80% 自评，B 站前台停留 15 秒后自评，界面明确标注「我看完了」，不宣称精确观看时长。
3. **隐私优先**：不收集孩子个人信息，不上传进度，YouTube 强制 `youtube-nocookie.com`，默认无自动播放。
4. **内容合规**：只使用平台官方 iframe、家长导入的本机文件或同源 MP4，不下载、不转存、不代理第三方视频；链接采用白名单；视频版权归原作者，代码 MIT 不授予任何视频素材许可。

---

## 2. 系统架构与数据流

GitHub Pages 仅提供静态托管，没有服务端、数据库或鉴权，因此采用**三层分离**：

| 层 | 承载内容 | 存放位置 | 可见性 |
| --- | --- | --- | --- |
| 内容层 | 分类、合集、视频链接、播放列表 ID、题库、商店物品 | `src/data/defaultCatalog.ts`（随仓库与站点发布）；家长本机改动在 `catalogOverride` | `visibility: 'shared'` 可公开；`'private'` 仅本机 |
| 播放层 | 本机 IndexedDB、同源 MP4、可选官方 iframe | 由家庭策略和片源决定 | 由原平台与网络决定 |
| 成长层 | 星星账本、每日任务完成情况、错题队列、宠物、勋章、孩子档案 | `localStorage`（键 `kids-learn:v1`）+ JSON 导出导入 | 仅当前浏览器，永不进仓库 |

关键约束与对策：

- **免费 GitHub Pages 必须从公开仓库发布**，即使付费私有仓库，站点静态产物本身也可下载。因此「私密视频」不能打包进站点，只能在家长中心本机导入；`.gitignore` 已拦截 `catalog.json`、`private-catalog*.json`、`kids-learn-backup-*.json`、`data/private/`。
- **嵌入失败是常态风险**：UP 主关闭嵌入、年龄限制、地区限制、网络不通都可能导致空白播放器。v0.3.0 起孩子端**不再提供源站外链**，改为提示「告诉家长换一集」；家长可在「家长中心 → 课程管理」打开播放列表。
- **YouTube error 153**：官方要求嵌入方提供 HTTP Referer，iframe 必须使用 `referrerPolicy="strict-origin-when-cross-origin"`（不可设 `no-referrer`）。B 站播放器使用 `strict-origin-when-cross-origin`，跨站仅发送来源站点 且默认 `danmaku=0`。
- **儿童平台合规**：面向儿童的 YouTube 嵌入需按 YouTube API 服务条款与开发者政策自行标识 Made for Kids；使用 nocookie 不等于免除全部合规义务。

---

## 3. 技术选型与项目结构

### 3.1 选型

| 项 | 选择 | 理由 |
| --- | --- | --- |
| 构建 | Vite 6 | 纯静态产物，构建快；`base: '/kids-learn/'` 适配 GitHub Pages 项目站点 |
| 框架 | React 19 + TypeScript（strict + `noUncheckedIndexedAccess`） | 孩子端/家长端/小测/宠物/成长等多状态交互，类型约束目录与题库 schema |
| 状态 | React Context + `useState`（`AppProvider`） | 无后端，纯函数引擎 + 本地持久化；不引入额外状态库 |
| 测试 | Vitest 3 | 对计星、防刷、宠物衰减、链接解析、目录一致性做纯逻辑回归 |
| 样式 | 手写 CSS 变量设计系统 | 无重型 UI 库，沿用 SisuMind 极光配色，内联 SVG 图标与独立伙伴插画 |
| 部署 | GitHub Actions（`deploy.yml`）+ GitHub Pages | 推送 main 自动跑 `npm test` → `npm run build` → `actions/deploy-pages@v4` |

版本与路径细节见 `package.json`、`vite.config.ts`、`tsconfig.json`。可用 `VITE_BASE_PATH=/` 覆盖 `base`（部署到域根时）。

### 3.2 文件职责

| 文件 | 职责 |
| --- | --- |
| `src/types.ts` | 全部领域类型：`Catalog` / `VideoItem` / `QuizQuestion` / `Profile` / `AppState` 等 |
| `src/data/courses.json` | **课程数据**：课程 id / 标题 / 分类 / 播放列表 ID / 有序剧集（videoId、标题、时长）；由 `scripts/sync-playlist.mjs` 维护 |
| `src/data/defaultCatalog.ts` | 由 `courses.json` 生成合集与视频条目，并定义分类、商店；只允许放可公开内容 |
| `src/lib/engine.ts` | 纯领域逻辑：每日任务、星星结算与防刷、宠物衰减与投喂、成长与勋章、PIN 哈希、`sharedCatalog()` |
| `src/lib/urlParser.ts` | 严格白名单链接解析；生成 `embedUrl` 与 `sourceUrl`，透传 YouTube `list=` |
| `src/lib/date.ts` | 本地日历日 `today()`、`addDays()`、`daysBetween()`、`recentDays()`、星期标签 |
| `src/lib/storage.ts` | `localStorage` 读写、版本归一化、备份序列化与解析 |
| `src/state/AppContext.tsx` | 全局状态、按日宠物衰减、徽章自动记录、档案切换、PIN 校验 |
| `src/App.tsx` | 应用外壳：顶栏、孩子切换、底部标签栏、视频/小测专注视图、Toast |
| `src/components/KidHome.tsx` | 今日任务、推荐视频、小测入口、错题回访、宠物与成长摘要 |
| `src/components/VideoLibrary.tsx` | 课程卡片（进度条）+ 剧集网格（顺序解锁、未解锁禁用、分页加载） |
| `src/components/VideoPlayer.tsx` | 按播放策略选择源、处理错误与完成状态、手动切集 |
| `src/components/QuizView.tsx` | 逐题作答、朗读题目、即时反馈与解析、结算与星星展示 |
| `src/components/PetView.tsx` | 宠物状态、阶段、商店兑换与投喂反馈 |
| `src/components/GrowthView.tsx` | 成长统计、近 7 天柱图、分类掌握度、勋章墙、Canvas PNG 海报导出 |
| `src/components/ParentCenter.tsx` | PIN 门禁、批量导入、多孩子档案设置、课程管理（顺序解锁开关 + 播放列表外链）、目录/备份导出导入 |
| `src/components/Icons.tsx` / `PetArt.tsx` | 内联 SVG 图标、伙伴 SVG 和阶段星标 |
| `src/styles/app.css` | 设计 token、组件样式、≤820px 移动布局、`100dvh`、减少动效适配 |
| `tests/engine.test.ts` | 单测（链接解析、播放列表、计星防刷、宠物、成长、共享目录过滤、目录一致性） |
| `scripts/sync-playlist.mjs` | 抓取播放列表逐集数据（Invidious 实例 → YouTube 页面解析兜底）并写回 `courses.json` |
| `.github/workflows/deploy.yml` | CI 测试、构建与 Pages 部署 |
| `.github/workflows/sync-courses.yml` | 手动触发同步课程剧集并提交（`workflow_dispatch`） |
| `README.md` | 仓库首页说明：功能、快速开始、共享/私密目录、部署与隐私版权边界 |
| `docs/DESIGN.md` | 本文档（设计真相源与维护约定） |

---

## 4. 数据模型

### 4.1 目录（Catalog）

```ts
Catalog {
  version: number;               // 当前 1
  categories: Category[];        // id, name, icon
  collections: Collection[];     // id, title, description?, categoryId?, videoIds[]
  videos: VideoItem[];
  shop: ShopItem[];              // id, name, price, water, food, mood, description, icon
}
VideoItem {
  id, provider: 'youtube'|'bilibili'|'mp4', videoId, title,
  categoryId, collectionIds[], durationSec?, note?,
  visibility?: 'shared'|'private',   // 'private' 不进入共享目录导出
  playlistId?: string,               // YouTube 播放列表 ID，站内连播
  quiz: QuizQuestion[]               // single | boolean，options[], answerIndex, explanation?
}
```

平台 URL 约定：
- YouTube：`youtube.com/watch?v=ID[&list=PL...]`、`youtu.be/ID`、`/shorts/ID`、`/embed/ID`、`youtube-nocookie.com/embed/ID`；视频 ID 为 11 位 `[A-Za-z0-9_-]`，播放列表 ID 为 10–40 位 `[A-Za-z0-9_-]`。
- B 站：`bilibili.com/video/BV...`（BV + 10 位字母数字）；`b23.tv` 短链与 av 号**不支持**，给出明确提示。
- 本地 MP4：相对路径 `media/*.mp4`（放在 `public/media/`），站内 `<video>` 直放。

### 4.2 进度（AppState / Profile）

```ts
AppState {
  version: 1;
  parentPinHash: string;        // FNV-1a 哈希，仅界面保护，非加密账户
  profiles: Profile[];
  activeProfileId: string;
  catalogOverride?: Catalog;    // 家长在本机的目录改动（含私密视频）
}
Profile {
  id, name, avatar, createdAt,
  settings: { videosPerDay, quizPerDay, dailyStarCap },
  days: Record<YYYY-MM-DD, DailyRecord>,   // watchedVideoIds, quizVideoIds, starsEarned
  videos: Record<videoId, VideoProgress>,  // lastDate, bestScore, scoreStars, times
  wrongQueue: WrongItem[],                 // videoId, questionId, misses, dueDate
  pet: { name, water, food, mood, careCount, lastDecayDate, bornDate },
  studyDays: string[],
  badges: Record<badgeId, firstDate>,
  purchases: { date, itemId, price }[]
}
```

- 存储键：`kids-learn:v1`；备份格式 `{"format":"kids-learn-backup", ...AppState}`。
- `storage.ts` 的 `normalizeState()` 负责旧档字段补齐与活跃档案兜底。
- 多设备迁移靠「全部进度备份」JSON；不提供云同步与账号。

---

## 5. 核心规则

### 5.1 每日任务（`chooseDailyTasks`）

- 每天按本地日期生成任务。每个视频每天只记一次观看，从累计次数扣除当天记录即可还原当天开始时的进度。优先选择已学集数较少的顺序课程，每门取首个未完成集，同进度按目录顺序，不足时按此前观看次数从少到多补齐，同次数按目录顺序排列。
- 当天完成、重看或额外观看均保留原任务和小测。家长修改目录或任务设置后重新计算。页面跨午夜或从后台恢复时检查日期。
- **顺序解锁**（`isUnlocked`）：课程内第 i 集可看 ⇔ i ≤ 第一个未完成集的位置；已完成的集可随时重看。家长可在「课程管理」关闭某门课的顺序解锁。
- 小测任务从当天观看列表中选有题库的视频，数量 `min(quizPerDay, watch.length)`；小测按钮在看视频解锁前禁用。
- 家长可配置每天视频数 1–4、小测 0–4、每日星星上限 6/9/12/18/24。

### 5.2 星星结算与防刷

| 行为 | 星星规则 |
| --- | --- |
| 看完视频 | 只记录观看和解锁进度 |
| 独立小测 | 0 分无星，有正确答案得 1 星，四舍五入后至少 67 分得 2 星，满分 3 星。只按提高后的档位补差，原有分数和余额保留 |
| 错题 | 错题次日到期，每个档案每天首次改正到期错题额外 1 星 |
| 每日上限 | 所有入账受 dailyStarCap 约束，消费不恢复额度。达到上限后不结转被截断的奖励 |

小测可从今日任务或视频库独立进入。独立练习初始化 times 为 0，不影响视频锁、观看统计或轮换。看过的判断只使用 times 大于 0。

### 5.3 宠物系统

运行时由 Sisu Pals 0.5.0 的 ESM 及声明组成。React 通过 `<sisu-pal>` 显示角色。独立仓库构建时只需要项目内的发布副本，勿手动修改 `src/vendor/pals`。本机状态沿用 v1，旧档案的 home 缺省为 meadow，goal 可缺省。家园按孩子共享，解锁写入 purchases 中的 home- 记录。

- 每位伙伴每天可免费互动一次，心情加 10、亲密度加 2，不计成长。有效付费照顾增加 4 点亲密度，最高 100。旧档按照顾次数折算。
- 主要属性已满不再扣星或增加照顾次数。商店预览展示被 100 上限截断后的实际收益。
- 新的家园目标从 20、40、80 星中选择，随时取消，余额仍可用于照顾。购买需显式操作，重复切换免费。成长页区分累计获得、已兑换和可用余额。

- 状态：`water` / `food` / `mood`（0–100）。按**本地日历日**衰减一次（非实时倒计时）：水分 −18、饱腹 −14、心情 −8/天，下限分别为 5 / 5 / 10 → **永不死亡**。
- 每个伙伴分别按 0、3、10、25 次照顾进入四个阶段，从初遇到守护兽。休息时冻结状态。衣柜按孩子解锁，换伙伴不重复扣星。
- 商店：`清泉水 1★`、`蓝莓牛奶 2★`、`苹果片 2★`、`森林三明治 3★`、`小鱼干 4★`、`星星蛋糕 7★`；花费记入 `purchases`，可用星 = 累计获得 − 累计花费。

### 5.4 成长画像

- 统计：学习天数、当前/最长连续天数、累计与可用星星、看过视频数、小测次数与平均首次/最佳正确率、按分类的观看数与小测掌握度、近 7 天活动柱图。
- 勋章 10 枚（条件由 `evaluateBadges()` 定义，解锁日期写入 `profile.badges`）：启程之星、小小研究员、满分小达人、贴心饲养员、守护之友、七日微光、月度探险家、集星者、知识收集家、跨界好奇家。
- 可导出 900×1200 PNG 成长海报（Canvas 绘制，无外部资源依赖）。

### 5.5 家长 PIN

头像菜单提供档案切换、我的伙伴、我的成长和家长中心。悬浮伙伴在今日、课表和视频库提供快捷照顾及极光森林入口。家长限制或孩子隐藏悬浮时仍保留菜单入口。成长使用原生 dialog，手机底部展开，关闭后留在原页。播放、小测、家长中心及成长面板期间隐藏悬浮宠物。

解锁后从孩子档案的「管理」更改昵称、头像或导出单人备份。单人备份使用默认 PIN，不含家庭目录及共享许可，应用「仅添加新孩子档案」合并。删除须二次确认，至少保留一人，删除当前档案后切至首位剩余孩子。沿用 saveState 的并发检查与上一份快照，保存成功后 publishPals 撤销共享并由 syncKidsHousehold 刷新镜像。删除不擦除历史备份。


默认 `1234`，可在「安全备份」修改；`hashPin()` 为带前缀的 FNV-1a 哈希。**仅为防孩子误改的界面保护，不是安全鉴权**，不要用于保护敏感数据。

---

## 6. 界面与交互规范

NativeVideo 合并 HTMLMediaElement.played 时间段，拖动跨过的区间不计，重复播放不重复计。Profile.playbackPoints 按视频 ID 保存最近位置、已看区间及片源标识。替换文件产生新 revision，避免误用旧位置。每 5 秒、暂停、跳转、离开时保存，片尾清零位置。手动确认才写入每日观看和解锁；不会自动连播。YouTube 在官方 API 可用时保存位置并用 start 续播。B 站仅能自评，不支持断点续播。


课程管理的本机视频库使用 IndexedDB kids-learn:local-video，index 与 files 在同一事务写入，列表不读取视频字节。单独导入为私密虚拟条目，匹配已有视频时以条目 ID、平台、源 ID、分集定位，不改变题库与顺序锁。本机片源优先，读取失败时停止并提示。文件不进入备份、共享目录或离线缓存，清空本机全部数据时一并清除。

播放安全为家庭级 AppState.playback，由 PIN 保护。默认仅启用 B 站受限嵌入，YouTube 需家长开启。严格模式优先于两个许可，禁用外部播放器与缩略图。sourceFor 统一判断，首页只推荐可播放且未越过顺序锁的任务。无片源可提示家长或打开已有小测，不发放观看进度。

- 首页以森林横幅展示本地日期、分时问候、模式和今日安排进度。视频与小测另计，继续使用原来的星星和连续学习规则。
- 首页、周表和成长的本周打卡使用 `src/lib/schedule.ts` 的 scheduleWeek。以本地周一为起点，按当前孩子和启用模式统计。寒假沿用日期与序号组成的键，暑假和上学期间增加模式前缀。任务名和记录一致才计入完成。
- 课表数据为 Profile.schedules[模式][周一到周日索引]，每天为含 key、name、start、end 的数组。无此字段时从 weeklyPlan、summerPlan、schoolPlan 和内置时段读取，原序号转为字符串 key。空数组表示休息日。每次保存一起提交三套草稿并启用选中模式，离开前需保存。增删和按时间排序不改变其余任务的 key。改名或删项会改变该模式本周显示的统计，打卡不作为历史快照。
- 本地时间 HH:mm，开始含、结束不含。禁止跨日、倒序和重叠，允许首尾相接。首页每分钟更新，按当前、将来、已过时段的顺序提示未完成项。周表每项自带时间，手机切换星期，打印展开七天。
- 头像 → 家长中心解锁后默认进入孩子档案。桌面侧栏、移动端网格共八个模块。孩子档案管理家庭成员与伙伴邀请，课程管理包含导入和合集，安全备份包含 PIN 与恢复。课程安排、学习任务、伙伴设置和时间管理均显示正在管理的孩子，切换时同步当前档案。


- **配色 token**（`src/styles/meadow.css` 覆盖基础样式）：底色 `#fffaf0`、白色卡片、主文字 `#2f345e`、次文字 `#626780`、主紫 `#5946cc`、青 `#137d73`、薄荷 `#57d59a`，卡片圆角 24px、按钮圆角 16px。
- **导航**：桌面为顶部吸顶栏 + 今日、课表、视频库三项标签；≤820px 改为底部固定标签栏（含 `env(safe-area-inset-bottom)`）。进入视频/小测后隐藏标签栏，切为专注视图。
- **可访问性**：所有图标 `aria-hidden`，状态用 `role="status"` / `role="alert"`，焦点保留 `:focus-visible` 薄荷描边，题目支持 `speechSynthesis` 朗读（zh-CN，无语音包时静默降级），视频封面图带 `width="480" height="360" loading="lazy"` 和 `onError` 降级。
- **移动端**：使用 `100dvh` 而非 `100vh`；`calc()` 运算符两侧留空格；大按钮与触控间距。
- **减少动效**：`@media (prefers-reduced-motion: reduce)` 关闭过渡。

---

## 7. 内容与目录维护流程

### 7.1 共享 vs 私密

- `visibility: 'shared'`：随 `src/data/defaultCatalog.ts` 进入公开仓库与站点，所有人可见。
- `visibility: 'private'`：在家长中心导入（默认即是），只写入当前浏览器 `catalogOverride`；`sharedCatalog()` 会剔除这些视频及其合集引用，因此「导出共享目录 catalog.json」绝不包含私密视频。
- 「全部进度备份」包含私密视频与孩子数据，仅用于本机迁移，**禁止提交到仓库**。

### 7.2 新增课程（含播放列表）

《绿色大森林》共用一个 BV 号。导入时只保留 BV 号和分集参数 `p`（默认 1），以 `bilibiliPage` 保存并传给播放器的 `p`。每集使用独立进度 ID。目录从 v2 升级到 v3 时追加此课程，保留本地视频与解锁设置。YouTube 同步脚本不用于 B 站分集。


1. 家长中心 → 课程管理 → 导入视频：每行 `链接 | 自定义标题`，支持带 `&list=PL...` 的 YouTube 链接，解析预览会显示 playlist ID。
2. 选择分类、合集与「共享范围」。若选「可共享」，导出 `catalog.json` 并把内容并入 `src/data/defaultCatalog.ts`（保持 `visibility: 'shared'`），提交推送后所有设备生效。
3. 在「合集管理」勾选归属视频；题库目前以代码形式维护在 `src/data/practice.ts` 中，新增题目后务必跑 `npm test`（目录一致性用例会检查分类、合集与题库引用）。
4. 上线前点开视频确认可嵌入；不可嵌入时返回课程或练习。

### 7.3 当前公开目录（v0.3.0）

5 个分类、**4 门顺序课程**（全部 `shared`）、6 件商店物品；旧的示例视频与「英语合集 2」已按需求移除：

| 课程 | 播放列表 ID | 集数 | 来源 |
| --- | --- | --- | --- |
| Peter Rabbit 1 - Little Fox | `PLTYeDakuqA39prNuchJBq9knaWEV6Kh1C` | 43 | Little Fox |
| 零基础学绘画 Learn To Draw | `PLb1L0h-_2X6cEBXs4wquVyesHsS2VRMfz` | 7 | 画画的李瘦瘦 |
| 绿色大森林 | `BV1VxSszKEVR` | 24 | B 站分集 |
| 西瓜宝宝学画画 | `PLt43g5oYwawf_Qvof5GqNZBLW0InWkWqx` | 201 | CutieMelon 西瓜宝宝 |

剧集数据来源：YouTube 播放列表 RSS 只返回前 15 集，因此逐集 ID 通过 Invidious 播放列表接口与 YouTube 页面 `ytInitialData` 解析获取（`scripts/sync-playlist.mjs`）。

---

## 8. 构建、测试与部署

### 8.1 本地命令

```bash
npm install
npm run dev       # 本地开发
npm test          # Vitest 纯逻辑回归
npm run build     # tsc --noEmit && vite build → dist/
npm run preview -- --port 4173 --host 127.0.0.1
```

### 8.2 课程剧集同步（`sync-courses.yml`）

- 触发：GitHub → Actions → **Sync course playlist** → Run workflow，填 `course_id` / `playlist_id` / `limit`。
- 行为：在云端抓取播放列表逐集数据 → 写回 `src/data/courses.json` → 若有变化则提交推送（`contents: write`），推送后自动触发部署。
- 常见失败：公开 Invidious 实例不可用时自动改用 YouTube 页面解析；两者都失败则任务报错、不提交。
- **注意**：同步任务用 `GITHUB_TOKEN` 推送，GitHub 不会因此触发新的工作流。同步完成后需要手动运行一次 `Deploy to GitHub Pages`（Actions → Run workflow），或由本地再推一次提交，线上才会更新。

### 8.3 部署链路

- 仓库 `SisuMind/kids-learn` 为公开仓库，MIT `LICENSE` 位于根目录；Pages Source = **GitHub Actions**，`build_type: workflow`，继承 `sisumind.org` 自定义域。
- 推送 `main` 触发 `.github/workflows/deploy.yml`：checkout → Node 22 → `npm ci` → `npm test` → `npm run build` → upload artifact → deploy-pages。
- 规范地址：`https://sisumind.org/kids-learn/`；`https://sisumind.github.io/kids-learn/` 会 301 到该地址。首次新建 Pages 时 HTTPS 证书需数分钟签发，期间可能仅 HTTP 200。
- **本机推送注意**：HTTPS 代理常间歇 502，统一走 SSH：`git push git@github.com:SisuMind/kids-learn.git main`，随后 `git update-ref refs/remotes/origin/main HEAD` 同步跟踪引用；不要改 origin 配置。

### 8.4 发布前检查清单

- [ ] `npm test` 与 `npm run build` 均通过
- [ ] 共享目录内无 `private` 视频、无孩子数据、无密钥
- [ ] 新增视频已点开验证嵌入；失败时留在站内
- [ ] 移动端 390px 无横向溢出（headless Chrome 最小窗口 500px，需用 CDP `Emulation.setDeviceMetricsOverride` 实测）
- [ ] 本文档已同步更新，并在「变更记录」追加条目
- [ ] Actions run success，线上 HTML/JS/CSS 返回 200 且 bundle 哈希与本地 `dist/` 一致

---

## 9. 已知限制与演进方向

| 限制 | 说明 / 后续方向 |
| --- | --- |
| 无后端与云同步 | 换设备靠 JSON 备份；若需多端自动同步需引入后端与账号（将脱离纯 Pages 架构） |
| 家长 PIN 非加密 | 仅界面防误触；勿存敏感信息 |
| 第三方嵌入不可控 | 受 UP 主、年龄/地区、网络影响；YouTube 儿童向网站需按政策自行标识 Made for Kids |
| 无法彻底封闭 YouTube | 官方播放器自带外链。要求无外跳时使用严格模式并为课程提供本机或本站片源 |
| 剧集数据依赖第三方接口 | 同步任务依赖 Invidious 实例或 YouTube 页面结构，失效时需更新 `scripts/sync-playlist.mjs` |
| 题库编辑 | 当前需在 `practice.ts` 中维护；后续可在家长中心增加可视化出题表单 |
| 播放进度 | 无法读取跨域 iframe 真实进度；当前为自评完成 + 最短停留 + 小测 |
| 许可边界 | MIT 仅覆盖本项目源码；第三方视频、封面、标题版权归原权利人，仅通过官方嵌入引用 |

---

### 9.1 家庭版实现说明

- 插画只使用 WebP 或 SVG。首页场景使用 1800 × 600 的 `src/assets/meadow.webp`，伙伴插画使用独立 SVG。两枚 PNG 安装图标不作为页面插画。
- 卡通首页由 `KidHome.tsx` 和 `meadow.css` 组成，一集对应一张任务卡，观看后可开始练习。英语、画画、芬兰语共 36 个题目模板，按集轮换，每集 3 题，题目不依赖视频具体情节。
- `dailyMinutes` 默认为 0（不限时）。启用时按孩子和本地日期记录 `playerSeconds`，播放器处于前台时每 5 秒保存，离开时补记整秒。暂停计时仍继续，播完、后台或到达上限后停止。异常关闭可能少计最后几秒。
- 主记录使用原键，上次记录使用 `kids-learn:v1:previous`。读取异常时阻止自动覆盖。导入先校验再确认，可完整恢复或仅追加新档案。异地同步采用家长手动转移 JSON。
- `npm run build` 末尾生成 `dist/sw.js`，仅缓存本站构建清单中的文件。更新需用户确认后刷新。外部视频、用户备份和本机课程不加入缓存清单。

## 10. 变更记录

| 版本 | 日期 | 变更摘要 | 提交 |
| --- | --- | --- | --- |
| P0 | 2026-12-28 | 精简主导航、成长弹窗、伙伴入口及档案管理和删除保护 | — |
| P1 | 2026-12-28 | 重排首页进度、七模块家长中心和本周习惯打卡 | — |
| 播放 P0 | 2026-12-28 | B 站分集和沙箱，YouTube 错误与超时处理 | — |
| 播放 P1 | 2026-12-28 | 家庭播放权限、严格站内模式、缺片处理和任务过滤 | — |
| 播放 P2 | 2026-12-28 | 本机视频库、文件夹导入、逐集匹配与批量移除 | — |
| 移动播放 | 2026-12-29 | B 站有声点播、静音重试与移动端重定向权限 | — |
| 播放 P3 | 2026-12-28 | 统一播放器、按孩子与片源记录续播位置、去重统计已看区间 | — |
| 动物伙伴 | 2026-12-28 | 考拉、驯鹿、猫头鹰替换三种植物，沿用存档与装扮权益 | — |
| P2 | 2026-12-28 | 按天编辑任务和时段、休息日、动态推荐及旧课表兼容 | — |
| v0.1.0 | 2026-12-26 | 初版 MVP：今日任务、视频库、官方 iframe 播放、知识点小测、星星账本、宠物投喂、成长画像、多孩子档案与家长 PIN、共享/私密目录分离、GitHub Actions 部署 | `fd689d2` |
| v0.2.0 | 2026-12-26 | 加入 4 个英语/画画 YouTube 播放列表课程：新增 `playlistId` 与连播、封面缩略图、「画画」分类与 12 道配套题；单测增至 12 项 | `167f040` |
| v0.2.1 | 2026-12-27 | 新增 `README.md` 仓库说明（功能、快速开始、共享/私密目录、部署、隐私版权与限制），并同步本文档文件清单 | `f7d1df5` |
| v0.3.1 | 2026-12-27 | 同步西瓜宝宝课程至前 201 集（`courses.json` 由同步任务更新） | `4284327` |
| v0.3.0 | 2026-12-27 | 课程化改造：新增 `courses.json`（3 门课程，Peter Rabbit 43 集 / 零基础学绘画 7 集 / 西瓜宝宝首批 15 集），移除旧示例课程；顺序解锁与「下一集」；孩子端移除全部源站外链、播放器不再传 `list=`、播完自动接管；家长中心改为课程管理；新增播放列表同步脚本与 workflow | `546a269` |
| 未发布 | 2026-12-27 | 保留当天任务和完成进度，优化目录查找，切换孩子时退出播放和小测，倒计时结束后停止更新，MP4 播完显示提示 | — |
| 未发布 | 2026-12-27 | 卡通任务卡、主题练习、课程轮换、前台限时、七日汇总、存档保护、手动迁移与离线应用 | — |
| 未发布 | 2026-12-27 | 首页插画改用 WebP，增加项目插画格式检查 | — |
| 未发布 | 2026-12-27 | 极光森林、Sisu 与八种伙伴、星星衣柜、植物养成和同源芬兰语新组奖励 | — |
| 未发布 | 2026-12-27 | 共享引擎 0.1.0、角色与场景 0.2.0、无效扣星保护、星星目标和家园解锁 | — |

### 2026-12-28 · Sisu Pals 0.2.0 本地迁移

AppProvider 读取有效旧档或保存进度成功后，把伙伴快照写入 IndexedDB。重复打开不会累加消费或奖励。旧档损坏、写入失败、页面已过期时不以临时状态覆盖伙伴库。导入仍经原有校验和授权清理。家长清空前先按来源清除伙伴库，失败时保留原档并提示。存储受限时继续使用原有进度，重新打开会尝试同步。旧版 JSON 备份仍是恢复入口，清除浏览器数据会同时丢失两份本地记录。

### 2026-12-28 · 0.3.0 伙伴交接

家长中心解锁并打开「孩子档案」才会展示本机邀请。确认前复核邀请 ID，沿用伙伴编号创建新档案且保留现有孩子。新档案只接收伙伴和去重所需的组编号、奖励日期与星星。保存成功后接管养成。取消共享只断开连接，档案仍留在 Kids Learn。

### 0.5.0 · 成长路线

在伙伴页可预览四个阶段，预览只影响展示组件。当前阶段来自实际照顾次数，购买、存档和解锁规则不受预览影响。成功照顾后回到实际造型，跨越门槛时显示成长提示。系统减少动态效果时保留造型与文字。选择器沿用静态图标，离线构建收录全部成长造型。

## 伙伴页 · 0.6

先呈现当前伙伴、余额、阶段内进度和四项状态，再提供免费陪伴、照顾和切换入口。切换后焦点回到伙伴卡片。成长造型可免费预览，进度始终取自真实档案。改名与衣柜共用折叠区，收起时取消试穿。兑换按钮旁直接显示增益或禁用原因。

## 动物伙伴与存档兼容

pine、sunflower、cactus 是跨应用存档及 SVG 文件的稳定标识，依次代表考拉 Koala、驯鹿 Poro、猫头鹰 Pöllö。读取当前与休息伙伴时仅替换原始默认名字。保留成长、余额、装扮和旧消费记录，wear-pot 对应星星项链。八位伙伴统一使用饮水与投喂。美术源在 sisu-pals-assets/sources，重新生成后运行 export、sisu-pals 的 sync-pal-shapes 和 npm run sync，再核对两端。

## 配饰衣柜 · 0.7

展开配饰衣柜即可试穿。头饰与颈饰各选一件或留空，也可不佩戴。整套只收未拥有的配饰费用。收起重开丢弃预览。配饰跟随伙伴成长，档案内同类伙伴共享解锁。备份携带消费历史和每位伙伴的搭配。
