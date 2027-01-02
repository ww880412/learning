import { cardAnchor } from '../practice-card.mjs';
import { esc, rel } from '../shell.mjs';

// ---- 最佳实践：与学习页共用页壳，独立于学习状态和复习队列 ----
export function renderPractices({ stage, page, ic }, practices, practiceCards, practiceLink) {
  const { topic, tracks, groups, enums } = practices;
  const entries = practices.entries.filter(e => e.publication === 'published');
  const samples = entries.filter(e => e.kind === 'practice');
  const refs = entries.filter(e => e.kind === 'reference');
  const byGroup = Object.fromEntries(groups.map(g => [g.id, g]));
  const byTrack = Object.fromEntries(tracks.map(t => [t.id, t]));
  const grouped = Object.fromEntries(groups.map(g => [g.id, practiceCards.filter(c => c.primary === g.id)]));
  const sourceCount = new Set(practiceCards.flatMap(c => c.sources.map(s => s.url))).size;
  const groupLabel = g => `${esc(byTrack[g.track].name)} / ${esc(g.name)}`;
  const icon = name => ic(name, 16, 'ic');
  const quickTitle = '实战提示词库';
  const crumb = tail => `<div class="crumb"><a href="../index.html">首页</a> / ${tail ? `<a href="index.html">${esc(topic.title)}</a> / ${tail}` : esc(topic.title)}</div>`;
  function output(file, title, body, filters = false) {
    const head = `<link rel="stylesheet" href="${rel(file, 'assets/practices.css')}">`
      + (filters ? `<script src="${rel(file, 'assets/practice-filters.js')}" defer></script>` : '');
    stage(file, page(file, title, 'practices', body, '', head));
  }
  function evidence(e) {
    const label = esc(enums.evidence[e.evidence]);
    if (e.evidence === 'self_tested') return `<span class="tag green">${label}</span>`;
    return `<span class="tag${e.evidence === 'others_tested' ? ' blue' : ''}">证据：${label}</span>`;
  }
  function tabs(attr) {
    const options = [['all', '全部'], ...tracks.map(t => [t.id, `${t.id} 轨 · ${t.name}`])];
    return `<div class="filter-tabs" role="group" aria-label="按轨道筛选">${options.map(([key, name]) =>
      `<button type="button" class="filter-tab" ${attr}="${esc(key)}" aria-pressed="${key === 'all'}">${esc(name)}</button>`
    ).join('')}</div>`;
  }
  const search = (attr, hint) => `<label class="search-line">${icon('search')}<input type="search" ${attr} placeholder="${hint}" aria-label="${hint}"></label>`;

  // 首页每组精选第一张速查卡，正本保留学习页自己的地址。
  function groupSection(g) {
    const cards = grouped[g.id], pick = cards[0], src = pick.sources[0];
    const reading = refs.filter(e => e.primary === g.id).map(e => {
      const r = e.refs.find(r => r.type === 'learning' && r.role === 'basis');
      return `<a class="pr-reading" href="../${esc(r.href)}">${icon('book-open')}<span>学习页正本 · ${esc(e.title)}<span class="sr-only"> ${esc(r.author)}</span></span></a>`;
    }).join('');
    const cross = samples.filter(e => e.secondary === g.id).map(e =>
      `<a class="pr-related" href="${rel(practiceLink.href, e.page)}">关联 ${esc(e.primary)} 样页 · ${esc(e.shortTitle || e.title)}</a>`
    ).join('');
    return `<section class="pr-entry" data-filter-item data-cats="${esc(g.track)}" id="g-${esc(g.id)}">
      <div class="pr-line"><h3><span class="pr-code">${esc(g.id)}</span>${esc(g.name)}</h3>
        <a class="pr-more" href="quick-reference.html?group=${esc(g.id)}">${cards.length} 张卡 ${icon('arrow-right')}</a></div>
      <a class="pr-pick" href="quick-reference.html#${cardAnchor(pick)}">${esc(pick.title)}</a>
      <p>${esc(pick.summary)}</p>
      <div class="pr-byline"><a href="${esc(src.url)}" target="_blank" rel="noopener noreferrer">${esc(src.author)} @${esc(src.handle)} ${icon('external-link')}</a> · ${esc(enums.evidence[pick.evidence])}</div>
      ${reading}${cross}
    </section>`;
  }
  function column(t) {
    const articles = samples.filter(e => byGroup[e.primary].track === t.id).map(e =>
      `<article class="pr-sample" data-filter-item data-cats="${esc(t.id)}">
        <div class="pr-line"><b>${esc(e.primary)} · 实践样页</b>${evidence(e)}</div>
        <h3><a href="${rel(practiceLink.href, e.page)}">${esc(e.title)} ${icon('arrow-right')}</a></h3>
        <p>${esc(e.summary)}</p>
      </article>`).join('');
    return `<section class="pr-column" data-filter-group>
      <h2><span class="pr-code">${esc(t.id)} 轨</span>${esc(t.name)}</h2>
      <p class="pr-question">${esc(t.question)}</p>
      ${articles}${groups.filter(g => g.track === t.id).map(groupSection).join('')}
    </section>`;
  }
  output(practiceLink.href, topic.title, `${crumb()}
    <header class="pr-mast">
      <div><h1>${esc(topic.title)}</h1>
        <p>${esc(topic.lead)}</p>
        <div class="pr-stats">${groups.length} 个分组　·　${samples.length} 篇实践样页　·　${refs.length} 个学习页正本</div></div>
      <a class="pr-open" href="quick-reference.html">
        <span>${sourceCount} 篇 X 原帖　/　${practiceCards.length} 张实践卡</span>
        <strong>${quickTitle} ${icon('arrow-right')}</strong>
        <span>按场景、状态、标签、关键词或作者筛选</span>
      </a>
    </header>
    <div data-filter-scope>
      <div class="pr-line pr-tools">${tabs('data-filter-tab')}${search('data-filter-input', '搜索本页精选、样页和正本')}</div>
      <div class="pr-columns">${tracks.map(column).join('')}</div>
      <p data-filter-empty hidden>本页没有匹配内容。<a href="quick-reference.html">搜索全部实践卡 →</a></p>
    </div>`);

  // 速查页的正文和筛选项都在构建时生成。
  function quickCard(c) {
    const g = byGroup[c.primary], id = cardAnchor(c);
    const status = c.status ?? '待试';
    const tags = c.tags.map(t => `<button type="button" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('');
    const sources = c.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">
      <span>${esc(s.author)} <span class="qr-handle">@${esc(s.handle)}</span></span>
      <span class="qr-out">X 原帖 ${icon('external-link')}</span></a>`).join('');
    return `<article class="qr-card" id="${id}" data-status="${status}" data-group="${esc(g.id)}" data-track="${esc(g.track)}">
      <div class="pr-line qr-meta"><span>${esc(g.id)} · ${groupLabel(g)}</span><span class="tag">${status}</span><span>${esc(enums.evidence[c.evidence])}</span></div>
      <h2><a href="#${id}" title="定位到这张卡">${esc(c.title)}</a></h2>
      <p>${esc(c.summary)}</p>
      <p class="qr-when"><b>适用</b>${esc(c.when)}</p>
      ${c.prompt ? `<div class="qr-prompt">
        <div class="pr-line">提示词 · 改写<button type="button" class="btn sm copy-code" aria-live="polite">复制提示词</button></div>
        <p>${esc(c.prompt)}</p>
      </div>` : ''}
      <div class="qr-tags">${tags}</div>
      <div class="qr-sources">${sources}</div>
    </article>`;
  }
  const tagCounts = new Map();
  for (const c of practiceCards) for (const t of c.tags) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
  const options = [...tagCounts].sort((a, b) => b[1] - a[1]).map(([t, n]) =>
    `<option value="${esc(t)}">${esc(t)}（${n}）</option>`).join('');
  const mobile = groups.map(g => `<option value="${esc(g.id)}">${esc(g.id)} ${esc(g.name)}（${grouped[g.id].length}）</option>`).join('');
  const menu = groups.map(g => `<button type="button" data-group="${esc(g.id)}" aria-pressed="false"><span class="mono">${esc(g.id)}</span>${esc(g.name)}<em>${grouped[g.id].length}</em></button>`).join('');
  const merged = practiceCards.find(c => c.sources.length > 1);
  output('practices/quick-reference.html', quickTitle, `${crumb(quickTitle)}
    <header class="qr-head"><h1>${quickTitle}</h1>
      <p>${sourceCount} 篇 X 原帖 · ${practiceCards.length} 张实践卡 · ${groups.length} 个分组</p>
    </header>
    <div id="filters" class="pr-line pr-tools">
      ${tabs('data-track')}
      <div class="qr-fields">
        ${search('id="query"', '搜索标题、做法、作者或标签')}
        <select id="group" aria-label="按分组筛选"><option value="">全部分组</option>${mobile}</select>
        <select id="status" aria-label="按状态筛选"><option value="">全部状态</option><option>常用</option><option>待试</option></select>
        <select id="tag" aria-label="按标签筛选"><option value="">全部标签</option>${options}</select>
      </div>
    </div>
    <div class="qr-layout">
      <aside class="qr-menu" aria-label="按分组筛选">
        <button type="button" data-group="" aria-pressed="true">全部分组<em>${practiceCards.length}</em></button>${menu}
      </aside>
      <div class="qr-results">
        <div class="pr-line qr-status">
          <output id="count" class="tnum" aria-live="polite">显示 ${practiceCards.length} / ${practiceCards.length} 张</output>
          <a href="#filters" class="qr-jump">返回筛选 ↑</a>
          <button type="button" id="clear">清空筛选</button>
        </div>
        <div class="qr-grid">${practiceCards.map(quickCard).join('')}</div>
        <p id="empty" hidden>没有匹配的实践卡。试试其他关键词，或清空筛选。</p>
      </div>
    </div>
    <details class="qr-note"><summary>来源对照与证据说明</summary>
      <p>收录的 ${sourceCount} 篇 X 原帖按链接去重。同一篇帖子可按场景拆成多张卡，不同帖子里的相同做法也可合为一张卡${merged ? `，如<a href="#${cardAnchor(merged)}">「${esc(merged.title)}」</a>` : ''}。每张卡只计入一个主分组。</p>
      <p>A 轨「他人实测」仅指作者报告了自己的实验，其余标为「仅来源声称」。B 轨速查卡均为外部参考。提示词根据所列原帖改写。「待试」和「常用」表示王玮个人的使用状态。</p>
    </details>`, true);

  const list = items => items.map(x => `<li>${esc(x)}</li>`).join('');
  const types = { learning: '学习页正本', external: '公开原文', personal: '本人实践', brief: '简报', poster: '海报', radar: '雷达', product: '产品灵感' };
  const roles = { basis: '方法依据', evidence: '验证证据', further: '延伸阅读' };
  function sourceRow(r) {
    const external = /^https?:\/\//.test(r.href);
    const href = external ? r.href : '../' + r.href;
    const link = r.href ? `<a href="${esc(href)}"${external ? ' rel="noopener"' : ''}>${esc(r.title)}</a>` : esc(r.title);
    return `<div class="row"><span class="tag">${esc(types[r.type] || r.type)}</span><span class="t">${link}${external ? ' ↗' : ''}</span><span class="d">${esc(r.author)} · ${esc(roles[r.role])}</span></div>`;
  }
  for (const e of samples) {
    const g = byGroup[e.primary], v = e.validity;
    const validity = enums.validity[v.state];
    const color = { current: 'green', review_needed: 'amber', outdated: 'red' }[v.state];
    const sections = [
      ['when', '什么时候用', `<ul>${list(e.when)}</ul>`],
      ['steps', '具体怎么做', `<ol>${list(e.steps)}</ol>`],
      ['done', '怎样算做对了', `<ul>${list(e.done)}</ul>`],
      ['bounds', '常见错误与边界', `<div class="pd-two"><div class="anti"><h3>常见错误</h3><ul>${list(e.antiPatterns)}</ul></div><div class="lim"><h3>边界与停止条件</h3><ul>${list(e.limits)}</ul></div></div>`],
    ];
    if (e.template) sections.push(['template', '可直接复用的任务说明', `<pre class="pd-tpl">${esc(e.template)}</pre>`]);
    const facts = [
      ['证据等级', enums.evidence[e.evidence]], ['证据说明', e.evidenceNote], ['时效状态', validity],
      ['适用范围', v.scope], ['相关版本', v.version], ['最近验证', v.verifiedAt], ['建议复核', v.reviewOn],
    ];
    sections.push(['evidence', '验证与时效', `<dl class="pd-kv">${facts.map(([k, value]) =>
      `<dt>${k}</dt><dd>${esc(value || '未确认')}</dd>`).join('')}</dl>`]);
    sections.push(['sources', '来源与延伸阅读', `<div class="list pd-refs">${e.refs.map(sourceRow).join('')}</div>`]);
    const toc = sections.map(([id, title]) => `<li><a href="#${id}">${title}</a></li>`).join('');
    const body = sections.map(([id, title, html], i) =>
      `<section class="pd-sec" id="${id}"><h2><span class="n">${String(i + 1).padStart(2, '0')}</span>${title}</h2>${html}</section>`).join('\n');
    const groupHref = `index.html#g-${esc(g.id)}`;
    output(e.page, e.title, `${crumb(`<a href="${groupHref}">${esc(g.name)}</a> / <span>${esc(e.shortTitle || e.title)}</span>`)}
      <div class="pd-layout">
        <article>
          <header class="pd-head">
            <div class="eyebrow-tag">${esc(topic.title)} · ${esc(byTrack[g.track].name)}</div>
            <h1>${esc(e.title)}</h1>
            <p class="pd-lead">${esc(e.summary)}</p>
            <div class="pd-tags">
              <span class="tag blue">${groupLabel(g)}</span>
              ${e.secondary ? `<span class="tag">关联 ${esc(e.secondary)} ${esc(byGroup[e.secondary].name)}</span>` : ''}
              <span class="tag">提炼条目 · 独立实践页</span>${evidence(e)}<span class="tag ${color}">时效：${esc(validity)}</span>
            </div>
          </header>
          ${body}
          <nav class="pd-foot-nav"><a class="text-link" href="${groupHref}">← 返回「${esc(g.name)}」分组</a><a class="quiet-link" href="quick-reference.html?group=${esc(g.id)}">同组实践速查 →</a></nav>
        </article>
        <aside class="pd-toc" aria-label="本页目录"><div class="lbl">本页目录</div><ol>${toc}</ol></aside>
      </div>`);
  }
}
