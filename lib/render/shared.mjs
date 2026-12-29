import { esc } from '../shell.mjs';

export const grp = n => Number(n).toLocaleString('en-US');

// ---- 另见：同一个项目在雷达、产品灵感、X 海报里都出现时互相链接（按项目名，≥5 个字符，不分大小写） ----
export function createCrossRefs(PHI, RADAR, DG) {
  const short = n => String(n || '').split(/[（(]/)[0].trim();
  const word = n => new RegExp('(?<![A-Za-z0-9])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z0-9])', 'i');
  const phAll = (PHI.days || []).flatMap(d => (d.items || []).map(i => ({ ...i, date: d.date })));
  const posts = DG.list.flatMap(x => x.posters ? x.posters.items.map(p => ({ ...p, d: x.date })) : []);
  const repoKey = u => { const m = /github\.com\/([^/?#\s]+\/[^/?#\s]+)/i.exec(String(u || '')); return m ? m[1].replace(/\.git$/, '').toLowerCase() : ''; };
  const radarOf = it => (RADAR?.entries || []).filter(e => (repoKey(it.repo) && repoKey(e.repo ? 'github.com/' + e.repo : e.url) === repoKey(it.repo)) || (short(e.name).length >= 5 && short(e.name).toLowerCase() === short(it.name).toLowerCase()));
  return {
    // 产品灵感卡片 → 雷达
    ph: it => radarOf(it).map(e => `<a class="xref" href="../radar/index.html#r${e.id}">另见：雷达 #${e.id}</a>`),
    // 雷达卡片 → 产品灵感、X 海报（同一项目只出现在不超过 3 张海报标题里才算，太常见的名字不连）
    radar: e => { const n = short(e.name); const rk = repoKey(e.repo ? 'github.com/' + e.repo : e.url);
      const ph = phAll.filter(i => (rk && repoKey(i.repo) === rk) || (n.length >= 5 && i.name.toLowerCase() === n.toLowerCase())).map(i => `<a class="xref" href="../ph-inspo/index.html#${esc(i.id)}">另见：产品灵感 · 榜单 ${esc(i.date.slice(5).replace('-', '/'))}</a>`);
      const ps = n.length < 5 ? [] : posts.filter(p => { const m = word(n).exec(p.title); return m && m.index < 16; }); // 名字在海报标题开头一段才算（和 publish_gallery.py 的 name_hit 一致）
      return [...ph, ...(ps.length && ps.length <= 3 ? [`<a class="xref" href="../${esc(ps[0].href)}">另见：X 海报 ${esc(ps[0].d.slice(5).replace('-', '/'))}</a>`] : [])]; },
  };
}
