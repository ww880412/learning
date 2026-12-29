import fs from 'node:fs';
import path from 'node:path';
import { esc, rel, emptyBox } from '../shell.mjs';

const STATE_CLS = { '未开始': '', '进行中': 'blue', '已学完': 'green', '已掌握': 'purple' };
const statusTag = s => `<span class="tag st ${STATE_CLS[s] ?? ''}">${s === '未开始' ? '未开始学' : esc(s)}</span>`;
const cleanNote = s => String(s || '')
  .replace(/[·。；;\s]*(?:精读明文[^。；;]*[。；;]?)/g, '。')
  .replace(/[·。；;\s]*(?:动图版精读|精读版(?:待加密|[^：:]*))[：:][^\s。；;]*-close\.html[。；;]?/g, '。')
  .replace(/[^\s。；;]*-close\.html/g, '')
  .replace(/[^\s。；;]*_private\/[^\s。；;]*/g, '')
  .replace(/。{2,}/g, '。')
  .replace(/^[·。；;\s]+|[·。；;\s]+$/g, '')
  .trim();

// ---- 栏目页 + 主题页（V4 活版书房：公开课行卷 + 文章筛选列表） ----
export function renderColumns({ ROOT, stage, page, ic }, { columns, groups, items, concepts, colById },
                              { pages, stateOf, startedPage, countBy, lessonSecs }) {
  const tagOf = it => statusTag(stateOf(it));
  const progBar = arr => { const n = arr.length, c = countBy(arr), done = c['已学完'] + c['已掌握']; return `<div class="prog" data-k="prog" data-ids="${arr.map(i=>i.id).join(',')}"><div class="bar"><i class="g" style="width:${n ? c['已掌握'] / n * 100 : 0}%"></i><i class="l" style="width:${n ? c['已学完'] / n * 100 : 0}%"></i><i class="b" style="width:${n ? c['进行中'] / n * 100 : 0}%"></i></div><span>已学完 ${done}/${n}${c['已掌握'] ? ` · 已掌握 ${c['已掌握']}` : ''}${c['进行中'] ? ` · 进行中 ${c['进行中']}` : ''}</span></div>`; };
  const conceptsByItem = new Map();
  for (const c of concepts) {
    for (const id of new Set(c.refs.map(r => r.item))) {
      if (!conceptsByItem.has(id)) conceptsByItem.set(id, []);
      conceptsByItem.get(id).push(c);
    }
  }
  const itemConcepts = id => conceptsByItem.get(id) || [];

  for (const c of columns) {
    const f = `${c.dir}/index.html`;
    const allCol = items.filter(i => i.column === c.id);
    const its = pages.filter(i => i.column === c.id);
    const gs = groups.filter(g => g.column === c.id);
    const essays = allCol.filter(i => !i.group);
    const pending = essays.filter(i => stateOf(i) === '未开始').sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const doneN = its.filter(i => ['已学完', '已掌握'].includes(stateOf(i))).length;
    const doingN = its.filter(i => stateOf(i) === '进行中').length;

    let body = `<div class="crumb"><a href="${rel(f, 'index.html')}">首页</a> <span>/</span> <span>${esc(c.title)}</span></div>
<section class="page-intro">
  <div>
    <h1>${esc(c.title)}</h1>
    <p class="intro-lead">${esc(c.desc)}${gs.length ? ` 共收录 ${gs.length} 个主题、${allCol.length} 讲（${its.length} 篇已做成学习页）。` : ` 共 ${allCol.length} 篇（${its.length} 篇已做成学习页）。`}</p>
  </div>
  <div class="intro-stats" aria-label="${esc(c.title)}学习统计">
    ${gs.length ? `<div><b>${gs.length}</b><span>门主题课</span></div>` : `<div><b>${allCol.length}</b><span>篇总计</span></div>`}
    <div><b>${its.length}</b><span>篇学习页</span></div>
    <div class="st-ok" data-k="done" data-ids="${its.map(i => i.id).join(',')}"><b>${doneN}</b><span>已学完</span></div>
    <div class="st-doing" data-k="doing" data-ids="${its.map(i => i.id).join(',')}"><b>${doingN}</b><span>进行中</span></div>
    ${pending.length ? `<div><b>${pending.length}</b><span>篇未开始学</span></div>` : ''}
  </div>
</section>`;

    if (!allCol.length && !gs.length) {
      body += emptyBox('还没有内容', `以后学到${esc(c.title)}的内容，会出现在这里。`);
    }

    // 公开课参考清单是用户自制静态页（courses/ai-agent-catalog/courses.html），不是第 6 门课：不进 items / review，勾选只在该页 localStorage。
    if (c.id === 'courses') {
      const cat = 'courses/ai-agent-catalog/courses.html';
      if (!fs.existsSync(path.join(ROOT, cat))) console.warn(`\n⚠️  warn: 缺少 ${cat}，公开课页的参考清单链接会 404。\n`);
      body += `<section class="catalog-ref-bar" id="course-catalog" aria-label="公开课参考清单">
  <div>
    <span class="eyebrow-tag" style="color:var(--warn)">参考清单 · 不计入进度</span>
    <h2>公开课参考清单</h2>
    <p>不是正在学的课，不进入复习队列。20 门、6 专题 + 综合，沿 2026-11-22 快照；勾选只留在这台浏览器。</p>
  </div>
  <a class="btn sm" href="${rel(f, cat)}">打开参考清单 →</a>
</section>`;
    }

    // 课程主题：V4 学术课表行卷（手机首屏紧凑显示多门课程）
    if (gs.length) {
      body += `<section class="course-ledger" aria-label="全部 ${gs.length} 门主题课">${gs.map(g => {
        const gall = items.filter(i => i.group === g.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        const gi = gall.filter(i => i.pageReady);
        const cnt = countBy(gall);
        const gDone = cnt['已学完'] + cnt['已掌握'];
        const gDoing = cnt['进行中'];
        const n = gall.length;
        const parts = g.title.split(' · ');
        const school = parts[0] || g.title;
        const thumbs = gi.filter(i => i.preview).slice(0, 2);
        const nx = gi.find(i => stateOf(i) === '进行中') || gi.find(startedPage);
        return `<a class="course-entry" href="${rel(f, g.dir + '/index.html')}">
  <div class="ce-code">
    <span class="ce-school">${esc(school)}</span>
    <span class="ce-term">${n} 讲${cnt['未开始'] ? ` · ${cnt['未开始']} 讲未开始学` : ''}</span>
  </div>
  <div class="ce-body">
    <h2 class="ce-title">${esc(g.title)}</h2>
    <p class="ce-desc">${esc(g.desc)}</p>
    <div class="prog ce-prog-wrap" data-k="prog" data-ids="${gall.map(i => i.id).join(',')}">
      <div class="thin-bar bar"><i class="g" style="width:${n ? (cnt['已掌握'] / n * 100).toFixed(1) : 0}%"></i><i class="l" style="width:${n ? (cnt['已学完'] / n * 100).toFixed(1) : 0}%"></i><i class="b" style="width:${n ? (gDoing / n * 100).toFixed(1) : 0}%"></i></div>
      <span class="ce-prog-txt">已学完 ${gDone}/${n}${gDoing ? ` · 进行中 ${gDoing}` : ''}${nx ? ` · 下一讲 ${esc(nx.label)}` : ''}</span>
    </div>
    ${thumbs.length ? `<div class="ce-thumbs" aria-hidden="true">${thumbs.map(t => `<img src="${rel(f, t.preview)}" alt="" loading="lazy">`).join('')}</div>` : ''}
  </div>
  <div class="ce-side">
    <span class="ce-count">${gi.length} 篇学习页</span>
    <span class="ce-go">进入课程 →</span>
  </div>
</a>`;
      }).join('')}</section>`;
    }

    // 散篇与待学：V4 可筛选文选目录（最新开始在前）
    const loose = essays.filter(i => stateOf(i) !== '未开始').sort((a, b) => String(b.start || '').localeCompare(String(a.start || '')) || (b.order ?? 0) - (a.order ?? 0));
    const combined = [...loose, ...pending];
    if (combined.length) {
      const looseDone = loose.filter(i => ['已学完', '已掌握'].includes(stateOf(i))).length;
      const looseDoing = loose.filter(i => stateOf(i) === '进行中').length;
      const rowHtml = it => {
        const st = stateOf(it);
        const cat = st === '未开始' ? 'todo' : (['已学完', '已掌握'].includes(st) ? 'done' : 'doing');
        const href = /^https?:/.test(it.href) ? it.href : rel(f, it.href);
        const extAttr = /^https?:/.test(it.href) ? ' target="_blank" rel="noopener"' : '';
        const start = st !== '未开始' && it.start;
        const secs = it.pageReady && start ? lessonSecs(it) : 0;
        const date = start ? `开始于 ${esc(start)}${secs ? ` · ${secs} 节` : ''}` : esc(it.date);
        const note = cleanNote(it.note);
        const hay = `${it.label || ''} ${it.title || ''} ${note} ${st}`;
        return `<article class="essay-row row${it.preview ? ' has-thumb' : ''}" data-filter-item data-cats="${cat}" data-hay="${esc(hay)}">
  ${it.preview ? `<div class="essay-thumb"><a href="${esc(href)}"${extAttr}><img src="${rel(f, it.preview)}" alt="" loading="lazy"></a></div>` : ''}
  <div>
    <div class="essay-row-meta">
      <span class="essay-author">${esc(it.label)}</span>
      ${statusTag(st)}
${date ? `      <span class="tnum">${date}</span>` : ''}
    </div>
    <h3><a href="${esc(href)}"${extAttr}>${esc(it.title)}</a></h3>
    ${note ? `<p class="essay-desc">${esc(note)}</p>` : ''}
  </div>
  <div class="syl-actions">
    ${it.pageReady && cat !== 'todo' ? `<button type="button" class="rev-join" data-item="${esc(it.id)}">加入复习</button>` : ''}
    <a class="text-link" href="${esc(href)}"${extAttr}>${it.pageReady ? (['已学完', '已掌握'].includes(st) ? '复习 →' : '打开阅读 →') : '看原文 →'}</a>
  </div>
</article>`;
      };
      body += `<section data-filter-scope aria-labelledby="h-col-list" style="margin-top:${gs.length ? '44px' : '0'}">
  <div class="sec-head">
    <h2 id="h-col-list">文选目录 <span class="sec-sub">${essays.filter(i => i.pageReady).length} 篇学习页</span></h2>
    <span class="quiet-link tnum" data-filter-count>显示 ${combined.length} / ${combined.length}</span>
  </div>
  <div class="catalogue-controls">
    <div class="filter-tabs" role="group" aria-label="按学习状态筛选">
      <button type="button" class="filter-tab" data-filter-tab="all" aria-pressed="true">全部（${combined.length}）</button>
      ${looseDoing ? `<button type="button" class="filter-tab" data-filter-tab="doing" aria-pressed="false">进行中（${looseDoing}）</button>` : ''}
      ${looseDone ? `<button type="button" class="filter-tab" data-filter-tab="done" aria-pressed="false">已学完（${looseDone}）</button>` : ''}
      ${pending.length ? `<button type="button" class="filter-tab" data-filter-tab="todo" aria-pressed="false">未开始学（${pending.length}）</button>` : ''}
    </div>
    <label class="search-line">
      ${ic('search', 15, 'ic')}
      <input type="search" data-filter-input placeholder="按作者或标题筛选…" aria-label="筛选${esc(c.title)}">
    </label>
  </div>
  <div class="essay-list" data-filter-group>${combined.map(rowHtml).join('')}</div>
  <p data-filter-empty hidden style="margin:24px 0 0;color:var(--ink-3);font-size:14.5px">没有匹配的文章，请更换筛选条件。</p>
</section>`;
    }

    // 长文分主线：item.threads
    for (const i of loose.filter(x => x.threads?.length)) {
      body += `<div class="kicker">${esc(i.label)} · 分主线学 <span class="n">${i.threads.length} 条</span></div><div class="sub">${esc(i.title)}</div><div class="list"><div class="row"><span class="tag blue">导读</span><span class="t"><a href="${rel(f, i.href)}">全文导读：主线怎么连起来</a></span></div>${i.threads.map(t => `<div class="row"><span class="tag">${esc(t.label)}</span><span class="t"><a href="${rel(f, t.href)}">${esc(t.title)}</a><div style="font-weight:400;font-size:14px;color:var(--ink-2)">${esc(t.conclusion)}</div></span><span class="d">${esc(t.range)} · ${t.cards} 张</span></div>`).join('')}</div>`;
    }
    stage(f, page(f, c.title, c.id, body));
  }

  for (const g of groups) {
    const f = `${g.dir}/index.html`;
    const c = colById[g.column];
    const gall = items.filter(i => i.group === g.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const gi = gall.filter(i => i.pageReady);
    // 保持未开始的讲次在原来的紧凑列表中，逐讲判断入口。
    const started = gall.filter(startedPage);
    const gp = gall.filter(i => !startedPage(i));
    const pendingN = gall.filter(i => stateOf(i) === '未开始').length;
    const officialN = gall.length - gi.length;
    const ext = h => /^https?:/.test(h) ? h : rel(f, h);
    const doneN = gi.filter(i => ['已学完', '已掌握'].includes(stateOf(i))).length;
    const doingN = gi.filter(i => stateOf(i) === '进行中').length;
    const gConcepts = [...new Set(gi.flatMap(i => itemConcepts(i.id).map(x => x.id)))];
    const featLecs = started.filter(i => i.preview);
    const sylLecs = started.filter(i => !i.preview);
    const lectureMeta = i => {
      const secs = lessonSecs(i);
      return [i.start ? `开始于 ${esc(i.start)}` : esc(i.date), secs && `${secs} 节`].filter(Boolean).join(' · ');
    };

    const rowsHtml = rs => `<div class="list">${rs.map(r => `<div class="row">${r.tag ? `<span class="tag ${r.tagc || ''}">${esc(r.tag)}</span>` : ''}${r.st ? statusTag(r.st) : ''}<span class="t"><a href="${esc(ext(r.href))}"${/^https?:/.test(r.href) ? ' target="_blank" rel="noopener"' : ''}>${esc(r.title)}</a>${r.note ? `<div style="font-weight:400;font-size:14px;color:var(--ink-2)">${esc(r.note)}</div>` : ''}</span>${r.d ? `<span class="d">${esc(r.d)}</span>` : ''}</div>`).join('')}</div>`;

    const body = `<div class="crumb"><a href="${rel(f, 'index.html')}">首页</a> <span>/</span> <a href="${rel(f, c.dir + '/index.html')}">${esc(c.title)}</a> <span>/</span> <span>${esc(g.title)}</span></div>
<section class="page-intro">
  <div>
    <span class="eyebrow-tag" style="display:block;margin-bottom:8px">${esc(c.title)} · 主题</span>
    <h1>${esc(g.title)}</h1>
    <p class="intro-lead">${esc(g.desc)}${g.source ? ` 课程网站：<a href="${esc(g.source)}" target="_blank" rel="noopener">${esc(g.source.replace(/^https?:\/\//, ''))}</a>` : ''}</p>
    <div style="margin-top:14px">${progBar(gall)}</div>
  </div>
  <div class="intro-stats">
    <div><b>${gi.length}</b><span>讲学习页</span></div>
    <div class="st-ok" data-k="done" data-ids="${gi.map(i => i.id).join(',')}"><b>${doneN}</b><span>已学完</span></div>
    <div class="st-doing" data-k="doing" data-ids="${gi.map(i => i.id).join(',')}"><b>${doingN}</b><span>进行中</span></div>
    ${pendingN ? `<div><b>${pendingN}</b><span>讲未开始学</span></div>` : `<div><b>${gConcepts.length}</b><span>相关概念卡</span></div>`}
  </div>
</section>
${(g.intro || []).length ? `<section style="margin-bottom:36px"><div class="sec-head"><h2>课程简介 <span class="sec-sub">只写官方资料里有的</span></h2></div><div class="list">${g.intro.map(x => `<div class="row"><span class="t" style="font-weight:400">${esc(x.text)}</span>${x.cite ? `<a class="tag blue" href="${esc(x.cite)}" target="_blank" rel="noopener">出处</a>` : ''}</div>`).join('')}</div></section>` : ''}
${featLecs.length ? `<section aria-label="含交互预览图讲次"><div class="sec-head"><h2>含交互预览图讲次 <span class="sec-sub">实景预览图 · ${featLecs.length} 讲</span></h2></div><div class="featured-lectures">${featLecs.map(i => {
    const st = stateOf(i), href = rel(f, i.href);
    return `<article class="lec-visual-card card"><div class="lec-visual-img"><a href="${esc(href)}"><img src="${rel(f, i.preview)}" alt="${esc(i.label)} 预览图" loading="lazy"></a></div><div class="lec-visual-body"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span class="mono" style="font-size:13px;font-weight:700;color:var(--cinnabar)">${esc(i.label)}</span>${statusTag(st)}</div><h3><a href="${esc(href)}">${esc(i.title)}</a></h3><p>${esc(cleanNote(i.note))}</p><div class="lec-foot"><span class="tnum">${lectureMeta(i)}</span><div style="display:flex;gap:10px;align-items:center"><button type="button" class="rev-join" data-item="${esc(i.id)}">加入复习</button><a class="text-link" href="${esc(href)}">${['已学完', '已掌握'].includes(st) ? '复习 →' : '继续学 →'}</a></div></div></div></article>`;
  }).join('')}</div></section>` : ''}
${sylLecs.length ? `<section aria-label="讲次大纲"><div class="sec-head"><h2>${featLecs.length ? '后续讲次大纲' : '按讲次'} <span class="sec-sub">一讲一页，按顺序学 · ${sylLecs.length} 讲</span></h2></div><div class="syllabus-list">${sylLecs.map(i => {
    const st = stateOf(i), href = rel(f, i.href);
    return `<article class="syllabus-row row"><div class="syl-no">${esc(i.label)}</div><div class="syl-body"><h3><a href="${esc(href)}">${esc(i.title)}</a></h3><p>${esc(cleanNote(i.note))}</p><div class="syl-meta">${statusTag(st)}<span class="tnum">${lectureMeta(i)}</span></div></div><div class="syl-actions"><button type="button" class="rev-join" data-item="${esc(i.id)}">加入复习</button><a class="text-link" href="${esc(href)}">${['已学完', '已掌握'].includes(st) ? '复习 →' : '开始学 →'}</a></div></article>`;
  }).join('')}</div></section>` : ''}
${gp.length ? `<section style="margin-top:44px" aria-label="待学讲次"><div class="sec-head"><h2>${started.length ? '其余讲次' : '全部讲次'} <span class="sec-sub">${gp.length} 讲${officialN ? ` · ${officialN} 讲仅有官方资料` : ''}</span></h2></div>${g.planNote ? `<p style="margin:-12px 0 16px;color:var(--ink-2);font-size:14px">${esc(g.planNote)}</p>` : ''}<div class="syllabus-list">${gp.map(i => `<article class="syllabus-row row"><div class="syl-no" style="color:var(--ink-3)">${esc(i.label)}</div><div class="syl-body"><h3><a href="${esc(ext(i.href))}"${/^https?:/.test(i.href) ? ' target="_blank" rel="noopener"' : ''}>${esc(i.title)}</a></h3>${i.note ? `<p>${esc(cleanNote(i.note))}</p>` : ''}<div class="syl-meta">${tagOf(i)}${i.date ? `<span class="tnum">${esc(i.date)}</span>` : ''}</div></div><div class="syl-actions"><a class="quiet-link" href="${esc(ext(i.href))}"${/^https?:/.test(i.href) ? ' target="_blank" rel="noopener"' : ''}>${i.pageReady ? '开始学 →' : '官方资料 →'}</a></div></article>`).join('')}</div></section>` : ''}
${(g.sections || []).map(sec => `<section style="margin-top:44px"><div class="sec-head"><h2>${esc(sec.kicker)}${sec.sub ? ` <span class="sec-sub">${esc(sec.sub)}</span>` : ''}</h2></div>${sec.note ? `<p style="margin:-12px 0 16px;color:var(--ink-2);font-size:14px">${esc(sec.note)}</p>` : ''}${rowsHtml(sec.rows)}</section>`).join('')}
${gi.map(i => { const cs = itemConcepts(i.id); return cs.length ? `<section class="home-band"><div class="sec-head"><h2>${esc(i.label)} 本课概念 <span class="sec-sub">${cs.length} 张关联概念卡</span></h2><a class="quiet-link" href="${rel(f, 'glossary.html')}">概念卡栏目（${concepts.length} 张）→</a></div><div class="concept-strip">${cs.map(x => `<a class="concept-link" href="${rel(f, 'concepts/' + x.id + '.html')}">${esc(x.term)}</a>`).join('')}</div></section>` : ''; }).join('')}`;
    stage(f, page(f, g.title, c.id, body));
  }
}
