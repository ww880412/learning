import { esc, rel, emptyBox } from '../shell.mjs';
import { bjStamp } from './digest.mjs';

// ---- 产品灵感（数据 data/ph-inspo.json；按天归档，可按标签、状态筛选） ----
export function renderPh({ stage, page, ic, about, latestDigestHref }, PHI, XR) {
  const f = 'ph-inspo/index.html';
  const PK = (PHI.days || []).find(d => d.picks);
  const ST_CLS = { '新发现': 'blue', '在跟进': 'amber', '已试用': 'green', '归档': '' };
  const all = PHI.days.flatMap(d => d.items);
  const tagCounts = new Map(), statusCounts = new Map();
  for (const it of all) {
    statusCounts.set(it.status, (statusCounts.get(it.status) || 0) + 1);
    for (const tag of new Set(it.tags || [])) tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
  }
  const tags = [...new Set([...(PHI.tags || []), ...tagCounts.keys()])].filter(t => tagCounts.has(t));
  const cnt = s => statusCounts.get(s) || 0;
  const num = v => v == null || v === '' ? '未获取' : esc(v);
  const xa = (h, t, n) => h ? `<a href="${esc(h)}" target="_blank" rel="noopener">${ic(n, 13)}${t}</a>` : '';
  const fuHtml = it => { const L = it.followups || []; return `<details class="pi-fu"><summary>${ic('history', 13)} 跟进记录 <span class="n">${L.length}</span></summary>${L.length ? `<ul>${L.map(x => `<li><span class="d">${esc(x.date || '')}</span><span class="tag">${esc(x.type || '其他')}</span><span>${esc(x.text)}${x.url ? ` <a href="${esc(x.url)}" target="_blank" rel="noopener">来源 →</a>` : ''}</span></li>`).join('')}</ul>` : '<p>还没有跟进记录。之后每周补：新版本、融资、定价、开源替代。</p>'}</details>`; };
  const card = it => {
    const links = XR.ph(it);
    return `<article class="pi-card" id="${esc(it.id)}" data-tags="${esc((it.tags || []).join('|'))}" data-st="${esc(it.status)}">
<div class="pi-hd"><span class="pi-rk" title="当天排名">${it.rank != null ? '#' + esc(it.rank) : '—'}</span><div class="pi-nm"><h3><a href="${esc(it.ph)}" target="_blank" rel="noopener">${esc(it.name)}</a></h3><div class="en">${esc(it.tagline || '')}</div></div><span class="tag st ${ST_CLS[it.status] ?? ''}">${esc(it.status)}</span></div>${links.length ? `<p class="sa">${links.join(' ')}</p>` : ''}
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
  const [d0, ...older] = PHI.days;
  const days = (d0 ? dayHtml(d0) : '') + (older.length ? `<details class="panel pi-old"><summary>${ic('history', 15)} 更早的榜单 <span class="s">${older.length} 天 · ${older.reduce((n, d) => n + d.items.length, 0)} 个产品</span></summary><div class="pb">${older.map(dayHtml).join('')}</div></details>` : '');
  const chip = (k, v, label, n) => `<button type="button" class="chip${v ? '' : ' on'}" data-k="${k}" data-v="${esc(v)}">${esc(label)}${n != null ? `<em>${n}</em>` : ''}</button>`;
  const picksGrid = PK ? `<section aria-labelledby="h-picks" style="margin-bottom:32px"><div class="sec-head"><h2 id="h-picks">榜单 ${esc(PK.date.slice(5).replace('-', '/'))} · 先看 3 款${PK === PHI.days[0] ? '' : ' <span class="sec-sub">最近一次推荐</span>'}</h2><a class="quiet-link" href="${rel(f, latestDigestHref)}">回到每日汇总 →</a></div><div class="inspo-picks-grid">${PK.picks.map(x => { const it = PK.items.find(i => i.id === x.id); return `<article class="inspo-card"><span class="eyebrow-tag">先看</span><h3><a href="#${esc(x.id)}">${esc(it.name)}</a></h3><p>${esc(x.why)}</p><div class="lim"><span class="tag amber">限制</span> ${esc(x.limit)}</div></article>`; }).join('')}</div></section>` : '';
  const body = `<div class="crumb"><a href="../index.html">首页</a> <span>/</span> <span>产品灵感</span></div>
<section class="page-intro"><div><span class="eyebrow-tag" style="display:block;margin-bottom:8px">PH 灵感箱 · ${PHI.days.length} 天${d0 ? ` · 最新榜单 ${esc(d0.date)}` : ''}</span><h1>产品灵感</h1><p class="intro-lead">每天从 Product Hunt 日榜挑 5–8 个新产品，写清是什么、解决什么、能借鉴什么。</p></div><div class="intro-stats"><div><b>${all.length}</b><span>全库产品</span></div>${d0 ? `<div><b>${d0.items.length}</b><span>${esc(d0.date.slice(5).replace('-', '/'))} 当榜</span></div>` : ''}${cnt('在跟进') ? `<div class="st-cinnabar"><b>${cnt('在跟进')}</b><span>在跟进</span></div>` : ''}${cnt('已试用') ? `<div class="st-ok"><b>${cnt('已试用')}</b><span>已试用</span></div>` : ''}</div></section>
${picksGrid}
${about(`<p>从 Product Hunt 日榜里挑 5–8 个和 coding agent 工作台、AI 工具、开发者工具、效率、创作、教育相关的新产品，写清楚是什么、解决什么、能抄什么。</p><p>「榜单 11/21」是 Product Hunt 的榜单日，按太平洋时间算；北京时间早上能看到的最新一份，通常是两天前的榜。抓取时间已换成北京时间。数据在 <code>data/ph-inspo.json</code>。</p>`)}
${all.length ? `<div class="pi-bar"><span class="lb">${ic('tag', 13)}标签</span>${chip('tag', '', '全部')}${tags.map(t => chip('tag', t, t, tagCounts.get(t))).join('')}</div>
<div class="pi-bar"><span class="lb">${ic('funnel', 13)}状态</span>${chip('st', '', '全部')}${(PHI.statuses || []).filter(s => cnt(s)).map(s => chip('st', s, s, cnt(s))).join('')}<span class="pi-cnt" id="pi-cnt"></span></div>
${days}<div class="empty" id="pi-none" hidden><b>没有符合条件的产品</b>换个标签或状态试试</div>` : emptyBox('还没有产品灵感', '每天的 PH 榜单挑完后会出现在这里（data/ph-inspo.json）。')}`;
  const script = `(function(){var F={tag:'',st:''};var bs=document.querySelectorAll('.pi-bar .chip');function run(){var n=0;if(F.tag||F.st)document.querySelectorAll('.pi-old').forEach(function(d){d.open=true});document.querySelectorAll('.pi-day').forEach(function(d){var v=0;d.querySelectorAll('.pi-card').forEach(function(c){var ok=(!F.tag||c.dataset.tags.split('|').indexOf(F.tag)>=0)&&(!F.st||c.dataset.st===F.st);c.hidden=!ok;if(ok)v++});d.hidden=!v;n+=v});var e=document.getElementById('pi-none');if(e)e.hidden=!!n;var t=document.getElementById('pi-cnt');if(t)t.textContent=(F.tag||F.st)?'筛出 '+n+' 个':'';bs.forEach(function(b){b.classList.toggle('on',F[b.dataset.k]===b.dataset.v)})}bs.forEach(function(b){b.onclick=function(){F[b.dataset.k]=F[b.dataset.k]===b.dataset.v?'':b.dataset.v;run()}});run()})();`;
  stage(f, page(f, '产品灵感', 'ph-inspo', body, script));
}
