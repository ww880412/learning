import { esc, rel } from '../shell.mjs';
import { grp } from './shared.mjs';

// ---- DSH 插件市场盘点（数据 data/dsh-plugins.json） ----
export function renderDsh({ stage, page, ic }, DSH, dshVerified) {
  const f = 'dsh-plugins/index.html';
  const inline = s => {
    const re = /`([^`]+)`|\[([^\]]+)\]\((https?:[^)\s]+|sources\/[^)\s]+)\)/g;
    let out = '', i = 0, m;
    while ((m = re.exec(String(s ?? '')))) {
      out += esc(s.slice(i, m.index));
      if (m[1] != null) out += `<code>${esc(m[1])}</code>`;
      else {
        const ext = /^https?:/.test(m[3]);
        const href = ext ? m[3] : rel(f, m[3]);
        out += `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(m[2])}</a>`;
      }
      i = m.index + m[0].length;
    }
    return out + esc(String(s ?? '').slice(i));
  };
  const lis = items => `<ul>${items.map(it => typeof it === 'string' ? `<li>${inline(it)}</li>` : `<li>${inline(it.t)}${it.sub ? lis(it.sub) : ''}</li>`).join('')}</ul>`;
  const paras = arr => (arr || []).map(p => `<p>${inline(p)}</p>`).join('');
  const blocks = arr => (arr || []).map(b => `<h3 class="dsh-h3">${esc(b.h)}</h3>${paras(b.paras)}${b.items ? lis(b.items) : ''}`).join('');
  const gh = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
  const src = DSH.source;
  const lead = `来源：${esc(src.author)}《${esc(src.title)}》（<a href="${esc(src.url)}" target="_blank" rel="noopener">X 文章</a>，用户 ${esc(src.provided)} 提供，全文存于 <a href="${rel(f, src.archive)}">${esc(src.archive)}</a>）。`;
  const stats = `<div class="intro-stats">${DSH.kpis.map(k => `<div><b>${esc(k.value)}</b><span>${esc(k.label)}</span></div>`).join('')}</div>`;
  const jump = `<div class="chips dsh-jump">${[['eco', '生态形态'], ['fmt', '清单格式'], ['rev', '审核流程'], ['picks', '重点插件'], ['mech', '5 个机制'], ['verify', '核实表']].map(([id, t]) => `<a class="chip" href="#${id}">${t}</a>`).join('')}</div>`;
  const maxShare = DSH.indexEntries || 1;
  const maxCat = Math.max(...DSH.categories.map(c => c.n));
  const cats = `<div class="dsh-box"><h3>最大的 ${DSH.categories.length} 类 <span class="tag">共 ${esc(DSH.categoryTotal)} 类</span></h3><div class="dsh-cat">${DSH.categories.map(c => `<div class="r"><span class="nm"><code>${esc(c.name)}</code></span><span class="b" title="${grp(c.n)} 条 · 占索引 ${((c.n / maxShare) * 100).toFixed(1)}%"><i style="width:${((c.n / maxCat) * 100).toFixed(2)}%"></i></span><span class="n">${grp(c.n)}</span></div>`).join('')}</div><p class="dsh-note">${inline(DSH.categoriesNote)}</p></div>`;
  const caps = `<div class="dsh-box"><h3>${esc(DSH.scan.tool)} ${esc(DSH.scan.version)}</h3><p>${inline(DSH.scan.lead)}</p><div class="dsh-caps">${DSH.scan.caps.map(c => `<div><b>${grp(c.n)}</b><span>${esc(c.name)}</span></div>`).join('')}</div><p class="dsh-note">${inline(DSH.scan.redLines)}</p><p class="dsh-note">${inline(DSH.scan.disclaimer)}</p></div>`;
  let prev = '', hrows = '';
  for (const r of DSH.highlights) {
    if (r.group !== prev) { hrows += `<tr class="grp"><td colspan="7">${esc(r.group)}</td></tr>`; prev = r.group; }
    hrows += `<tr><td>${gh(r.url, r.name)}</td><td class="num">${esc(r.created)}</td><td class="num">${esc(r.stars)}</td><td>${esc(r.license)}</td><td class="num">${esc(r.pushed)}</td><td class="num">${esc(r.downloads)}</td><td>${inline(r.copy)}</td></tr>`;
  }
  const bodies = DSH.verify.map(g => `<tbody data-g="${esc(g.group)}"><tr class="grp"><td colspan="10">${esc(g.group)}</td></tr>${g.rows.map(r => `<tr><td class="num">${r.n}</td><td>${gh(r.url, r.name)}</td><td>${gh(r.url, r.repo)}</td><td class="num">${esc(r.created)}</td><td class="num">${esc(r.stars)}</td><td>${esc(r.license)}</td><td class="num">${esc(r.pushed)}</td><td class="num">${esc(r.downloads)}</td><td>${esc(r.blurb)}</td><td>${r.note ? esc(r.note) : ''}</td></tr>`).join('')}</tbody>`).join('');
  const chips = `<div class="dsh-bar"><button type="button" class="chip on" data-dsh-g="">全部<em>${dshVerified}</em></button>${DSH.verify.map(g => `<button type="button" class="chip" data-dsh-g="${esc(g.group)}">${esc(g.group)}<em>${g.rows.length}</em></button>`).join('')}<span class="cnt" id="dsh-vcnt"></span></div>`;
  const mechs = `<div class="dsh-mechs">${DSH.mechanisms.map((m, i) => `<article class="card dsh-mech" id="m${i + 1}"><div class="no">${String(i + 1).padStart(2, '0')}</div><h3>${esc(m.title)}</h3><p class="src">${inline(m.via)}</p><ul>${m.points.map(p => `<li>${inline(p)}</li>`).join('')}</ul></article>`).join('')}</div>`;
  const body = `<div class="crumb"><a href="../index.html">首页</a> <span>/</span> <span>DSH 插件</span></div>
