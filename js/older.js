// "Which plate is older?": the first plate shows its year; say whether the second is older or newer. A mistake ends the streak.
// Two separate scores, each with its own record: the streak, and the points (closer dates and quicker answers are worth more).
// Beginners see the country of the second plate; pros only find out after answering.
import { load, DATED } from './countries/index.js';
import { initLang, t, countryName, store } from './i18n.js';
import { drawPlate } from './plate.js';
import { number, shareButton } from './daily.js';
import { nextPlate, yearsBetween, duelPoints, DUEL_TIME } from './rounds.js';
import { gameClock } from './clock.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const button = (cls, text, onclick) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = onclick; return b; };
const years = ({ from, to }) => (from === to ? String(from) : `${from}–${to}`);
const panel = $('panel'); const watch = gameClock($('clock'), DUEL_TIME);

const modules = {}; let left; let right; let streak; let busy;
let level = store.get('olderLevel') === 'pro' ? 'pro' : 'easy'; let best; let points; let bestPoints; let timer;
const blind = () => level === 'pro';

function show(side, q, known) {
  side.className = `side${known ? ' known' : ''}`;
  side.querySelector('.mount').replaceChildren(drawPlate(modules[q.cc], q.result, known || !blind() ? 'big' : 'big secret'));
  side.querySelector('.from').textContent = known || !blind() ? countryName(q.cc) : '?';
  side.querySelector('.year-tag').textContent = known ? years(q.year) : '?';
}
const score = () => {
  const box = el('div', 'scores'); const line = (now, record) => { const p = el('p', 'streak'); p.append(el('b', '', now), ` · ${t('oBest', { p: number(record) })}`); return p; };
  box.append(line(t('gPts', { p: number(points) }), bestPoints), line(t('oRun', { p: number(streak) }), best)); return box;
};

function start() {
  clearTimeout(timer); streak = 0; points = 0; best = Number(store.get(`olderBest-${level}`)) || 0; bestPoints = Number(store.get(`olderPoints-${level}`)) || 0;
  $('levels').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.level === level));
  left = nextPlate(modules, null, 0, blind()); right = nextPlate(modules, left, 0, blind()); turn();
}
function turn() {
  busy = false; show($('left'), left, true); show($('right'), right, false); $('right').classList.add('enter');
  const old = button('go', t('oOld'), () => answer(-1)); old.id = 'older'; const young = button('go', t('oNew'), () => answer(1)); young.id = 'newer';
  const row = el('div', 'options'); row.append(old, young); panel.replaceChildren(score(), el('p', 'ask', t('oAsk')), row); watch.restart();
}
function answer(side) {
  if (busy) return; busy = true; watch.hold();
  const gap = yearsBetween(left.year, right.year); const good = gap * side > 0; const won = good ? duelPoints(gap, watch.secs()) : 0; const focus = document.activeElement?.id;
  show($('right'), right, true); $('right').classList.add(good ? 'good' : 'bad');
  if (good) {
    streak += 1; if (streak > best) { best = streak; store.set(`olderBest-${level}`, best); }
    points += won; if (points > bestPoints) { bestPoints = points; store.set(`olderPoints-${level}`, bestPoints); }
  }
  const v = el('p', `verdict ${good ? 'yes' : 'no'}`); v.append(el('b', '', `${countryName(right.cc)}: ${years(right.year)}`), el('span', '', good ? `✓ +${number(won)}` : '✗'));
  if (good) {
    panel.replaceChildren(score(), v);
    timer = setTimeout(() => { left = right; right = nextPlate(modules, left, streak, blind()); turn(); if (focus) $(focus)?.focus({ preventScroll: true }); }, 1500);
    return;
  }
  const again = button('go', t('gAgain'), () => { start(); $('older').focus({ preventScroll: true }); }); const row = el('div', 'options'); row.append(again, shareButton(`${t('older')}${blind() ? ` (${t('oPro')})` : ''}\n${t('gPts', { p: number(points) })} · ${t('oRun', { p: number(streak) })} ${'🔥'.repeat(Math.min(5, Math.ceil(streak / 3)))}`.trimEnd()));
  panel.replaceChildren(score(), v, row); again.focus({ preventScroll: true });
}

try {
  await initLang($('lang'));
  await Promise.all(DATED.map(async (cc) => { modules[cc] = await load(cc).catch(() => null); }));
  $('levels').onclick = (e) => { const l = e.target.dataset.level; if (l && l !== level) { level = l; store.set('olderLevel', l); start(); } };
  start();
} catch (e) { console.error(e); panel.replaceChildren(el('p', 'ask', t('sLoad'))); }
