# 王玮的学习知识库

静态网站，中文界面。本地直接用浏览器打开 `index.html`（file:// 可用），也能整体放到 GitHub Pages 子路径（如 `/learning/`）下，所有内部链接都是相对路径。已发布：https://ww880412.github.io/learning/（仓库 ww880412/learning，推到 main 即更新）。

> 设计规范：改样式、模板、图标之前先看 [`DESIGN.md`](DESIGN.md)（令牌、组件、只用 Lucide 图标、动效、紧凑布局）；外部 agent（Codex、Cursor、Claude Code、其他 bot）改仓库前先读 [`AGENTS.md`](AGENTS.md)：哪些文件是生成的、哪些 bot 什么时候推 `main`、怎么测试和发布。

## 路径速查（给学习搭子 / 记忆用）
- 根目录：`/workspace/learning-main/`（`main` 的工作副本，海报 bot 也在这里发布）。`/workspace/learning/` 是 X Brief 专用的工作区，不要在里面改东西。
- 公开课：`courses/<课程>/`，例如 `courses/cs146s/`（L01：`courses/cs146s/L01-agent-loop.html`，进度 `progress.md`，索引 `INDEX.md`）
- X 好文：`x-posts/<作者-主题>/`，例如 `x-posts/huangtongxueh-ai-dev/huangtongxueh-ai-dev.html`
- 技术研究：`research/`；微信公众号：`wechat/`
- 概念卡：`concepts/<id>.html`，总表 `glossary.html`
- 数据：`data/columns.json`（栏目）、`data/items.json`（主题和学习页）、`data/concepts.json`（概念卡）、`data/review.json`（复习队列）、`data/inbox.json`（收件箱）
- 不发布的私有文件：`_private/`（学习搭子设定草稿、奥义文章、模板样例、CS146S 原始课件 `_private/cs146s/sources/`、文章原文 `_private/x-articles/`）
- 旧路径仍可用（相对软链接）：`cs146s/` → `courses/cs146s/`，`x-articles/*` → 新位置，根目录 `aoyi-article.md` 等 → `_private/`
- 跨栏目专题从[主动式与常驻 Agent](topics/proactive-agents.html)试点。在 `data/topics.json` 里设置专题 ID、标题和导读，按 `stages` 编排阶段。每个阶段的 `readings` 只填已有公开学习页的 `item` ID 和看点 `point`。构建生成 `topics/<id>.html` 和目录入口，沿用原学习页地址与进度。
- [Bots 与 Agent 工作台参考手册](bots-reference/index.html)是独立快照。[DSH 插件盘点](dsh-plugins/index.html)与根目录 `INDEX.md` 已归档，日常构建不会改写。

## 重新生成
```
node build.mjs
```
生成：`index.html`、各栏目 `*/index.html`、主题页（如 `courses/cs146s/index.html`）、`glossary.html`、`concepts/*.html`、`review.md`；新学习页只补一条空的复习队列（`reviews: []`，不排日期，写回 `data/review.json`）。学习页本身（如 `L01-agent-loop.html`）不由它生成，仍用 xuexi-template 的 `build.sh` 制作。同时重写 `digest/YYYY-MM-DD.html` 和 `data/digest/`。

产品灵感首页保留最近 3 天和最新的「先看 3 款」，按榜单月生成 `ph-inspo/YYYY-MM.html`。雷达首页列出方向和周报，按方向生成 `radar/<方向 key>.html`。筛选和搜索只查当前页。产品灵感仅在本页出现多种状态时显示状态筛选和卡片状态标签。新链接直接指向分页面，旧的 `index.html#条目` 和 `radar/index.html#t-方向` 会自动跳转，本页已有的锚点保持不变。发布时请连同栏目首页一起提交对应的分页面。

主导航、手机底栏和全站目录统一在 `lib/navigation.mjs` 定义。X 简报和海报通过 `header()` 调用同一模块，按页面深度缓存结果，页面仍只外引 `favorites.js`。

全站目录由构建生成到 `data/atlas.json`，栏目数量变化时要一起提交。页面首次打开目录时读取它，离线或本地 `file://` 无法读取时使用同源生成的无计数目录。修改 `assets/site.css` 或 `assets/vp-head.js` 后要重建并提交受影响的页面，外链版本取各文件 SHA-256 的前 10 位。X 简报和海报仍由各自的生成器内联这两个文件。

## 每日汇总

北京时间每天 9:00 的推送和 `digest/YYYY-MM-DD.html` 是同一天的内容，机器可读版是 `data/digest/YYYY-MM-DD.json`。日期 D 都是北京时间：

