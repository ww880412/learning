// node scripts/test-guards.mjs —— 坏数据拦截的反向测试，全部通过打印 ok。不联网、不用真令牌、不改本仓库文件。
// 1. 仓库里的 JSON 存在但损坏：gh.js 报错，不发 PUT（收藏列表不会被覆盖成只剩一条）；404 仍可初始化。
// 2. build.mjs 校验失败时不增删或改写文件，输入不变时再次构建零写入。
// 3. 检查学习页的同步脚本，并用临时页面验证漏引、错路径和缺文件会被拦截。
// 4. 雷达同步清理内部路径，保留权限名称和开源项目文件路径。
// 5. 单次构建的缓存边界与「另见」匹配规则。
// 6. PH 和雷达分页面、体积、旧锚点和直达链接。
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { renderPh } from '../lib/render/ph.mjs';
import { esc } from '../lib/shell.mjs';
import { lessonPath, siteFile } from './lesson-paths.mjs';
import { createLearningState } from '../lib/state.mjs';
import { createCrossRefs } from '../lib/render/shared.mjs';
const require = createRequire(import.meta.url);
const gh = require('../assets/gh.js');
const fav = require('../assets/favorites.js');
const prog = require('../assets/progress.js');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TOKEN = 'github_pat_fake_for_tests';

// 简报和海报只加载 favorites.js。模拟没有预载 GH / PROG 的浏览器。
{
  const base = 'https://example.org/learning/assets/';
  const scripts = [];
  const document = {
    currentScript: { src: base + 'favorites.js' }, readyState: 'loading',
    head: { appendChild(el) { if (el.src) scripts.push(el); } },
    createElement: () => ({}), querySelector: () => null, addEventListener() {},
  };
  const window = {};
  const run = file => runInNewContext(fs.readFileSync(path.join(ROOT, 'assets', file), 'utf8'), { window, document, URL });
  run('favorites.js');
  assert.deepEqual(scripts.map(s => s.src), [base + 'gh.js']);
  run('gh.js');
  scripts[0].onload();
  assert.ok(window.FAV);
  assert.deepEqual(scripts.map(s => s.src), [base + 'gh.js', base + 'progress.js']);
}

// ---------- 1. 坏 JSON 不写 ----------
function fakeApi(getStatus, text) {
  const calls = [];
  const f = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET' });
    if ((init.method || 'GET') === 'GET') return { status: getStatus, ok: getStatus === 200, json: async () => ({ sha: 's1', content: text == null ? undefined : gh.b64enc(text) }) };
    return { status: 201, ok: true, json: async () => ({}) };
  };
  return { f, calls };
}
const item = { url: '/learning/x.html', title: '新收藏', type: 'page', tags: [] };
for (const [label, text] of [['截断的 JSON', '{"version":1,"items":[{"url":"/a"'], ['空文件', ''], ['不是 JSON', 'oops']]) {
  const api = fakeApi(200, text);
  await assert.rejects(fav.commitOp({ type: 'add', item }, TOKEN, api.f, 1), /内容损坏/, `favorites.json ${label} 应报错`);
  assert.equal(api.calls.filter(c => c.method === 'PUT').length, 0, `favorites.json ${label} 不应发 PUT`);
  const api2 = fakeApi(200, text);
  await assert.rejects(gh.commitJson('data/review.json', TOKEN, d => ({ doc: d, message: 'x' }), api2.f, 1), /data\/review\.json 内容损坏/);
  assert.equal(api2.calls.filter(c => c.method === 'PUT').length, 0, `review.json ${label} 不应发 PUT`);
}
{ // 404：文件还不存在，允许初始化
  const api = fakeApi(404);
  const list = await fav.commitOp({ type: 'add', item }, TOKEN, api.f, 1);
  assert.equal(list.length, 1); assert.equal(api.calls.filter(c => c.method === 'PUT').length, 1, '404 时应初始化');
}
{ // 正常文件：照常合并写入，原有条目保留
  const api = fakeApi(200, JSON.stringify({ version: 1, items: [{ url: '/a', title: 'A' }] }));
  const list = await fav.commitOp({ type: 'add', item }, TOKEN, api.f, 1);
  assert.deepEqual(list.map(x => x.url), ['/learning/x.html', '/a']);
}

