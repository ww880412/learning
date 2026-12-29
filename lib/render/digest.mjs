import fs from 'node:fs';
import path from 'node:path';
import { phArchive, phItemHref } from './shared.mjs';
import { addDays } from '../state.mjs';
import { esc, rel, emptyBox } from '../shell.mjs';

// 简报文件名是美东日期，北京时间每天 09:00 发布（定时任务按 Asia/Shanghai 触发，不随美东夏令时变），那时美东还是前一天，所以是文件名日期的北京第二天。
// head 或刊头里若有带时区（或 ET/PT 字样）的发布时间，改用该时间换算到 Asia/Shanghai；只有日期、没有钟点的，不算。
export const shanghaiDate = instant => {
  const dt = instant instanceof Date ? instant : new Date(instant);
  if (Number.isNaN(dt.getTime())) return null;
  const s = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(dt);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};
const wallToInstant = (day, hm, timeZone) => {
  const [y, mo, d] = day.split('-').map(Number);
  const [hh, mm, ss = 0] = hm.split(':').map(Number);
  const want = Date.UTC(y, mo - 1, d, hh, mm, ss);
  let utc = want;
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  for (let i = 0; i < 2; i++) {
    const parts = Object.fromEntries(fmt.formatToParts(new Date(utc)).filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
    let py = parts.year, pm = parts.month, pd = parts.day, ph = parts.hour, pmi = parts.minute, ps = parts.second;
    if (ph === 24) { ph = 0; pd += 1; }
    utc += want - Date.UTC(py, pm - 1, pd, ph, pmi, ps);
  }
  return new Date(utc);
};
const ZONES = { ET: 'America/New_York', EDT: 'America/New_York', EST: 'America/New_York', PT: 'America/Los_Angeles', PDT: 'America/Los_Angeles', PST: 'America/Los_Angeles', UTC: 'UTC', GMT: 'UTC' };
const parseBriefStamp = raw => {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(s) && /[T ]\d{2}:\d{2}/.test(s)) return shanghaiDate(s);
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)\s*(ET|EDT|EST|PT|PDT|PST|UTC|GMT)$/i);
  if (!m) return null;
  const zone = ZONES[m[3].toUpperCase()];
  if (zone === 'UTC') return shanghaiDate(`${m[1]}T${m[2].length === 5 ? m[2] + ':00' : m[2]}Z`);
  return shanghaiDate(wallToInstant(m[1], m[2], zone));
};
const briefPublishDay = html => {
  const head = (String(html).match(/<head[\s\S]*?<\/head>/i) || [''])[0];
  const meta = head.match(/<meta[^>]*(?:article:published_time|datePublished|publish-date|published)[^>]*>/i);
  if (meta) { const c = meta[0].match(/content="([^"]+)"/i); const day = c && parseBriefStamp(c[1]); if (day) return day; }
  const time = head.match(/<time[^>]+datetime="([^"]+)"/i);
  if (time) { const day = parseBriefStamp(time[1]); if (day) return day; }
  const kk = String(html).match(/<span class="kk">([\s\S]*?)<\/span>\s*<h1>/);
  if (kk) {
    const hit = kk[1].replace(/<[^>]+>/g, ' ').match(/(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)\s*(ET|EDT|EST|PT|PDT|PST|UTC|GMT)/i);
    if (hit) return parseBriefStamp(`${hit[1]} ${hit[2]} ${hit[3]}`);
  }
  return null;
};
// 没有可靠发布时间时：美东文件名 + 1 天 = 北京日期。
const briefBeijingDate = (fileDate, html) => briefPublishDay(html) || addDays(fileDate, 1);
// 简报、海报页里的「另见：…」小链接（x-brief/site/build.py 加的）不是正文，取摘要前去掉
const noXref = h => String(h).replace(/ ?<a class="xref"[^>]*>[\s\S]*?<\/a>/g, '');
// 「2026-10-26 08:10 EDT」这类带时区的时刻 → 北京「10/26 20:10」；认不出就返回 null
export const bjStamp = raw => {
  const b = String(raw || '').trim().match(/^\d{4}-(\d{2})-(\d{2})[ T](\d{2}:\d{2})\s*(?:北京|北京时间|CST|\+08:?00)$/);
  if (b) return `${b[1]}/${b[2]} ${b[3]}`; // 已经是北京时间
  const m = String(raw || '').trim().match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})\s*(ET|EDT|EST|PT|PDT|PST|UTC|GMT)$/i);
  if (!m) return null;
  const zone = ZONES[m[3].toUpperCase()];
  const t = zone === 'UTC' ? new Date(`${m[1]}T${m[2]}:00Z`) : wallToInstant(m[1], m[2], zone);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', hourCycle: 'h23', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(t).map(x => [x.type, x.value]));
  return `${p.month}/${p.day} ${p.hour}:${p.minute}`;
};

