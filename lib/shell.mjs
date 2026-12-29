import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const rel = (fromFile, to) => { const r = path.relative(path.dirname(fromFile), to); return r || '.'; };
export const emptyBox = (t, s) => `<div class="empty"><b>${t}</b>${s}</div>`;

export const practiceDesc = '按任务查找行业方法，按场景复用我的 AI 工作流。';
export function createPracticeLink(practices, practiceCards) {
  return {
    name: practices.topic.title, href: 'practices/index.html', meta: `${practiceCards.length} 张实践卡`,
    kw: 'practices 提示词 速查 行业实践 最佳姿势 ' + practiceDesc,
  };
}

const SUN_SVG = '<svg class="ic i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
const MOON_SVG = '<svg class="ic i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
const DOCK_SUN_SVG = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/></svg>';
const DOCK_GRID_SVG = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>';

export function createShell(ROOT, { items, stateOf, RADAR, DG }) {
  function versionedAsset(file) {
    const hash = createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex').slice(0, 10);
    return `${file}?v=${hash}`;
  }
  const siteCss = versionedAsset('assets/site.css');
  const headJs = versionedAsset('assets/vp-head.js');
  // 图标：只用 Lucide（assets/icons.json，scripts/vendor-icons.mjs 生成），构建时内联 SVG。规则见 DESIGN.md
  const ICONS = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/icons.json'), 'utf8'));
  const ic = (n, s = 16, c = '') => `<svg class="i i-${n}${c ? ' ' + c : ''}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ICONS.folder}</svg>`;
  // 「关于这页数据」：页头的说明文字收进可展开的一栏
  const about = html => `<details class="panel about"><summary>${ic('file-text', 15)} 关于这页数据</summary><div class="pb">${html}</div></details>`;
  const latestDigestHref = DG.list[0]?.href || 'digest/index.html';

  const itemIndex = JSON.stringify(Object.fromEntries(items.map(i => [i.id, [i.href, stateOf(i)]]))).replace(/</g, '\\u003c');

  function page(file, title, active, body, script = '', extraHead = '') {
    const r = p => rel(file, p);
    const rootRel = r('index.html').replace(/index\.html$/, '');
    const isDaily = ['digest', 'x-brief', 'x-posters', 'ph-inspo'].includes(active);
    const hubs = [
      ['index.html', '今日', active === 'home'],
      ['courses/index.html', '公开课', active === 'courses'],
      ['x-posts/index.html', 'X 好文', active === 'x-posts'],
      [latestDigestHref, '每日汇总', isDaily],
      ...(RADAR ? [['radar/index.html', '雷达', active === 'radar']] : []),
    ];
    const nav = hubs.map(([h, t, on]) => `<a href="${r(h)}"${on ? ' class="is-active" aria-current="page"' : ''}>${esc(t)}</a>`).join('');
    // vp-head.js 在解析 body 前同步设置深色模式，不能加 defer 或 async。
    return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)} · 王玮的学习库</title><link rel="stylesheet" href="${rootRel}${siteCss}"><script src="${rootRel}${headJs}"></script><script src="${r('assets/gh.js')}" defer></script><script src="${r('assets/favorites.js')}" defer></script><script src="${r('assets/progress.js')}" defer></script>${extraHead}</head><body data-root="${esc(rootRel)}">