// ---------- 2. build.mjs 入口校验 ----------
function snapshot(dir) {
  const out = {};
  function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      const { size, mtimeNs } = fs.statSync(p, { bigint: true });
      const sha256 = createHash('sha256').update(fs.readFileSync(p)).digest('hex');
      out[path.relative(dir, p)] = { size, mtimeNs, sha256 };
    }
  }
  walk(dir);
  return out;
}
function sandbox({ withTopics = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-guard-'));
  fs.copyFileSync(path.join(ROOT, 'build.mjs'), path.join(dir, 'build.mjs'));
  fs.cpSync(path.join(ROOT, 'lib'), path.join(dir, 'lib'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'scripts'));
  for (const file of ['lesson-paths.mjs', 'check-lesson-scripts.mjs']) {
    fs.copyFileSync(path.join(ROOT, 'scripts', file), path.join(dir, 'scripts', file));
  }
  fs.cpSync(path.join(ROOT, 'assets'), path.join(dir, 'assets'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'data'), path.join(dir, 'data'), { recursive: true });
  // 只为专题实际引用的公开页建占位文件，保持 pageReady 的判断与主站一致。
  const topicFile = path.join(dir, 'data/topics.json');
  if (!withTopics) fs.writeFileSync(topicFile, '[]');
  const topics = JSON.parse(fs.readFileSync(topicFile, 'utf8'));
  const refs = new Set(topics.flatMap(t => t.stages.flatMap(s => s.readings.map(r => r.item))));
  for (const { id, href } of JSON.parse(fs.readFileSync(path.join(dir, 'data/items.json'), 'utf8')).items) {
    if (!refs.has(id)) continue;
    const file = lessonPath(href);
    assert.ok(file && siteFile(ROOT, file), '专题缺少公开学习页 ' + id);
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), '<h1>测试学习页</h1>');
  }
  return dir;
}
const edit = (dir, f, fn) => { const p = path.join(dir, 'data', f); const j = JSON.parse(fs.readFileSync(p, 'utf8')); fn(j); fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n'); };
function runScript(dir, file = 'build.mjs', ...args) {
  // 部分沙箱不支持 Node 子进程的管道，日志放在快照目录之外。
  const logs = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-logs-'));
  const out = path.join(logs, 'stdout'), err = path.join(logs, 'stderr');
  const fds = [];
  try {
    for (const name of [out, err]) fds.push(fs.openSync(name, 'w'));
    const r = spawnSync(process.execPath, [file, ...args], { cwd: dir, stdio: ['ignore', ...fds] });
    if (r.error) throw r.error;
    assert.equal(r.signal, null, file + ' 被信号终止');
    return { status: r.status, stdout: fs.readFileSync(out, 'utf8'), stderr: fs.readFileSync(err, 'utf8') };
  } finally {
    for (const fd of fds) fs.closeSync(fd);
    fs.rmSync(logs, { recursive: true, force: true });
  }
}
function expectFail(label, mutate, re, { prebuild = false } = {}) {
  const dir = sandbox();
  try {
    if (prebuild) {
      const first = runScript(dir);
      assert.equal(first.status, 0, first.stderr);
      // 让正常构建确实需要改写、补建和删除文件，避免「跳过未变」掩盖晚校验。
      fs.appendFileSync(path.join(dir, 'data/review.json'), '\n');
      fs.appendFileSync(path.join(dir, 'index.html'), '\n');
      fs.unlinkSync(path.join(dir, 'data/atlas.json'));
      fs.unlinkSync(path.join(dir, 'glossary.html'));
      fs.writeFileSync(path.join(dir, 'data/digest/2000-01-01.json'), '{}');
    }
    mutate(dir);
    const before = snapshot(dir);
    const r = runScript(dir);
    assert.notEqual(r.status, 0, `${label}：应当非零退出`);
    assert.match(r.stderr, re, `${label}：错误信息应指出具体条目，实际：${r.stderr}`);
    assert.deepEqual(snapshot(dir), before, `${label}：失败时不应写任何文件`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
expectFail('概念卡引用不存在的条目', d => edit(d, 'concepts.json', j => { j[0].refs[0].item = 'no-such-item'; }),
  /data\/concepts\.json concepts\[0\] \(id=[^)]+\) refs\[0\]：item 引用了不存在的条目 "no-such-item"/);
expectFail('坏 JSON', d => fs.writeFileSync(path.join(d, 'data', 'concepts.json'), '[{"id":'), /数据文件解析失败：data\/concepts\.json/);
expectFail('ID 重复', d => edit(d, 'items.json', j => { j.items[1].id = j.items[0].id; }), /data\/items\.json items\[1\] \(id=[^)]+\)：id 重复/);
expectFail('javascript: 链接', d => edit(d, 'items.json', j => { j.items[0].href = 'javascript:alert(1)'; }), /data\/items\.json items\[0\] \(id=[^)]+\)：href 不是 http\/https/);
expectFail('不存在的日期', d => edit(d, 'review.json', j => { j.queue[0].learned = '2026-02-30'; }), /data\/review\.json queue\[0\] \(item=[^)]+\)：learned 不是合法日期/);
expectFail('新卡与旧卡锚点重复', d => edit(d, 'practice-cards.json', cards => {
  const old = cards.find(c => !c.id);
  cards.push({ ...old, id: 'post-' + old.sources[0].url.split('/').pop() });
}), /卡片锚点重复：post-/);
expectFail('卡片 id 格式错误', d => edit(d, 'practice-cards.json', cards => { cards[0].id = 'bad--id'; }), /id 必须是 kebab-case/);
expectFail('卡片状态错误', d => edit(d, 'practice-cards.json', cards => { cards[0].status = null; }), /status 只能是待试或常用/);
expectFail('卡内来源重复', d => edit(d, 'practice-cards.json', cards => { cards[0].sources.push(cards[0].sources[0]); }), /来源无效或重复/);
expectFail('专题文件名越界', d => edit(d, 'topics.json', j => { j[0].id = '../index'; }),
  /专题 id 不能用作页面文件名/);