// 海报页的卡片：旧版 <section class="… pc">（图在标题前）和 2026-10-27 起的 <section class="… pc2">（标题在图前）都认
function posterCards(h) {
  const secs = [...h.matchAll(/<section class="[^"]*\bpc2?" id="([^"]+)"/g)];
  return secs.map((m, k) => {
    const c = h.slice(m.index, k + 1 < secs.length ? secs[k + 1].index : h.length);
    const img = c.match(/<img src="([^"]+)" alt="([^"]*)"/), t = c.match(/<h3[^>]*>([\s\S]*?)<\/h3>/);
    const take = (c.match(/<p class="take">([\s\S]*?)<\/p>/) || [])[1] || '';
    const srcl = (c.match(/<p class="srcl">([\s\S]*?)<\/p>/) || [])[1] || '';
    const who = (srcl.match(/@[A-Za-z0-9_]+/) || (c.match(/class="h">([^<]+)</) || []))[0] || '';
    return img ? { id: m[1], src: img[1], alt: img[2], h3: t ? t[1] : '', take, who } : null;
  }).filter(Boolean);
}
// ---- 每日汇总（北京时间 9:00 推送用）：从 x-brief / x-posters / data/ph-inspo.json 汇成 data/digest/YYYY-MM-DD.json 和 digest/YYYY-MM-DD.html ----
// 汇总日 D 是北京时间。简报用北京日期（见 briefBeijingDate），海报目录已是北京日期，产品灵感取榜单日 ≤ D−2 的最新一份。
// 简报或海报只要有一边到了 D，就生成 digest/D（另一边 null，不把这一天藏起来，也不拿别天硬凑）。最新一天缺的来源写「今天的还没出」，更早的日期写「这天还没有…」。海报晚到后再构建，仍写回同一天。
export function collectDigests(ROOT, PHI) {
  const T = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const rd = f => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch { return ''; } };
  const ls = d => fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d)) : [];
  const WD = '日一二三四五六';
  const parseLead = rawLi => {
    // 一次提取「前提或争议 / 为什么值得看」小行，正文和结构化摘要共用清理后的主线。
    const qds = [];
    const clean = rawLi.replace(/<div class="qd">([\s\S]*?)<\/div>/g, (_, html) => {
      const text = T(html);
      if (text) qds.push(text);
      return '';
    });
    const line = T(clean);
    const bm = clean.match(/^\s*<b>([\s\S]*?)<\/b>\s*[：:]?\s*([\s\S]*)$/);
    if (bm) return { line, lead: { head: T(bm[1]), summary: T(bm[2]), qds } };
    const idx = line.search(/[：:]/);
    const lead = idx > 12 && idx < 110 ? { head: line.slice(0, idx), summary: line.slice(idx + 1).trim(), qds } : { head: line, summary: '', qds };
    return { line, lead };
  };
  const brief = {}, briefRich = {}, poster = {}, posterRich = {};
  for (const x of ls('x-brief').filter(x => /^\d{4}-\d\d-\d\d\.html$/.test(x)).sort()) {
    const fileDate = x.slice(0, 10), h = noXref(rd('x-brief/' + x));
    const d = briefBeijingDate(fileDate, h);
    if (brief[d] && (brief[d].href.match(/(\d{4}-\d{2}-\d{2})/) || [])[1] >= fileDate) continue;
    const qm = h.match(/今日主线<\/div>\s*<ol class="quick">([\s\S]*?)<\/ol>/);
    const parsed = qm ? [...qm[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => parseLead(m[1])) : [];
    let lines = parsed.map(p => p.line).filter(Boolean);
    let leads = parsed.map(p => p.lead).filter(l => l.head);
    if (!lines.length) {
      lines = [...h.matchAll(/<h2 id="[^"]+"[^>]*>[\s\S]*?<\/h2>\s*<p>([\s\S]*?)<\/p>/g)].map(m => T(m[1])).filter(Boolean).slice(0, 3);
      leads = lines.map(l => ({ head: l, summary: '', qds: [] }));
    }
    brief[d] = { title: T((h.match(/<h1>([\s\S]*?)<\/h1>/) || [])[1]) || `X 简报 · ${fileDate}`, href: `x-brief/${fileDate}.html`, lines: lines.slice(0, 3) };
    briefRich[d] = { leads: leads.slice(0, 3), totalLeads: leads.length || lines.length };
  }
  for (const d of ls('x-posters').filter(x => /^\d{4}-\d\d-\d\d$/.test(x))) {
    const h = rd(`x-posters/${d}/index.html`); if (!h) continue;
    const cards = posterCards(h);
    const items = cards.map(m => ({ title: T(m.h3) || T(m.alt), href: `x-posters/${d}/index.html#${m.id}`, img: `x-posters/${d}/${m.src}` }));
    if (items.length) {
      poster[d] = { title: T((h.match(/<h1>([\s\S]*?)<\/h1>/) || [])[1]) || `${items.length} 张技术海报`, href: `x-posters/${d}/index.html`, n: items.length, items };
      posterRich[d] = cards.map((m, i) => ({ ...items[i], take: T(m.take), who: m.who }));
    }
  }
  const phDays = (PHI.days || []).filter(day => day.date && (day.items || []).length).sort((a, b) => b.date.localeCompare(a.date));
  const phFor = d => {
    if (!phDays.length) return null;
    const cutoff = addDays(d, -2);
    const day = phDays.find(x => x.date <= cutoff);
    if (!day) return null;
    return { listDate: day.date, href: phArchive(day.date), n: day.items.length, source: day.source || null,
      picks: !!day.picks, // 写了 picks（先看 3 个）就按数据顺序（前 3 个就是 picks），否则按名次
      items: (day.picks ? day.items : [...day.items].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))).map((i, k) => ({ rank: i.rank ?? null, pick: !!day.picks && k < 3, name: i.name, what: i.what || '', href: phItemHref(day.date, i.id) })) };
  };
  const dates = [...new Set([...Object.keys(brief), ...Object.keys(poster)])].filter(Boolean).sort().reverse();
  const list = dates.map(d => { const [y, m, dd] = d.split('-').map(Number);
    return { date: d, label: `${m} 月 ${dd} 日 · 星期${WD[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()]}`, href: `digest/${d}.html`, json: `data/digest/${d}.json`,
      brief: brief[d] || null, posters: poster[d] || null, ph: phFor(d) }; });
  return { list, byDate: Object.fromEntries(list.map(x => [x.date, x])), briefRich, posterRich, briefCount: Object.keys(brief).length, posterTotal: Object.values(poster).reduce((n, p) => n + p.n, 0) };
}

