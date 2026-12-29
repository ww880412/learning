#!/usr/bin/env node
// 用法：node build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { validatePicks, validateInputs, validateReview, validateCounts } from './lib/validate.mjs';
import { createLearningState, INTERVALS, renderReview } from './lib/state.mjs';
import { createNavigation, createPracticeLink } from './lib/navigation.mjs';
import { createShell, renderAtlas } from './lib/shell.mjs';
import { createWriter } from './lib/write.mjs';
import { collectDigests, renderDigests } from './lib/render/digest.mjs';
import { createCrossRefs } from './lib/render/shared.mjs';
import { renderHome, renderFavorites } from './lib/render/home.mjs';
import { renderColumns } from './lib/render/columns.mjs';
import { renderPractices } from './lib/render/practices.mjs';
import { renderConcepts } from './lib/render/concepts.mjs';
import { renderPh } from './lib/render/ph.mjs';
import { renderDsh } from './lib/render/dsh.mjs';
import { radarWeeks, readRadarPick, renderRadar } from './lib/render/radar.mjs';

const ROOT = path.dirname(new URL(import.meta.url).pathname);

function readData(file, fallback) {
  const rel = path.join('data', file);
  const source = path.join(ROOT, rel);
  if (fallback !== undefined && !fs.existsSync(source)) return fallback;
  const text = fs.readFileSync(source, 'utf8');
  try {
    return JSON.parse(text);
  } catch (e) {
    console.error(`数据文件解析失败：${rel}：${e.message}`);
    process.exit(1);
  }
}

const columns = readData('columns.json');
const { groups, items } = readData('items.json');
const concepts = readData('concepts.json');
const inbox = readData('inbox.json');
const practices = readData('practices.json');
const practiceCards = readData('practice-cards.json');
const practiceLink = createPracticeLink(practices, practiceCards);
const PHI = readData('ph-inspo.json', { statuses: ['新发现', '在跟进', '已试用', '归档'], tags: [], days: [] });
validatePicks(PHI);
const DSH = readData('dsh-plugins.json', null);
const RADAR = readData('radar.json', null);
const dshVerified = DSH ? DSH.verify.reduce((n, g) => n + g.rows.length, 0) : 0;
const review = readData('review.json', { intervals: INTERVALS, queue: [] });

validateInputs({ columns, groups, items, concepts, inbox, practices, practiceCards, review, PHI, RADAR });
const state = createLearningState(ROOT, items, review);
const reviewJson = JSON.stringify(state.review, null, 2) + '\n';
validateReview(review, reviewJson);
validateCounts(DSH, dshVerified, RADAR);

const catalog = {
  columns, groups, items, concepts, inbox,
  itemById: Object.fromEntries(items.map(i => [i.id, i])),
  colById: Object.fromEntries(columns.map(c => [c.id, c])),
};
const DG = collectDigests(ROOT, PHI);
const { stage, flush } = createWriter(ROOT);
const navigation = createNavigation({ columns, practiceLink, radar: RADAR, dsh: DSH, latestDigestHref: DG.list[0]?.href });
const view = { ROOT, stage, ...createShell(ROOT, { items, stateOf: state.stateOf, navigation }) };
const directory = { PHI, DSH, RADAR, dshVerified, DG, practiceLink };

stage('data/review.json', reviewJson);
renderAtlas(view, navigation, catalog, state.stateOf, directory);
renderDigests(view, DG);
const XR = createCrossRefs(PHI, RADAR, DG);
const weeks = radarWeeks(ROOT);
const rdPick = readRadarPick(ROOT, weeks);
renderHome(view, catalog, state, { ...directory, rdPick });
renderColumns(view, catalog, state);
renderPractices(view, practices, practiceCards, practiceLink);
renderConcepts(view, catalog, state.pages);
renderFavorites(view);
renderPh(view, PHI, XR);
if (DSH) renderDsh(view, DSH, dshVerified);
if (RADAR) renderRadar(view, RADAR, XR, rdPick, weeks);
stage('review.md', renderReview({ review: state.review, itemById: catalog.itemById }));

// 所有页面都渲染成功后，才清理过期汇总并写入变更。
flush(DG.list);
