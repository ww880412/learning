import { execFileSync } from 'node:child_process';
import PROG from '../../assets/progress.js';
import { esc, practiceDesc } from '../shell.mjs';
import { shanghaiDate } from './digest.mjs';

// ---- 首页（V4 活版书房双主角：左今日头版 / 右砚墨继续学案头 + 海报/灵感/雷达 + 可筛选总目） ----
export function renderHome({ stage, page, ic, ROOT }, { columns, groups, items, concepts, inbox, colById },
                           { pages, startedPage, stateOf, countBy, lessonSecs, review },
                           { PHI, DSH, RADAR, dshVerified, DG, practiceLink, rdPick }) {
  // 数据文件没有日期字段时，用该文件最近一次提交日（YYYY-MM-DD）。查不到则返回 null。
  const gitDay = rel => {
    try {
      const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', rel], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
      return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : null;
    } catch { return null; }
  };

  const f = 'index.html';
  const md = d => d ? esc(String(d).slice(5).replace('-', '/')) : '';
  const ord = (a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.start || '').localeCompare(b.start || '');
  const colTitle = id => (columns.find(c => c.id === id) || {}).title || '';
  const WD = '日一二三四五六';
  const CHECK_SVG = '<span class="chk-box" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>';

  const bjBuild = shanghaiDate(new Date());
  const [by, bm, bd] = bjBuild.split('-').map(Number);
  const bwd = WD[new Date(Date.UTC(by, bm - 1, bd)).getUTCDay()];

  const g0 = DG.list[0] || null;
  const gBrief = g0?.brief ? g0 : DG.list.find(x => x.brief) || null;
  const gPosters = g0?.posters ? g0 : DG.list.find(x => x.posters) || null;
  const brRich = gBrief ? DG.briefRich[gBrief.date] : null;
  const leads = brRich?.leads || [];
  const lead0 = leads[0] || (gBrief?.brief ? { head: gBrief.brief.lines[0] || gBrief.brief.title, summary: '', qds: [] } : null);
  const alsoLeads = leads.slice(1, 3);
  const totalLeads = brRich?.totalLeads || leads.length;

  const r0 = RADAR ? (() => {
    const L = RADAR.entries.filter(e => e.added === RADAR.updated).sort((a, b) => b.id - a.id);
    const e = L[0];
    if (rdPick && e) return { d: RADAR.updated, href: rdPick.href, title: rdPick.name, sub: rdPick.sub, n: L.length, fresh: RADAR.updated === bjBuild };
    return e ? { d: RADAR.updated, href: `radar/index.html#r${e.id}`, title: e.name, sub: e.what, n: L.length, fresh: RADAR.updated === bjBuild } : null;
  })() : null;

  // 在学公开课数据（供砚墨案头次要项展示真实课程进度）
  const CR = groups.map(G => {
    const all = items.filter(i => i.group === G.id).sort(ord);
    const pg = all.filter(startedPage);
    if (!pg.length) return null;
    const n = all.length, cnt = countBy(all), done = cnt['已学完'] + cnt['已掌握'];
    const nx = pg.find(i => stateOf(i) === '进行中') || pg[0];
    const parts = G.title.split(' · ');
    return { id: G.id, school: parts[0] || G.title, title: G.title, href: `${G.dir}/index.html`, n, done, doing: cnt['进行中'], ids: all.map(i => i.id), nx: nx ? { id: nx.id, label: nx.label, title: nx.title, href: nx.href } : null };
  }).filter(Boolean);

  // 继续学候选：有本地学习页且学习状态为进行中，按开始日从新到旧
  const contPool = pages.filter(i => stateOf(i) === '进行中').sort((a, b) => String(b.start || '').localeCompare(String(a.start || '')))
    .map(i => ({ id: i.id, href: i.href, title: i.title, label: i.label || '', col: colTitle(i.column), colId: i.column, start: i.start || '', secs: lessonSecs(i), sub: [colTitle(i.column), i.label, i.start ? `${i.start.slice(5).replace('-', '/')} 开始` : '', lessonSecs(i) ? `${lessonSecs(i)} 节` : ''].filter(Boolean).join(' · ') }));

  const doneCount = items.filter(i => ['已学完', '已掌握'].includes(stateOf(i))).length;
  const doingCount = items.filter(i => stateOf(i) === '进行中').length;
  const totalCount = items.length;

  const firstCont = contPool[0] || null;
  const secondCont = contPool.find(c => c.id !== firstCont?.id && c.colId !== 'courses') || contPool[1] || null;
  const topCourse = CR[0] || null;

  // 海报数据（取最新一期的前 2 张展示，标注完整张数）
  const pCards = gPosters ? (DG.posterRich[gPosters.date] || gPosters.posters.items).slice(0, 2) : [];

  // 产品灵感（取 data/ph-inspo.json 最新一天，保留真实日期与全部产品计数）
  const phAllDays = (PHI.days || []).filter(d => d.date && (d.items || []).length).sort((a, b) => b.date.localeCompare(a.date));
  const phLatest = phAllDays[0] || null;
  const phN = phAllDays.reduce((n, d) => n + d.items.length, 0);
  const phItemsOrdered = phLatest ? (phLatest.picks ? phLatest.items : [...phLatest.items].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))) : [];
  const phTop3 = phItemsOrdered.slice(0, 3);
  const phRest = phItemsOrdered.slice(3);

  const trimText = (s, max = 230) => { const t = String(s || '').trim(); return t.length > max ? t.slice(0, max - 1) + '…' : t; };
  const qdHtml = qd => {
    const m = qd.match(/^([^：:]{2,10})[：:]\s*(.*)$/);
    return m ? `<p><strong>${esc(m[1])}：</strong>${esc(m[2])}</p>` : `<p>${esc(qd)}</p>`;
  };

  // 馆藏总目
  const colProgInfo = id => {
    const L = items.filter(i => i.column === id);
    const done = L.filter(i => ['已学完', '已掌握'].includes(stateOf(i))).length;
    const doing = L.filter(i => stateOf(i) === '进行中').length;
    const n = L.length;
    return {
      ids: L.map(i => i.id).join(','),
      stat: `已学完 ${done}/${n}${doing ? ` · 进行中 ${doing}` : (n - done ? ` · 待学 ${n - done}` : ' · 全部学完')}`,
      donePct: n ? (done / n * 100).toFixed(1) : '0',
      doingPct: n ? (doing / n * 100).toFixed(1) : '0',
      n,
    };
  };
  const studyCatRows = columns.map(c => {
    const st = colProgInfo(c.id);
    const extraDesc = c.id === 'courses' ? `（含 ${groups.length} 门公开课，另附公开课参考清单）` : '';
    return `<a class="cat-row" href="${c.dir}/index.html" data-filter-item data-cats="study" data-hay="${esc(`${c.title} ${c.id} ${c.desc} ${st.n}`)}">
      <span class="cat-name">${esc(c.title)}</span>
      <span class="cat-stat">${esc(st.stat)}</span>
      <span class="cat-desc"><span>${esc(c.desc)}${esc(extraDesc)}</span></span>
      <span class="prog" data-k="prog" data-ids="${esc(st.ids)}"><span class="thin-bar bar"><i class="g" style="width:0%"></i><i class="l" style="width:${st.donePct}%"></i><i class="b" style="width:${st.doingPct}%"></i></span><span></span></span>
    </a>`;
  }).join('')
  + `<a class="cat-row" href="glossary.html" data-filter-item data-cats="study" data-hay="概念卡 术语 词典 glossary ${concepts.length}">
      <span class="cat-name">概念卡</span>
      <span class="cat-stat">${concepts.length} 张${gitDay('data/concepts.json') ? ` · 更新 ${md(gitDay('data/concepts.json'))}` : ''}</span>
      <span class="cat-desc"><span>一个术语一张卡，跨栏目串起来</span></span>
    </a>`
  + `<a class="cat-row" href="${practiceLink.href}" data-filter-item data-cats="study" data-hay="${esc(practiceLink.name + ' ' + practiceLink.kw)}">
      <span class="cat-name">${esc(practiceLink.name)}</span>
      <span class="cat-stat">${practiceLink.meta}</span>
      <span class="cat-desc"><span>${esc(practiceDesc)}</span></span>
    </a>`
  + (DSH ? `<a class="cat-row" href="dsh-plugins/index.html" data-filter-item data-cats="study" data-hay="dsh 插件 deepseek harness 市场 ${dshVerified}">
      <span class="cat-name">DSH 插件</span>
      <span class="cat-stat">${dshVerified} 个核实${DSH.asOf ? ` · 更新 ${md(DSH.asOf)}` : ''}</span>
      <span class="cat-desc"><span>DeepSeek Harness 插件市场盘点与 5 个可借鉴机制</span></span>
    </a>` : '');

  const signalCatRows = [
    `<a class="cat-row" href="${g0 ? esc(g0.href) : 'digest/index.html'}" data-filter-item data-cats="signal" data-hay="每日汇总 日更 早报 digest ${DG.list.length}">
      <span class="cat-name">每日汇总</span>
      <span class="cat-stat">${g0 ? `${md(g0.date)} 最新 · ` : ''}${DG.list.length} 期</span>
      <span class="cat-desc"><span>当天 X 简报、X 海报与产品灵感合刊早报</span></span>
    </a>`,
    `<a class="cat-row" href="x-brief/index.html" data-filter-item data-cats="signal" data-hay="x 简报 每天 中文简报 往期 ${DG.briefCount}">
      <span class="cat-name">X 简报</span>
      <span class="cat-stat">${DG.briefCount} 期${gBrief ? ` · 更新 ${md(gBrief.date)}` : ''}</span>
      <span class="cat-desc"><span>每天一期的 X 中文简报，按日期翻往期与周趋势</span></span>
    </a>`,
    `<a class="cat-row" href="x-posters/index.html" data-filter-item data-cats="signal" data-hay="x 海报 康奈尔 笔记 画廊 ${DG.posterTotal}">
      <span class="cat-name">X 海报</span>
      <span class="cat-stat">${DG.posterTotal} 张${gPosters ? ` · 更新 ${md(gPosters.date)}` : ''}</span>
      <span class="cat-desc"><span>每天从 X 挑技术帖做成康奈尔笔记海报，附原帖信息</span></span>
    </a>`,
    `<a class="cat-row" href="ph-inspo/index.html" data-filter-item data-cats="signal" data-hay="产品灵感 product hunt ph 榜单 ${phN}">
      <span class="cat-name">产品灵感</span>
      <span class="cat-stat">${phN} 个${phLatest ? ` · 榜单 ${md(phLatest.date)}` : ''}</span>
      <span class="cat-desc"><span>从 Product Hunt 榜单里挑的产品（${phAllDays.length} 天 · 太平洋时间榜单日）</span></span>
    </a>`,
    ...(RADAR ? [`<a class="cat-row" href="radar/index.html" data-filter-item data-cats="signal" data-hay="雷达 开源 参考 清单 coding agent 工作台 ${RADAR.entries.length}">
      <span class="cat-name">雷达</span>
      <span class="cat-stat">${RADAR.entries.length} 条 · 更新 ${md(RADAR.updated)}</span>
      <span class="cat-desc"><span>${esc(RADAR.title)} · ${esc(RADAR.subtitle)}</span></span>
    </a>`] : []),
    `<a class="cat-row" href="favorites/index.html" data-filter-item data-cats="mine" data-hay="收藏 favorites 书签 同步设置">
      <span class="cat-name">收藏</span>
      <span class="cat-stat">个人索引与同步</span>
      <span class="cat-desc"><span>跨栏目个人收藏与 GitHub 同步设置入口</span></span>
    </a>`,
  ].join('');
  const studyCatN = columns.length + 2 + (DSH ? 1 : 0); // 概念卡、最佳实践
  const signalCatN = 4 + (RADAR ? 1 : 0);
  const totalCatN = studyCatN + signalCatN + 1;

  const revData = JSON.stringify({ queue: review.queue, items: Object.fromEntries(items.map(i => [i.id, { title: i.title, label: i.label, href: i.href, col: colById[i.column]?.title || '' }])) }).replace(/</g, '\\u003c');
  const tdPayload = {
    cont: contPool,
    courses: CR,
    totalItems: totalCount,
    dgDate: g0?.date || null,
    radarDate: r0?.d || null,
  };
  const tdJson = JSON.stringify(tdPayload).replace(/</g, '\\u003c');

  const ssrPrimary = firstCont
    ? `<a class="resume-primary" href="${esc(firstCont.href)}"><div class="resume-kicker"><span class="td-src"><span>继续学</span> · ${esc(firstCont.col)}${firstCont.start ? ` · ${md(firstCont.start)} 开始` : ''}</span>${firstCont.secs ? `<span class="mono">${firstCont.secs} 节</span>` : ''}</div><h2>${esc(firstCont.title)}</h2><div class="resume-foot"><span>${esc(firstCont.label || firstCont.col)} · 进行中</span><span class="go-arrow">继续读 →</span></div></a>`
    : `<div class="resume-primary"><h2>全部学习页已学完</h2><div class="resume-foot"><span>去探索新主题或查看公开课</span></div></div>`;

  const ssrSecondary = [
    secondCont ? `<a class="monolith-item" href="${esc(secondCont.href)}"><div class="mi-meta"><span>在学 · ${esc(secondCont.col)}</span><span class="mono">${secondCont.secs ? `${secondCont.secs} 节` : (secondCont.start ? md(secondCont.start) : '进行中')}</span></div><div class="mi-title">${esc(secondCont.title)}</div><div class="mi-sub">${esc(secondCont.label || secondCont.col)} · 进行中 →</div></a>` : '',
    topCourse ? `<a class="monolith-item" href="${esc(topCourse.href)}"><div class="mi-meta"><span>在学公开课 · ${esc(topCourse.school)}</span><span class="mono">已学完 ${topCourse.done} / ${topCourse.n}</span></div><div class="mi-title">${esc(topCourse.title)}</div><div class="monolith-bar" aria-hidden="true"><span class="d" style="width:${topCourse.n ? (topCourse.done / topCourse.n * 100).toFixed(1) : 0}%"></span><span class="p" style="width:${topCourse.n ? (topCourse.doing / topCourse.n * 100).toFixed(1) : 0}%"></span></div><div class="mi-sub">${topCourse.nx ? `下一讲：${esc(topCourse.nx.label)} ${esc(topCourse.nx.title)} →` : '进入课程 →'}</div></a>` : '',
  ].join('');

  // 待学收件箱：data/inbox.json。空的时候不占首页；有条目才列出标题、栏目、链接和加入日。
  const inboxHtml = inbox.length ? `<section class="home-band" id="inbox" aria-labelledby="h-inbox">
  <div class="sec-head">
    <h2 id="h-inbox">待学收件箱 <span class="sec-sub">${inbox.length} 条还没学</span></h2>
  </div>
  <div class="list">${inbox.map(x => `<div class="row" data-column="${esc(x.column || '')}"><span class="tag">${esc(colById[x.column]?.title || x.column || '未分类')}</span><span class="t"><a href="${esc(x.url)}"${/^https?:/.test(x.url || '') ? ' target="_blank" rel="noopener"' : ''}>${esc(x.title || x.url)}</a></span><span class="d">${esc(x.added || '')}</span></div>`).join('')}</div>
</section>` : '';

  const body = `<div id="today">
  <section class="masthead" aria-label="今日刊头">
    <div class="masthead-date-wrap">
      <h1 class="masthead-date tnum" data-f="date-short">${bm}月${bd}日</h1>
      <div class="masthead-meta">
        <span data-f="date-meta">星期${bwd} · ${by}</span>
        <span class="dot" aria-hidden="true">/</span>
        <span>北京时间 09:00 汇总</span>
      </div>
    </div>
    <div class="masthead-right">
      <span class="today-status-pill" data-td="prog">今日已读 0 / ${(g0 ? 1 : 0) + (r0 ? 1 : 0)}</span>
      ${g0 ? `<a class="quiet-link" href="${esc(g0.href)}">${md(g0.date)} 汇总</a>` : ''}
      <a class="quiet-link" href="favorites/index.html#settings">同步设置 →</a>
    </div>
  </section>

  <p id="prog-hint" class="td-synchint" hidden></p>

  <div class="done-banner" data-td="fin" hidden role="status">
    ${ic('circle-check', 17, 'ic')}
    <span>今天读完了</span>
  </div>

  <!-- 第一幕：双主角并置（桌面左右并置 / 手机首屏紧凑书签 + 今日头条） -->
  <section class="home-stage" aria-label="今日头条与继续学习">
    <article class="lead-col">
      <div class="lead-eyebrow">
        <span class="eyebrow-tag">今日头条 · ${gBrief ? `${esc(gBrief.brief.title)}` : '每日汇总'}</span>
        ${g0 ? `<button type="button" class="read-check td-ck" data-id="digest:${esc(g0.date)}" aria-pressed="false" aria-label="标为看过：${md(g0.date)} 每日汇总">${CHECK_SVG}<span class="chk-lbl">标为看过</span></button>` : ''}
      </div>

      ${lead0 && gBrief ? `
      <h2 class="lead-headline"><a href="${esc(gBrief.brief.href)}">${esc(lead0.head)}</a></h2>
      ${lead0.summary ? `<p class="lead-summary">${esc(trimText(lead0.summary, 280))}</p>` : ''}
      ${lead0.qds?.length ? `<details class="lead-details"><summary>展开前提争议与看点</summary><div class="lead-details-body">${lead0.qds.map(qdHtml).join('')}</div></details>` : ''}
      <div class="lead-actions">
        <a class="btn primary" href="${esc(gBrief.brief.href)}">读 ${md(gBrief.date)} 简报全文（${totalLeads} 条主线）→</a>
        ${g0 ? `<a class="text-link" href="${esc(g0.href)}">${md(g0.date)} 每日汇总</a>` : ''}
        <a class="quiet-link" href="x-brief/index.html">翻往期 ${DG.briefCount} 期</a>
      </div>
      ${alsoLeads.length ? `<div class="also-today"><span class="also-label">同日另${alsoLeads.length === 2 ? '两' : alsoLeads.length}条主线</span>${alsoLeads.map(l => `<a class="also-item" href="${esc(gBrief.brief.href)}"><span class="also-title">${esc(l.head)}</span>${l.summary ? `<span class="also-desc">${esc(trimText(l.summary, 110))}</span>` : ''}</a>`).join('')}</div>` : ''}
      ` : '<p class="lead-summary">还没有简报。</p>'}
    </article>

    <aside class="study-monolith" data-td="list" aria-label="继续学习案头">
      <div class="monolith-head">
        <span class="monolith-label">继续学习 · 案头书签</span>
        <span class="monolith-ratio" data-td="ratio">已学完 ${doneCount} / ${totalCount}</span>
      </div>
      <div class="row resume-wrap" data-td="continue">${ssrPrimary}</div>
      <div class="monolith-secondary" data-td="secondary">${ssrSecondary}</div>
      <div class="monolith-review" data-td="review">
        <div class="monolith-review-head">
          <span>间隔复习</span>
          <span class="ok-state"><span class="ok-dot" aria-hidden="true"></span>今天没有到期的复习 ${ic('party-popper', 14)}</span>
        </div>
      </div>
    </aside>
  </section>
</div>

${inboxHtml}
<!-- 第二幕：今日海报 + 产品灵感与每周雷达 -->
<section class="home-band" aria-label="今日海报、产品灵感与每周雷达">
  <div class="signal-grid">
    <div>
      <div class="sec-head">
        <h2>今日 X 海报${gPosters ? ` <span class="sec-sub">${md(gPosters.date)} · 共 ${gPosters.posters.n} 张康奈尔笔记</span>` : ''}</h2>
        ${gPosters ? `<a class="quiet-link" href="${esc(gPosters.posters.href)}">查看全部 ${gPosters.posters.n} 张拆解 →</a>` : '<a class="quiet-link" href="x-posters/index.html">往期画廊 →</a>'}
      </div>
      ${pCards.length ? `<div class="poster-spread">${pCards.map(p => `<a class="poster-card card" href="${esc(p.href)}"><div class="poster-frame"><img src="${esc(p.img)}" alt="${esc(p.title)}" loading="lazy"></div><h3 class="poster-card-title">${esc(p.title)}</h3>${(p.who || p.take) ? `<span class="poster-card-meta">${esc(trimText([p.who, p.take].filter(Boolean).join(' · '), 86))}</span>` : ''}</a>`).join('')}</div>` : '<div class="empty"><b>还没有海报</b>每天从 X 挑技术帖做成康奈尔笔记海报。</div>'}
    </div>

    <div class="signal-side">
      <div>
        <div class="sec-head">
          <h2>产品灵感${phLatest ? ` <span class="sec-sub">PH 榜单 ${md(phLatest.date)} · ${phLatest.items.length} 个</span>` : ''}</h2>
          <a class="quiet-link" href="ph-inspo/index.html">全部 ${phN} 个 →</a>
        </div>
        ${phTop3.length ? `<div class="inspo-list">${phTop3.map((it, k) => `<a class="inspo-row" href="ph-inspo/index.html#${esc(it.id)}"><div class="inspo-row-top"><span class="inspo-name">${esc(it.name)}</span>${phLatest.picks && k < 3 ? '<span class="inspo-pick">先看</span>' : (it.rank != null ? `<span class="quiet-link mono">#${esc(it.rank)}</span>` : '')}</div><p class="inspo-brief">${esc(trimText(it.what, 110))}</p></a>`).join('')}</div>` : '<p class="muted">还没有产品灵感。</p>'}
        ${phRest.length ? `<div class="inspo-rest"><span>同榜其余 ${phRest.length} 款：</span>${phRest.map(it => `<a href="ph-inspo/index.html#${esc(it.id)}">${it.rank != null ? `#${esc(it.rank)} ` : ''}${esc(it.name)}</a>`).join('')}</div>` : ''}
      </div>

      ${RADAR && r0 ? `<article class="radar-feature" aria-labelledby="h-radar">
        <div class="radar-feature-top">
          <span class="eyebrow-tag" id="h-radar">${esc(RADAR.title)} · 本周首选</span>
          <button type="button" class="read-check td-ck" data-id="radar:${esc(r0.d)}" aria-pressed="false" aria-label="标为看过：${esc(r0.title)}">${CHECK_SVG}<span class="chk-lbl">标为看过</span></button>
        </div>
        <h3><a href="${esc(r0.href)}">${esc(r0.title)}</a></h3>
        ${r0.sub ? `<p>${esc(trimText(r0.sub, 150))}</p>` : ''}
        <div class="radar-feature-foot">
          <span class="tnum">${md(r0.d)} · 最近一次 · 新增 ${r0.n} 条</span>
          <a class="text-link" href="radar/index.html">翻阅雷达（${RADAR.entries.length} 条）→</a>
        </div>
      </article>` : ''}
    </div>
  </div>
</section>

<!-- 第三幕：找回资料 · 馆藏总目 -->
<section class="home-band" id="catalogue" data-filter-scope aria-labelledby="h-cat">
  <div class="sec-head">
    <h2 id="h-cat">馆藏总目 <span class="sec-sub">找回已收进来的资料 · 全部 ${totalCatN} 个入口</span></h2>
    <span class="quiet-link tnum" data-filter-count>显示 ${totalCatN} / ${totalCatN}</span>
  </div>

  <div class="catalogue-controls">
    <div class="filter-tabs" role="group" aria-label="按用途筛选馆藏">
      <button type="button" class="filter-tab" data-filter-tab="all" aria-pressed="true">全部</button>
      <button type="button" class="filter-tab" data-filter-tab="study" aria-pressed="false">长期精学（${studyCatN}）</button>
      <button type="button" class="filter-tab" data-filter-tab="signal" aria-pressed="false">每日与雷达（${signalCatN}）</button>
      <button type="button" class="filter-tab" data-filter-tab="mine" aria-pressed="false">收藏（1）</button>
    </div>
    <label class="search-line">
      ${ic('search', 15, 'ic')}
      <input type="search" data-filter-input placeholder="按栏目或主题找回资料…" aria-label="筛选馆藏栏目">
    </label>
  </div>

  <div class="catalogue-cols">
    <div data-filter-group>
      <h3 class="cat-group-title">
        <span>长期精学</span>
        <span class="tnum">已学完 ${doneCount} · 进行中 ${doingCount} · 共 ${totalCount} 篇</span>
      </h3>
      ${studyCatRows}
    </div>
    <div data-filter-group>
      <h3 class="cat-group-title">
        <span>每日信号、开源雷达与收藏</span>
        <span>日更与长期检索</span>
      </h3>
      ${signalCatRows}
    </div>
  </div>

  <p data-filter-empty hidden style="margin:24px 0 0;color:var(--ink-3);font-size:14.5px">没有找到匹配的馆藏栏目，请清空关键词重试。</p>
</section>`;

  const script = `const R=${revData};const TD=${tdJson};const p=n=>String(n).padStart(2,'0');const today=bjToday(); /* 北京时间的今天；自查用：?today=2026-10-14 */
function bjToday(){var q=new URLSearchParams(location.search).get('today');if(q)return q;try{var s=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());if(/^\\d{4}-\\d{2}-\\d{2}$/.test(s))return s}catch(e){}var t=new Date(Date.now()+8*36e5);return t.getUTCFullYear()+'-'+p(t.getUTCMonth()+1)+'-'+p(t.getUTCDate())}
const add=(t,n)=>{const x=new Date(t+'T12:00:00');x.setDate(x.getDate()+n);return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())};
const doneExpand=u=>{const out=[],vs=new Set([u]);if(u.endsWith('/index.html')){const d=u.slice(0,-10);vs.add(d);vs.add(d.replace(/\\/$/,'')||'/')}else if(u.endsWith('/')){vs.add(u+'index.html');vs.add(u.replace(/\\/$/,'')||'/')}else if(!/\\.[a-z0-9]+$/i.test(u)){vs.add(u+'/');vs.add(u+'/index.html')}for(const x of vs){out.push(x);const m=x.match(/^(.*)\\/courses\\/(.+)$/);if(m)out.push(m[1]+'/'+m[2]);const m2=x.match(/^(.*)\\/(cs146s)\\/(.+)$/);if(m2&&!x.includes('/courses/'))out.push(m2[1]+'/courses/'+m2[2]+'/'+m2[3])}return[...new Set(out)]};
const doneOf=h=>{const keys=[];const addK=u=>{for(const k of doneExpand(u))if(!keys.includes(k))keys.push(k)};try{addK(new URL(h,new URL(__R,location.href)).pathname)}catch(e){}try{addK(new URL(h,location.href).pathname)}catch(e){}for(const k of keys){const d=localStorage.getItem('done:'+k);if(d)return d}return null};
const iso=s=>typeof s==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(s)?s:'';
const BAKED=JSON.parse(JSON.stringify(R.queue));
const EFFJOIN=${PROG.effectiveJoin.toString()};
const INTERVALS=${JSON.stringify(PROG.INTERVALS)};
function joinMap(id){try{const o=JSON.parse(localStorage.getItem('rev-join:'+id)||'null');if(!o||typeof o!=='object'||!(+o.at>0))return null;if(o.joined&&!iso(o.joined))return null;return{joined:iso(o.joined),at:+o.at}}catch(e){return null}}
function plan(queue){R.queue=JSON.parse(JSON.stringify(queue));for(const q of R.queue){if(!R.items[q.item])continue;const local=joinMap(q.item);const j=EFFJOIN(q,local);if(!j){q.reviews=[];delete q.joined;continue}const have=(q.joined===j&&Array.isArray(q.reviews))?q.reviews:[];const at=new Date((local&&local.at)||Date.parse(q.joinAt||'')||Date.now()).toISOString();q.joined=j;q.reviews=INTERVALS.map(function(n){const old=have.find(function(r){return +r.day===n});if(old)return Object.assign({},old,{day:n,date:add(j,n)});return{day:n,date:add(j,n),done:false,at:at}})}}
plan(BAKED);
const diff=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const EFF=${PROG.effReview.toString()};
const NEXT=${PROG.nextContinue.toString()};
const G={over:[],today:[],later:[],seen:[]};
function revMap(id){try{const o=JSON.parse(localStorage.getItem('rev-done:'+id)||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(e){return {}}}
function revPut(id,o){try{const k='rev-done:'+id;if(!o||!Object.keys(o).length)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(o))}catch(e){}}
function revDated(m,day){const v=m[day];return typeof v==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(v)?v:''}
function opsMap(id){try{const o=JSON.parse(localStorage.getItem('rev-op:'+id)||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(e){return {}}}
function opsPut(id,o){try{const k='rev-op:'+id;if(!o||!Object.keys(o).length)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(o))}catch(e){}}
const stOf=(q,m,o)=>r=>EFF(r,revDated(m,r.day),o[r.day]);
function bucket(){G.over.length=0;G.today.length=0;G.later.length=0;G.seen.length=0;
 for(const q of R.queue){if(!R.items[q.item]||!q.joined||!q.reviews||!q.reviews.length)continue;const st=stOf(q,revMap(q.item),opsMap(q.item));const done=r=>st(r).done;
  const pend=q.reviews.filter(r=>!done(r));const due=pend.filter(r=>r.date<=today);
  if(due.length){const late=diff(due[0].date,today);(late>0?G.over:G.today).push({item:q.item,day:due[due.length-1].day,late,n:due.length,date:due[0].date})}
  else if(pend.length)G.later.push({item:q.item,day:pend[0].day,date:pend[0].date,inN:diff(today,pend[0].date)});
  const fin=q.reviews.filter(r=>{const e=st(r);return e.done&&e.on===today});
  if(fin.length&&!due.length){const late=diff(fin[0].date,today);G.seen.push({item:q.item,day:fin[fin.length-1].day,late,n:fin.length,date:fin[0].date,on:1})}}
 G.over.sort((a,b)=>b.late-a.late);G.later.sort((a,b)=>a.date.localeCompare(b.date))}
function toggleRev(id){const q=R.queue.find(x=>x.item===id);if(!q)return;const m=revMap(id),o=opsMap(id),st=stOf(q,m,o),now=Date.now();const marked=q.reviews.filter(r=>{const e=st(r);return e.done&&e.on===today});
 if(marked.length){for(const r of marked){delete m[r.day];o[r.day]={done:false,at:now}}revPut(id,m);opsPut(id,o);return}
 for(const r of q.reviews){if(st(r).done)continue;if(r.date<=today){m[r.day]=today;o[r.day]={done:true,on:today,at:now}}}
 revPut(id,m);opsPut(id,o)}
{const W='日一二三四五六',[y,m,dd]=today.split('-').map(Number),wd=new Date(y,m-1,dd).getDay();
 document.querySelectorAll('[data-f="date-short"]').forEach(e=>e.textContent=m+'月'+dd+'日');
 document.querySelectorAll('[data-f="date-meta"]').forEach(e=>e.textContent='星期'+W[wd]+' · '+y);}
function tdLoad(){try{return JSON.parse(localStorage.getItem('today-read:'+today)||'{}')||{}}catch(e){return {}}}
function tdSave(o){try{localStorage.setItem('today-read:'+today,JSON.stringify(o))}catch(e){}}
function isLearnedId(id){const q=R.queue.find(x=>x.item===id);if(q&&q.learned)return true;const it=R.items[id];return !!(it&&it.href&&!/^https?:/.test(it.href)&&doneOf(it.href))}
function mdStr(d){return d?String(d).slice(5).replace('-','/'):''}
function renderToday(focusId){
 var contBox=document.querySelector('[data-td="continue"]');
 var secBox=document.querySelector('[data-td="secondary"]');
 var revBox=document.querySelector('[data-td="review"]');
 var ratioEl=document.querySelector('[data-td="ratio"]');
 var cont=NEXT(TD.cont,R.queue,R.items,doneOf);
 if(contBox){
  contBox.innerHTML=cont?'<a class="resume-primary" href="'+E(cont.href)+'"><div class="resume-kicker"><span class="td-src"><span>继续学</span> · '+E(cont.col)+(cont.start?' · '+E(mdStr(cont.start))+' 开始':'')+'</span>'+(cont.secs?'<span class="mono">'+cont.secs+' 节</span>':'')+'</div><h2>'+E(cont.title)+'</h2><div class="resume-foot"><span>'+E(cont.label||cont.col)+' · 进行中</span><span class="go-arrow">继续读 →</span></div></a>':'<div class="resume-primary"><h2>全部学习页已学完</h2><div class="resume-foot"><span>去探索新主题或查看公开课</span></div></div>';
 }
 if(secBox){
  var rest=TD.cont.filter(function(c){return c&&(!cont||c.id!==cont.id)&&!isLearnedId(c.id)});
  var second=rest.find(function(c){return c.colId!=='courses'})||rest[0]||null;
  var crs=TD.courses&&TD.courses[0]||null;
  var sh='';
  if(second){sh+='<a class="monolith-item" href="'+E(second.href)+'"><div class="mi-meta"><span>在学 · '+E(second.col)+'</span><span class="mono">'+(second.secs?second.secs+' 节':(second.start?E(mdStr(second.start)):'进行中'))+'</span></div><div class="mi-title">'+E(second.title)+'</div><div class="mi-sub">'+E(second.label||second.col)+' · 进行中 →</div></a>';}
  if(crs){
   var cDone=crs.ids.filter(isLearnedId).length,cDoing=Math.max(0,crs.n-cDone);
   var dPct=crs.n?(cDone/crs.n*100).toFixed(1):'0',pPct=crs.n?(Math.min(crs.doing,cDoing)/crs.n*100).toFixed(1):'0';
   sh+='<a class="monolith-item" href="'+E(crs.href)+'"><div class="mi-meta"><span>在学公开课 · '+E(crs.school)+'</span><span class="mono">已学完 '+cDone+' / '+crs.n+'</span></div><div class="mi-title">'+E(crs.title)+'</div><div class="monolith-bar" aria-hidden="true"><span class="d" style="width:'+dPct+'%"></span><span class="p" style="width:'+pPct+'%"></span></div><div class="mi-sub">'+(crs.nx?'下一讲：'+E(crs.nx.label)+' '+E(crs.nx.title)+' →':'进入课程 →')+'</div></a>';
  }
  secBox.innerHTML=sh;
 }
 if(ratioEl){
  var doneN=Object.keys(R.items).filter(isLearnedId).length;
  ratioEl.textContent='已学完 '+doneN+' / '+TD.totalItems;
 }
 var due=[].concat(G.over,G.today,G.seen);
 if(revBox){
  if(!due.length){
   var nx=G.later[0],ni=nx&&R.items[nx.item];
   revBox.innerHTML='<div class="monolith-review-head"><span>间隔复习</span><span class="ok-state"><span class="ok-dot" aria-hidden="true"></span>今天没有到期的复习 '+__ic('party-popper',14)+'</span></div>'+(ni?'<div style="margin-top:6px;font-size:12px;color:var(--obsidian-ink-3)">下一次 '+E(mdStr(nx.date))+'：'+E(ni.title)+'</div>':'');
  }else{
   var pendingN=G.over.length+G.today.length;
   var rowsHtml=due.map(function(r){
    var it=R.items[r.item];if(!it)return '';
    var q=R.queue.find(function(x){return x.item===r.item});
    var learned=iso(q&&q.learned)||iso(doneOf(it.href))||'';
    var when=learned?mdStr(learned)+' 学完 · ':'';
    var sub=(it.col?it.col+' · ':'')+(it.label?it.label+' · ':'')+when+'第 '+r.day+' 天复习'+(r.n>1?' · 积压 '+r.n+' 次':'');
    var meta=r.late>0?('逾期 '+r.late+' 天'):'今天到期';
    var on=!!r.on;
    var act=on?'取消本次复习：':'标为已复习：';
    return '<div class="row monolith-rev-row'+(on?' on':'')+'"><button type="button" class="td-ck" data-id="rev:'+E(r.item)+'" aria-pressed="'+(on?'true':'false')+'" aria-label="'+act+E(it.title)+'">'+(on?'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>':'')+'</button><div class="rev-body"><a class="rev-title" href="'+E(it.href)+'">'+E(it.title)+'</a><span class="rev-sub">'+E(sub)+'</span><span class="rev-meta">'+E(meta)+'</span></div></div>';
   }).join('');
   revBox.innerHTML='<div class="monolith-review-head"><span>间隔复习</span><span style="color:#eb846c;font-weight:600">'+(pendingN?pendingN+' 篇到期':'今日已复习')+'</span></div><div class="monolith-rev-list">'+rowsHtml+'</div>';
  }
 }
 var saved=tdLoad(),ckBtns=[].slice.call(document.querySelectorAll('.td-ck')),doneCk=0;
 ckBtns.forEach(function(b){
  var id=b.getAttribute('data-id')||'';
  var isRev=id.indexOf('rev:')===0;
  var on=isRev?(b.getAttribute('aria-pressed')==='true'):!!saved[id];
  if(!isRev){
   b.setAttribute('aria-pressed',on?'true':'false');
   var lbl=b.querySelector('.chk-lbl');if(lbl)lbl.textContent=on?'今日已读':'标为看过';
  }
  if(on)doneCk++;
  b.onclick=function(){
   if(isRev){var rid=id.slice(4),prev=revMap(rid);toggleRev(rid);var next=revMap(rid);bucket();renderToday(id);if(window.PROG&&PROG.onReview)PROG.onReview(rid,prev,next);return}
   var o=tdLoad();if(o[id])delete o[id];else o[id]=1;tdSave(o);renderToday(id);
  };
 });
 var prog=document.querySelector('[data-td="prog"]');if(prog)prog.textContent=ckBtns.length?('今日已读 '+doneCk+' / '+ckBtns.length):'';
 var fin=document.querySelector('[data-td="fin"]');if(fin)fin.hidden=!(ckBtns.length&&doneCk===ckBtns.length);
 if(focusId){var nb=document.querySelector('.td-ck[data-id="'+focusId.replace(/"/g,'')+'"]');if(nb)nb.focus()}
}
bucket();renderToday();
/* 云端进度：生成页里嵌的 review.json 是构建那一刻的，打开首页时再读一次仓库里的 data/review.json */
function mergeCloud(doc){if(!doc||!Array.isArray(doc.queue))return;var by={};doc.queue.forEach(function(c){if(c&&c.item)by[c.item]=c});
 var next=BAKED.map(function(q){var c=by[q.item];if(!c)return JSON.parse(JSON.stringify(q));var n=JSON.parse(JSON.stringify(q));var cl=iso(c.learned)||'';if(cl)n.learned=cl;else delete n.learned;
  if(iso(c.joined)){n.joined=c.joined;n.reviews=JSON.parse(JSON.stringify(c.reviews||[]));}else{delete n.joined;n.reviews=[];}
  if(typeof c.joinAt==='string'&&c.joinAt)n.joinAt=c.joinAt;else delete n.joinAt;return n});
 next.forEach(function(q){var local=joinMap(q.item),j=EFFJOIN(q,local),ca=Date.parse(q.joinAt||'')||0;
  if(local&&local.at<=ca){try{localStorage.removeItem('rev-join:'+q.item)}catch(e){}}
  if(!j){try{localStorage.removeItem('rev-done:'+q.item);localStorage.removeItem('rev-op:'+q.item)}catch(e){}return}
  var m=revMap(q.item),o=opsMap(q.item),mc=0,oc=0;(q.reviews||[]).forEach(function(r){var ra=Date.parse(r.at||'')||0;if(!ra)return;var op=o[r.day];if(op&&+op.at>ra)return;if(op){delete o[r.day];oc=1}if(!r.done&&m[r.day]){delete m[r.day];mc=1}});if(mc)revPut(q.item,m);if(oc)opsPut(q.item,o)});
 plan(next);bucket();renderToday()}
window.addEventListener('prog-doc',function(e){mergeCloud(e.detail)});
function loadCloud(){var tk='';try{tk=localStorage.getItem('fav:token')||''}catch(e){}var base=new URL(typeof __R==='string'?__R:'index.html',location.href);
 var pub=function(){return fetch(new URL('data/review.json?t='+Date.now(),base).href,{cache:'no-store'}).then(function(r){return r.ok?r.json():null})};
 var dec=function(j){return j&&j.content?JSON.parse(decodeURIComponent(escape(atob(String(j.content).replace(/\\s/g,''))))):null};
 var p=tk?fetch('https://api.github.com/repos/ww880412/learning/contents/data/review.json?ref=main&t='+Date.now(),{headers:{Authorization:'Bearer '+tk,Accept:'application/vnd.github+json'},cache:'no-store'}).then(function(r){return r.ok?r.json().then(dec):pub()}).catch(pub):pub();
 return p.then(mergeCloud).catch(function(){}).then(function(){window.__cloudReady=1})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',loadCloud);else loadCloud();`;
  stage(f, page(f, '首页', 'home', body, script));
}

// ---- 我的收藏（数据在 favorites.json，由 assets/favorites.js 读写） ----
export function renderFavorites({ stage, page, ic }) {
  const f = 'favorites/index.html';
  const body = `<div class="crumb"><a href="../index.html">首页</a> <span>/</span> <span>我的收藏</span></div>
<section class="page-intro"><div><span class="eyebrow-tag" style="display:block;margin-bottom:8px">个人索引与同步</span><h1>收藏的页面、简报和海报</h1><p class="intro-lead">在任意页面点 ${ic('star', 14)} 收藏。收藏存在仓库的 <code>favorites.json</code>（公开，只存标题、链接和标签）。学完、加入复习和今日复习写进 <code>data/review.json</code>。这几件事共用下面这一枚令牌。</p></div></section>
<div id="tkhint"></div>
<div class="fbar"><input id="fq" type="search" placeholder="搜索标题、标签、备注"><select id="ft"><option value="">全部类型</option></select></div>
<div class="chips" id="ftags"></div><div id="fcount" style="font-size:13px;color:var(--ink-3);margin:14px 0 8px"></div><div class="list" id="flist"><div class="empty"><b>加载中…</b></div></div>
<details class="panel" id="settings"><summary>${ic('settings', 15)} 同步设置 <span class="s" id="tkstate"></span></summary><div class="pb">
<div class="tkrow"><input id="tk" type="password" autocomplete="off" placeholder="粘贴 github_pat_ 开头的令牌"><button id="tksave" class="pri">保存</button><button id="tkclear">清除</button></div>
<ol><li>电脑上打开 GitHub，右上角头像 → <b>Settings</b> → 左侧最下面 <b>Developer settings</b> → <b>Personal access tokens</b> → <b>Fine-grained tokens</b> → <b>Generate new token</b>。</li><li>Token name 填「学习站同步」，Expiration 选一个期限（比如 1 年）。</li><li>Repository access 选 <b>Only select repositories</b>，只勾 <code>ww880412/learning</code>。</li><li>Permissions → Repository permissions 里找到 <b>Contents</b>，改成 <b>Read and write</b>，其他保持不动。</li><li>点 <b>Generate token</b>，复制那串 <code>github_pat_…</code>，粘贴到上面的框里点「保存」。每个浏览器（手机、电脑）各做一次。令牌只留在这个浏览器里，用来同步收藏和学习进度（学完、今日复习），不会上传到别的服务器。</li></ol></div></details>`;
  const script = `window.__favRender=function(L){var q=document.getElementById('fq'),t=document.getElementById('ft'),tg=document.getElementById('ftags'),out=document.getElementById('flist');if(!out)return;var TN={'x-brief':'X 简报','poster':'X 海报','concept':'概念卡','course':'公开课','page':'页面'};var types=[...new Set(L.map(x=>x.type||'page'))];var cur=t.value;t.innerHTML='<option value="">全部类型</option>'+types.map(x=>'<option value="'+x+'">'+(TN[x]||x)+'</option>').join('');t.value=types.includes(cur)?cur:'';var tags=[...new Set(L.flatMap(x=>x.tags||[]))];var on=window.__ftag||'';tg.innerHTML=tags.map(x=>'<a class="chip'+(x===on?' more':'')+'" href="#" data-t="'+x.replace(/"/g,'&quot;')+'">#'+x.replace(/</g,'&lt;')+'</a>').join('');tg.querySelectorAll('a').forEach(a=>a.onclick=e=>{e.preventDefault();window.__ftag=window.__ftag===a.dataset.t?'':a.dataset.t;__favRender(FAV.list())});var k=q.value.trim().toLowerCase();var R=L.filter(x=>(!t.value||(x.type||'page')===t.value)&&(!on||(x.tags||[]).includes(on))&&(!k||[x.title,x.note,(x.tags||[]).join(' '),x.url].join(' ').toLowerCase().includes(k)));document.getElementById('fcount').textContent='共 '+L.length+' 条'+(R.length!==L.length?'，筛出 '+R.length+' 条':'');var E=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);var OK=u=>{try{var x=new URL(String(u||''),location.href).protocol;return x==='http:'||x==='https:'}catch(e){return false}};var A=(u,t,ext)=>OK(u)?'<a href="'+E(u)+'"'+(ext?' target="_blank" rel="noopener"':'')+'>'+t+'</a>':'<span>'+t+'</span>';out.innerHTML=R.length?R.map((x,i)=>'<div class="row"><span class="tag">'+E(TN[x.type]||x.type||'页面')+'</span><span class="t">'+A(x.url,E(x.title||x.url),/^https?:/.test(x.url))+''+((x.tags||[]).length?'<div style="font-weight:400;font-size:13px;color:var(--meta)">'+x.tags.map(y=>'#'+E(y)).join(' ')+'</div>':'')+(x.page&&OK(x.page)?'<div style="font-weight:400;font-size:13px"><a href="'+E(x.page)+'">在简报里看 →</a></div>':'')+(x.x&&OK(x.x)?'<div style="font-weight:400;font-size:13px"><a href="'+E(x.x)+'" target="_blank" rel="noopener">X 原帖 →</a></div>':'')+'</span><span class="d">'+E((x.added_at||'').slice(0,10))+'</span><button class="fav-b on" data-i="'+i+'" title="取消收藏">★</button></div>').join(''):'<div class="empty"><b>'+(L.length?'没有符合条件的收藏':'还没有收藏')+'</b>'+(L.length?'':'在任意页面点 '+__ic('star',13)+' 就能收藏')+'</div>';out.querySelectorAll('button[data-i]').forEach(b=>b.onclick=async()=>{if(!FAV.token()){FAV.toast('先打开下面的「同步设置」填令牌');return}if(!confirm('取消收藏「'+R[b.dataset.i].title+'」？'))return;b.style.opacity=.3;try{await FAV.toggleItem(R[b.dataset.i]);FAV.toast('已取消收藏')}catch(e){FAV.toast('没保存成功：'+e.message)}})};
document.getElementById('fq').oninput=document.getElementById('ft').onchange=()=>window.FAV&&__favRender(FAV.list());
function tks(){var t=window.FAV&&FAV.token();document.getElementById('tkstate').textContent=t?'已设置 ✓（…'+t.slice(-4)+'）':'未设置';document.getElementById('tkhint').innerHTML=t?'':'<p class="fhint">这个浏览器还没设置同步：收藏、学完和复习勾选都只留在这台设备。<a href="#settings" onclick="document.getElementById(\\'settings\\').open=true">去同步设置 →</a></p>';}
function openS(){if(location.hash==='#settings')document.getElementById('settings').open=true}window.addEventListener('hashchange',openS);openS();
document.getElementById('tksave').onclick=()=>{var v=document.getElementById('tk').value.trim();if(!/^(github_pat_|ghp_)/.test(v)){alert('看起来不是 GitHub 令牌，应以 github_pat_ 开头');return}FAV.setToken(v);document.getElementById('tk').value='';tks();FAV.toast('已保存令牌')};
document.getElementById('tkclear').onclick=()=>{FAV.setToken('');tks();FAV.toast('已清除令牌')};
document.addEventListener('DOMContentLoaded',tks);`;
  stage(f, page(f, '我的收藏', 'favorites', body, script));
}
