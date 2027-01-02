import { cardAnchor } from './practice-card.mjs';
import PROG from '../assets/progress.js';

// picks（先看 3 个）由 PH灵感箱 写进数据；有就严格校验，不合规直接停
const PICKS_FROM = '2026-10-28'; // 这天起每天都要写 picks（先看 3 个）；缺了构建照常，但大声告警
export function validatePicks(PHI) {
  for (const d of PHI.days || []) {
    if (!d.picks) {
      if (d.date >= PICKS_FROM) console.warn(`\n⚠️  warn: ph-inspo ${d.date} 没写 picks（先看 3 个），页面顶部不会显示这一天的推荐。按 /workspace/ph-inspo/RUNBOOK.md 补上 picks 再发布。\n`);
      continue;
    }
    const ids = new Set(d.items.map(i => i.id)), P = d.picks;
    if (P.length !== 3) throw new Error(`ph-inspo ${d.date}: picks 要正好 3 个，现在 ${P.length} 个`);
    if (new Set(P.map(x => x.id)).size !== 3) throw new Error(`ph-inspo ${d.date}: picks 有重复`);
    for (const x of P) {
      if (!ids.has(x.id)) throw new Error(`ph-inspo ${d.date}: picks 里的 ${x.id} 不在当天 items 里`);
      if (!x.why || !x.limit) throw new Error(`ph-inspo ${d.date}: picks ${x.id} 缺 why 或 limit`);
    }
    if (P.some((x, k) => d.items[k].id !== x.id)) throw new Error(`ph-inspo ${d.date}: items 的前 3 个要和 picks 顺序一致`);
  }
}

export const isoAt = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v)
  && !Number.isNaN(Date.parse(v));

