// node scripts/check-lesson-nav.mjs —— 检查公开学习页内联的导航模板，无需浏览器。
import fs from 'node:fs';
import path from 'node:path';
import { lessonPath, siteFile } from './lesson-paths.mjs';

const root = path.resolve(import.meta.dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const columns = JSON.parse(read('data/columns.json'));
const { items } = JSON.parse(read('data/items.json'));
const pages = new Map();
for (const { href, column } of items) {
  const file = lessonPath(href);
  if (file) pages.set(path.normalize(file), column);
}

// 合集只登记入口，子页（如 AI Coding 深水区的五篇文章）也要检查。
function scan(dir, column) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== '_private') scan(file, column);
    if (!entry.isFile() || !lessonPath(file) || pages.has(file)) continue;
    if (/<html\b[^>]*data-layout="(?:article|pair)"|<button\b[^>]*\btoc-toggle\b/i.test(read(file))) {
      pages.set(file, column);
    }
  }
}
for (const { dir, id } of columns) scan(dir, id);

for (const [file, id] of pages) {
  const report = message => {
    console.error(file + '：' + message);
    process.exitCode = 1;
  };
  const column = columns.find(c => c.id === id);
  const page = siteFile(root, file);
  if (!page || !column || !file.startsWith(column.dir + path.sep)) {
    report('找不到学习页或栏目不匹配');
    continue;
  }
  const html = read(file);
  const header = html.match(/<header class="top">([\s\S]*?)<\/header>/)?.[1] || '';
  if (!/<button\b[^>]*\btoc-toggle\b/.test(header)) report('缺少窄屏目录按钮');
  for (const [cls, label, target] of [
    ['site-back', '王玮的学习库', 'index.html'],
    ['col-back', column.title, path.join(column.dir, 'index.html')],
  ]) {
    const links = [...header.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)]
      .filter(([, attrs]) => attrs.includes('class="' + cls + '"'));
    const href = links[0]?.[1].match(/\bhref="([^"]+)"/)?.[1];
    const expected = path.relative(path.dirname(page), path.join(root, target)).split(path.sep).join('/');
    if (links.length !== 1 || links[0][2].replace(/<[^>]+>/g, '').trim() !== label ||
        href !== expected || !siteFile(root, target)) report('应有唯一返回链接 ' + label + ' → ' + expected);
  }

  // 只检查模板的断点和事件范围，实际层叠与点击另用浏览器验证。
  const css = html.split('</head>', 1)[0].replace(/\s+/g, ' ').replace(/\s*([{}:,;])\s*/g, '$1');
  // 只取不含嵌套媒体查询的规则组，保留后代选择器的空格。
  const media = [...css.matchAll(/@media\s*(not all and )?\(min-width:1180px\)\{((?:[^{}]|\{[^{}]*\})*)\}/g)];
  const rules = narrow => media.filter(m => Boolean(m[1]) === narrow).map(m => m[2]).join('');
  const wide = rules(false), narrow = rules(true);
  if (!wide.includes('.top .toc-toggle{display:none}')) report('宽屏应隐藏目录按钮');
  if (!narrow.includes('.top .site-back,.top .col-back,.top .sep,.top .course{display:none}') ||
      !narrow.includes('.toc-nav-back{display:flex}') || !narrow.includes('html.toc-open .toc{display:block')) {
    report('窄屏应把返回入口移到目录抽屉');
  }
  if (!html.includes("back.className='toc-nav-back'") || !html.includes('toc.appendChild(back)') ||
      !html.includes('site.cloneNode(false)') || !html.includes('column.cloneNode(true)') ||
      !html.includes("links=$$('a',ol)") || !html.includes('ol.onclick=') || html.includes('toc.onclick=')) {
    report('目录应包含返回入口，只有章节列表参与跳转和高亮');
  }
}
if (!process.exitCode) console.log('ok (' + pages.size + ' 个公开学习页导航)');