<header class="site-header top"><div class="header-inner"><a class="brand" href="${r('index.html')}"><span class="brand-dot" aria-hidden="true"></span><span class="brand-name">王玮的学习库</span></a><nav class="primary-nav" aria-label="主导航">${nav}</nav><div class="header-actions"><button type="button" class="hdr-btn" data-open-atlas aria-label="打开全站栏目目录"><span>全站目录</span><kbd>/</kbd></button><button type="button" class="hdr-btn icon-only dm" data-theme-toggle onclick="__tt()" aria-label="切换深浅色" aria-pressed="false">${SUN_SVG}${MOON_SVG}</button></div></div></header>
<main class="page-shell">${body}<footer class="site-footer"><span>王玮的学习库 · 活版书房 · 由 build.mjs 从 data/ 生成</span><span><a href="${r('index.html')}">首页</a> · <a href="${r('favorites/index.html')}">收藏与同步</a> · <a href="${r('glossary.html')}">概念卡</a></span></footer></main>
<nav class="mobile-dock" aria-label="手机主导航"><a class="dock-item${active === 'home' ? ' is-active' : ''}" href="${r('index.html')}"${active === 'home' ? ' aria-current="page"' : ''}>${DOCK_SUN_SVG}<span>今日</span></a><a class="dock-item${active === 'courses' ? ' is-active' : ''}" href="${r('courses/index.html')}"${active === 'courses' ? ' aria-current="page"' : ''}>${ic('graduation-cap', 16, 'ic')}<span>公开课</span></a><a class="dock-item${isDaily ? ' is-active' : ''}" href="${r(latestDigestHref)}"${isDaily ? ' aria-current="page"' : ''}>${ic('calendar', 16, 'ic')}<span>日更</span></a><button type="button" class="dock-item" data-open-atlas>${DOCK_GRID_SVG}<span>全站</span></button></nav>${script ? `<script>${script}</script>` : ''}<script>var __R='${r('index.html')}',__I=${itemIndex};(function(){const DONE=['已学完','已掌握'];const LP=new Set();const doneExpand=u=>{const out=[],vs=new Set([u]);if(u.endsWith('/index.html')){const d=u.slice(0,-10);vs.add(d);vs.add(d.replace(/\\/$/,'')||'/')}else if(u.endsWith('/')){vs.add(u+'index.html');vs.add(u.replace(/\\/$/,'')||'/')}else if(!/\\.[a-z0-9]+$/i.test(u)){vs.add(u+'/');vs.add(u+'/index.html')}for(const x of vs){out.push(x);const m=x.match(/^(.*)\\/courses\\/(.+)$/);if(m)out.push(m[1]+'/'+m[2]);const m2=x.match(/^(.*)\\/(cs146s)\\/(.+)$/);if(m2&&!x.includes('/courses/'))out.push(m2[1]+'/courses/'+m2[2]+'/'+m2[3])}return[...new Set(out)]};const doneHit=h=>{const keys=[];const add=u=>{for(const k of doneExpand(u))if(!keys.includes(k))keys.push(k)};try{add(new URL(h,new URL(__R,location.href)).pathname)}catch(e){}try{add(new URL(h,location.href).pathname)}catch(e){}for(const k of keys){if(LP.has(k))return 1;const d=localStorage.getItem('done:'+k);if(d)return d}return null};const st=id=>{const v=__I[id];if(!v)return null;let s=v[1];if(s!=='已掌握'&&!/^https?:/.test(v[0])){try{if(doneHit(v[0]))s='已学完'}catch(e){}}return s};const go=()=>{document.querySelectorAll('a[href]').forEach(a=>{const d=doneHit(a.getAttribute('href'));if(!d)return;const box=a.closest('.row,.card');if(!box)return;const t=box.querySelector('.tag.st');if(t&&!/已掌握/.test(t.textContent)){t.textContent='已学完';t.className='tag st green'}});document.querySelectorAll('[data-doing]').forEach(g=>{const dn=[];g.querySelectorAll('a.card').forEach(a=>{try{if(doneHit(a.getAttribute('href')))dn.push(a)}catch(e){}});if(!dn.length)return;const w=document.createElement('div');w.innerHTML='<div class="kicker">已学完 <span class="n">'+dn.length+'</span></div><div class="sub">加入复习后，到了复习日会出现在首页「今日」</div><div class="grid wide"></div>';const gd=w.querySelector('.grid');dn.forEach(a=>{a.querySelectorAll('.meta span').forEach(x=>{if(/开始学/.test(x.textContent))x.textContent='复习 →'});gd.appendChild(a)});g.after(...w.childNodes);if(!g.querySelector('a.card'))g.outerHTML='<div class="empty"><b>现在没有进行中的内容</b></div>'});document.querySelectorAll('[data-ids]').forEach(el=>{const ss=el.dataset.ids.split(',').filter(Boolean).map(st).filter(Boolean);const n=ss.length,c=x=>ss.filter(s=>s===x).length;const k=el.dataset.k,b=el.querySelector('b');if(k==='done'&&b)b.textContent=ss.filter(s=>DONE.includes(s)).length;else if(k==='doing'&&b)b.textContent=c('进行中');else if(k&&k.startsWith('st:')&&b)b.textContent=c(k.slice(3));else if(k==='prog'){const is=el.querySelectorAll('.bar i');const w=x=>(n?x/n*100:0)+'%';if(is.length>=3){is[0].style.width=w(c('已掌握'));is[1].style.width=w(c('已学完'));is[2].style.width=w(c('进行中'))}const sp=el.querySelector(':scope>span');const bb=el.querySelector(':scope>b');if(bb)bb.textContent=(n?Math.round((c('已学完')+c('已掌握'))/n*100):0)+'%';if(sp)sp.textContent='已学完 '+(c('已学完')+c('已掌握'))+'/'+n+(c('已掌握')?' · 已掌握 '+c('已掌握'):'')+(c('进行中')?' · 进行中 '+c('进行中'):'')}})};let ran=0;const once=()=>{if(!ran){ran=1;go()}};/* 已学完＝点过「学完了」：本机 done:<路径>，或仓库 review.json 里的 learned（别的设备点的） */try{const B=new URL(__R,location.href);fetch(new URL('data/review.json?t='+Date.now(),B).href,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{((j&&j.queue)||[]).forEach(q=>{const v=q&&__I[q.item];if(!v||!q.learned||/^https?:/.test(v[0]))return;try{for(const k of doneExpand(new URL(v[0],B).pathname))LP.add(k)}catch(e){}});once()}).catch(once)}catch(e){once()}setTimeout(once,1500)})();</script></body></html>`;
  }

  return { page, ic, about, latestDigestHref };
}

// 全站目录抽屉（Atlas Dialog）实时数据与最新每日汇总路径
export function renderAtlas({ stage, latestDigestHref }, { columns, items, concepts }, stateOf,
                            { PHI, DSH, RADAR, dshVerified, DG, practiceLink }) {
  const latestMd = DG.list[0]?.date ? DG.list[0].date.slice(5).replace('-', '/') : '今日';
  const phTotal = (PHI.days || []).reduce((n, d) => n + (d.items || []).length, 0);
  const colMeta = c => {
    const L = items.filter(i => i.column === c.id);
    const done = L.filter(i => ['已学完', '已掌握'].includes(stateOf(i))).length;
    const doing = L.filter(i => stateOf(i) === '进行中').length;
    return `${done}/${L.length}${doing ? ` · 进行中 ${doing}` : ''}`;
  };
  const atlas = [
    {
      title: '每日信号与参考',
      items: [
        { name: '首页 · 今日', href: 'index.html', meta: latestMd, kw: 'today 首页 今日' },
        { name: '每日汇总', href: latestDigestHref, meta: `${latestMd} 最新 · ${DG.list.length} 期`, kw: 'digest 早报 汇总' },
        { name: 'X 简报', href: 'x-brief/index.html', meta: `${DG.briefCount} 期`, kw: 'brief 简报' },
        { name: 'X 海报', href: 'x-posters/index.html', meta: `${DG.posterTotal} 张`, kw: 'posters 海报 康奈尔' },
        { name: '产品灵感', href: 'ph-inspo/index.html', meta: `${phTotal} 个`, kw: 'ph product hunt 灵感' },
        ...(RADAR ? [{ name: '雷达', href: 'radar/index.html', meta: `${RADAR.entries.length} 条`, kw: 'radar 开源 工作台' }] : []),
      ],
    },
    {
      title: '长期精学',
      items: [...columns.map(c => ({ name: c.title, href: `${c.dir}/index.html`, meta: colMeta(c), kw: `${c.id} ${c.desc}` })), practiceLink],
    },
    {
      title: '索引与个人',
      items: [
        { name: '概念卡', href: 'glossary.html', meta: `${concepts.length} 张`, kw: 'glossary 术语' },
        ...(DSH ? [{ name: 'DSH 插件', href: 'dsh-plugins/index.html', meta: `${dshVerified} 个核实`, kw: 'dsh deepseek harness 插件' }] : []),
        { name: '收藏与同步设置', href: 'favorites/index.html', meta: '个人索引', kw: 'favorites 收藏 token 同步' },
        { name: '每日汇总归档', href: 'digest/index.html', meta: `全部 ${DG.list.length} 期`, kw: 'digest 历史 往期' },
      ],
    },
  ];
  stage('data/atlas.json', JSON.stringify(atlas) + '\n');
}