<section class="page-intro"><div><span class="eyebrow-tag" style="display:block;margin-bottom:8px">插件市场盘点 · ${esc(DSH.asOf)} ${esc(DSH.tz)}</span><h1>${esc(DSH.title)}</h1><p class="dsh-lead">${lead}</p><ul class="dsh-facts">${DSH.facts.map(x => `<li>${inline(x)}</li>`).join('')}</ul></div>${stats}</section>
${jump}
<div class="kicker dsh-sec" id="eco">生态形态</div><div class="sub">两层结构：索引层收录，安装层只装列表里的来源</div>
<div class="dsh-prose">${lis(DSH.layers)}</div>
<div class="dsh-split">${cats}${caps}</div>
<div class="dsh-call"><b>同名坑。</b> ${inline(DSH.names)}</div>
<div class="kicker dsh-sec" id="fmt">清单与插件格式</div><div class="sub">manifest、索引条目、派生数据和安装链路</div>
<div class="sheet dsh-prose">${blocks(DSH.catalog)}</div>
<div class="kicker dsh-sec" id="rev">审核流程</div><div class="sub">${inline(DSH.reviewLead)}</div>
<div class="sheet dsh-prose">${blocks(DSH.review)}</div>
<div class="kicker dsh-sec" id="picks">重点插件 <span class="n">${DSH.highlights.length}</span></div><div class="sub">${inline(DSH.highlightsNote)}</div>
<div class="dsh-scroll"><table class="dsh-tbl"><thead><tr><th>插件</th><th>创建</th><th>★</th><th>License</th><th>最近推送</th><th>下载量</th><th>可以抄什么</th></tr></thead><tbody>${hrows}</tbody></table></div>
<p class="dsh-note">${inline(DSH.pathsNote)}</p>
<div class="kicker dsh-sec" id="mech">最值得抄的 5 个机制 <span class="n">5</span></div><div class="sub">对企业工作台插件市场</div>
${mechs}
<details class="panel dsh-sec" id="verify"><summary>${ic('file-text', 15)} 附：文章 ${dshVerified} 个插件核实表 <span class="s">${esc(DSH.verifyNote)}</span></summary><div class="pb">${chips}<div class="dsh-scroll"><table class="dsh-tbl wide"><thead><tr><th>#</th><th>插件</th><th>仓库</th><th>创建</th><th>★</th><th>License</th><th>最近推送</th><th>下载量</th><th>文章一句话</th><th>备注</th></tr></thead>${bodies}</table></div></div></details>
<p class="dsh-note">${inline(DSH.baseline)}</p>`;
  const script = `(function(){var cur='';var bs=document.querySelectorAll('.dsh-bar .chip');function run(){var n=0;document.querySelectorAll('#verify tbody[data-g]').forEach(function(tb){var on=!cur||tb.getAttribute('data-g')===cur;tb.hidden=!on;if(on)n+=tb.querySelectorAll('tr:not(.grp)').length});var t=document.getElementById('dsh-vcnt');if(t)t.textContent=cur?'筛出 '+n+' 个':'';bs.forEach(function(b){b.classList.toggle('on',(b.getAttribute('data-dsh-g')||'')===cur)})}bs.forEach(function(b){b.onclick=function(){var v=b.getAttribute('data-dsh-g')||'';cur=cur===v&&v?'':v;run()}});run()})();`;
  stage(f, page(f, 'DSH 插件', 'dsh', body, script));
}
