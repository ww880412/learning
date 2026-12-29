import { esc, rel, emptyBox } from '../shell.mjs';
import { archiveNav, archiveRedirect, phArchive, phItemHref } from './shared.mjs';
import { bjStamp } from './digest.mjs';

// ---- 产品灵感（数据 data/ph-inspo.json；按天归档，可按标签、状态筛选） ----
const count = days => days.reduce((n, d) => n + d.items.length, 0);

export function renderPh(view, PHI, XR) {
  const months = new Map(), exceptions = [];
  for (const day of PHI.days) {
    const month = day.date.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(day);
    // 常规 id 以榜单日开头，只为例外逐项记录月份。
    for (const { id } of day.items) {
      if (!id.startsWith(month + '-')) exceptions.push([id, month]);
    }
  }
  const recent = PHI.days.slice(0, 3);
  const links = [
    { key: 'index', title: `最近 ${recent.length} 天`, n: count(recent) },
    ...Array.from(months, ([key, days]) => ({ key, title: key, n: count(days) })),
  ];
  for (const [key, listings] of months) {
    renderListings(view, PHI, XR, { listings, links, key });
  }
  renderListings(view, PHI, XR, {
    listings: recent, links, key: 'index', redirect: archiveRedirect(exceptions, [...months.keys()]),
  });
}

