import PROG from '../assets/progress.js';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createIcons, esc } from './navigation.mjs';
export { esc, practiceDesc } from './navigation.mjs';
export const rel = (fromFile, to) => { const r = path.relative(path.dirname(fromFile), to); return r || '.'; };
export const emptyBox = (t, s) => `<div class="empty"><b>${t}</b>${s}</div>`;

export function createShell(ROOT, { items, stateOf, navigation }) {
  function versionedAsset(file) {
    const hash = createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex').slice(0, 10);
    return `${file}?v=${hash}`;
  }
  const siteCss = versionedAsset('assets/site.css');
  const headJs = versionedAsset('assets/vp-head.js');
  const ic = createIcons(ROOT);
  // 「关于这页数据」：页头的说明文字收进可展开的一栏
  const about = html => `<details class="panel about"><summary>${ic('file-text', 15)} 关于这页数据</summary><div class="pb">${html}</div></details>`;
  const { latestDigestHref } = navigation;

  const itemIndex = JSON.stringify(Object.fromEntries(items.map(i => [i.id, [i.href, stateOf(i)]]))).replace(/</g, '\\u003c');

  function page(file, title, active, body, script = '', extraHead = '') {
    const r = p => rel(file, p);
    const rootRel = r('index.html').replace(/index\.html$/, '');
    const { header, dock } = navigation.render(r, active, ic);
    // vp-head.js 在解析 body 前同步设置深色模式，不能加 defer 或 async。
    return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)} · 王玮的学习库</title><link rel="stylesheet" href="${rootRel}${siteCss}"><script src="${rootRel}${headJs}"></script><script src="${r('assets/gh.js')}" defer></script><script src="${r('assets/favorites.js')}" defer></script><script src="${r('assets/progress.js')}" defer></script>${extraHead}</head><body data-root="${esc(rootRel)}">