expectFail('专题条目不存在', d => edit(d, 'topics.json', j => { j[0].stages[0].readings[0].item = 'no-such-item'; }),
  /data\/topics\.json .*引用了不存在的条目 no-such-item/);
expectFail('专题跨阶段重复', d => edit(d, 'topics.json', j => {
  j[0].stages[1].readings.push(j[0].stages[0].readings[0]);
}), /重复引用/);
expectFail('专题引用缺失页面', d => {
  const first = JSON.parse(fs.readFileSync(path.join(d, 'data/topics.json')))[0].stages[0].readings[0];
  edit(d, 'items.json', j => { j.items.find(i => i.id === first.item).href = 'missing.html'; });
}, /缺少站内公开学习页/, { prebuild: true });
expectFail('雷达方向覆盖首页', d => edit(d, 'radar.json', j => { j.themes[0].key = 'index'; }),
  /方向 key 不能用作页面文件名/);
expectFail('雷达方向总数不符', d => edit(d, 'radar.json', j => { j.themes[0].n++; }),
  /radar theme counts/, { prebuild: true });
// 雷达页在首页、术语表等页面之后才渲染。此时出错也不能写入暂存内容或删除过期汇总。
expectFail('雷达页渲染失败', d => edit(d, 'radar.json', j => { j.batches = null; }),
  /batches/, { prebuild: true });
