import { esc, rel } from '../shell.mjs';

// ---- 概念卡 + 术语表 ----
export function renderConcepts({ stage, page }, { concepts, itemById, colById }, pages) {
  const conById = Object.fromEntries(concepts.map(c => [c.id, c]));
  for (const c of concepts) {
    const f = `concepts/${c.id}.html`;
    const refs = c.refs.map(r => { const it = itemById[r.item]; const th = r.thread ? it.threads?.[r.thread - 1] : null; return `<div class="row"><span class="tag">${esc(colById[it.column]?.title)}</span><span class="t"><a href="${rel(f, th ? th.href : it.href)}#${r.card}">${esc(it.label)}${th ? ' · ' + esc(th.label) : ''} · ${esc(r.note)}</a></span><span class="d">第 ${r.card} 张 →</span></div>`; }).join('');
    const lessons = [...new Set(c.refs.map(r => r.item))].length;
    const body = `<div class="crumb"><a href="../index.html">首页</a> <span>/</span> <a href="../glossary.html">概念卡</a> <span>/</span> <span>${esc(c.term)}</span></div>
<section class="defcard sheet"><div class="stage"><span class="eyebrow-tag">概念卡</span><div class="term">${esc(c.term)}</div><div class="mono" style="font-size:14.5px;color:var(--ink-2)">${esc(c.en)}</div></div>
<div class="say"><p class="key">${esc(c.def)}</p><div style="font-size:13px;color:var(--ink-3)">出现在 ${lessons} 篇学习页 · ${c.refs.length} 张卡片</div></div></section>
<div class="sec-head" style="margin-top:36px"><h2>出现在 <span class="sec-sub">${lessons} 篇 · ${c.refs.length} 处 · 点一条直接跳到那张卡片</span></h2></div><div class="list">${refs}</div>
${c.related?.length ? `<div class="sec-head" style="margin-top:36px"><h2>相关概念</h2></div><div class="concept-strip">${c.related.filter(x => conById[x]).map(x => `<a class="concept-link" href="${x}.html">${esc(conById[x].term)}</a>`).join('')}</div>` : ''}`;
    stage(f, page(f, c.term, 'glossary', body));
  }

  const f = 'glossary.html';
  const body = `<div class="crumb"><a href="index.html">首页</a> <span>/</span> <span>概念卡</span></div>
<section class="page-intro"><div><span class="eyebrow-tag" style="display:block;margin-bottom:8px">术语表</span><h1>概念卡</h1><p class="intro-lead">一个术语一张卡，跨栏目串起来。每张卡写一句定义，并列出它在哪几篇学习页出现。</p></div><div class="intro-stats"><div><b>${concepts.length}</b><span>张概念卡</span></div><div><b>${concepts.reduce((n, c) => n + c.refs.length, 0)}</b><span>处出处</span></div><div><b>${concepts.filter(c => new Set(c.refs.map(r => itemById[r.item]?.column)).size > 1).length}</b><span>张跨栏目</span></div><div><b>${pages.length}</b><span>篇学习页</span></div></div></section>
<div class="grid">${concepts.map(c => { const its = [...new Set(c.refs.map(r => r.item))].map(id => itemById[id]);
    return `<a class="card" href="concepts/${c.id}.html"><span class="go">→</span><h3>${esc(c.term)}</h3><div class="en">${esc(c.en)}</div><p>${esc(c.def.length > 68 ? c.def.slice(0, 68) + '…' : c.def)}</p><div class="meta">${its.map(i => `<span class="tag">${esc(i.label)}</span>`).join('')}</div></a>`; }).join('')}</div>`;
  stage(f, page(f, '概念卡', 'glossary', body));
}