function renderListings({ stage, page, ic, about, latestDigestHref }, PHI, XR, { listings, links, key, redirect = '' }) {
  const index = key === 'index';
  const f = index ? 'ph-inspo/index.html' : phArchive(key);
  const title = index ? '产品灵感' : `产品灵感 · ${key}`;
  const PK = index && PHI.days.find(d => d.picks);
  const pickHref = id => listings.includes(PK) ? '#' + encodeURIComponent(id) : rel(f, phItemHref(PK.date, id));
  const ST_CLS = { '新发现': 'blue', '在跟进': 'amber', '已试用': 'green', '归档': '' };
  const all = listings.flatMap(d => d.items);
  const tagCounts = new Map(), statusCounts = new Map();
  for (const it of all) {
    statusCounts.set(it.status, (statusCounts.get(it.status) || 0) + 1);
    for (const tag of new Set(it.tags || [])) tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
  }
  const showStatus = statusCounts.size > 1;
  const tags = [...new Set([...(PHI.tags || []), ...tagCounts.keys()])].filter(t => tagCounts.has(t));
  const cnt = s => statusCounts.get(s) || 0;
  const num = v => v == null || v === '' ? '未获取' : esc(v);
  const xa = (h, t, n) => h ? `<a href="${esc(h)}" target="_blank" rel="noopener">${ic(n, 13)}${t}</a>` : '';
  const fuHtml = it => { const L = it.followups || []; return `<details class="pi-fu"><summary>${ic('history', 13)} 跟进记录 <span class="n">${L.length}</span></summary>${L.length ? `<ul>${L.map(x => `<li><span class="d">${esc(x.date || '')}</span><span class="tag">${esc(x.type || '其他')}</span><span>${esc(x.text)}${x.url ? ` <a href="${esc(x.url)}" target="_blank" rel="noopener">来源 →</a>` : ''}</span></li>`).join('')}</ul>` : '<p>还没有跟进记录。之后每周补：新版本、融资、定价、开源替代。</p>'}</details>`; };
  const card = it => {
    const links = XR.ph(it);
    const badge = showStatus ? `<span class="tag st ${ST_CLS[it.status] ?? ''}">${esc(it.status)}</span>` : '';
    return `<article class="pi-card" id="${esc(it.id)}" data-tags="${esc((it.tags || []).join('|'))}"${showStatus ? ` data-st="${esc(it.status)}"` : ''}>
<div class="pi-hd"><span class="pi-rk" title="当天排名">${it.rank != null ? '#' + esc(it.rank) : '—'}</span><div class="pi-nm"><h3><a href="${esc(it.ph)}" target="_blank" rel="noopener">${esc(it.name)}</a></h3><div class="en">${esc(it.tagline || '')}</div></div>${badge}</div>${links.length ? `<p class="sa">${links.join(' ')}</p>` : ''}
<div class="pi-tags">${(it.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
<dl class="pi-f"><dt>是什么</dt><dd>${esc(it.what)}</dd><dt>解决</dt><dd>${esc(it.problem)}</dd><dt>亮点</dt><dd>${esc(it.highlight)}</dd><dt class="ins">${ic('lightbulb', 13)}启发</dt><dd class="ins">${esc(it.inspo)}</dd></dl>
<div class="pi-ft"><span title="PH 综合分（抓取时）">${ic('trending-up', 13)}分数 ${num(it.score)}</span><span>${ic('message-square', 13)}评论 ${num(it.comments)}</span>${xa(it.ph, 'PH', 'rocket')}${xa(it.site, '官网', 'external-link')}${xa(it.repo, '仓库', 'git-fork')}</div>
${fuHtml(it)}</article>`;
  };
  const dayHtml = d => {
    const stamp = bjStamp(d.fetched);
    return `<section class="pi-day" data-day="${esc(d.date)}"><div class="kicker">${ic('calendar', 16)} 榜单 ${esc(d.date.slice(5).replace('-', '/'))} <span class="n">${d.items.length}</span></div><div class="sub"><a href="${esc(d.source)}" target="_blank" rel="noopener">Product Hunt 日榜</a>（太平洋时间）· ${stamp ? `北京 ${stamp} 抓取` : `抓取于 ${esc(d.fetched || '未记录')}`}${d.note ? ` <details class="pi-note"><summary>说明</summary>${esc(d.note)}</details>` : ''}</div>
<div class="pi-grid">${(d.picks ? d.items : [...d.items].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))).map(card).join('')}</div></section>`;
  };
  const [d0, ...older] = listings;
  const days = (d0 ? dayHtml(d0) : '') + (older.length ? `<details class="panel pi-old"><summary>${ic('history', 15)} 更早的榜单 <span class="s">${older.length} 天 · ${count(older)} 个产品</span></summary><div class="pb">${older.map(dayHtml).join('')}</div></details>` : '');
  const chip = (k, v, label, n) => `<button type="button" class="chip${v ? '' : ' on'}" data-k="${k}" data-v="${esc(v)}">${esc(label)}${n != null ? `<em>${n}</em>` : ''}</button>`;
  const bars = [`<span class="lb">${ic('tag', 13)}标签</span>${chip('tag', '', '全部')}${tags.map(t => chip('tag', t, t, tagCounts.get(t))).join('')}`];
  if (showStatus) {
    const statuses = [...new Set([...(PHI.statuses || []), ...statusCounts.keys()])].filter(s => cnt(s));
    bars.push(`<span class="lb">${ic('funnel', 13)}状态</span>${chip('st', '', '全部')}${statuses.map(s => chip('st', s, s, cnt(s))).join('')}`);
  }
  bars[bars.length - 1] += '<span class="pi-cnt" id="pi-cnt"></span>';
  const picksGrid = PK ? `<section aria-labelledby="h-picks" style="margin-bottom:32px"><div class="sec-head"><h2 id="h-picks">榜单 ${esc(PK.date.slice(5).replace('-', '/'))} · 先看 3 款${PK === PHI.days[0] ? '' : ' <span class="sec-sub">最近一次推荐</span>'}</h2><a class="quiet-link" href="${rel(f, latestDigestHref)}">回到每日汇总 →</a></div><div class="inspo-picks-grid">${PK.picks.map(x => { const it = PK.items.find(i => i.id === x.id); return `<article class="inspo-card"><span class="eyebrow-tag">先看</span><h3><a href="${esc(pickHref(x.id))}">${esc(it.name)}</a></h3><p>${esc(x.why)}</p><div class="lim"><span class="tag amber">限制</span> ${esc(x.limit)}</div></article>`; }).join('')}</div></section>` : '';
  const body = `<div class="crumb"><a href="../index.html">首页</a> <span>/</span> ${index ? '' : '<a href="index.html">产品灵感</a> <span>/</span> '}<span>${index ? title : key}</span></div>
<section class="page-intro"><div><span class="eyebrow-tag" style="display:block;margin-bottom:8px">PH 灵感箱 · ${index ? PHI.days.length : listings.length} 天${d0 ? ` · 最新榜单 ${esc(d0.date)}` : ''}</span><h1>${title}</h1><p class="intro-lead">每天从 Product Hunt 日榜挑 5–8 个新产品，写清是什么、解决什么、能借鉴什么。</p></div><div class="intro-stats"><div><b>${index ? count(PHI.days) : all.length}</b><span>${index ? '全库产品' : '本月产品'}</span></div>${d0 ? `<div><b>${d0.items.length}</b><span>${esc(d0.date.slice(5).replace('-', '/'))} 当榜</span></div>` : ''}${cnt('在跟进') ? `<div class="st-cinnabar"><b>${cnt('在跟进')}</b><span>在跟进</span></div>` : ''}${cnt('已试用') ? `<div class="st-ok"><b>${cnt('已试用')}</b><span>已试用</span></div>` : ''}</div></section>
${picksGrid}
${all.length ? archiveNav('榜单', key, links) : ''}
${about(`<p>从 Product Hunt 日榜里挑 5–8 个和 coding agent 工作台、AI 工具、开发者工具、效率、创作、教育相关的新产品，写清楚是什么、解决什么、能抄什么。</p><p>「榜单 11/21」是 Product Hunt 的榜单日，按太平洋时间算；北京时间早上能看到的最新一份，通常是两天前的榜。抓取时间已换成北京时间。数据在 <code>data/ph-inspo.json</code>。</p>`)}
${all.length ? `${bars.map(bar => `<div class="pi-bar">${bar}</div>`).join('')}
${days}<div class="empty" id="pi-none" hidden><b>没有符合条件的产品</b>换个标签${showStatus ? '或状态' : ''}试试</div>` : emptyBox('还没有产品灵感', '每天的 PH 榜单挑完后会出现在这里（data/ph-inspo.json）。')}
${redirect}`;
  stage(f, page(f, title, 'ph-inspo', body, all.length ? listingFilter : ''));
}