expectFail('复习排期会丢失完成记录', d => edit(d, 'review.json', j => {
  j.queue[0].joined = '2026-11-01';
  j.queue[0].reviews = [{ day: 2, date: '2026-11-03', done: true }];
}), /review\.json 丢掉了 done：.* 第 2 天/);
{ // 好数据：校验通过。没 joined 的自动复习清成空数组，条目和 learned 都留着，不把第 14 天标成 done
  const dir = sandbox();
  try {
    // 已归档的数据即使损坏也不能干扰日常构建，旧 URL 的静态页保留。
    fs.writeFileSync(path.join(dir, 'data/dsh-plugins.json'), '{');
    const archive = 'dsh-plugins/index.html';
    fs.mkdirSync(path.join(dir, 'dsh-plugins'));
    fs.copyFileSync(path.join(ROOT, archive), path.join(dir, archive));
    // 临时简报让连续构建同时覆盖单日汇总 JSON 和汇总索引。
    fs.mkdirSync(path.join(dir, 'x-brief'));
    fs.writeFileSync(path.join(dir, 'x-brief/2026-11-01.html'), '<h1>测试简报</h1>');
    edit(dir, 'columns.json', cols => { cols.find(c => c.id === 'courses').title = '课程 & 讲义'; });
    let sourceCount, cardCount;
    edit(dir, 'practice-cards.json', cards => {
      sourceCount = new Set(cards.flatMap(c => c.sources.map(s => s.url))).size;
      delete cards[0].status;
      cards.push({ ...cards[0], id: 'same-source', status: '常用' });
      cardCount = cards.length;
    });
    const stale = path.join(dir, 'data/digest/2000-01-01.json');
    fs.writeFileSync(stale, '{}');
    const before = JSON.parse(fs.readFileSync(path.join(dir, 'data/review.json'), 'utf8'));
    const r = runScript(dir);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(!fs.existsSync(stale), '成功构建应删除过期汇总');
    assert.ok(fs.existsSync(path.join(dir, 'data/digest/2026-11-02.json')));
    const atlas = JSON.parse(fs.readFileSync(path.join(dir, 'data/atlas.json'), 'utf8'));
    assert.ok(atlas.some(g => g.items.some(i => i.href === 'digest/2026-11-02.html' && i.meta.includes('1 期'))));
    const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
    const quick = read('practices/quick-reference.html');
    assert.match(quick, /class="qr-card" id="[^"]+" data-status="待试"/);
    assert.match(quick, /id="same-source" data-status="常用"/);
    assert.ok(quick.includes(`${sourceCount} 篇 X 原帖 · ${cardCount} 张实践卡`));
    assert.equal(read(archive), fs.readFileSync(path.join(ROOT, archive), 'utf8'));
    assert.match(read(archive), /已归档.*返回首页.*#catalogue/);
    assert.doesNotMatch(read('index.html') + read('data/atlas.json'), /dsh-plugins\/index\.html/);
    const links = atlas.flatMap(g => g.items);
    assert.ok(fs.existsSync(path.join(ROOT, 'bots-reference/index.html')));
    assert.ok(links.some(i => i.href === 'bots-reference/index.html' && i.meta.includes('快照')));
    const lessons = new Map(JSON.parse(read('data/items.json')).items.map(i => [i.id, i]));
    for (const topic of JSON.parse(read('data/topics.json'))) {
      const href = 'topics/' + topic.id + '.html';
      const html = read(href);
      const ids = topic.stages.flatMap(s => s.readings.map(r => r.item));
      assert.ok(links.some(i => i.href === href && i.meta.includes(ids.length + ' 篇')));
      assert.ok(read('index.html').includes('href="' + href + '" data-filter-item'));
      assert.ok(html.includes('data-k="prog" data-ids="' + ids.join(',') + '"'));
      assert.equal(html.match(/class="tag st /g).length, ids.length);
      assert.deepEqual([...html.matchAll(/<h3><a href="([^"]+)">([^<]+)<\/a><\/h3>/g)].map(m => m.slice(1)),
        ids.map(id => ['../' + esc(lessons.get(id).href), esc(lessons.get(id).title)]));
    }
    // 各层页面共用内容版本，页首脚本必须在 body 前同步执行。
    const version = text => createHash('sha256').update(text).digest('hex').slice(0, 10);
    const css = fs.readFileSync(path.join(dir, 'assets/site.css'), 'utf8');
    const js = fs.readFileSync(path.join(dir, 'assets/vp-head.js'), 'utf8');
    assert.doesNotMatch(js, /每日信号与参考|长期精学|索引与个人/);
    const offline = atlas.map(({ title, items }) => ({
      title, items: items.map(({ name, href }) => ({ name, href, meta: '' })),
    }));
    assert.ok(offline.some(group => group.items.some(i => i.href === 'practices/index.html')));
    const directory = html => JSON.parse(html.match(/id="atlas-fallback">([\s\S]*?)<\/script>/)[1]);
    const primary = html => html.match(/<nav class="primary-nav".*?<\/nav>/)[0];
    const daily = fs.readFileSync(path.join(dir, 'ph-inspo/index.html'), 'utf8');
    assert.deepEqual([...primary(daily).matchAll(/<a [^>]*>([^<]*)<\/a>/g)].map(m => m[1]),
      ['今日', '课程 &amp; 讲义', 'X 好文', '每日汇总', '雷达']);
    assert.match(primary(daily), /href="\.\.\/digest\/2026-11-02.html" class="is-active" aria-current="page"/);
    for (const section of ['X 简报', 'X 海报']) {
      const bot = runScript(dir, 'lib/navigation.mjs', '../', section);
      assert.equal(bot.status, 0, bot.stderr);
      assert.equal(primary(bot.stdout), primary(daily));
      assert.deepEqual(directory(bot.stdout), offline);
      assert.match(bot.stdout, /class="hdr-btn icon-only dm"/);
    }
    for (const file of ['index.html', 'digest/2026-11-02.html', 'courses/cs146s/index.html']) {
      const html = fs.readFileSync(path.join(dir, file), 'utf8');
      const head = html.split('</head>')[0];
      const root = '../'.repeat(file.split('/').length - 1);
      assert.ok(head.includes(`<link rel="stylesheet" href="${root}assets/site.css?v=${version(css)}">`), file);
      assert.ok(head.includes(`<script src="${root}assets/vp-head.js?v=${version(js)}"></script>`), file);
      assert.doesNotMatch(head, /window\.__ATLAS/, file);
      assert.ok(!head.includes(css) && !head.includes(js), file);
      assert.deepEqual(directory(html), offline);
      // 首页脚本在 defer 之前读取进度。每页只能有一份展开逻辑，且必须来自 progress.js。
      assert.equal(html.split(prog.doneExpand.toString()).length, 2, file);
      assert.equal(html.match(/const doneExpand\s*=/g)?.length, 1, file);
      const helper = html.match(/<script>\s*(var __R=[\s\S]*?)<\/script>/)[1];
      const ctx = {
        URL, location: { href: 'https://example.org/learning/' + file },
        localStorage: { getItem: key => key === 'done:/learning/cs146s/unit/' ? '2026-11-01' : null },
      };
      runInNewContext(helper, ctx);
      assert.equal(ctx.doneOf('courses/cs146s/unit/index.html'), '2026-11-01', file);
      assert.equal(ctx.doneOf(root + 'courses/cs146s/unit'), '2026-11-01', file);
      assert.equal(ctx.doneOf('cs146s/L01.html', new Set(['/learning/courses/cs146s/L01.html'])), 1);
    }
    const after = JSON.parse(fs.readFileSync(path.join(dir, 'data/review.json'), 'utf8'));
    assert.ok(after.queue.length >= before.queue.length, '不能删队列条目，否则学完写不上去');
    for (const q of before.queue) {
      const n = after.queue.find((x) => x.item === q.item);
      assert.ok(n, '丢失条目 ' + q.item);
      assert.equal(n.learned ?? undefined, q.learned ?? undefined, '丢掉了 learned ' + q.item);
      if (!q.joined) {
        assert.deepEqual(n.reviews, [], q.item + ' 没加入复习却还留着 reviews');
        assert.equal(Object.prototype.hasOwnProperty.call(n, 'joined'), false);
      }
    }
    const l01 = after.queue.find((q) => q.item === 'cs146s-L01');
    assert.equal(l01.learned, before.queue.find((q) => q.item === 'cs146s-L01').learned);
    assert.equal(l01.reviews.some((row) => row.done), false, '清积压不能把旧复习标成 done');
    const built = snapshot(dir);
    const again = runScript(dir);
    assert.equal(again.status, 0, again.stderr);
    assert.match(again.stdout, /写入 0 个，跳过 [1-9]\d* 个（内容未变）/);
    assert.deepEqual(snapshot(dir), built, '连续构建不应改变文件或 mtime');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
{ // 用户已经加入的复习：构建保留 done，并补齐 1/3/7/14/30，不把没做的标成完成
  const dir = sandbox();
  try {
    edit(dir, 'review.json', (j) => {
      const q = j.queue.find((x) => x.item === 'cs146s-L01');
      q.joined = '2026-11-01';
      q.joinAt = '2026-11-01T00:00:00.000Z';
      q.reviews = [{ day: 14, date: '2026-11-15', done: true, doneOn: '2026-11-15', at: '2026-11-15T00:00:00.000Z' }];
    });
    const r = runScript(dir);
    assert.equal(r.status, 0, r.stderr);
    const after = JSON.parse(fs.readFileSync(path.join(dir, 'data/review.json'), 'utf8'));
    const l01 = after.queue.find((q) => q.item === 'cs146s-L01');
    assert.equal(l01.joined, '2026-11-01');
    assert.equal(l01.learned, JSON.parse(fs.readFileSync(path.join(ROOT, 'data/review.json'), 'utf8')).queue.find((q) => q.item === 'cs146s-L01').learned);
    assert.deepEqual(l01.reviews.map((row) => row.day), [1, 3, 7, 14, 30]);
    const d14 = l01.reviews.find((row) => row.day === 14);
    assert.equal(d14.done, true);
    assert.equal(d14.doneOn, '2026-11-15');
    assert.ok(l01.reviews.filter((row) => row.day !== 14).every((row) => row.done === false));
    const other = after.queue.find((q) => q.item !== 'cs146s-L01' && !q.joined);
    assert.deepEqual(other.reviews, []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
// ---------- 3. 公开学习页同步脚本与空队列 ----------
execFileSync(process.execPath, ['scripts/check-lesson-scripts.mjs'], { cwd: ROOT, stdio: 'inherit' });
{
  const dir = sandbox({ withTopics: false });
  try {
    const run = file => runScript(dir, file);
    const check = () => run('scripts/check-lesson-scripts.mjs');
    const page = path.join(dir, 'lesson.html');
    const ghTag = '<script src="assets/gh.js" defer></script>';
    const progTag = '<script src="assets/progress.js" defer></script>';
    const item = { id: 'test-lesson', column: 'courses', label: '测试', title: '临时学习页', status: '未开始', href: 'lesson.html' };
    const dated = { ...item, group: 'cs146s', id: 'test-dated', href: 'dated.html', start: '2026-12-01' };
    edit(dir, 'items.json', j => j.items.push(item, dated,
      { ...dated, id: 'test-missing', href: 'missing.html' },
      { ...dated, id: 'test-external', href: 'https://example.org/schedule' }));
    fs.writeFileSync(page, ghTag + progTag);
    fs.writeFileSync(path.join(dir, dated.href), ghTag + progTag);
    const build = run('build.mjs');
    assert.equal(build.status, 0, build.stderr);
    const { queue } = JSON.parse(fs.readFileSync(path.join(dir, 'data/review.json'), 'utf8'));
    assert.deepEqual(queue.slice(-2), [{ item: item.id, reviews: [] }, { item: dated.id, start: dated.start, reviews: [] }]);
    assert.ok(!queue.some(q => q.item === 'test-missing'));
    assert.doesNotMatch(fs.readFileSync(path.join(dir, 'review.md'), 'utf8'), /undefined/);

    // 临时站只有这两个本地页。即使填了 start，未开始的学习页也不进「继续学」。
    const html = file => fs.readFileSync(path.join(dir, file), 'utf8');
    assert.ok(html('glossary.html').includes('<b>2</b><span>篇学习页</span>'));
    assert.ok(html('courses/index.html').includes('href="../lesson.html">打开阅读 →</a>'));
    const course = html('courses/cs146s/index.html');
    assert.ok(course.includes('href="../../dated.html">开始学 →</a>'));
    assert.ok(course.includes('href="https://example.org/schedule" target="_blank" rel="noopener">官方资料 →</a>'));
    assert.deepEqual(JSON.parse(html('index.html').match(/const TD=(.*?);const p=/)[1]).cont, []);

    // 目录还没更新时，用户实际学完的记录优先。
    edit(dir, 'review.json', j => { j.queue.find(q => q.item === dated.id).learned = '2026-12-02'; });
    const rebuilt = run('build.mjs');
    assert.equal(rebuilt.status, 0, rebuilt.stderr);
    assert.ok(html('courses/cs146s/index.html').includes('href="../../dated.html">复习 →</a>'));

    // 临时站只保留待测条目，避免依赖真实学习页。
    edit(dir, 'items.json', j => { j.items = [item]; });
    assert.equal(check().status, 0);
    function rejected(pattern) {
      const result = check();
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /lesson\.html/);
      assert.match(result.stderr, pattern);
    }
    fs.writeFileSync(page, ghTag + '<!--' + progTag + '-->');
    rejected(/progress\.js/);
    fs.writeFileSync(page, ghTag.replace('assets/', '../assets/') + progTag);
    rejected(/gh\.js/);
    fs.writeFileSync(page, ghTag + progTag);
    fs.unlinkSync(path.join(dir, 'assets/progress.js'));
    rejected(/缺少站内文件 assets\/progress\.js/);
    fs.unlinkSync(page);
    rejected(/找不到站内学习页/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
// ---------- 4. 雷达公开数据 ----------
{
  const dir = sandbox();
  try {
    const script = 'scripts/sync-radar.mjs';
    fs.copyFileSync(path.join(ROOT, script), path.join(dir, script));
    const src = path.join(dir, 'workspace', 'agent-workbench');
    fs.mkdirSync(path.join(src, 'weekly'), { recursive: true });
    const entry = {
      id: 318, theme_key: 'harness', sources: [], name: 'Weftrix readonly/workspace/full',
      what: '见：/workspace/internal/draft.md。', borrow: '参考：/workspace/docs/a.txt、backend/app/core/rbac.py',
      note: '已在 /workspace/x-brief/saved.md 收录',
    };
    const weekly = '/workspace/x-brief/saved.md 已收录相关长文。\n记录见 `/workspace/internal/draft.md`，实现见 `src/workspace/api.ts`。\n';
    fs.writeFileSync(path.join(src, 'refs.json'), JSON.stringify({ meta: { generated: '2026-12-07', entries: 1 }, entries: [entry] }));
    fs.writeFileSync(path.join(src, 'refs.md'), '');
    fs.writeFileSync(path.join(src, 'weekly/2026-12-07.md'), weekly);
    const result = runScript(dir, script, src);
    assert.equal(result.status, 0, result.stderr);
    const json = fs.readFileSync(path.join(dir, 'data/radar.json'), 'utf8');
    assert.doesNotMatch(json, /\/workspace\//);
    const [e] = JSON.parse(json).entries;
    assert.equal(e.name, 'Weftrix readonly / workspace / full');
    assert.equal(e.note, '已在 X 简报收录');
    assert.equal(e.what, '见：内部文件。');
    assert.equal(e.borrow, '参考：内部文件、backend/app/core/rbac.py');
    assert.equal(fs.readFileSync(path.join(dir, 'data/radar-weekly/2026-12-07.md'), 'utf8'),
      'X 简报已收录相关长文。\n记录见 `内部文件`，实现见 `src/workspace/api.ts`。\n');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
// ---------- 5. 构建内复用，跨构建重读 ----------
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-sections-'));
  try {
    const file = path.join(dir, 'lesson.html');
    const state = () => createLearningState(dir, [], { queue: [] });
    const first = state();
    const a = { href: 'lesson.html#a' }, b = { href: './lesson.html#b' };
    fs.writeFileSync(file, '<section class="sec"><section class="sec extra"><section class="section">');
    assert.equal(first.lessonSecs(a), 2);
    fs.writeFileSync(file, '');
    assert.equal(first.lessonSecs({ threads: [b, a] }), 4, '同一路径只读一次，主线分别计数');
    const second = state();
    assert.equal(second.lessonSecs(a), 0);
    fs.writeFileSync(file, '<section class="sec">');
    assert.equal(second.lessonSecs(b), 0, '0 节也要缓存');
    assert.equal(state().lessonSecs(a), 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
{
  const repo = 'https://github.com/Org/Tool.git?ref=main';
  const items = [
    { id: 'name', name: 'Alpha' }, { id: 'repo', name: 'Other', repo },
    { id: 'both', name: 'ALPHA', repo }, { id: 'suffix', name: 'Alpha (Beta)' },
  ];
  const entries = [
    { id: 9, name: 'Alpha（工具）' }, { id: 5, name: 'Tiny', url: repo },
    { id: 2, name: 'alpha', repo: 'org/tool' },
  ];
  for (const e of entries) e.theme = 'plugin';
  const titles = ['xAlpha', 'Alpha1', ' '.repeat(16) + 'Alpha', ' '.repeat(15) + 'Alpha', 'Alpha', 'alpha'];
  const refs = () => createCrossRefs({ days: [{ date: '2026-12-27', items }] }, { entries }, {
    list: [{ date: '2026-12-28', posters: { items: titles.map((title, i) => ({ title, href: 'poster#' + i })) } }],
  });
  const xr = refs();
  assert.match(xr.ph(items[0])[0], /href="\.\.\/radar\/plugin\.html#r9"/);
  assert.match(xr.radar(entries[0])[0], /href="\.\.\/ph-inspo\/2026-12\.html#name"/);
  const ids = links => links.map(link => link.match(/#([^"]+)"/)[1]);
  assert.deepEqual(ids(xr.ph(items[2])), ['r9', 'r5', 'r2'], '按原序合并仓库和名称，双命中不重复');
  assert.deepEqual(ids(xr.ph(items[3])), ['r9', 'r2']);
  assert.deepEqual(xr.ph({ name: 'Tiny' }), []);
  assert.deepEqual(ids(xr.radar(entries[2])), ['name', 'repo', 'both', '3'], '反向用 PH 全名，海报排最后');
  titles.push('Alpha');
  assert.deepEqual(ids(refs().radar(entries[2])), ['name', 'repo', 'both'], '新构建重新判断 3 张上限');
  const unnamed = { id: 'unnamed', repo };
  const legacy = createCrossRefs({ days: [{ date: '2026-12-27', items: [unnamed] }] }, { entries }, { list: [] });
  assert.deepEqual(ids(legacy.ph(unnamed)), ['r5', 'r2']);
  assert.deepEqual(ids(legacy.radar(entries[2])), ['unnamed']);
  assert.deepEqual(legacy.radar({ name: 'Tiny' }), []);
  assert.throws(() => legacy.radar(entries[0]), TypeError, '需要按名称匹配时仍应报错');
}
// 逐页判断状态，包含折叠榜单。首页和同月页的结果可能不同。
{
  const pages = new Map();
  const view = { stage: (f, html) => pages.set(f, html), page: (f, t, a, body) => body, ic: () => '', about: () => '' };
  const days = ['12-04', '12-03', '12-02', '12-01', '11-30'].map((md, i) => ({
    date: '2026-' + md, items: [{ id: '2026-' + md + '-test', tags: ['工具'], status: i < 3 ? '新发现' : '在跟进' }],
  }));
  const render = () => renderPh(view, { days, statuses: ['新发现', '在跟进', '归档'] }, { ph: () => [] });
  const check = (key, badges) => {
    const html = pages.get('ph-inspo/' + key + '.html');
    assert.match(html, /data-k="tag"/);
    assert.equal(html.match(/id="pi-cnt"/g)?.length, 1);
    assert.equal(html.includes('data-k="st"'), badges > 0);
    assert.equal(html.match(/class="tag st /g)?.length || 0, badges);
    assert.equal(html.match(/data-st="/g)?.length || 0, badges);
    assert.ok(!html.includes('data-v="归档"'));
    assert.equal(html.includes('换个标签或状态'), badges > 0);
  };
  render();
  check('index', 0);
  check('2026-12', 4);
  check('2026-11', 0);
  days[2].items[0].status = '在跟进';
  render();
  check('index', 3);
  assert.match(pages.get('ph-inspo/index.html'), /data-v="在跟进">在跟进<em>1<\/em>/);
}
// ---------- 6. 对实际生成的页面执行旧链接跳转，核对所有条目归属 ----------
{
  const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
  const ph = JSON.parse(read('data/ph-inspo.json'));
  const radar = JSON.parse(read('data/radar.json'));
  const targets = new Map();
  const legacy = new Set();
  function checkSection(dir, expected, local) {
    const index = read(dir + '/index.html');
    assert.ok(Buffer.byteLength(index) < 500_000, dir + ' 首页达到 500 KB');
    const pages = new Set(expected.values());
    for (const key of ['index', ...pages]) {
      const file = dir + '/' + key + '.html';
      const html = read(file);
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
      const unique = new Set(ids);
      assert.equal(ids.length, unique.size, file + ' 存在重复 id');
      targets.set(file, unique);
      if (key === 'index') continue;
      assert.ok(index.includes('href="' + key + '.html"'), file + ' 缺少首页入口');
      assert.ok(html.includes('href="index.html"'), file + ' 缺少返回链接');
      const cards = [...html.matchAll(/<article class="(?:pi-card|radar-entry)" id="([^"]+)"/g)].map(m => m[1]);
      const items = [...expected].filter(([id, page]) => page === key && !(dir === 'radar' && id === 't-' + key));
      assert.deepEqual(cards.sort(), items.map(([id]) => id).sort(), file + ' 条目与数据源不符');
      for (const id of ids) {
        if (expected.has(id)) assert.equal(expected.get(id), key, file + '#' + id + ' 归属错误');
      }
    }
    const onIndex = targets.get(dir + '/index.html');
    const script = index.match(/<script id="archive-redirect">([\s\S]*?)<\/script>/)[1];
    const calls = [];
    let change;
    const location = { hash: '', replace: href => calls.push(href) };
    const moved = [...expected.keys()].find(id => !onIndex.has(id));
    if (moved) location.hash = '#' + encodeURIComponent(moved);
    runInNewContext(script, {
      location, document: { getElementById: id => onIndex.has(id) },
      addEventListener(event, fn) { if (event === 'hashchange') change = fn; },
    });
    if (moved) assert.deepEqual(calls, [expected.get(moved) + '.html' + location.hash], dir + ' 初次加载');
    for (const id of local) assert.ok(onIndex.has(id), dir + ' 缺少 #' + id);
    for (const id of [...expected.keys(), ...local]) {
      const key = expected.get(id);
      if (key) assert.ok(targets.get(dir + '/' + key + '.html').has(id), key + ' 缺少 #' + id);
      calls.length = 0;
      location.hash = '#' + encodeURIComponent(id);
      change();
      assert.deepEqual(calls, onIndex.has(id) ? [] : [key + '.html' + location.hash], dir + location.hash);
      legacy.add(dir + '/index.html#' + id);
    }
  }
  checkSection('ph-inspo', new Map(ph.days.flatMap(d => d.items.map(i => [i.id, d.date.slice(0, 7)]))),
    ['h-picks', ...ph.days[0].items.map(i => i.id)]);
  checkSection('radar', new Map([
    ...radar.entries.map(e => ['r' + e.id, e.theme]), ...radar.themes.map(t => ['t-' + t.key, t.key]),
  ]), ['weekly']);

  // 海报不由 build.mjs 重写。旧链接必须属于上面已逐一验证的锚点。
  const postersDir = path.join(ROOT, 'x-posters');
  const posterDays = fs.existsSync(postersDir) ? fs.readdirSync(postersDir) : [];
  for (const day of posterDays.filter(d => /^\d{4}-\d\d-\d\d$/.test(d))) {
    const file = 'x-posters/' + day + '/index.html';
    for (const [, link] of read(file).matchAll(/href="(?:\.\.\/)*((?:ph-inspo|radar)\/index\.html#[^"]+)"/g)) {
      assert.ok(legacy.has(decodeURIComponent(link)), file + ' 未知旧链接 ' + link);
    }
  }

  // 新生成的另见、首页、汇总链接和周报回链不依赖跳转脚本。
  const pages = dir => fs.readdirSync(path.join(ROOT, dir)).filter(f => f.endsWith('.html')).map(f => dir + '/' + f);
  for (const file of ['index.html', ...targets.keys(), ...pages('digest'), ...pages('radar/weekly')]) {
    for (const [, href] of read(file).matchAll(/\shref="([^"]*#[^"]+)"/g)) {
      const url = new URL(href, 'https://example.org/' + file);
      if (url.origin !== 'https://example.org' || !/^\/(ph-inspo|radar)\/[^/]+\.html$/.test(url.pathname)) continue;
      const ids = targets.get(url.pathname.slice(1));
      assert.ok(ids?.has(decodeURIComponent(url.hash.slice(1))), file + ' 链接失效 ' + href);
    }
  }
}
console.log('ok');