// ---- 入口校验：写任何文件之前，检查 ID 唯一、引用存在、日期是真实的 YYYY-MM-DD。出错就逐条报出文件、条目、字段，非零退出 ----
export function validateInputs({ topics, columns, groups, items, concepts, inbox, practices, practiceCards, review, PHI, RADAR }) {
  const errs = [];
  const bad = (file, where, msg) => errs.push(`${file} ${where}：${msg}`);
  function checkErrors() {
    if (!errs.length) return;
    console.error('数据校验失败（没有写任何文件）：\n- ' + errs.join('\n- '));
    process.exit(1);
  }

  const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
    && !Number.isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
  const dayField = (file, where, k, v, optional = true) => {
    if (v == null || v === '') {
      if (!optional) bad(file, where, `缺少日期 ${k}`);
      return;
    }
    if (!isDay(v)) bad(file, where, `${k} 不是合法日期：${JSON.stringify(v)}`);
  };
  const uniq = (file, arr, label, key = 'id') => {
    const seen = new Set();
    (Array.isArray(arr) ? arr : []).forEach((x, i) => {
      const id = x?.[key];
      if (id == null || id === '') bad(file, `${label}[${i}]`, `缺少 ${key}`);
      else if (seen.has(id)) bad(file, `${label}[${i}] (${key}=${id})`, `${key} 重复`);
      else seen.add(id);
    });
    return seen;
  };
  // 链接字段只允许 http/https 或站内相对路径，挡住 javascript:、data: 这类会在页面里执行的地址
  const linkOk = v => v == null || v === ''
    || (typeof v === 'string' && !/[\u0000-\u001f]/.test(v)
      && (/^https?:\/\//i.test(v) || !/^\s*[a-z][a-z0-9+.-]*:/i.test(v.replace(/[\s\u0000-\u001f]/g, ''))));
  const linkField = (file, where, k, v) => {
    if (!linkOk(v)) bad(file, where, `${k} 不是 http/https 或站内相对链接：${JSON.stringify(String(v).slice(0, 80))}`);
  };

  if (!Array.isArray(topics)) bad('data/topics.json', '', '应为数组');
  if (!Array.isArray(columns)) bad('data/columns.json', '', '应为数组');
  if (!Array.isArray(items)) bad('data/items.json', 'items', '应为数组');
  if (!Array.isArray(groups)) bad('data/items.json', 'groups', '应为数组');
  if (!Array.isArray(concepts)) bad('data/concepts.json', '', '应为数组');
  if (!Array.isArray(inbox)) bad('data/inbox.json', '', '应为数组');
  if (!review || !Array.isArray(review.queue)) bad('data/review.json', 'queue', '应为数组');
  checkErrors();

  const colIds = uniq('data/columns.json', columns, 'columns');
  const grpIds = uniq('data/items.json', groups, 'groups');
  const itIds = uniq('data/items.json', items, 'items');
  uniq('data/concepts.json', concepts, 'concepts');

  const topicFile = 'data/topics.json';
  uniq(topicFile, topics, 'topics');
  const hasText = value => typeof value === 'string' && value.trim();
  for (const topic of topics) {
    const fail = msg => bad(topicFile, topic.id, msg);
    if (!hasText(topic.id) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(topic.id) || topic.id === 'index') fail('专题 id 不能用作页面文件名');
    if (!hasText(topic.title) || !hasText(topic.intro)) fail('缺少标题或导读');
    if (!Array.isArray(topic.stages) || !topic.stages.length) { fail('缺少阅读阶段'); continue; }
    const seen = new Set();
    for (const stage of topic.stages) {
      if (!hasText(stage.title) || !hasText(stage.intro)) fail('阶段缺少标题或导读');
      if (!Array.isArray(stage.readings) || !stage.readings.length) { fail('阶段缺少学习页'); continue; }
      for (const { item, point } of stage.readings) {
        if (!itIds.has(item)) fail('引用了不存在的条目 ' + item);
        if (seen.has(item)) fail('重复引用 ' + item);
        if (!hasText(point)) fail('缺少看点 ' + item);
        seen.add(item);
      }
    }
  }

  const prFile = 'data/practices.json';
  const trackIds = uniq(prFile, practices.tracks, 'tracks');
  const groupIds = uniq(prFile, practices.groups, 'groups');
  for (const g of practices.groups) {
    if (!trackIds.has(g.track) || !/^[AB]\d+$/.test(g.id) || g.track !== g.id[0]) bad(prFile, g.id, '轨道和分组不符');
  }
  uniq(prFile, practices.entries, 'entries');
  for (const e of practices.entries) {
    if (e.publication !== 'published') continue;
    if (!groupIds.has(e.primary) || (e.secondary && !groupIds.has(e.secondary))) bad(prFile, e.id, '分组不存在');
    if (e.kind === 'reference' && !e.refs.some(r => r.type === 'learning' && r.role === 'basis'))
      bad(prFile, e.id, '缺少学习页正本');
    if (e.kind === 'practice' && (!/^[a-z0-9-]+$/.test(e.id) || ['index', 'quick-reference'].includes(e.id) || e.page !== `practices/${e.id}.html`))
      bad(prFile, e.id, '实践页路径与 id 不符');
    for (const r of e.refs) {
      linkField(prFile, e.id, 'href', r.href);
      if (r.type === 'learning' && !items.some(p => p.id === r.item && p.href === r.href))
        bad(prFile, e.id, `学习页正本与 items.json 不符：${r.item}`);
    }
  }
  const anchors = new Set(['atlas-fallback', 'filters', 'query', 'group', 'tag', 'status', 'count', 'clear', 'empty']);
  for (const c of practiceCards) {
    const fail = msg => bad('data/practice-cards.json', c.title, msg);
    const allowed = c.primary.startsWith('A') ? ['source_claim', 'others_tested'] : ['external_unverified'];
    if (!groupIds.has(c.primary) || !allowed.includes(c.evidence)) fail('分组或证据不符');
    if (!c.title || !c.summary || !c.when || !c.tags?.length || !c.sources?.length) fail('卡片缺少内容');
    if ([...(c.prompt || '')].length > 60) fail('提示词超过 60 字');
    if (c.status !== undefined && !['待试', '常用'].includes(c.status)) fail('status 只能是待试或常用');
    if (c.id !== undefined && (typeof c.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.id))) {
      fail('id 必须是 kebab-case');
    } else if (c.id || typeof c.sources?.[0]?.url === 'string') {
      const anchor = cardAnchor(c);
      if (anchors.has(anchor)) fail('卡片锚点重复：' + anchor);
      anchors.add(anchor);
    }
    const srcIds = new Set();
    for (const s of c.sources || []) {
      const match = /^https:\/\/x\.com\/(\w+)\/status\/(\d+)$/.exec(s.url);
      if (!match || match[1] !== s.handle || !s.author || srcIds.has(match[2])) fail('来源无效或重复');
      else srcIds.add(match[2]);
    }
  }
  for (const id of groupIds) {
    if (!practiceCards.some(c => c.primary === id)) bad('data/practice-cards.json', id, '分组没有实践卡');
  }

  groups.forEach((g, i) => {
    const w = `groups[${i}] (id=${g.id})`;
    if (!colIds.has(g.column)) bad('data/items.json', w, `column 引用了不存在的栏目 ${JSON.stringify(g.column)}`);
    linkField('data/items.json', w, 'source', g.source);
  });
  items.forEach((it, i) => {
    const w = `items[${i}] (id=${it.id})`;
    if (!colIds.has(it.column)) bad('data/items.json', w, `column 引用了不存在的栏目 ${JSON.stringify(it.column)}`);
    if (it.group != null && it.group !== '' && !grpIds.has(it.group)) bad('data/items.json', w, `group 引用了不存在的主题 ${JSON.stringify(it.group)}`);
    dayField('data/items.json', w, 'start', it.start);
    linkField('data/items.json', w, 'href', it.href);
    (it.threads || []).forEach((t, k) => linkField('data/items.json', `${w} threads[${k}]`, 'href', t.href));
  });
  concepts.forEach((c, i) => {
    const w = `concepts[${i}] (id=${c.id})`;
    if (!Array.isArray(c.refs)) { bad('data/concepts.json', w, 'refs 应为数组'); return; }
    c.refs.forEach((r, k) => {
      const it = items.find(x => x.id === r?.item);
      if (!it) { bad('data/concepts.json', `${w} refs[${k}]`, `item 引用了不存在的条目 ${JSON.stringify(r?.item)}`); return; }
      if (r.thread != null && !it.threads?.[r.thread - 1]) bad('data/concepts.json', `${w} refs[${k}]`, `thread ${r.thread} 在条目 ${it.id} 里不存在`);
    });
  });
  inbox.forEach((x, i) => {
    const w = `[${i}]`;
    if (x.column != null && !colIds.has(x.column)) bad('data/inbox.json', w, `column 引用了不存在的栏目 ${JSON.stringify(x.column)}`);
    linkField('data/inbox.json', w, 'url', x.url);
    dayField('data/inbox.json', w, 'added', x.added);
  });

  uniq('data/review.json', review.queue, 'queue', 'item');
  review.queue.forEach((q, i) => {
    const w = `queue[${i}] (item=${q.item})`;
    if (!itIds.has(q.item)) bad('data/review.json', w, `item 引用了不存在的条目 ${JSON.stringify(q.item)}`);
    dayField('data/review.json', w, 'start', q.start);
    dayField('data/review.json', w, 'learned', q.learned);
    dayField('data/review.json', w, 'joined', q.joined);
    if (q.joinAt != null && !isoAt(q.joinAt)) bad('data/review.json', w, `joinAt 不是 ISO 时间：${JSON.stringify(q.joinAt)}`);
    if (!Array.isArray(q.reviews)) { bad('data/review.json', w, 'reviews 应为数组'); return; }
    q.reviews.forEach((r, k) => {
      dayField('data/review.json', `${w} reviews[${k}] (day=${r.day})`, 'date', r.date, false);
      dayField('data/review.json', `${w} reviews[${k}] (day=${r.day})`, 'doneOn', r.doneOn);
      if (r.at != null && !isoAt(r.at)) bad('data/review.json', `${w} reviews[${k}] (day=${r.day})`, `at 不是 ISO 时间（如 2026-10-26T10:05:00.000Z）：${JSON.stringify(r.at)}`);
    });
  });

  if (PHI) {
    const ids = new Set();
    (PHI.days || []).forEach((d, i) => {
      const w = `days[${i}] (date=${d.date})`;
      dayField('data/ph-inspo.json', w, 'date', d.date, false);
      (d.items || []).forEach((it, k) => {
        const ww = `${w} items[${k}] (id=${it.id})`;
        if (!it.id) bad('data/ph-inspo.json', ww, '缺少 id');
        else if (ids.has(it.id)) bad('data/ph-inspo.json', ww, 'id 重复');
        else ids.add(it.id);
        for (const f of ['ph', 'site', 'repo']) linkField('data/ph-inspo.json', ww, f, it[f]);
        (it.followups || []).forEach((x, j) => linkField('data/ph-inspo.json', `${ww} followups[${j}]`, 'url', x.url));
      });
    });
  }

  if (RADAR) {
    const thKeys = uniq('data/radar.json', RADAR.themes, 'themes', 'key');
    for (const key of thKeys) {
      if (typeof key !== 'string' || !/^[a-z0-9_-]+$/.test(key) || key === 'index') {
        bad('data/radar.json', 'themes', `方向 key 不能用作页面文件名：${JSON.stringify(key)}`);
      }
    }
    dayField('data/radar.json', '', 'updated', RADAR.updated, false);
    uniq('data/radar.json', RADAR.entries, 'entries');
    (RADAR.entries || []).forEach((e, i) => {
      const w = `entries[${i}] (id=${e.id})`;
      if (!thKeys.has(e.theme)) bad('data/radar.json', w, `theme 引用了不存在的方向 ${JSON.stringify(e.theme)}`);
      dayField('data/radar.json', w, 'added', e.added);
      linkField('data/radar.json', w, 'url', e.url);
      (e.sources || []).forEach((x, j) => linkField('data/radar.json', `${w} sources[${j}]`, 'url', x.url));
    });
  }
  checkErrors();
}

// 校验即将写入的 JSON，避免排期重算丢掉已有的复习记录后才报错。
export function validateReview(previous, reviewJson) {
  const back = JSON.parse(reviewJson);
  for (const k of previous.queue) {
    const q = back.queue.find(x => x.item === k.item);
    if (!q) throw new Error('review.json 丢失条目 ' + k.item);
    if (k.learned !== undefined && q.learned !== k.learned) throw new Error('review.json 丢掉了 learned：' + k.item);
    if (!PROG.isDate(k.joined)) {
      if ((q.reviews || []).length) throw new Error('review.json 没有加入复习的条目仍有 reviews：' + k.item);
      continue;
    }
    if (q.joined !== k.joined) throw new Error('review.json 丢掉了 joined：' + k.item);
    for (const { day, done, doneOn, at } of k.reviews) {
      const r = (q.reviews || []).find(x => x.day === day);
      if (!r || r.done !== done) throw new Error('review.json 丢掉了 done：' + k.item + ' 第 ' + day + ' 天');
      if (doneOn !== undefined && r.doneOn !== doneOn) throw new Error('review.json 丢掉了 doneOn：' + k.item + ' 第 ' + day + ' 天');
      if (at !== undefined && r.at !== at) throw new Error('review.json 丢掉了 at：' + k.item + ' 第 ' + day + ' 天');
    }
  }
}

export function validateRadarCounts(RADAR) {
  if (RADAR) {
    const counts = new Map();
    for (const e of RADAR.entries) counts.set(e.theme, (counts.get(e.theme) || 0) + 1);
    for (const t of RADAR.themes) {
      if (t.n !== (counts.get(t.key) || 0)) throw new Error('radar theme counts: ' + t.key);
    }
  }
}
