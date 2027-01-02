# AGENTS.md · 给改这个仓库的 agent

Codex、Cursor、Claude Code、其他 Grok Bot 改这个仓库前先读这一页。样式规范看 [`DESIGN.md`](DESIGN.md)，内容怎么加、每日汇总怎么对日期看 [`README.md`](README.md)。这里只写「怎样改才不会和自动任务打架」。

## 1. 这是什么

- 王玮的学习站，纯静态 HTML。GitHub Pages 直接发布 `main`：https://ww880412.github.io/learning/ 。推到 `main` 大约 1 分钟后上线。CI 由 `.github/workflows/site-check.yml` 配置，在 PR 和推送到 `main` 时运行。
- 大部分页面由 `node build.mjs` 从 `data/*.json` 生成。没有 npm 依赖，只要 node。
- **所有日期都按北京时间（Asia/Shanghai）显示。** 唯一例外是 X 简报文件名：`x-brief/YYYY-MM-DD.html` 用美东日期，对应北京发布日的前一天，所以页面上按 +1 天显示。海报目录 `x-posters/YYYY-MM-DD/` 已经是北京日期。排期约定以北京时间为准，不随美东夏令时变。详细规则见 README「每日汇总」。

## 2. 目录：哪些能手改

| 路径 | 来源 | 能不能手改 |
|---|---|---|
| `build.mjs`、`assets/`（`site.css`、`vp-head.js`、`gh.js`、`favorites.js`、`progress.js`、`icons.json`）、`scripts/` | 源码 | 能。改完要重建，见第 6 节 |
| `data/columns.json`、`items.json`、`concepts.json`、`inbox.json`、`ph-inspo.json`、`topics.json` | 数据源 | 能，改完 `node build.mjs` |
| `data/review.json` | 数据源，但构建会补空队列、清掉没加入的复习，浏览器也会写 | 能，只改自己的条目，见第 4 节 |
| `data/radar.json` | `scripts/sync-radar.mjs` 生成 | 不要手改，重跑同步脚本 |
| `data/radar-weekly/*.md` | `scripts/sync-radar.mjs` 从 `/workspace/agent-workbench/weekly/` 原样复制（雷达周报原文，文件名是北京日期） | 不要手改，改雷达目录里的源文件再同步 |
| `favorites.json` | 浏览器经 GitHub API 写 | 不要手改 |
| `index.html`、各栏目 `*/index.html`（`courses/`、`x-posts/`、`research/`、`wechat/`、`video/`、`ph-inspo/`、`radar/`、`favorites/`）、`topics/*.html`、`data/atlas.json`、课程主题页（如 `courses/cs146s/index.html`）、`glossary.html`、`concepts/*.html`、`digest/*.html`、`data/digest/*.json`、`review.md` | `build.mjs` 生成 | **不要手改**，改模板或数据后重建 |
| `dsh-plugins/index.html`、`data/dsh-plugins.json`、根目录 `INDEX.md` | 历史归档 | 保留旧地址，不参与日常构建和维护 |
| `bots-reference/index.html` | 独立的 Bots 与 Agent 工作台参考手册 | 保留静态快照，全站目录提供入口，不计入学习进度 |
| `x-brief/**` | X Brief bot 的 `/workspace/x-brief/site/build.py` 生成 | 不要手改，下次发布会整目录重写 |
| `x-posters/**` | X海报日报 bot 的 `/workspace/daily-x-tech-posters/scripts/publish_gallery.py` 生成 | 不要手改，下次发布会重写所有日期页 |
| 学习页本身（如 `courses/cs146s/L01-agent-loop.html`、`x-posts/<slug>/<slug>.html`） | `/workspace/skills-src/xuexi-template/build.sh` 做好后放进来 | 可以小修。`build.mjs` 不生成它们 |
| `courses/ai-agent-catalog/courses.html` | 用户自制的 AI Agent 公开课清单（2026-11-22 快照），原样静态页 | 不要改内容、不要套学习模板。`build.mjs` 只在公开课栏目页加「公开课参考清单」入口，不把它写成课程、不写 review |
| `*-close.html`（精读版） | staticrypt 加密（盐在 `.staticrypt.json`） | 不要改，改了会坏 |
| `cs146s/`、`x-articles/` | 指向新位置的相对软链接 | 不要改 |
| `_private/` | 不发布（`.gitignore`） | 不要碰 |

## 3. 谁在自动写，什么时候写

