import { esc } from '../shell.mjs';

const STATE_CLS = { '未开始': '', '进行中': 'blue', '已学完': 'green', '已掌握': 'purple' };
export const statusTag = s => `<span class="tag st ${STATE_CLS[s] ?? ''}">${s === '未开始' ? '未开始学' : esc(s)}</span>`;

export function progressBar(items, countBy) {
  const n = items.length, c = countBy(items), done = c['已学完'] + c['已掌握'];
  const pct = state => n ? c[state] / n * 100 : 0;
  return `<div class="prog" data-k="prog" data-ids="${esc(items.map(i => i.id).join(','))}"><div class="bar"><i class="g" style="width:${pct('已掌握')}%"></i><i class="l" style="width:${pct('已学完')}%"></i><i class="b" style="width:${pct('进行中')}%"></i></div><span>已学完 ${done}/${n}${c['已掌握'] ? ` · 已掌握 ${c['已掌握']}` : ''}${c['进行中'] ? ` · 进行中 ${c['进行中']}` : ''}</span></div>`;
}

export const grp = n => Number(n).toLocaleString('en-US');

export const phArchive = date => `ph-inspo/${date.slice(0, 7)}.html`;
export const phItemHref = (date, id) => `${phArchive(date)}#${encodeURIComponent(id)}`;
export const radarHref = e => `radar/${e.theme}.html#r${e.id}`;

export function archiveNav(label, current, links) {
  return `<nav class="pi-bar" aria-label="${label}"><span class="lb">${label}</span>${links.map(({ key, title, n }) =>
    `<a ${key === current ? 'class="chip on" aria-current="page"' : 'class="chip"'} href="${esc(key)}.html">${esc(title)}${n == null ? '' : `<em>${n}</em>`}</a>`
  ).join('')}</nav>`;
}

// 放在栏目首页正文之后。优先保留本页锚点，只跳到构建生成的同级页面。
export function archiveRedirect(routes, months = []) {
  const json = value => JSON.stringify(value).replace(/</g, '\\u003c');
  return `<script id="archive-redirect">(() => {
  const routes = new Map(${json(routes)}), months = ${json(months)};
  function redirect() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    if (!id || document.getElementById(id)) return;
    const month = id.slice(0, 7);
    const key = routes.get(id) || (months.includes(month) && id[7] === '-' && month);
    if (key) location.replace(key + '.html' + location.hash);
  }
  addEventListener('hashchange', redirect);
  redirect();
})();</script>`;
}

// 按原数组下标合并两种命中，保留同名的不同条目，同一条目同时命中只展示一次。
function projectIndex(rows, repoOf, nameOf) {
  const repos = new Map(), names = new Map();
  function add(index, key, i) {
    if (!key) return;
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(i);
  }
  rows.forEach((row, i) => {
    add(repos, repoOf(row), i);
    add(names, nameOf(row), i);
  });
  return (repo, name) => {
    const byRepo = repos.get(repo), byName = names.get(name);
    const hits = byRepo && byName
      ? [...new Set([...byRepo, ...byName])].sort((a, b) => a - b)
      : byRepo || byName || [];
    return hits.map(i => rows[i]);
  };
}

// ---- 另见：同一个项目在雷达、产品灵感、X 海报里都出现时互相链接 ----
export function createCrossRefs(PHI, RADAR, DG) {
  const short = n => String(n || '').split(/[（(]/)[0].trim();
  const repoKey = u => { const m = /github\.com\/([^/?#\s]+\/[^/?#\s]+)/i.exec(String(u || '')); return m ? m[1].replace(/\.git$/, '').toLowerCase() : ''; };
  const radarRepo = e => repoKey(e.repo ? 'github.com/' + e.repo : e.url);
  const radarName = n => n.length >= 5 ? n.toLowerCase() : '';
  const phAll = (PHI.days || []).flatMap(d => (d.items || []).map(i => ({ ...i, date: d.date })));
  // 只有雷达短名受 5 字符限制。PH → 雷达用双方短名，雷达 → PH 用 PH 完整原名。
  const findRadar = projectIndex(RADAR?.entries || [], radarRepo, e => radarName(short(e.name)));
  // 旧数据可能缺 name。此时沿用原来的短路判断，仓库命中或雷达名太短时不读取 PH 名称。
  const findPh = phAll.every(i => typeof i.name === 'string')
    ? projectIndex(phAll, i => repoKey(i.repo), i => i.name.toLowerCase())
    : (repo, name) => phAll.filter(i => (repo && repoKey(i.repo) === repo) || (name && i.name.toLowerCase() === name));

  const posts = DG.list.flatMap(x => x.posters ? x.posters.items.map(p => ({ ...p, d: x.date })) : []);
  const posterByName = new Map();
  function posterFor(n) {
    if (n.length < 5) return null;
    if (posterByName.has(n)) return posterByName.get(n);
    const word = new RegExp('(?<![A-Za-z0-9])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z0-9])', 'i');
    // 名字在标题前 16 个字符起始，超过 3 张就不连；否则取汇总顺序里的第一张。
    let first = null, count = 0;
    for (const p of posts) {
      const m = word.exec(p.title);
      if (!m || m.index >= 16) continue;
      if (++count > 3) { first = null; break; }
      first ??= p;
    }
    posterByName.set(n, first);
    return first;
  }

  return {
    ph(it) {
      const entries = findRadar(repoKey(it.repo), short(it.name).toLowerCase());
      return entries.map(e => `<a class="xref" href="../${esc(radarHref(e))}">另见：雷达 #${e.id}</a>`);
    },
    radar(e) {
      const n = short(e.name);
      const items = findPh(radarRepo(e), radarName(n));
      const links = items.map(i => `<a class="xref" href="../${esc(phItemHref(i.date, i.id))}">另见：产品灵感 · 榜单 ${esc(i.date.slice(5).replace('-', '/'))}</a>`);
      const p = posterFor(n);
      if (p) links.push(`<a class="xref" href="../${esc(p.href)}">另见：X 海报 ${esc(p.d.slice(5).replace('-', '/'))}</a>`);
      return links;
    },
  };
}