- **X 简报**：计划北京时间每天 09:00 发布（2026-10-26 定：定时任务改按 `Asia/Shanghai` 触发，不随美东夏令时变）。文件名是美东日期：北京 09:00 时美东还是前一天，所以 D 一般对应 `x-brief/(D−1).html`。页面 `<head>` 或刊头里若有带时区的发布时间（ISO 时区，或写明 ET / PT），改用该时间换算成 `Asia/Shanghai` 的日期。只有日期、没有钟点的刊头不算。文件名和链接不改。周趋势 `x-brief/weekly/`：2026-11-01（文件名日期）那期起，文中日期和星期按北京写，页头不再标「文中的日期和星期按美东」；之前的旧期保留这句标注（2026-10-26 定）。
- **X 海报**：目录已是北京日期，用 `x-posters/D/`。
- **产品灵感**：Product Hunt 榜单日是太平洋时间，这份榜要到北京时间次日晚上才入库。D 日早上 09:00 能对上的，是最新一份榜单日 ≤ D−2 的那组。页面写实际榜单日（例如「榜单 10/22」），不把榜单日写成「更新」。
- **雷达**：每周一北京时间 09:00 一份周报，平时随时补录，不是每天刷新。

某一来源这天没有，汇总里就是空，不拿别的天硬凑。简报或海报只要有一边先到，就生成这一天的 `digest/D.html`。最新一天缺的来源写「今天的还没出」；更早的日期写「这天还没有简报 / 海报 / 产品灵感」。海报晚到后再跑 `node build.mjs`，仍更新同一天的页面和首页那一行。产品灵感按 ≤ D−2 取当时已经入库的最新一份，并标出那份榜的真实日期。首页新闻卡的「更新」同样是北京日期。

页面上的日期一律是北京时间：简报页刊头、往期目录、翻页都按北京日期显示（文件名仍是美东日期）；海报发帖时间换成北京时间；产品灵感的抓取时间换成北京时间，只有「榜单 MM/DD」保留 Product Hunt 的太平洋时间榜单日并写明。同一件事出现在简报、海报、雷达、产品灵感里时，各栏目都保留，加「另见：…」互相链接（规则见 AGENTS.md 第 7 节）。

首页「今日」的每日汇总行（A/B/C 同一行）始终显示最新一天。标「今天」只在这一天等于浏览者的北京时间今天时出现（`?today=YYYY-MM-DD` 可自查）；否则只标日期，例如「10/24」。

## 公开页标准（王玮 2026-10-26 定，所有文章统一，以后不再逐篇问）

- **重点是内容，不是布局。** 验收看信息有没有丢：要点、数字、表格、代码、原图都要在；布局问题记下来，不卡上线。
- **公开页**只放三样：讲解、不超过 60 字并注明出处的短引用、原文链接。
- **原图、原表都放公开页**，按出现顺序标「原图 N」「原表 N」，写出处，并链接到原文对应的章节（或课件页、视频时间点）。表格逐格照原文。
- **原文全文只进精读版**，精读版用 staticrypt 加密后再发布（`npx staticrypt <file> -p <精读密码> --short --remember 30`）。明文放 `_private/`（不发布）。**密码不写进仓库、文档、提交说明或日志。**
- **课程类**先对照官方材料（课件、讲义、作业、课程日历）；**文章类**只讲原文说了的东西。自己的推论标「补充」，没核实的标「未确认」。
- **学习页只用 xuexi-template 生成**（`/workspace/skills-src/xuexi-template/build.sh`，只写 `lesson.html` 和 `terms.txt`，不手写 HTML/CSS/JS）。公开页用「图文长读」；讲代码的部分和精读版用「左右对照」。旧的翻卡片版只作历史，不再新做。
- **上线验收只看机器检查**（王玮 2026-10-27 定）：`build.sh` 的 lint 和 `content_check`（fidelity、照抄额度、专名必保、数字、引文）全过，再抽看截图。语义评审不是上线门槛，不再逐页找 Claude 评审；只在改方法（模板、检查规则、提示词）时找 Claude。

## 加一篇学习页
1. 用 `/workspace/skills-src/xuexi-template/build.sh` 做好学习页，放到对应栏目目录（公开课放 `courses/<课程>/`，其他一篇一个目录）。
2. 在 `data/items.json` 的 `items` 里加一条，填写 `id, column, group(公开课填课程 id), order, label, title, href, preview, status, start(YYYY-MM-DD), note, source`。内容 bot 把 `href` 写成站内学习页的相对路径，只有官方资料时填原文链接。还没开始学就写 `status: "未开始"`，可省略 `start`。开始学后写 `status: "进行中"` 和实际开始日。发布学习页时保留已有进度。构建会自动判断页面是否已制作，并从学习页的 `<section class="sec">` 统计节数。新课程还要在 `groups` 里加一条。
3. 涉及的概念：在 `data/concepts.json` 给已有概念的 `refs` 加 `{"item":"…","card":卡片号,"note":"…"}`，或新增概念（定义只写学习页/原文里有的内容）。
4. `node build.mjs`。新篇进入复习队列，但不会自动排复习；用户在学习页点「加入复习」之后才按第 1、3、7、14、30 天排。

## 加一个栏目
建目录（如 `podcasts/`），在 `data/columns.json` 加一条 `{"id","dir","title","icon","desc"}`，`node build.mjs`。首页会多一张卡片，空栏目显示「还没有内容」。

## 复习打卡
**学完后询问加入复习（观察四周）**。点「学完了」只记录学完，工具栏会询问是否将这篇加入复习队列。点「暂不加入」只关闭提示。已经加入复习或取消「学完了」时不询问。