${header}
<main class="page-shell">${body}<footer class="site-footer"><span>王玮的学习库 · 活版书房 · 由 build.mjs 从 data/ 生成</span><span><a href="${r('index.html')}">首页</a> · <a href="${r('favorites/index.html')}">收藏与同步</a> · <a href="${r('glossary.html')}">概念卡</a></span></footer></main>
${dock}<script>
var __R='${r('index.html')}',__I=${itemIndex};
const doneExpand=${PROG.doneExpand.toString()};
function doneOf(href, learned) {
  const keys = new Set();
  const add = url => doneExpand(url.pathname).forEach(key => keys.add(key));
  try { add(new URL(href, new URL(__R, location.href))); } catch {}
  try { add(new URL(href, location.href)); } catch {}
  for (const key of keys) {
    if (learned && learned.has(key)) return 1;
    const date = localStorage.getItem('done:' + key);
    if (date) return date;
  }
  return null;
}
</script>${script ? `<script>${script}</script>` : ''}<script>(function(){const DONE=['已学完','已掌握'];const LP=new Set();const doneHit=h=>doneOf(h,LP);const st=id=>{const v=__I[id];if(!v)return null;let s=v[1];if(s!=='已掌握'&&!/^https?:/.test(v[0])){try{if(doneHit(v[0]))s='已学完'}catch(e){}}return s};const go=()=>{document.querySelectorAll('a[href]').forEach(a=>{const d=doneHit(a.getAttribute('href'));if(!d)return;const box=a.closest('.row,.card');if(!box)return;const t=box.querySelector('.tag.st');if(t&&!/已掌握/.test(t.textContent)){t.textContent='已学完';t.className='tag st green'}});document.querySelectorAll('[data-doing]').forEach(g=>{const dn=[];g.querySelectorAll('a.card').forEach(a=>{try{if(doneHit(a.getAttribute('href')))dn.push(a)}catch(e){}});if(!dn.length)return;const w=document.createElement('div');w.innerHTML='<div class="kicker">已学完 <span class="n">'+dn.length+'</span></div><div class="sub">加入复习后，到了复习日会出现在首页「今日」</div><div class="grid wide"></div>';const gd=w.querySelector('.grid');dn.forEach(a=>{a.querySelectorAll('.meta span').forEach(x=>{if(/开始学/.test(x.textContent))x.textContent='复习 →'});gd.appendChild(a)});g.after(...w.childNodes);if(!g.querySelector('a.card'))g.outerHTML='<div class="empty"><b>现在没有进行中的内容</b></div>'});document.querySelectorAll('[data-ids]').forEach(el=>{const ss=el.dataset.ids.split(',').filter(Boolean).map(st).filter(Boolean);const n=ss.length,c=x=>ss.filter(s=>s===x).length;const k=el.dataset.k,b=el.querySelector('b');if(k==='done'&&b)b.textContent=ss.filter(s=>DONE.includes(s)).length;else if(k==='doing'&&b)b.textContent=c('进行中');else if(k&&k.startsWith('st:')&&b)b.textContent=c(k.slice(3));else if(k==='prog'){const is=el.querySelectorAll('.bar i');const w=x=>(n?x/n*100:0)+'%';if(is.length>=3){is[0].style.width=w(c('已掌握'));is[1].style.width=w(c('已学完'));is[2].style.width=w(c('进行中'))}const sp=el.querySelector(':scope>span');const bb=el.querySelector(':scope>b');if(bb)bb.textContent=(n?Math.round((c('已学完')+c('已掌握'))/n*100):0)+'%';if(sp)sp.textContent='已学完 '+(c('已学完')+c('已掌握'))+'/'+n+(c('已掌握')?' · 已掌握 '+c('已掌握'):'')+(c('进行中')?' · 进行中 '+c('进行中'):'')}})};let ran=0;const once=()=>{if(!ran){ran=1;go()}};/* 已学完＝点过「学完了」：本机 done:<路径>，或仓库 review.json 里的 learned（别的设备点的） */try{const B=new URL(__R,location.href);fetch(new URL('data/review.json?t='+Date.now(),B).href,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{((j&&j.queue)||[]).forEach(q=>{const v=q&&__I[q.item];if(!v||!q.learned||/^https?:/.test(v[0]))return;try{for(const k of doneExpand(new URL(v[0],B).pathname))LP.add(k)}catch(e){}});once()}).catch(once)}catch(e){once()}setTimeout(once,1500)})();</script></body></html>`;
  }

  return { page, ic, about, latestDigestHref };
}

// 全站目录抽屉（Atlas Dialog）实时数据与最新每日汇总路径
export function renderAtlas({ stage }, navigation, { columns, items, concepts }, stateOf,
                            { PHI, RADAR, dshVerified, DG, practiceLink }) {
  const latestMd = DG.list[0]?.date ? DG.list[0].date.slice(5).replace('-', '/') : '今日';
  const phTotal = (PHI.days || []).reduce((n, d) => n + (d.items || []).length, 0);
  const colMeta = c => {
    const L = items.filter(i => i.column === c.id);
    const done = L.filter(i => ['已学完', '已掌握'].includes(stateOf(i))).length;
    const doing = L.filter(i => stateOf(i) === '进行中').length;
    return `${done}/${L.length}${doing ? ` · 进行中 ${doing}` : ''}`;
  };
  const meta = {
    home: latestMd, digest: `${latestMd} 最新 · ${DG.list.length} 期`,
    'x-brief': `${DG.briefCount} 期`, 'x-posters': `${DG.posterTotal} 张`, 'ph-inspo': `${phTotal} 个`,
    radar: RADAR && `${RADAR.entries.length} 条`,
    ...Object.fromEntries(columns.map(c => [c.id, colMeta(c)])),
    practices: practiceLink.meta, glossary: `${concepts.length} 张`,
    dsh: `${dshVerified} 个核实`, favorites: '个人索引', archive: `全部 ${DG.list.length} 期`,
  };
  const atlas = navigation.groups.map(({ title, items }) => ({
    title, items: items.map(({ id, name, href, kw }) => ({ name, href, meta: meta[id] ?? '', kw })),
  }));
  stage('data/atlas.json', JSON.stringify(atlas) + '\n');
}