定时任务由 Grok Bot 服务端的 routine 管理。2026-12-29 起，X Brief、X海报日报和雷达周报按 B5 错峰排期触发（`CRON_TZ=Asia/Shanghai`，灵活窗口 ±15 分钟）。海报生成和上站前先确认当日 X 简报已发布，未发布时稍候再查一次，确保首发就带齐「另见」链接。

下表时间均为北京时间。「历史提交」取自 2026-12-13 至 2026-12-28 的 `git log`，不能据此推断触发时间。自动提交的作者都是 `ww880412`，按提交信息前缀区分。

| 写入方 | 新排期（2026-12-29 起） | 历史提交 | 写哪些路径 | 提交信息 |
|---|---|---|---|---|
| X Brief（`/workspace/x-brief/site/publish.sh`，工作区 `/workspace/learning`，detached HEAD，推 `HEAD:main`） | 每天 07:40 左右（`40 7 * * *`） | 多数 09:29–09:50，偶有 09:59、10:01 | `x-brief/`（含 `weekly/`）、`index.html`、`digest/`、`data/digest/`、`data/atlas.json` | `x-brief: update <日期>` |
| X海报日报（`publish_gallery.py`，工作区 `/workspace/learning-main` 的 `main`） | 每天 09:30 左右（`30 9 * * *`） | 每日首次更新多数 08:54–09:17，偶有 10:57、10:59，重绘替换可更晚（12-28 11:00） | `x-posters/`、`index.html`、`digest/`、`data/digest/`、`data/atlas.json` | `x-posters: update <日期>` |
| PH灵感箱（自己的 worktree `/workspace/learning-ph`，步骤见 `/workspace/ph-inspo/RUNBOOK.md`） | — | 每天 17:21–17:31 | `data/ph-inspo.json`、`ph-inspo/index.html`、`index.html`、`digest/`、`data/digest/`、`data/atlas.json` | `ph-inspo: …` |
| Agent工作台雷达（指挥家代为发布，步骤见 `/workspace/agent-workbench/SYNC.md`） | 周报每周一 13:30 左右（`30 13 * * 1`），平时随时补录 | 周一 `radar: sync` 09:33–09:42 | 先 `node scripts/sync-radar.mjs`（读 `/workspace/agent-workbench`）写 `data/radar.json` 和 `data/radar-weekly/`，再 `node build.mjs` 写 `radar/index.html`、`radar/weekly/<日期>.html`、`data/atlas.json` 等 | `radar: …` |
| 学习搭子 | 不定时 | — | 学习页（`courses/…`、`x-posts/…`、`research/…`、`wechat/…`、`video/…`）、`data/items.json`、`data/concepts.json`、`data/review.json`，以及构建后的全部生成页 | `courses: …`、`x-posts: …`、`review.json：…` |
| 浏览器（王玮点收藏、学完了、加入复习、今日勾选） | 随时 | — | `favorites.json`、`data/review.json`（GitHub Contents API 直接提交） | `fav: + / - …`、`learn: …`、`review: join / unjoin / …` |

以上四个 bot 共用 `/workspace/learning-scripts/publish-locked.sh`，从同步、构建、检查到推送和远端核验全程持锁，雷达还覆盖开 PR 和 squash 合并。简报和海报通过 `scripts/rebuild-home.sh` 跑 `node build.mjs`，构建或检查失败就停发并保留本地成果。再次同步前会把未提交的发布文件存入 stash，推送被拒则保留本地提交并基于最新 `origin/main` 重建再推。

## 4. 数据和同步

