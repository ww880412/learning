import fs from 'node:fs';
import path from 'node:path';
import { esc, rel } from '../shell.mjs';
import { archiveNav, archiveRedirect, grp, radarHref } from './shared.mjs';

// 首选和周报页共享文件列表与分行结果。没有雷达数据时，找到首选后不再读旧周报。
export function radarWeeks(ROOT) {
  const dir = path.join(ROOT, 'data', 'radar-weekly');
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter(x => /^\d{4}-\d{2}-\d{2}\.md$/.test(x)).sort().reverse();
  return files.map(file => {
    let lines;
    return {
      d: file.slice(0, 10),
      get lines() { return lines ??= fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r/g, '').split('\n'); },
    };
  });
}

// 雷达「本周首选」：取最新一份周报「结论先说」第 1 条（首页与雷达页共用）
export function readRadarPick(ROOT, weeks = radarWeeks(ROOT)) {
  const plain = t => t.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|`/g, '').trim();
  for (const { d, lines: L } of weeks) {
    const k = L.findIndex(l => /^\*\*结论先说\*\*$/.test(l.trim())); if (k < 0) continue;
    const nx = L.slice(k + 1).filter(l => l.trim());
    const m = nx[0]?.trim().match(/^1\.\s+(.*)$/); if (!m) continue;
    const why = (nx[1] && /^\s+解决什么[：:]/.test(nx[1])) ? plain(nx[1].trim().replace(/^解决什么[：:]\s*/, '')) : '';
    const t = plain(m[1]), cut = why ? -1 : t.search(/[：:。]/);
    return { d, href: `radar/weekly/${d}.html`, name: cut > 0 ? t.slice(0, cut) : t, title: '本周首选：' + (cut > 0 ? t.slice(0, cut) : t), sub: why || (cut > 0 ? t.slice(cut + 1).trim() : '') };
  }
  return null;
}

// ---- Agent 工作台雷达（数据 data/radar.json，由 scripts/sync-radar.mjs 从雷达 bot 的 refs.json 同步） ----
export function renderRadar({ ROOT, stage, page, ic, about }, RADAR, XR, rdPick, weeks = radarWeeks(ROOT)) {
  const f = 'radar/index.html';
  const E = RADAR.entries, TH = RADAR.themes;
  const wkInline = t => { const re = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:[^)\s]+)\)|(?<![*\w])\*([^*\n]+)\*(?!\*)/g; let o = '', i = 0, m; t = String(t);
    while ((m = re.exec(t))) { o += esc(t.slice(i, m.index)); o += m[1] != null ? `<b>${wkInline(m[1])}</b>` : m[2] != null ? `<code>${esc(m[2])}</code>` : m[3] != null ? `<a href="${esc(m[4])}" target="_blank" rel="noopener">${wkInline(m[3])}</a>` : `<i>${wkInline(m[5])}</i>`; i = m.index + m[0].length; }
    return o + esc(t.slice(i)); };
  const wkParse = lines => {
    const title = (lines[0] || '').replace(/^#\s*/, '').trim();
    const out = [], secs = [], quick = []; let stack = [], mode = '';
    const closeTo = d => { while (stack.length > d) { const t = stack.pop(); out.push(`</li></${t.tag}>`); } };
    for (const ln of lines.slice(1)) {
      const s = ln.trim();
      if (/^\*\*结论先说\*\*$/.test(s)) { closeTo(0); mode = 'q'; continue; }
      if (mode === 'q') { const m = s.match(/^\d+\.\s+(.*)$/); if (m) { quick.push(wkInline(m[1])); continue; } if (!s) continue;
        if (/^\s+\S/.test(ln) && quick.length) { const lb = s.match(/^(解决什么|抄哪一处|还要确认)[：:]\s*(.*)$/); quick[quick.length - 1] += lb ? `<span class="ql"><b>${lb[1]}</b>${wkInline(lb[2])}</span>` : '<br>' + wkInline(s); continue; }
        mode = ''; }
      if (!s) { closeTo(0); continue; }
      if (s.startsWith('## ')) { closeTo(0); secs.push(s.slice(3).trim()); out.push(`<h2 id="s${secs.length}">${wkInline(secs.at(-1))}</h2>`); continue; }
      if (s.startsWith('### ')) { closeTo(0); out.push(`<h3>${wkInline(s.slice(4))}</h3>`); continue; }
      const li = ln.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
      if (li) { const d = Math.floor(li[1].length / 2) + 1, tag = /\d/.test(li[2]) ? 'ol' : 'ul';
        if (stack.length >= d) { closeTo(d); if (stack.length === d) out.push('</li><li>' + wkInline(li[3])); else { out.push(`<${tag}><li>${wkInline(li[3])}`); stack.push({ tag }); } }
        else { while (stack.length < d) { out.push(`<${tag}><li>`); stack.push({ tag }); } out[out.length - 1] += wkInline(li[3]); }
        continue; }
      if (/^\s+\S/.test(ln) && stack.length) { out.push('<br>' + wkInline(s)); continue; }
      closeTo(0);
      const h = s.match(/^\*\*([^*]+)\*\*$/);
      out.push(h ? `<h3>${wkInline(h[1])}</h3>` : `<p>${wkInline(s)}</p>`);
    }
    closeTo(0); return { title, secs, quick, body: out.join('\n') };
  };
  const WK = weeks.map(({ d, lines }) => ({ d, ...wkParse(lines) }));
  WK.forEach((w, i) => {
    const wf = `radar/weekly/${w.d}.html`;
    const tabs = w.secs.map((t, k) => `<a href="#s${k + 1}">${esc(t)}</a>`).join('');
    const newer = i ? `<a href="${WK[i - 1].d}.html">← ${WK[i - 1].d}</a>` : '<span></span>';
    const older = i + 1 < WK.length ? `<a href="${WK[i + 1].d}.html">${WK[i + 1].d} →</a>` : '<span></span>';
    const b = `<div class="crumb"><a href="../../index.html">首页</a> <span>/</span> <a href="../index.html">雷达</a> <span>/</span> <span>周报 ${esc(w.d)}</span></div>
<section class="sheet"><span class="kk">${/^雷达周报/.test(w.title) ? `${esc(w.d)} 发布 · 日期均为北京时间` : `雷达周报 · ${esc(w.d)}（北京时间）`}</span><h1>${wkInline(w.title)}</h1>${w.quick.length ? `<div class="kk" style="margin:8px 0 4px">结论先说</div><ol class="quick">${w.quick.map(x => `<li>${x}</li>`).join('')}</ol>` : ''}</section>
<nav class="tabs">${tabs}</nav><section class="sheet">${w.body}</section><div class="pn">${newer}<a href="../index.html#weekly">周报目录</a>${older}</div>`;
    stage(wf, page(wf, w.title, 'radar', b));
  });
  const wkBlock = WK.length ? `<div class="kicker" id="weekly">周报 <span class="n">${WK.length}</span></div><div class="sub">每周一的雷达周报原文，含结论、各方向新东西、最值得抄的作业</div>
<div class="list rd-wk">${WK.map((w, k) => `<div class="row"><span class="tag${k ? '' : ' green'}">${esc(w.d)}</span><span class="t"><a href="weekly/${esc(w.d)}.html">${wkInline(w.title)}</a></span>${k ? '' : '<span class="d">最新</span>'}</div>`).join('')}</div>` : '';
  const latest = E.filter(e => e.added === RADAR.updated);
  const md = d => d ? esc(d.slice(5).replace('-', '/')) : '';
  const ext = ' target="_blank" rel="noopener"';
  // V4 雷达行卷条目：minmax(0, 1fr) + min-width:0 + 长路径/代码可读折行，390px/320px 零裁切
  const entry = e => {
    const links = XR.radar(e);
    return `<article class="radar-entry" id="r${e.id}" data-th="${esc(e.theme)}" data-new="${e.added === RADAR.updated ? 1 : 0}" data-q="${esc([e.name, e.repo, e.what, e.borrow].join(' ').toLowerCase())}">
  <div class="radar-id">
    <span class="radar-no">#${e.id}</span>
    ${e.verified ? `<span class="radar-stars">★ ${grp(e.stars)}</span>` : '<span class="radar-stars">未核实</span>'}
    ${e.added === RADAR.updated ? `<span class="st-mark cinnabar">新增 ${md(e.added)}</span>` : ''}
  </div>
  <div class="radar-body">
    <h3><a href="${esc(e.url)}"${ext}>${esc(e.name)}</a></h3>
    <div class="radar-meta mono">
      ${e.repo ? `<span><a href="https://github.com/${esc(e.repo)}"${ext}>${esc(e.repo)}</a></span>` : '<span>无仓库</span>'}
      ${e.verified ? `<span>${esc(e.license)}</span><span title="最近推送（北京时间）">推送 ${esc(e.pushed)}</span>${e.archived ? '<span class="tag amber">已归档</span>' : ''}` : ''}
    </div>
    <p class="radar-summary">${esc(e.what)}</p>
    <p class="radar-borrow"><b>可借鉴架构：</b>${esc(e.borrow)}</p>
    ${e.note ? `<p class="rd-note">${esc(e.note)}</p>` : ''}
    ${links.length ? `<p class="sa">${links.join(' ')}</p>` : ''}
    <details class="rd-src"><summary>来源 ${e.sources.length}</summary><ul>${e.sources.map(s => `<li><a href="${esc(s.url)}"${ext}>${esc(s.author)}</a>${s.date ? ` <span>转发于 ${esc(s.date)}</span>` : ''}</li>`).join('')}</ul></details>
  </div>
</article>`;
  };
  const newest = (a, b) => (b.added || '').localeCompare(a.added || '') || b.id - a.id;
  const directions = TH.map(t => ({
    ...t, entries: E.filter(e => e.theme === t.key).sort(newest),
  }));
  const routes = [...TH.map(t => ['t-' + t.key, t.key]), ...E.map(e => ['r' + e.id, e.theme])];
  const cards = directions.map(t => {
    const recent = t.entries.slice(0, 3).map(e =>
      `<a href="${esc(rel(f, radarHref(e)))}">${esc(e.name.split(/[（(]/)[0].trim() || e.name)}</a>`
    );
    return `<article class="card">
  <h3><a href="${t.key}.html">${esc(t.title)} · ${t.n} 条 →</a></h3>
  ${recent.length ? `<p>最新 · ${recent.join('、')}</p>` : ''}
</article>`;
  }).join('');
  const sc = RADAR.source.scanned || {};
  const batches = [...RADAR.batches].reverse().map(b => `<div class="row"><span class="tag${b.date === RADAR.updated ? ' green' : ''}">${esc(b.date)}</span><span class="t">${esc(b.label)}</span><span class="d">#${b.ids[0]}${b.ids[1] !== b.ids[0] ? '–#' + b.ids[1] : ''} · ${b.n} 条</span></div>`).join('');
  const spotlight = rdPick ? `<section class="radar-spotlight" aria-labelledby="h-radar-pick">
  <div>
    <span class="monolith-label">本周首选 · ${esc(rdPick.d)} 周报</span>
    <h2 id="h-radar-pick">${esc(rdPick.name)}</h2>
    ${rdPick.sub ? `<p>${esc(rdPick.sub)}</p>` : ''}
  </div>
  <div style="display:flex;flex-direction:column;align-items:flex-start;gap:10px">
    <span class="mono" style="font-size:12.5px;color:var(--obsidian-ink-3)">${md(RADAR.updated)} · 最近一次 · 新增 ${latest.length} 条</span>
    <a class="btn cinnabar sm" href="${rel(f, rdPick.href)}">阅读 ${esc(rdPick.d)} 周报全文 →</a>
  </div>
</section>` : '';
  const body = `<div class="crumb"><a href="../index.html">首页</a> <span>/</span> <span>${esc(RADAR.title)}</span></div>
<section class="page-intro"><div><span class="eyebrow-tag" style="display:block;margin-bottom:8px">${esc(RADAR.title)} · 更新 ${esc(RADAR.updated)} ${esc(RADAR.tz)}</span><h1>${esc(RADAR.subtitle)}</h1><p class="intro-lead">企业级 coding agent 工作台的开源参考。每个方向列出最近 3 条，进入方向页可搜索全部相关条目。</p></div>
<div class="intro-stats"><div><b>${E.length}</b><span>全库条目</span></div><div class="st-ok"><b>${E.filter(e => e.verified).length}</b><span>仓库已核实</span></div><div><b>${TH.filter(t => t.n).length}</b><span>个方向</span></div><div class="st-cinnabar"><b>${latest.length}</b><span>${md(RADAR.updated)} 新增</span></div></div></section>
${spotlight}
<section aria-labelledby="h-directions"><div class="sec-head"><h2 id="h-directions">按方向浏览</h2>${WK.length ? '<a class="quiet-link" href="#weekly">周报目录 →</a>' : ''}</div>
<div class="grid wide">${cards}</div></section>
${about(`<p>雷达 bot 从 ${esc(RADAR.source.account)} 的 X 时间线（${grp(sc.own_timeline_posts || 0)} 条，${esc(sc.date_range || '')}）、GitHub 搜索、Hacker News 和工程博客里挑出的开源项目与做法，按工具链方向分组，每条写清是什么、可以借鉴什么。${(() => { const gn = String(RADAR.source.githubNote || ''), d = (gn.match(/(\d{4}-\d\d-\d\d) ?全量刷新/) || gn.match(/抓取于 (\d{4}-\d\d-\d\d)/) || [])[1]; return d ? `星数、License、最近推送来自 GitHub API（抓取于 ${esc(d)}，日期为北京时间）；没写星数的是无仓库或仓库未核实。` : ''; })()}帖子里的效果数字是作者自述，没有复现。日期都是北京时间。</p>`)}
${wkBlock}
<details class="panel rd-log"><summary>${ic('history', 15)} 补录记录 <span class="s">${RADAR.batches.length} 次，首版 ${esc(RADAR.generated)}</span></summary><div class="pb"><div class="list">${batches}</div></div></details>
${archiveRedirect(routes)}`;
  stage(f, page(f, RADAR.title || '雷达', 'radar', body));

  const links = [{ key: 'index', title: '雷达总览', n: E.length }, ...TH];
  for (const { key, title, entries } of directions) {
    const file = `radar/${key}.html`;
    const top = entries.slice(0, 3), rest = entries.slice(3);
    const added = entries.filter(e => e.added === RADAR.updated).length;
    const content = `<div class="crumb"><a href="../index.html">首页</a> <span>/</span> <a href="index.html">雷达</a> <span>/</span> <span>${esc(title)}</span></div>
<section class="page-intro"><div><span class="eyebrow-tag">${esc(RADAR.title)} · ${esc(RADAR.updated)} 更新</span>
<h1 id="t-${key}">${esc(title)}</h1></div>
<div class="intro-stats"><div><b>${entries.length}</b><span>本方向条目</span></div><div><b>${entries.filter(e => e.verified).length}</b><span>仓库已核实</span></div></div></section>
${archiveNav('方向', key, links)}
<div class="rd-q"><label class="search-line">${ic('search', 15, 'ic')}<input id="rd-q" type="search" placeholder="搜本方向的项目名、仓库或关键词…" aria-label="搜索本方向条目"></label>
${added ? `<button type="button" class="chip" id="rd-new" aria-pressed="false">只看 ${md(RADAR.updated)} 新增<em>${added}</em></button>` : ''}<span id="rd-cnt"></span></div>
<section class="rd-sec" data-sec="${key}">
<div class="radar-ledger">${top.map(entry).join('')}</div>${rest.length ? `<details class="rd-more"><summary>展开其余 ${rest.length} 条</summary><div class="radar-ledger">${rest.map(entry).join('')}</div></details>` : ''}</section>
<div class="empty" id="rd-none" hidden><b>没有符合条件的条目</b>换个方向或关键词试试</div>`;
    stage(file, page(file, title + ' · 雷达', 'radar', content, directionFilter));
  }
}

const directionFilter = `(() => {
  const input = document.getElementById('rd-q');
  const button = document.getElementById('rd-new');
  const more = document.querySelector('.rd-more');
  const entries = document.querySelectorAll('.radar-entry');
  let fresh = false;
  function run() {
    const q = input.value.trim().toLowerCase();
    const filtering = !!q || fresh;
    let n = 0;
    entries.forEach(c => {
      c.hidden = (fresh && c.dataset.new !== '1') || !c.dataset.q.includes(q);
      if (!c.hidden) n++;
    });
    if (more) {
      more.hidden = !more.querySelector('.radar-entry:not([hidden])');
      more.open = filtering || !!more.querySelector(':target');
    }
    document.getElementById('rd-none').hidden = !!n;
    document.getElementById('rd-cnt').textContent = filtering ? '筛出 ' + n + ' 条' : '';
    if (button) {
      button.classList.toggle('on', fresh);
      button.setAttribute('aria-pressed', String(fresh));
    }
  }
  if (button) button.onclick = () => { fresh = !fresh; run(); };
  input.oninput = run;
  addEventListener('hashchange', () => {
    const target = document.querySelector('.radar-entry:target');
    if (target && target.hidden) {
      fresh = false;
      input.value = '';
      run();
      target.scrollIntoView();
    }
  });
  run();
})();`;
