// node scripts/check-public-boundary.mjs [--since YYYY-MM-DD] [--strict] [--json]
// 只读本地页面和 PH 源数据。按出现次数报告线索，同一文案在不同文件中分别计数。
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { values: { since, strict, json } } = parseArgs({
  options: { since: { type: 'string' }, strict: { type: 'boolean' }, json: { type: 'boolean' } },
});
function validDay(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s;
}
if (since !== undefined && !validDay(since)) {
  console.error('--since 需要有效的北京日期 YYYY-MM-DD');
  process.exit(2);
}
// 简报文件名（美东）和 PH 榜单日（太平洋）均按北京发布日前一天筛选。
const previous = since && new Date(Date.parse(since) - 86400000).toISOString().slice(0, 10);
const root = path.resolve(import.meta.dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const anyOf = (...patterns) => new RegExp(patterns.map(p => p.source).join('|'), 'giu');
const rules = {
  '站长姓名': /王玮(?!的学习库|的\s*X\s*简报)/gu,
  '来源标注/账号提及': /@ww880412(?![a-z0-9_])/giu,
  '个人项目名': /\bclaude-brain\b/giu,
  // 不泛匹配「你的」「你用」，尤其是产品说明里的「你的真实账号」「你的 Mac」。
  '第二人称判断': anyOf(
    /对你(?:做|的|设计|带研发)|你正在[用做跑]|你(?:本来就)?在用|你日常|你平时|适合你|给你自己/,
    /你有[^，。；！？,;!?\n]{0,48}?账号/,
    /你的?(?:个人学习站|(?:企业级\s*coding\s*agent\s*)?(?:原生)?工作台|团队助手|红线)/,
    /你当前的多助手分工|你的\s*PR\s*审查工作流|与你「[^」\n]{1,40}」的[^，。\n]{0,10}习惯/,
    /等你定(?=[，。、）)！\n]|$)|看你需要/,
  ),
  '本人设备': anyOf(
    /你用(?:的是)?\s*(?:Android|iPhone|iPad|macOS|Mac|Windows|Linux)(?:\s*手机)?(?:装不了)?/,
    /你装不了|你的?(?:手机|电脑|\s*(?:Android|iPhone|iPad|Mac))[^，。；\n]{0,12}装不了/,
  ),
};

function body(html) {
  return html.replace(/<!--[\s\S]*?-->|<(script|style|head|title|footer)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
}
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', commat: '@' };
function visible(html) {
  // 保留内联强调两侧的连续文字，块之间换行，避免跨段拼出「你有…账号」。
  return html.replace(/<\/?(?:div|section|p|h[1-6]|li|article|br|dd|dt|tr|td|summary)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|apos|nbsp|commat|#\d+|#x[\da-f]+);/gi, (all, key) => {
      if (!key.startsWith('#')) return entities[key.toLowerCase()];
      const n = Number(key.slice(1).replace(/^x/i, '0x'));
      return n <= 0x10ffff ? String.fromCodePoint(n) : all;
    })
    .replace(/[^\S\n]+/g, ' ').replace(/(?: ?\n)+ */g, '\n').trim();
}

const hits = [];
const counts = Object.fromEntries(Object.keys(rules).map(k => [k, 0]));
const scanned = [];
function check(file, text, info = {}) {
  scanned.push({ file, ...info });
  const found = [];
  for (const [category, pattern] of Object.entries(rules)) {
    // 雷达保留 @ww880412 来源标注，同段的姓名、个人判断等仍须检查。
    if (file.startsWith('radar/') && category === '来源标注/账号提及') continue;
    for (const { 0: term, index } of text.matchAll(pattern)) {
      const context = text.slice(Math.max(0, index - 36), index + term.length + 48).replace(/\n/g, ' ');
      found.push({ file, ...info, category, term, index, context });
      counts[category]++;
    }
  }
  hits.push(...found.sort((a, b) => a.index - b.index));
}

// 无分期的栏目首页按当前快照检查。雷达周报文件名已是北京日期。
function pages(dir, from) {
  for (const name of fs.readdirSync(path.join(root, dir)).sort()) {
    if (!name.endsWith('.html')) continue;
    const date = name.slice(0, -5);
    if (from && validDay(date) && date < from) continue;
    const file = dir + '/' + name;
    check(file, visible(body(read(file))));
  }
}
function phDays(file) {
  const html = body(read(file));
  const days = [...html.matchAll(/<section\b(?=[^>]*\bclass=["']pi-day["'])[^>]*\bdata-day=["']([^"']+)["'][^>]*>/gi)];
  if (!days.length && html.includes('pi-day')) throw new Error('无法识别 PH 榜单日，请核对页面结构');
  // 最新一天可能没有 picks。取推荐卡的目标 id，不能把页头算在第一天里。
  const header = html.slice(0, days[0]?.index);
  const date = header.match(/href=["'](?:\d{4}-\d{2}\.html)?#(\d{4}-\d{2}-\d{2})-/)?.[1];
  if (!previous || !date || date >= previous) check(file, visible(header), { section: date ? '页头 picks' : '页头', date });
  for (const [i, day] of days.entries()) {
    const date = day[1];
    if (!validDay(date)) throw new Error('PH 榜单日无效 ' + date);
    if (previous && date < previous) continue;
    check(file, visible(html.slice(day.index, days[i + 1]?.index)), { date });
  }
}

// 页头只展示一期 picks。逐日检查源文案，保留纯文本中的尖括号，排除链接和标识符。
function phSource(file) {
  for (const { date, note, picks = [], items } of JSON.parse(read(file)).days) {
    if (!validDay(date)) throw new Error('PH 榜单日无效 ' + date);
    if (previous && date < previous) continue;
    if (note) check(file, note, { date, section: 'note' });
    for (const { id, why, limit } of picks) {
      check(file, [why, limit].join('\n'), { date, section: 'picks', id });
    }
    for (const item of items) {
      const fields = [item.name, item.tagline, item.what, item.problem, item.highlight, item.inspo,
        ...(item.tags || []), ...(item.followups || []).map(x => x.text)];
      check(file, fields.join('\n'), { date, section: 'items', id: item.id });
    }
  }
}

pages('x-brief', previous);
pages('x-brief/weekly', previous);
for (const file of fs.readdirSync(path.join(root, 'ph-inspo')).sort()) {
  if (previous && file.slice(0, 7) < previous.slice(0, 7)) continue;
  if (/^(index|\d{4}-\d{2})\.html$/.test(file)) phDays('ph-inspo/' + file);
}
phSource('data/ph-inspo.json');
pages('radar');
pages('radar/weekly', since);

if (json) {
  console.log(JSON.stringify({ since: since ?? null, scanned, hits, counts, total: hits.length }, null, 2));
} else {
  if (since) console.log('北京自 ' + since + ' 起，简报文件名和 PH 榜单日自 ' + previous + ' 起，栏目首页按当前快照检查。');
  for (const { file, section, date, category, term, context } of hits) {
    console.log([file, section, date, category, term, context].filter(Boolean).join('\t'));
  }
  console.log('\n分类计数（按出现次数）');
  for (const [category, count] of Object.entries(counts)) console.log(category + '：' + count);
  console.log('合计：' + hits.length);
}
if (strict && hits.length) process.exitCode = 1;