- **`data/review.json`**：复习队列，跨设备以它为准。每条 `{item, learned?, start, joined?, joinAt?, reviews:[{day, date, done, doneOn?, at?}]}`。`learned` 是「学完了」的北京日期，**点学完不排复习**。`joined` 是用户点「加入复习」的北京日期；只有有 `joined` 才有 `reviews`，间隔 1/3/7/14/30，从 `joined` 当天算起，不从学完日或 `start` 回补。`joinAt` 是最近一次加入或取消的 ISO 时间，取消后 `joined` 去掉、`reviews` 清空，`joinAt` 留下，用来压过更早的本机操作。`reviews[].done` 是这一次复习做没做，`doneOn` 是完成日。构建给新学习页补 `{item, start, reviews: []}`，**不预排日期**；没有 `joined` 的 `reviews` 会清掉。`learned` 丢了会直接报错；已加入的 `done` / `doneOn` / `at` 也会保住。浏览器从不删 `learned`（只补、取更早的日期）。加入、取消、勾选、取消勾选都以最后一次操作为准（`joinAt` 或 `reviews[].at`）。规则写在 `assets/progress.js` 的 `effectiveJoin` / `applyEnroll` / `effReview` / `applyOps`，首页内联脚本注入的是同一份源码。手改某次复习时，把它的 `at` 写成当前 UTC 时间，否则浏览器里更早的记录可能盖过你。「已学完」只看「学完了」按钮（`learned` 或本机 `done:`），不看 `quiz`、`retell`。
- **内容 bot 写入约定**（2026-11-10 起）：往 `review.json` 加新篇写成 `{item, start, learned?, reviews: []}`。不要写 `joined`，不要预填 `reviews`。旧格式 `{item, start, reviews:[{day, date, done}]}` 在下次 `node build.mjs` 时会被清成空 `reviews`，首页也不把没有 `joined` 的行当复习。本机还没同步的 `rev-done:` / `rev-op:` 只作用在已经 `joined` 的条目上，不会把清掉的自动复习写回来。
- 首页「今日」打开时会重新读仓库里的 `data/review.json`（有令牌走 API，没令牌读 Pages 副本），所以浏览器提交的勾选不用等 bot 重建就能在别的设备上生效（Pages 副本最多有约 10 分钟缓存）。
- **`data/radar.json`**：只由 `scripts/sync-radar.mjs` 生成。周报原文放在雷达目录 `weekly/YYYY-MM-DD.md`（北京日期，第一行是标题，`**结论先说**` 后的编号列表进页头），同步到 `data/radar-weekly/`，`build.mjs` 生成 `radar/weekly/YYYY-MM-DD.html` 并在雷达页列出。
- **收藏**：存仓库根目录的 `favorites.json`（公开，只存标题、链接、标签）。
- **一枚令牌，三处共用**：每个浏览器在收藏页「同步设置」填一次 GitHub fine-grained token，存在 localStorage `fav:token`。`assets/gh.js` 负责读写仓库文件（sha 冲突会重读重试）；`assets/favorites.js` 用它写 `favorites.json`；`assets/progress.js` 用它写 `data/review.json`。没令牌时只记在本机，提示指向「同步设置」。不再有「同步链接」或 `#sync=`。
- **`favorites.js` 必须能单独引用。** X 简报、海报页只带 `<script src=".../assets/favorites.js">` 这一个脚本，缺 `gh.js` 时它自己补载 `gh.js`，再补 `progress.js`。不要改成依赖页面先引 `gh.js`（PR #7 这样改过，简报、海报页的收藏按钮全丢了，PR #9 修回）。
- 公开学习页同步「学完了」需要按顺序用相对路径加载 `assets/gh.js`、`assets/progress.js`，两者都要有 `defer`。2026-12-28 运行 `node scripts/check-lesson-scripts.mjs`，`data/items.json` 中 114 个本地公开学习页通过（不含外链和精读版）。以下模板在站内构建公开页时都会自动注入这两个脚本。发布前在站内重建并跑上述检查。
  - 现行双编法模板 `/home/box/sand-data/workflows/dual-lesson/template/build.py` 支持 `--publish`。用此参数发布公开页时，输出必须在学习站仓库内，站外会报 `ERROR` 并以退出码 1 结束。不带此参数时，站外只告警并跳过注入。
  - 2026-12-17 的旧安装副本 `/workspace/dual-lesson-install/template/build.py` 不支持 `--publish`，站外输出公开页时只告警并跳过注入。
  - `/workspace/skills-src/xuexi-template/build.py` 在站外输出公开页时也只告警并跳过注入，没有 `--publish` 选项。

## 4.5 学习页公开页标准（王玮 2026-10-26 定，所有文章统一，以后不再逐篇问）

