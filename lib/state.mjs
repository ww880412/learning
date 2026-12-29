import fs from 'node:fs';
import path from 'node:path';
import PROG from '../assets/progress.js';
import { lessonPath, siteFile } from '../scripts/lesson-paths.mjs';
import { isoAt } from './validate.mjs';

export const INTERVALS = [1, 3, 7, 14, 30];
export const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

// ---- 学习进度（规则见 README.md）----
// status 只区分是否开始学。点过「学完了」优先于目录中的初始状态（review.json 里有 learned，
// 或这台浏览器有 done:<路径>，页面脚本会补上）；已掌握：已学完，且用户加入复习后第 14 天复习已完成（day 14 done=true），没有重置（item.reset 为空/0）。
// 小测（quiz）和复述（retell）只是学习记录，不再决定状态（2026-10-26 王玮定：「已学完」按「学完了」按钮算）。
const STATES = ['未开始', '进行中', '已学完', '已掌握'];

// ---- 复习队列：学完不排复习。只有用户点过「加入复习」（joined）才保留 reviews ----
// 没有 joined 的 reviews 是旧的自动排期，构建时清掉。learned 一律保留。
export function createLearningState(ROOT, items, previous) {
  // 保留输入队列供写入前校验。排期只替换整列 reviews，不修改旧的复习记录。
  const review = { ...previous, queue: previous.queue.map(q => ({ ...q })) };
  const reviewByItem = new Map();
  for (const q of review.queue) {
    reviewByItem.set(q.item, q);
    if (!PROG.isDate(q.joined)) {
      q.reviews = [];
      if (Object.prototype.hasOwnProperty.call(q, 'joined')) delete q.joined;
    } else {
      const prev = Array.isArray(q.reviews) ? q.reviews : [];
      q.reviews = INTERVALS.map(n => {
        const old = prev.find(r => +r.day === n);
        const date = addDays(q.joined, n);
        if (!old) return { day: n, date, done: false, ...(isoAt(q.joinAt) ? { at: q.joinAt } : {}) };
        const r = { day: n, date, done: !!old.done };
        if (old.done && PROG.isDate(old.doneOn)) r.doneOn = old.doneOn;
        if (isoAt(old.at)) r.at = old.at; else if (isoAt(q.joinAt)) r.at = q.joinAt;
        return r;
      });
    }
  }
  // pageReady 只在构建时派生。已有复习记录的条目也要检查文件，目录、入口和补队列共用这个结果。
  for (const it of items) {
    const file = lessonPath(it.href);
    it.pageReady = !!(file && siteFile(ROOT, file));
    if (!it.pageReady || reviewByItem.has(it.id)) continue;
    const q = { item: it.id, ...(it.start ? { start: it.start } : {}), reviews: [] };
    review.queue.push(q);
    reviewByItem.set(it.id, q);
  }

  function stateOf(it) {
    const q = reviewByItem.get(it.id);
    if (!q?.learned) return it.status === '未开始' ? '未开始' : '进行中';
    if (q.reviews.some(r => r.day === 14 && r.done) && !it.reset) return '已掌握';
    return '已学完';
  }

  const pages = items.filter(it => it.pageReady);
  const startedPage = it => it.pageReady && stateOf(it) !== '未开始';
  const countBy = arr => Object.fromEntries(STATES.map(k => [k, arr.filter(i => stateOf(i) === k).length]));
  // 学习页有几节：数页面里的 <section class="sec">（新模板每节一个）；分主线的长文把各条主线的节数加起来。读不到就不显示。
  // 同一文件的不同锚点共用计数。不保留整篇 HTML，空页和读不到的文件也只查一次。
  const sectionsByFile = new Map();
  function secCount(href) {
    const file = path.join(ROOT, String(href).split('#', 1)[0]);
    if (!sectionsByFile.has(file)) {
      let count = 0;
      try {
        const html = fs.readFileSync(file, 'utf8');
        count = (html.match(/<section class="sec[ "]/g) || []).length;
      } catch { /* 读不到时按 0 节处理 */ }
      sectionsByFile.set(file, count);
    }
    return sectionsByFile.get(file);
  }
  const lessonSecs = it => it.threads?.length ? it.threads.reduce((n, t) => n + secCount(t.href), 0) : secCount(it.href);
  return { review, pages, stateOf, startedPage, countBy, lessonSecs };
}

// ---- review.md（人读版） ----
export function renderReview({ review, itemById }) {
  let md = `# 间隔复习队列\n\n> 由 build.mjs 从 data/review.json 生成，不要手改本文件。\n> 跨设备以本文件为准。\`learned\` 是「学完了」的北京日期，点学完不会自动排复习。只有 \`joined\`（用户点「加入复习」的北京日期）存在时才有 \`reviews\`。间隔 ${review.intervals.join('、')} 天，从 \`joined\` 当天算起，不从学完日算。取消复习会去掉 \`joined\` 和 \`reviews\`，留下 \`joinAt\`，\`learned\` 保留。\n> 浏览器：\`done:<路径>\` 只记学完；\`rev-join:<条目 id>\` 是待上传的加入或取消（\`{joined, at}\`）；\`rev-op:<条目 id>\` / \`rev-done:<条目 id>\` 只作用在已经加入的条目上。没加入的旧操作不会把复习写回来。有令牌时这些操作写入 \`data/review.json\`。勾完的那一行当天还留在「今日」里，算进「已看」，第二天消失。地址加 \`?today=YYYY-MM-DD\` 可以自查。\n> 内容 bot 加新篇时写 \`{item, start, reviews: []}\`，没有开始日期就省略 \`start\`。不要写 \`joined\`，不要预填 \`reviews\`。构建会把没有 \`joined\` 的 \`reviews\` 清掉。\n\n| 内容 | 学完 | 加入复习 | 开始 | ${review.intervals.map(n => `第 ${n} 天`).join(' | ')} |\n|---|---|---|---|${review.intervals.map(() => '---').join('|')}|\n`;
  for (const q of review.queue) { const it = itemById[q.item]; const cells = review.intervals.map(n => { const r = (q.reviews || []).find(x => x.day === n); return r ? `${r.date}${r.done ? ' ✅' : ''}` : '—'; }); md += `| ${it ? `${it.label} ${it.title}` : q.item} | ${q.learned || '—'} | ${q.joined || '—'} | ${q.start || '—'} | ${cells.join(' | ')} |\n`; }
  return md;
}