点提示、学习页标题下或列表卡片上的「加入复习」，才会从加入当天（北京日期，`joined`）起排第 1、3、7、14、30 天的复习。点「取消复习」会清掉排期，保留学完记录。

在首页「今日」勾上一条到期复习，就把这篇当前已经到期、还没完成的复习全部记成完成。记录在这台浏览器的 localStorage（`rev-done:<条目 id>`，第几天对应完成日期）。同一天取消勾选会撤销。勾完的行当天仍显示为已看，第二天消失；下一次复习按加入日顺延。没点「加入复习」的篇不会出现在「今日」。

也可以把 `data/review.json` 里对应的 `"done": false` 改成 `true`，再 `node build.mjs`。没有 `joined` 的 `reviews` 构建时会被清掉。首页按北京时间的今天计算（`?today=YYYY-MM-DD` 可自查）。

本机若在收藏页「同步设置」保存了和收藏相同的 GitHub 令牌，「加入复习 / 取消」和「今日」勾选都会写回 `data/review.json`。勾选把对应的 `done` 写成 `true`（带 `doneOn` 完成日和 `at` 操作时间）。取消勾选写回 `false`（同样带 `at`），不删除 `learned`。别的设备当天勾完的复习，这台设备也显示为已看，可以在同一行取消。

首页「继续学」优先显示这台浏览器最近实际打开、还没学完的学习页，最近打开的排第一。打开时间只存在本机（`opened:<条目 id>`，毫秒时间戳），不跨设备同步。其余进行中的学习页按开始日从早到晚排列，同日按目录顺序，没有开始日的排在最后。静态首页和没有打开记录时都用这个顺序。云端有 `learned` 或本机有 `done:<路径>` 的篇目会被跳过。

**两台设备冲突时，以最后一次操作为准**（2026-10-26 定）。加入或取消先记在 `rev-join:<条目 id>`（`{joined, at}`，`joined` 为空就是取消），勾选或取消勾选记在 `rev-op:<条目 id>`（第几天 → `{done, on, at}`）。传上去后分别写进 `joinAt` 和 `reviews[].at`。谁的 `at` 新听谁的。没传上去的操作留在本机，下次打开时再传。2026-11-10 起，没加入复习的旧 `rev-done` / `rev-op` 不再写回，也不会在以后点「加入复习」时把旧的自动复习勾回来。课程页「学完了」会把北京时间的日期写入 `learned`，已有更早的日期则保留更早的，不创建 `reviews`。队列条目一直留着，没加入只是 `reviews` 为空。再点一次「学完了」只清本机 `done:`，不删云端 `learned`。没有令牌时只写本机。

## 发布
`.gitignore` 已排除 `_private/` 和指向它的快捷方式；`.nojekyll` 已放好。改完后 `node build.mjs`，再 `git push` 到 main。L01 的 lesson.html 源文件在 `_private/cs146s/L01-lesson/`（不发布）。

## 学习状态体系

每条内容分开判断页面和学习进度。

- **页面是否制作**由 `build.mjs` 根据 `href` 派生布尔字段 `pageReady`，无需写入 `data/items.json`。只有指向站内实际存在的公开 HTML 学习页才为真。外链、缺失文件和精读版 `*-close.html` 都不计入学习页。学习页计数、列表入口和补空复习队列共用这个判断。
- **学习进度**由 `stateOf()` 综合条目的 `status` 和 `data/review.json` 计算。已有学完记录优先。兼容旧数据，未学完时除 `"未开始"` 外的旧状态仍按进行中处理。仅有 `start` 日期不会覆盖 `"未开始"`。首页「继续学」只选站内学习页。标为「未开始」的篇目在本机实际打开后也可继续学，目录状态不变。

| 状态 | 颜色 | 规则 |
|---|---|---|
| 未开始学 | 灰 | 条目 `status: "未开始"` 且没有学完记录。有学习页可点「开始学」或「打开阅读」，只有外链时可点「官方资料」或「看原文」 |
| 进行中 | 蓝 | 条目 `status: "进行中"`，还没点「学完了」 |
| 已学完 | 绿 | 点过学习页底部的「学完了」：`review.json` 里有 `learned`，或这台浏览器有 `done:<路径>`（页面打开时补上）。小测、复述不影响状态（2026-10-26 定） |
| 已掌握 | 紫 | 已学完，**且** 加入复习后第 14 天 `done: true`，期间没有因答错重置（`reset` 为空或 0）。没加入复习就不会是已掌握 |

- 「学完了」按钮（学习页里的 finish.js，按 `doneKeys()` 记 `done:<路径>`）是唯一的「已学完」口径。有令牌时它把北京日期写进 `review.json` 的 `learned`，别的设备打开页面时读到。
- 小测、复述仍可以记在 items.json 的 `quiz`、`retell`，只作学习记录，不改状态。
- 复习答错重置时：把 `reset` 加 1，并重排 review.json 里该条目的日期。
- 首页显示四种状态的计数；课程主题页和课程卡显示进度条（例：已学完 3/11）。
- 旧的「已学」统一改叫「已学完」。