- **重点是内容，不是布局。** 验收看信息有没有丢：要点、数字、表格、代码、原图都要在；布局问题记下来，不卡上线。
- **公开页**只放三样：讲解、不超过 60 字并注明出处的短引用、原文链接。
- **原图、原表都放公开页**，按出现顺序标「原图 N」「原表 N」，写出处，并链接到原文对应的章节（或课件页、视频时间点）。表格逐格照原文。
- **原文全文只进精读版**，精读版用 staticrypt 加密后再发布（`npx staticrypt <file> -p <精读密码> --short --remember 30`）。明文放 `_private/`（不发布）。**密码不写进仓库、文档、提交说明或日志。**
- **课程类**先对照官方材料（课件、讲义、作业、课程日历）；**文章类**只讲原文说了的东西。自己的推论标「补充」，没核实的标「未确认」。
- **学习页只用 xuexi-template 生成**（`/workspace/skills-src/xuexi-template/build.sh`，只写 `lesson.html` 和 `terms.txt`，不手写 HTML/CSS/JS）。公开页用「图文长读」；讲代码的部分和精读版用「左右对照」。旧的翻卡片版只作历史，不再新做。
- **上线验收**（王玮 2026-12-28 定）：沿用 2026-10-27 的机器检查要求，`build.sh` 的 lint 和 `content_check`（fidelity、照抄额度、专名必保、数字、引文）必须全过，再抽看截图。制作方另做两遍对源自查，第一遍精度、第二遍高密度，每遍隐去另一版，单独对照原文。留差异表（章节／原文行／本版落点／差异和处置），两遍各写结论，任一版不通过即修订重验。不恢复外部模型逐页评审，只在改方法（模板、检查规则、提示词）时用外部模型评审。

## 4.6 最佳实践速查页收录规则（王玮 2027-01-02 确认）

- `practices/quick-reference.html` 是按干活场景分类的实战提示词库。新卡写进 `data/practice-cards.json`，写清什么时候用，给出可直接复制给 AI 的提示词（不超过 60 字），用一句话说明边界。
- 收录不要求王玮本人实测。新卡的 `status` 标「待试」，王玮用顺手后改为「常用」。
- 先查现有卡和学习页，重复做法不收。一条帖子可拆多张卡，新卡必须写全局唯一的 `id`（kebab-case）。旧卡保留原锚点。
- 只有多步骤的完整工作流才做独立实践页。
- 来源链接写实际帖子，注明转述链。B 轨卡片的 `evidence` 只能用 `external_unverified`。

## 5. 规矩

1. **不手改生成文件。** 改 `build.mjs`、`assets/` 或 `data/`，然后 `node build.mjs`。
2. **模板改动要扛得住 bot 重写。** 简报、海报 bot 每次发布都会实时读 `assets/vp-head.js` 和 `assets/site.css`，内联进页面，再加一个 `favorites.js`。要让这两类页面变样，改 `assets/` 里这几个文件，不要只改 `x-brief/`、`x-posters/` 里的 HTML，下次发布就被冲掉。
3. **推之前先拉。** bot 和浏览器随时往 `main` 推。先 `git pull --rebase`（或 `git fetch && git rebase origin/main`），生成文件冲突就以 `origin/main` 为准、重跑 `node build.mjs` 再提交。按第 3 节排期，大改动避开每天北京 07:25–07:55（简报）、09:15–09:45（海报）和每周一 13:15–13:45（雷达周报）的触发窗口，任务还在跑就等推送完成。下午仍避开 17:15–17:40（PH）。
4. **不要弄乱两个 bot 的工作区。** `/workspace/learning-main` 必须停在 `main` 且干净，海报 bot 直接在这里 `git add x-posters index.html digest data/digest data/atlas.json && commit && push`；`/workspace/learning` 是 X Brief 的工作区（detached HEAD 跟随 `origin/main`），不要在里面做事。自己做事另开 worktree，例如 `git worktree add /workspace/learning-<任务> -b <分支> origin/main`。
5. **分支 + PR，squash 合并，合并后删分支**（`git push origin --delete <分支>`）。只有 bot 的日常发布直接推 `main`。
6. **合并前跑测试**（见第 6 节）。
7. **大的样式改动、新栏目，先给王玮看截图，他同意再上。** 他要求的 bug 修复和日常内容更新可以直接上线。
8. **永远不要提交令牌**（`github_pat_…`、`ghp_…`）。测试用假令牌和假的 GitHub API。
9. 只写查得到的事实，查不到写「未获取」（JSON 里用 null）。不在页面里编数字。

## 6. 构建、测试、上线

