// 卡片正文已写进 HTML。筛选仅切换可见性，查询参数用于分享，锚点定位单张卡。
(() => {
  const filters = document.getElementById('filters');
  const query = document.getElementById('query');
  const group = document.getElementById('group');
  const tag = document.getElementById('tag');
  const clear = document.getElementById('clear');
  const tracks = [...filters.querySelectorAll('[data-track]')];
  const groups = [...document.querySelectorAll('.qr-menu button')];
  const normalize = s => s.normalize('NFKC').toLowerCase();
  const cards = [...document.querySelectorAll('.qr-card')].map(el => ({
    el,
    text: normalize(el.textContent),
    tags: [...el.querySelectorAll('[data-tag]')].map(b => b.dataset.tag)
  }));
  let track;

  function render(sync = true) {
    const terms = normalize(query.value).trim().split(/\s+/);
    let count = 0;
    for (const {el, text, tags} of cards) {
      el.hidden = (track !== 'all' && el.dataset.track !== track)
        || (group.value && group.value !== el.dataset.group)
        || (tag.value && !tags.includes(tag.value))
        || !terms.every(t => text.includes(t));
      if (!el.hidden) count++;
    }
    tracks.forEach(b => b.setAttribute('aria-pressed', b.dataset.track === track));
    groups.forEach(b => b.setAttribute('aria-pressed', b.dataset.group === group.value));
    document.querySelectorAll('[data-tag]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tag === tag.value));
    document.getElementById('count').textContent = '显示 ' + count + ' / ' + cards.length + ' 张';
    document.getElementById('empty').hidden = count > 0;
    clear.disabled = track === 'all' && !group.value && !tag.value && !query.value;
    if (sync) {
      const params = new URLSearchParams();
      if (track !== 'all') params.set('track', track);
      if (group.value) params.set('group', group.value);
      if (tag.value) params.set('tag', tag.value);
      if (query.value.trim()) params.set('q', query.value.trim());
      // 直接双击打开时，file: 只能安全改动片段。
      const url = location.protocol === 'file:'
        ? '#?' + params
        : location.pathname + (params.size ? '?' + params : '');
      history.replaceState(null, '', url);
    }
  }

  function restore() {
    const params = new URLSearchParams(location.hash.startsWith('#?') ? location.hash.slice(1) : location.search);
    group.value = params.get('group') || '';
    tag.value = params.get('tag') || '';
    if (!group.value) group.value = '';
    if (!tag.value) tag.value = '';
    query.value = params.get('q') || '';
    const tid = params.get('track');
    track = group.value[0] || (['A', 'B'].includes(tid) ? tid : 'all');
    render(false);
  }

  function reset() {
    track = 'all';
    query.value = group.value = tag.value = '';
    render();
  }

  function selectGroup(value) {
    group.value = value;
    track = value[0] || 'all';
    render();
    if (filters.getBoundingClientRect().top < 0) filters.scrollIntoView();
  }

  tracks.forEach(b => b.addEventListener('click', () => {
    track = b.dataset.track;
    group.value = '';
    render();
  }));
  groups.forEach(b => b.addEventListener('click', () => selectGroup(b.dataset.group)));
  group.addEventListener('change', () => selectGroup(group.value));
  query.addEventListener('input', () => render());
  tag.addEventListener('change', () => render());
  clear.addEventListener('click', reset);
  document.querySelector('.qr-grid').addEventListener('click', e => {
    const button = e.target.closest('[data-tag]');
    if (!button) return;
    tag.value = button.dataset.tag === tag.value ? '' : button.dataset.tag;
    render();
    tag.focus({preventScroll: true});
    filters.scrollIntoView();
  });
  // 来源对照始终可跳到合并卡，即使它被当前条件隐藏。
  document.querySelector('.qr-note a').addEventListener('click', e => {
    if (document.getElementById(e.currentTarget.hash.slice(1)).hidden) reset();
  });
  window.addEventListener('popstate', () => {
    if (!location.hash || location.hash.startsWith('#?')) restore();
  });
  restore();
})();