const listingFilter = `(() => {
  const filters = { tag: '', st: '' };
  const buttons = document.querySelectorAll('.pi-bar button[data-k]');
  const older = document.querySelector('.pi-old');
  function run() {
    const { tag, st } = filters;
    let n = 0;
    if (older && (tag || st)) older.open = true;
    document.querySelectorAll('.pi-day').forEach(day => {
      let visible = 0;
      day.querySelectorAll('.pi-card').forEach(card => {
        card.hidden = !!((tag && !card.dataset.tags.split('|').includes(tag)) || (st && card.dataset.st !== st));
        if (!card.hidden) visible++;
      });
      day.hidden = !visible;
      n += visible;
    });
    if (older) older.hidden = !older.querySelector('.pi-day:not([hidden])');
    document.getElementById('pi-none').hidden = !!n;
    document.getElementById('pi-cnt').textContent = tag || st ? '筛出 ' + n + ' 个' : '';
    buttons.forEach(b => b.classList.toggle('on', filters[b.dataset.k] === b.dataset.v));
  }
  buttons.forEach(b => {
    b.onclick = () => {
      const { k, v } = b.dataset;
      filters[k] = filters[k] === v ? '' : v;
      run();
    };
  });
  addEventListener('hashchange', () => {
    const target = document.querySelector('.pi-card:target');
    if (target && target.hidden) {
      filters.tag = filters.st = '';
      run();
      target.scrollIntoView();
    }
  });
  run();
})();`;
