import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const topicHref = topic => `topics/${topic.id}.html`;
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

export function createIcons(ROOT) {
  // 图标：只用 Lucide（assets/icons.json，scripts/vendor-icons.mjs 生成），构建时内联 SVG。规则见 DESIGN.md
  const ICONS = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/icons.json'), 'utf8'));
  return (n, s = 16, c = '') => `<svg class="i i-${n}${c ? ' ' + c : ''}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ICONS.folder}</svg>`;
}

// 学习站和两个 X 发布器共用此目录。主导航和手机底栏只引用目录项的 id。
export function createNavigation({ columns, practiceLink, radar, topics, latestDigestHref = 'digest/index.html' }) {
  const topicLinks = topics.map(t => ({
    id: 'topic-' + t.id, name: t.title, href: topicHref(t),
    meta: `专题 · ${t.stages.length} 阶段 · ${t.stages.reduce((n, s) => n + s.readings.length, 0)} 篇`,
    kw: `专题 ${t.keywords || ''} ${t.intro}`, desc: t.intro,
  }));
  const groups = [
    {
      title: '每日信号与参考',
      items: [
        { id: 'home', name: '首页 · 今日', href: 'index.html', kw: 'today 首页 今日' },
        { id: 'digest', name: '每日汇总', href: latestDigestHref, kw: 'digest 早报 汇总' },
        { id: 'x-brief', name: 'X 简报', href: 'x-brief/index.html', kw: 'brief 简报', parent: 'digest' },
        { id: 'x-posters', name: 'X 海报', href: 'x-posters/index.html', kw: 'posters 海报 康奈尔', parent: 'digest' },
        { id: 'ph-inspo', name: '产品灵感', href: 'ph-inspo/index.html', kw: 'ph product hunt 灵感', parent: 'digest' },
        ...(radar ? [{ id: 'radar', name: '雷达', href: 'radar/index.html', kw: 'radar 开源 工作台' }] : []),
      ],
    },
    {
      title: '长期精学',
      items: [
        ...columns.map(c => ({ id: c.id, name: c.title, href: `${c.dir}/index.html`, kw: `${c.id} ${c.desc}` })),
        ...topicLinks,
        { id: 'practices', ...practiceLink },
      ],
    },
    {
      title: '索引与个人',
      items: [
        { id: 'glossary', name: '概念卡', href: 'glossary.html', kw: 'glossary 术语' },
        { id: 'bots-reference', name: 'Bots 与 Agent 工作台参考手册', href: 'bots-reference/index.html', meta: '2026-12-17 快照', kw: '产品参考 常驻 主动 多 Agent 编排 审批 续跑' },
        { id: 'favorites', name: '收藏与同步设置', href: 'favorites/index.html', kw: 'favorites 收藏 token 同步' },
        { id: 'archive', name: '每日汇总归档', href: 'digest/index.html', kw: 'digest 历史 往期' },
      ],
    },
  ];
  const entries = groups.flatMap(group => group.items);
  const byId = new Map(entries.map(item => [item.id, item]));
  if (byId.size !== entries.length) throw new Error('全站目录 id 重复，请检查 data/columns.json');
  const primary = [
    { id: 'home', label: '今日', icon: 'sun' },
    { id: 'courses', icon: 'graduation-cap' },
    { id: 'x-posts' },
    { id: 'digest', icon: 'calendar', short: '日更' },
    { id: 'radar' },
  ].filter(item => byId.has(item.id));

  // 离线只保留栏目和路径。计数始终通过 data/atlas.json 更新。
  const offline = groups.map(({ title, items }) => ({
    title, items: items.map(({ name, href }) => ({ name, href, meta: '' })),
  }));
  const fallback = JSON.stringify(offline).replace(/</g, '\\u003c');

  function render(r, active, ic) {
    // 海报脚本沿用中文栏目名，站内构建传 id。
    const current = byId.get(active) || entries.find(item => item.name === active);
    const selected = current?.parent || current?.id;
    const hubs = primary.map(hub => ({
      ...hub, href: esc(r(byId.get(hub.id).href)), text: esc(hub.label || byId.get(hub.id).name),
      on: hub.id === selected,
    }));
    const nav = hubs.map(({ href, text, on }) =>
      `<a href="${href}"${on ? ' class="is-active" aria-current="page"' : ''}>${text}</a>`).join('');
    const links = hubs.filter(h => h.icon).map(({ href, text, on, icon, short }) =>
      `<a class="dock-item${on ? ' is-active' : ''}" href="${href}"${on ? ' aria-current="page"' : ''}>${icon === 'sun' ? DOCK_SUN_SVG : ic(icon, 16, 'ic')}<span>${short || text}</span></a>`).join('');
    const header = `<header class="site-header top"><div class="header-inner"><a class="brand" href="${esc(r(byId.get('home').href))}"><span class="brand-dot" aria-hidden="true"></span><span class="brand-name">王玮的学习库</span></a><nav class="primary-nav" aria-label="主导航">${nav}</nav><div class="header-actions"><button type="button" class="hdr-btn" data-open-atlas aria-label="打开全站栏目目录"><span>全站目录</span><kbd>/</kbd></button><button type="button" class="hdr-btn icon-only dm" data-theme-toggle onclick="__tt()" aria-label="切换深浅色" aria-pressed="false">${SUN_SVG}${MOON_SVG}</button></div></div></header><script type="application/json" id="atlas-fallback">${fallback}</script>`;
    const dock = `<nav class="mobile-dock" aria-label="手机主导航">${links}<button type="button" class="dock-item" data-open-atlas>${DOCK_GRID_SVG}<span>全站</span></button></nav>`;
    return { header, dock };
  }
  return { groups, render, latestDigestHref, topicLinks };
}

// X 简报、海报在重建学习站之前调用。只读导航所需的数据，不启动全站构建。
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const data = name => path.join(root, 'data', name + '.json');
  const read = name => JSON.parse(fs.readFileSync(data(name), 'utf8'));
  const [up, active, pending] = process.argv.slice(2);
  const published = fs.existsSync(data('digest/index')) ? read('digest/index').latest : null;
  const latest = [published, pending].filter(d => /^\d{4}-\d\d-\d\d$/.test(d)).sort().at(-1);
  const navigation = createNavigation({
    columns: read('columns'), practiceLink: createPracticeLink(read('practices'), read('practice-cards')),
    radar: fs.existsSync(data('radar')), topics: read('topics'),
    latestDigestHref: latest ? `digest/${latest}.html` : undefined,
  });
  const { header, dock } = navigation.render(href => up + href, active, createIcons(root));
  process.stdout.write(header + dock);
}
