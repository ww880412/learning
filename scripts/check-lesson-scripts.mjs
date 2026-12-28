// node scripts/check-lesson-scripts.mjs —— 检查目录内公开学习页的同步脚本。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lessonPath, relativePath, siteFile } from './lesson-paths.mjs';

const base = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const { items } = JSON.parse(fs.readFileSync(path.join(base, 'data/items.json'), 'utf8'));
let checked = 0;
for (const { id, href } of items) {
  const file = lessonPath(href);
  if (!file) continue;
  checked++;
  const report = msg => {
    console.error(id + ' (' + href + ')：' + msg);
    process.exitCode = 1;
  };
  const page = siteFile(base, file);
  if (!page) { report('找不到站内学习页'); continue; }

  // 只取 script 开始标签，跳过注释和内联脚本中的示例字符串。
  const html = fs.readFileSync(page, 'utf8');
  const scripts = [];
  for (const [, attrs] of html.matchAll(/<!--[\s\S]*?-->|<script\b([^>]*)>[\s\S]*?<\/script\s*>/gi)) {
    const match = attrs?.match(/\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (!match) continue;
    const src = relativePath(match[1] ?? match[2] ?? match[3]);
    if (src) scripts.push({ attrs, target: path.resolve(path.dirname(page), src) });
  }
  let previous = -1;
  for (const name of ['gh.js', 'progress.js']) {
    const asset = siteFile(base, path.join('assets', name));
    if (!asset) { report('缺少站内文件 assets/' + name); continue; }
    const index = scripts.findIndex(s => s.target === asset);
    if (index < 0) { report('缺少脚本或相对路径错误：assets/' + name); continue; }
    if (!/\sdefer(?:\s|=|$)/i.test(scripts[index].attrs)) report(name + ' 缺少 defer');
    if (index < previous) report('gh.js 应在 progress.js 之前加载');
    previous = index;
  }
}
if (!process.exitCode) console.log('ok (' + checked + ' 个本地学习页)');