```bash
git fetch origin && git worktree add /workspace/learning-<任务> -b <分支> origin/main
cd /workspace/learning-<任务>
# 改源码 / 数据
node build.mjs                      # 重建所有生成页；新篇只补空队列，没 joined 的复习清掉
node scripts/test-progress.mjs      # 纯逻辑测试，打印 ok
node scripts/test-guards.mjs        # 坏数据拦截：坏 JSON 不写、build.mjs 入口校验，打印 ok
node scripts/test-publish.mjs       # 构建失败就停发：rebuild-home.sh 和 box 上两个发布脚本，坏数据时非零退出、不推送，打印 ok
NODE_PATH=<装了 puppeteer-core 的 node_modules> SHOTS=/workspace/<截图目录> \
  node scripts/browser-progress-check.mjs   # 无头 Chrome（/usr/bin/google-chrome）+ 假 GitHub API，12 项应全部 PASS，并截首页 A/B/C 和一课
git add -A && git commit -m "…" && git push -u origin <分支>
# 开 PR → squash 合并 → git push origin --delete <分支>
```

- 没装 puppeteer-core：`mkdir -p /workspace/pptr && cd /workspace/pptr && npm i puppeteer-core@23`，然后 `NODE_PATH=/workspace/pptr/node_modules`。
- 生成的 HTML 很多，PR 合不上时：把源码改动（`build.mjs`、`assets/`、`data/`、`scripts/`、文档）放到最新 `main` 上，重跑 `node build.mjs` 再推。
- 上线后验证：等 1–2 分钟，`curl -s "https://ww880412.github.io/learning/<路径>?t=$RANDOM" | grep <新内容>`；涉及脚本的，用无头浏览器打开线上页看 console 有没有报错。

## 7. 其他约定（原有）

- **改样式或模板前先读 `DESIGN.md`**：令牌、组件、只用 Lucide 图标、动效规则、布局要紧凑。
- 新增界面图标：先把名字加进 `scripts/vendor-icons.mjs` 的 `NAMES`，运行后再用 `ic('name')`。不要写 emoji 图标。
- 产品灵感（PH灵感箱）：数据在 `data/ph-inspo.json`，每天在 `days` 最前面追加一天 `{date, source, fetched, note, items}`；改状态改 `item.status`（新发现/在跟进/已试用/归档），跟进写进 `item.followups`（`{date, type: 新版本|融资|定价|开源替代|其他, text, url}`）。改完 `node build.mjs`，生成 `ph-inspo/index.html` 和首页入口。2026-10-28 起每天还要写 `picks`（先看 3 个，`{id, why, limit}` × 3，items 前 3 个与之同序）：写错 build.mjs 报错，没写会打 `⚠️ warn`。PH灵感箱用自己的 worktree `/workspace/learning-ph` 发布，不在 `/workspace/learning` 里改；完整步骤见 `/workspace/ph-inspo/RUNBOOK.md`。
- **呈现规则（2026-10-26 jobs-fix1）**：简报、海报页用学习库同一套顶栏和面包屑（`/workspace/x-brief/site/build.py` 的 `header()`、`crumb()`，海报脚本复用）；简报各栏目默认折叠，第一屏只留「今日主线」；雷达每个方向只露最新 3 条，产品灵感只展开最新一天；页头说明收进「关于这页数据」。链接指向折叠内容时，`assets/vp-head.js` 会先展开再滚过去。
- **另见**：同一件事出现在几个栏目时都保留，互相加 `<a class="xref">另见：…</a>`。简报 ↔ 海报（同一北京日）按标题里少见的英文专名匹配（`build.py` 的 `same_story`，宁可漏不乱连）；雷达 ↔ 产品灵感按项目名相同；海报 → 雷达/产品灵感按项目名出现在海报标题开头（前 16 个字符），名字在 3 张以上海报里出现就不连。`build.mjs` 取摘要前会去掉这些链接（`noXref`）。
- DSH 插件市场盘点已归档，保留原页、数据和 `sources/suercha-50-plugins.md`。不要恢复日常重编或首页入口。根目录 `INDEX.md` 已退役，查目录用首页「馆藏总目」或 `data/atlas.json`。
- `bots-reference/` 是 2026-12-17 的产品与架构参考快照（77 张产品卡、13 张方法论卡），用于对照主动触发、协同、审批与远程续跑。产品状态以卡片原文记录时为准，不随雷达或 PH 自动更新。换快照时一并核对 `lib/navigation.mjs` 的日期。
- 跨栏目专题在 `data/topics.json` 按阶段引用 `data/items.json` 的公开学习页 ID，复用标题、原链接和学习进度。专题本身不进复习队列。改后重建并提交专题页、目录和受影响的生成页。