export function renderDigests({ stage, page }, DG) {
  const SITE = 'https://ww880412.github.io/learning/';
  const rule = '汇总日 D 是北京时间。简报文件名是美东日期，北京时间 D 日 09:00 发布，那时美东还是 D−1 日，所以 D 一般对应 x-brief/(D−1).html（页面若有带时区的发布时间，则改用该时间换算到 Asia/Shanghai；链接仍是原文件）。海报是 x-posters/D/。产品灵感是最新一份榜单日 ≤ D−2 的那组（太平洋时间的 Product Hunt 日榜，北京时间 D 日 09:00 前能入库的最新一份），并标出实际榜单日。某一来源没有就是 null。';
  const rule0 = '汇总日 D 是北京时间。简报文件名是美东日期，美东 21:00 发布等于北京时间次日 09:00，所以 D 一般对应 x-brief/(D−1).html（页面若有带时区的发布时间，则改用该时间换算到 Asia/Shanghai；链接仍是原文件）。海报是 x-posters/D/。产品灵感是最新一份榜单日 ≤ D−2 的那组（太平洋时间的 Product Hunt 日榜，北京时间 D 日 09:00 前能入库的最新一份），并标出实际榜单日。某一来源没有就是 null。';
  // 2026-10-27 起的汇总用新说法（定时任务改按北京时间触发）；更早的汇总保留当时的说法，不改写历史 json
  const ruleOf = d => d >= '2026-10-27' ? rule : rule0;
  for (const x of DG.list) stage(x.json, JSON.stringify({ ...x, url: SITE + x.href, rule: ruleOf(x.date) }, null, 1) + '\n');
  stage('data/digest/index.json', JSON.stringify({ _readme: '由 build.mjs 生成。北京时间 9:00 的汇总推送直接链接 url，或读 json。', rule, site: SITE, latest: DG.list[0]?.date || null,
    days: DG.list.map(x => ({ date: x.date, url: SITE + x.href, json: x.json, brief: !!x.brief, posters: x.posters?.n || 0, ph: x.ph?.n || 0 })) }, null, 1) + '\n');
  const none = t => `<div class="dg-none">${t}</div>`;
  const gap = (x, settled) => x.date === DG.list[0]?.date ? '今天的还没出' : settled;
  const zhNum = ['一', '二', '三', '四', '五'];
  const dayBody = (f, x) => {
    const br = DG.briefRich[x.date];
    const leads = br?.leads?.length ? br.leads : (x.brief?.lines || []).map(l => ({ head: l, summary: '' }));
    const pr = DG.posterRich[x.date];
    const pItems = pr?.length ? pr : (x.posters?.items || []).map(p => ({ ...p, take: '', who: '' }));
    return `<section class="digest-spread" aria-label="简报主线与产品灵感">
<div>
  <div class="sec-head">
    <h2>${x.brief ? esc(x.brief.title) : 'X 简报'}</h2>
    ${x.brief ? `<a class="text-link" href="${rel(f, x.brief.href)}">读完整 ${br?.totalLeads || leads.length} 条主线 →</a>` : ''}
  </div>
  ${x.brief ? `<div class="digest-stories">${leads.map((l, i) => `<article class="digest-story"><div class="digest-story-no">主线${zhNum[i] || (i + 1)}</div><h3>${esc(l.head)}</h3>${l.summary ? `<p>${esc(l.summary)}</p>` : ''}</article>`).join('')}</div><div style="margin-top:24px"><a class="btn primary" href="${rel(f, x.brief.href)}">读这期简报全文 →</a></div>` : none(gap(x, '这天还没有简报'))}
</div>
<div>
  <div class="sec-head">
    <h2>产品灵感${x.ph ? ` <span class="sec-sub">榜单 ${esc(x.ph.listDate.slice(5).replace('-', '/'))} · ${x.ph.n} 个</span>` : ''}</h2>
    <a class="quiet-link" href="${rel(f, x.ph?.href || 'ph-inspo/index.html')}">进入灵感板 →</a>
  </div>
  ${x.ph ? `<div class="inspo-list">${x.ph.items.map(i => `<a class="inspo-row" href="${rel(f, i.href)}"><div class="inspo-row-top"><span class="inspo-name">${esc(i.name)}</span>${i.pick ? '<span class="inspo-pick">先看</span>' : (i.rank != null ? `<span class="quiet-link mono">#${esc(i.rank)}</span>` : '')}</div><p class="inspo-brief">${esc(i.what)}</p></a>`).join('')}</div>` : none(gap(x, '这天还没有产品灵感'))}
</div>
</section>
<section aria-label="今日 X 海报">
  <div class="sec-head">
    <h2>X 海报${x.posters ? ` <span class="sec-sub">${x.posters.n} 张 · ${esc(x.date)}</span>` : ''}</h2>
    ${x.posters ? `<a class="text-link" href="${rel(f, x.posters.href)}">查看完整拆解 →</a>` : ''}
  </div>
  ${x.posters ? `<div class="poster-spread">${pItems.map(p => `<a class="poster-card card" href="${rel(f, p.href)}"><div class="poster-frame"><img src="${rel(f, p.img)}" alt="${esc(p.title)}" loading="lazy"></div><h3 class="poster-card-title">${esc(p.title)}</h3>${(p.who || p.take) ? `<span class="poster-card-meta">${esc([p.who, p.take].filter(Boolean).join(' · ').slice(0, 96))}</span>` : ''}</a>`).join('')}</div>` : none(gap(x, '这天还没有海报'))}
</section>`;
  };
  for (const [k, x] of DG.list.entries()) {
    const f = x.href, prev = DG.list[k + 1], next = DG.list[k - 1];
    const nav = `<div style="display:flex;gap:10px;flex-wrap:wrap">${prev ? `<a class="btn sm" href="${prev.date}.html">← ${esc(prev.date.slice(5).replace('-', '/'))}</a>` : ''}<a class="btn sm" href="index.html">全部 ${DG.list.length} 期日期</a>${next ? `<a class="btn sm" href="${next.date}.html">${esc(next.date.slice(5).replace('-', '/'))} →</a>` : ''}</div>`;
    const body = `<div class="crumb"><a href="../index.html">首页</a> <span>/</span> <a href="index.html">每日汇总</a> <span>/</span> <span class="tnum">${esc(x.date)}</span></div>
<section class="page-intro"><div><span class="eyebrow-tag" style="display:block;margin-bottom:8px">每日汇总 · 北京时间 09:00${k ? '' : ' · 最新一期'}</span><h1>${esc(x.label)}</h1><p class="intro-lead">当天的 X 简报主线、Product Hunt 产品灵感${x.ph ? `（榜单日 ${esc(x.ph.listDate.slice(5).replace('-', '/'))}）` : ''}与 X 技术海报合刊早报。</p></div>${nav}</section>
${dayBody(f, x)}
<details class="lead-details" style="margin-top:44px"><summary>关于这页数据</summary><div class="lead-details-body"><p>当天的 X 简报、X 海报和产品灵感放在一页，早上的推送和这页内容一致。产品灵感是 Product Hunt 的榜单日（太平洋时间），取北京时间这天 09:00 前能入库的最新一份。机读数据：<a href="${rel(f, x.json)}"><code>${esc(x.json)}</code></a>。</p></div></details>`;
    stage(f, page(f, `每日汇总 ${x.date}`, 'digest', body));
  }
  const f = 'digest/index.html';
  const body = `<div class="crumb"><a href="../index.html">首页</a> <span>/</span> <span>每日汇总</span></div>
<section class="page-intro"><div><span class="eyebrow-tag" style="display:block;margin-bottom:8px">每日汇总 · 北京时间 09:00</span><h1>每日汇总</h1><p class="intro-lead">每天一页早间合刊，汇总当日 X 简报、X 海报与产品灵感。共 ${DG.list.length} 期。</p></div><div class="intro-stats"><div><b>${DG.list.length}</b><span>全部期数</span></div>${DG.list[0] ? `<div><b class="tnum">${esc(DG.list[0].date.slice(5).replace('-', '/'))}</b><span>最新一期</span></div>` : ''}</div></section>
<details class="lead-details"><summary>关于这页数据</summary><div class="lead-details-body"><p>${esc(rule)} 每天一页，链接格式 <code>digest/YYYY-MM-DD.html</code>，机器可读版 <code>data/digest/YYYY-MM-DD.json</code>。</p></div></details>
<div class="sec-head" style="margin-top:28px"><h2>全部日期 <span class="sec-sub">新的在上面</span></h2></div>
${DG.list.length ? `<div>${DG.list.map((x, idx) => `<div class="archive-row"><a href="${x.date}.html">${esc(x.label)}</a><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="tag${x.brief ? ' blue' : ''}">${x.brief ? '简报' : '无简报'}</span><span class="tag${x.posters ? ' blue' : ''}">${x.posters ? '海报 ' + x.posters.n : '无海报'}</span><span class="tag${x.ph ? ' blue' : ''}">${x.ph ? '灵感 ' + x.ph.n : '无灵感'}</span><span class="dt">${esc(x.date)}${idx === 0 ? ' · 最新' : ''}</span></div></div>`).join('')}</div>` : emptyBox('还没有汇总', '')}`;
  stage(f, page(f, '每日汇总', 'digest', body));
}
