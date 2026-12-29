// node scripts/test-publish.mjs —— 「构建失败就停发」的反向测试，全部通过打印 ok。不联网，不碰真仓库：
// 在临时目录建一个假的 origin（bare 仓库）和工作区，故意弄坏数据，确认非零退出、报出原因、origin/main 没变、工作区保留生成页。
// 1. scripts/rebuild-home.sh：build.mjs 失败、缺 build.mjs 时非零退出（以前只告警、退出 0）。
// 2. 仓库外的两个发布脚本（box 上存在时才测）：X 简报 /workspace/x-brief/site/publish.sh、X 海报 publish_gallery.py。
//    坏数据 → 不推送，保留本地成果。简报另测修好数据后能正常推送。
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { lessonPath, siteFile } from './lesson-paths.mjs';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
// 和 test-guards 一样用临时文件收集输出，避免沙箱里的子进程管道丢失构建报错。
function run(cmd, args, opts = {}) {
  const out = path.join(tmp, 'stdout'), err = path.join(tmp, 'stderr');
  const fds = [];
  try {
    for (const file of [out, err]) fds.push(fs.openSync(file, 'w'));
    const r = spawnSync(cmd, args, { ...opts, stdio: ['ignore', ...fds] });
    if (r.error) throw r.error;
    assert.equal(r.signal, null, cmd + ' 被信号终止');
    return { status: r.status, stdout: fs.readFileSync(out, 'utf8'), stderr: fs.readFileSync(err, 'utf8') };
  } finally {
    for (const fd of fds) fs.closeSync(fd);
  }
}
const git = (cwd, ...a) => { const r = run('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...a], { cwd }); if (r.status) throw new Error('git ' + a.join(' ') + '\n' + r.stderr); return r.stdout.trim(); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-publish-'));
function seed(dir) {
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'build.mjs'), path.join(dir, 'build.mjs'));
  for (const d of ['assets', 'data', 'scripts', 'lib']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
}
const breakData = dir => fs.writeFileSync(path.join(dir, 'data', 'concepts.json'), '[{"id":');
try {
  // ---------- 1. rebuild-home.sh ----------
  {
    const dir = path.join(tmp, 'rh'); seed(dir); breakData(dir);
    const r = run('bash', [path.join(dir, 'scripts/rebuild-home.sh')], { env: { ...process.env, LEARNING_ROOT: dir } });
    assert.notEqual(r.status, 0, 'build.mjs 失败时 rebuild-home.sh 应非零退出');
    assert.match(r.stderr, /数据文件解析失败：data\/concepts\.json/, '应转出 build.mjs 的原因');
    assert.match(r.stderr, /停止发布/);
    fs.rmSync(path.join(dir, 'build.mjs'));
    const r2 = run('bash', [path.join(dir, 'scripts/rebuild-home.sh')], { env: { ...process.env, LEARNING_ROOT: dir } });
    assert.notEqual(r2.status, 0, '缺 build.mjs 时应非零退出'); assert.match(r2.stderr, /没有 build\.mjs/);
    const ok = path.join(tmp, 'rh-ok'); seed(ok);
    // 这个最小站点不复制学习页，不能引用真实专题的学习页。
    fs.writeFileSync(path.join(ok, 'data/topics.json'), '[]');
    const r3 = run('bash', [path.join(ok, 'scripts/rebuild-home.sh')], { env: { ...process.env, LEARNING_ROOT: ok } });
    assert.equal(r3.status, 0, r3.stderr); assert.match(r3.stdout, /rebuilt learning homepage/);
  }
  // ---------- 2. 仓库外的发布脚本 ----------
  function fakeRemote(name) {
    const origin = path.join(tmp, name + '.git'), work = path.join(tmp, name);
    git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
    seed(work); git(work, 'init', '-q', '-b', 'main'); git(work, 'remote', 'add', 'origin', origin);
    // 重试前会按发布路径 stash，模拟站点已有的首页和汇总页。
    fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(work, 'index.html'));
    fs.cpSync(path.join(ROOT, 'digest'), path.join(work, 'digest'), { recursive: true });
    // 静态参考页无法从 data/ 重建，保留它们以验证旧地址和全站目录。
    for (const dir of ['dsh-plugins', 'bots-reference']) {
      fs.mkdirSync(path.join(work, dir));
      fs.copyFileSync(path.join(ROOT, dir, 'index.html'), path.join(work, dir, 'index.html'));
    }
    // 发布入口会校验所有本地公开学习页。只复制清单里的页面，不复制海报等大文件。
    const { items } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/items.json'), 'utf8'));
    for (const { href } of items) {
      const file = lessonPath(href);
      if (!file) continue;
      const src = siteFile(ROOT, file);
      assert.ok(src, '缺少本地学习页 ' + file);
      fs.mkdirSync(path.dirname(path.join(work, file)), { recursive: true });
      fs.copyFileSync(src, path.join(work, file));
    }
    git(work, 'add', '-A'); git(work, 'commit', '-qm', 'seed'); git(work, 'push', '-q', 'origin', 'main');
    return { origin, work, head: () => git(origin, 'rev-parse', 'main') };
  }
  // 往 origin 推一笔「别人」的提交：坏数据或修好数据
  function pushFromOther(o, label, mutate) {
    const other = path.join(tmp, path.basename(o.work) + '-other-' + label);
    git(tmp, 'clone', '-q', o.origin, other); mutate(other); git(other, 'add', '-A'); git(other, 'commit', '-qm', label); git(other, 'push', '-q', 'origin', 'main');
  }
  const publishEnv = work => ({
    ...process.env, XB_REPO: work, LEARNING_ROOT: work,
    X_POSTERS_PNG_ARCHIVE: path.join(tmp, 'png-archive'),
    LEARNING_PUBLISH_LOCK: path.join(tmp, 'publish.lock'), PYTHONDONTWRITEBYTECODE: '1',
  });
  function checkRetained(work, section) {
    const file = path.join(work, section, 'index.html');
    assert.match(fs.readFileSync(file, 'utf8'), /<html\b/i, section + '：构建失败后应保留生成的栏目首页');
  }
  const XB = '/workspace/x-brief/site/publish.sh';
  if (fs.existsSync(XB)) {
    const o = fakeRemote('xb');
    git(o.work, 'checkout', '-q', '--detach');
    pushFromOther(o, 'break', breakData);
    const before = o.head();
    const r = run('bash', [XB], { env: publishEnv(o.work) });
    assert.notEqual(r.status, 0, 'X 简报：构建失败应非零退出\n' + r.stdout + r.stderr);
    assert.match(r.stderr, /停止发布/); assert.match(r.stdout + r.stderr, /data\/concepts\.json/, '应报出坏的是哪个文件');
    assert.equal(o.head(), before, 'X 简报：构建失败时 origin/main 不应有新提交');
    checkRetained(o.work, 'x-brief');
    pushFromOther(o, 'fix', d => fs.copyFileSync(path.join(ROOT, 'data/concepts.json'), path.join(d, 'data/concepts.json')));
    const fixed = o.head();
    const r2 = run('bash', [XB], { env: publishEnv(o.work) });
    assert.equal(r2.status, 0, 'X 简报：数据修好后应能发布\n' + r2.stdout + r2.stderr);
    assert.notEqual(o.head(), fixed, 'X 简报：应推上一笔提交');
    assert.match(git(o.origin, 'log', '-1', '--format=%s', 'main'), /^x-brief: update /);
    console.log('X 简报 publish.sh：坏数据停发并保留生成页、修好后发布 ok');
  } else console.log('跳过 X 简报 publish.sh（box 上没有）');
  const XP = '/workspace/daily-x-tech-posters/scripts/publish_gallery.py';
  if (fs.existsSync(XP)) {
    const o = fakeRemote('xp');
    pushFromOther(o, 'break', breakData);
    git(o.work, 'fetch', '-q', 'origin');
    const before = o.head();
    const r = run('python3', [XP], { env: publishEnv(o.work) });
    assert.notEqual(r.status, 0, 'X 海报：构建失败应非零退出\n' + r.stdout + r.stderr);
    assert.match(r.stderr, /停止发布/); assert.match(r.stdout + r.stderr, /data\/concepts\.json/, '应报出坏的是哪个文件');
    assert.equal(o.head(), before, 'X 海报：构建失败时 origin/main 不应有新提交');
    checkRetained(o.work, 'x-posters');
    const gallery = path.join(o.work, 'x-posters');
    for (const file of fs.readdirSync(gallery, { recursive: true })) {
      assert.doesNotMatch(file, /\.png$/i, '公开海报目录不应出现 PNG');
      if (!file.endsWith('.html')) continue;
      const page = path.join(gallery, file);
      const html = fs.readFileSync(page, 'utf8');
      assert.doesNotMatch(html, /(?:href|src)="[^"]*\.png(?:[?#]|")/i, file);
      for (const [, url] of html.matchAll(/(?:href|src)="((?:[\d-]+\/)?img\/[^"]+\.webp)"/g)) {
        assert.ok(fs.existsSync(path.join(path.dirname(page), url)), file + ' 缺少 ' + url);
      }
    }
    console.log('X 海报 publish_gallery.py：坏数据停发并保留生成页 ok');
  } else console.log('跳过 X 海报 publish_gallery.py（box 上没有）');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log('ok');
