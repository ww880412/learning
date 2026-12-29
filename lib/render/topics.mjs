import { esc, rel } from '../shell.mjs';
import { topicHref } from '../navigation.mjs';
import { statusTag, progressBar } from './shared.mjs';

export function renderTopics({ stage, page }, { itemById, colById, groups }, { stateOf, countBy }, topics) {
  const courses = new Map(groups.map(g => [g.id, g.title.split(' · ')[0]]));
  const number = n => String(n + 1).padStart(2, '0');
  for (const topic of topics) {
    const file = topicHref(topic);
    const lessons = topic.stages.flatMap(s => s.readings.map(({ item }) => {
      const lesson = itemById[item];
      if (!lesson.pageReady) throw new Error(`data/topics.json ${topic.id}：缺少站内公开学习页 ${item}`);
      return lesson;
    }));
    const reading = ({ item, point }) => {
      const it = itemById[item];
      const source = [colById[it.column].title, courses.get(it.group), it.label].filter(Boolean).join(' · ');
      return `<li class="topic-reading row">
        <div class="topic-meta"><span>${esc(source)}</span>${statusTag(stateOf(it))}</div>
        <h3><a href="${esc(rel(file, it.href))}">${esc(it.title)}</a></h3>
        <p>${esc(point)}</p>
      </li>`;
    };
    const sections = topic.stages.map((s, i) => `<section class="topic-stage" id="stage-${i + 1}" aria-labelledby="step-${i + 1}">
      <div><span class="eyebrow-tag">阶段 ${number(i)}</span>
        <h2 id="step-${i + 1}">${esc(s.title)}</h2><p>${esc(s.intro)}</p>
      </div>
      <ol>${s.readings.map(reading).join('')}</ol>
    </section>`).join('');
    const body = `<div class="crumb"><a href="../index.html">首页</a> <span>/</span> <a href="../index.html#catalogue">馆藏总目</a> <span>/</span> <span>专题</span></div>
    <section class="page-intro topic-intro">
      <div><span class="eyebrow-tag">跨栏目专题 · ${topic.stages.length} 个阶段 · ${lessons.length} 篇</span>
        <h1>${esc(topic.title)}</h1><p class="intro-lead">${esc(topic.intro)}</p>
      </div>
      ${progressBar(lessons, countBy)}
    </section>
    <nav class="topic-jumps" aria-label="阅读路径">${topic.stages.map((s, i) =>
      `<a href="#stage-${i + 1}"><span>${number(i)}</span>${esc(s.title)}</a>`).join('')}</nav>
    ${sections}`;
    stage(file, page(file, topic.title, 'topic-' + topic.id, body));
  }
}
