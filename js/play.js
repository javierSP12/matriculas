// "Where is this plate from?": the five plates of the day, the same for everyone, or endless practice (#free); a map of Europe, then the region and the year.
import { load, COUNTRIES } from './countries/index.js';
import { initLang, t, lang, countryName, store } from './i18n.js';
import { dayNumber, seeded, played, save, daysRun, finishDay, untilTomorrow, squares, number, shareButton } from './daily.js';
import { drawPlate } from './plate.js';
import { makeRounds, countryPoints, regionPoints, yearPoints, timeBonus, ROUND_TIME, ROUND_MAX, YEARS } from './rounds.js';
import { gameClock } from './clock.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const button = (cls, text, onclick) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = onclick; return b; };
const SVG = 'http://www.w3.org/2000/svg';
const watch = gameClock($('clock'), ROUND_TIME);
const svg = $('map'); const panel = $('panel'); const list = $('guess');

let daily = location.hash !== '#free'; let day; let clock;
let map; let modules = {}; let rounds; let at; let total; let chosen; let open = false;
let zones = null; let zone = null;                  // regions of the country on the map, and the chosen one
const shapes = {};
const REGIONS = ['es', 'fr', 'it', 'ie', 'ch', 'cz', 'bg', 'ro', 'ua', 'by', 'tr', 'me', 'xk'];   // data/regions/

// --- map: drag, wheel or pinch to move and zoom; tap to choose ---
let view = { x: 0, y: 0, k: 1 };
const limit = (k) => Math.min(zones ? 90 : 8, Math.max(1, k));
function look(x, y, k) {
  k = limit(k); const w = map.w / k; const h = map.h / k;
  view = { x: Math.min(map.w - w + (k > 1.01 ? 130 : 0), Math.max(0, x)), y: Math.min(map.h - h, Math.max(0, y)), k };
  svg.setAttribute('viewBox', `${view.x} ${view.y} ${w} ${h}`); svg.style.setProperty('--k', k);
}
let flight = 0;
function fly([x, y, w, h]) {                       // move smoothly to a box
  const k = limit(Math.min(map.w / w, map.h / h) * .9); const cx = x + w / 2; const cy = y + h / 2;
  const from = { k: view.k, x: view.x + map.w / view.k / 2, y: view.y + map.h / view.k / 2 }; const begin = performance.now(); const time = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 700;
  const id = ++flight;
  const frame = (now) => {
    if (id !== flight) return;
    const p = Math.min(1, Math.max(0, (now - begin) / time)); const e = p * p * (3 - 2 * p); const z = from.k * (k / from.k) ** e; const f = k === from.k ? e : (1 / from.k - 1 / z) / (1 / from.k - 1 / k);
    look(from.x + (cx - from.x) * f - map.w / z / 2, from.y + (cy - from.y) * f - map.h / z / 2, z); if (p < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
const toMap = (px, py) => { const p = new DOMPoint(px, py).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
function zoom(factor, px, py) {
  const box = svg.getBoundingClientRect(); const [mx, my] = toMap(px ?? box.x + box.width / 2, py ?? box.y + box.height / 2);
  const k = limit(view.k * factor); const f = view.k / k; look(mx - (mx - view.x) * f, my - (my - view.y) * f, k);
}
const fingers = new Map(); let moved = 0; let gap = 0;
svg.addEventListener('pointerdown', (e) => { flight += 1; if (!fingers.size) moved = 0; fingers.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; svg.setPointerCapture(e.pointerId); });
svg.addEventListener('pointermove', (e) => {
  const old = fingers.get(e.pointerId); if (!old) return;
  moved += Math.hypot(e.clientX - old[0], e.clientY - old[1]);
  if (fingers.size === 1 && moved > 6) { const [a, b] = toMap(...old); const [c, d] = toMap(e.clientX, e.clientY); look(view.x + a - c, view.y + b - d, view.k); }
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 2) {
    const [p, q] = [...fingers.values()]; const now = Math.hypot(p[0] - q[0], p[1] - q[1]); moved = 99;
    if (gap) zoom(now / gap, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); gap = now;
  }
});
svg.addEventListener('pointerup', (e) => { const tap = fingers.size === 1 && moved <= 6; fingers.delete(e.pointerId); gap = 0; if (!tap) return; const hit = nearest(e.clientX, e.clientY); if (!hit) return; if (hit.cc && open) choose(hit.cc); else if (hit.zone && zones?.pick) zones.pick(Number(hit.zone)); });
svg.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); gap = 0; });
svg.addEventListener('wheel', (e) => { e.preventDefault(); flight += 1; zoom(Math.exp(-e.deltaY / 400), e.clientX, e.clientY); }, { passive: false });
$('zoomIn').onclick = () => zoom(1.7); $('zoomOut').onclick = () => zoom(1 / 1.7);

function nearest(x, y) {                           // small countries: a near miss counts
  for (const r of [0, 7, 14, 20]) for (let i = 0; i < (r ? 12 : 1); i++) {
    const d = document.elementFromPoint(x + r * Math.cos(i * Math.PI / 6), y + r * Math.sin(i * Math.PI / 6))?.dataset; if (d?.cc || d?.zone) return d;
  }
  return null;
}
function choose(cc) {
  shapes[chosen]?.classList.remove('sel'); chosen = cc; shapes[cc].classList.add('sel'); shapes[cc].parentNode.append(shapes[cc]);
  list.value = cc; $('ok').disabled = false;
}

// --- rounds ---
const score = () => { $('round').textContent = `${Math.min(at + 1, rounds.length)}/${rounds.length}`; $('score').textContent = t('gPts', { p: number(total) }); };
const regionsOf = (cc) => (REGIONS.includes(cc) ? fetch(new URL(`../data/regions/${cc}.json`, import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null) : null);
function leave() {                                  // back from the regions to Europe
  flight += 1; zones = null; zone = null; $('zones').replaceChildren(); delete svg.dataset.mode; svg.querySelectorAll('.gone').forEach((p) => p.classList.remove('gone')); look(0, 0, 1);
}
function start() {
  clearInterval(clock); watch.hold(); day = dayNumber(); const done = daily ? played(day) : [];
  $('levels').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.level === 'daily') === daily));
  rounds = daily ? makeRounds(modules, 5, seeded(day)) : makeRounds(modules, 5);
  rounds.forEach((q, i) => { q.points = done[i] ?? 0; if (q.region && i >= done.length) q.map = regionsOf(q.cc); }); at = Math.min(done.length, rounds.length); total = done.reduce((a, b) => a + b, 0); document.body.classList.remove('over'); $('end').replaceChildren(); if (at < rounds.length) question(); else finish();
}
function question() {
  const q = rounds[at]; q.points = 0; chosen = null; open = true; score(); leave();
  svg.querySelectorAll('.sel, .good, .bad').forEach((p) => p.classList.remove('sel', 'good', 'bad')); $('line').setAttribute('d', '');
  const c = modules[q.cc]; $('sign').replaceChildren(drawPlate(c, q.result, 'big secret'));
  list.value = ''; const row = el('div', 'row'); const ok = button('go', t('gOk'), answer); ok.id = 'ok'; ok.disabled = true; row.append(list, ok); panel.replaceChildren(el('p', 'ask', t('gTap')), row); watch.restart();
}
function answer() {
  const q = rounds[at]; if (!chosen || !open) return; open = false; watch.hold();
  const [a, b] = [map.countries[chosen].c, map.countries[q.cc].c]; const right = chosen === q.cc;
  const km = right ? 0 : Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / map.km / 10) * 10); const points = countryPoints(km);
  fly([0, 0, map.w, map.h]); shapes[chosen].classList.remove('sel'); if (!right) { shapes[chosen].classList.add('bad'); $('line').setAttribute('d', `M${a}L${b}`); } shapes[q.cc].classList.add('good'); shapes[q.cc].parentNode.append(shapes[q.cc]);
  $('sign').firstElementChild.classList.remove('secret');
  add(points); const head = verdict(right, countryName(q.cc), right ? '' : `${number(km)} km`, points);
  const extras = [q.region && 'region', q.year && 'year'].filter(Boolean); bonus(q, extras, 2000 / extras.length, [head]);
}
function verdict(right, text, detail, points) {
  const p = el('p', `verdict ${right ? 'yes' : 'no'}`); p.append(el('b', '', text), el('span', '', [detail, `+${number(points)}`].filter(Boolean).join(' · '))); return p;
}
function add(points) { watch.hold(); rounds[at].points += points; total += points; score(); }
function bonus(q, left, max, done) {
  const [what, ...rest] = left;
  if (!what) {
    const secs = Math.round(watch.secs()); const extra = timeBonus(rounds[at].points, watch.secs()); add(extra);
    const speed = el('p', 'verdict time'); speed.append(el('b', '', `⏱ ${secs} s`), el('span', '', `+${number(extra)}`)); done = [...done, speed];
    if (daily) save(day, rounds.slice(0, at + 1).map((x) => x.points));   // a reload goes on from here
    const next = button('go', t('gNext'), () => { at += 1; if (at < rounds.length) question(); else finish(); });
    panel.replaceChildren(...done, next); next.focus({ preventScroll: true }); return;
  }
  if (what === 'region' && !q.asked) {               // on the map when we have the borders, otherwise four options
    q.asked = true; panel.replaceChildren(...done);
    Promise.all([q.map, new Promise((ok) => { setTimeout(ok, chosen === q.cc ? 900 : 2000); })]).then(([m]) => {
      if (rounds[at] !== q) return;
      if (m?.regions.some((x) => x.n.includes(q.region.name))) askZone(q, m, rest, max, done); else bonus(q, left, max, done);
    });
    return;
  }
  if (what === 'region') {
    const box = el('div', 'options');
    box.append(...q.region.options.map((name) => button('', name, () => {
      const right = name === q.region.name; add(right ? max : 0); bonus(q, rest, max, [...done, verdict(right, q.region.name, right ? '' : `✗ ${name}`, right ? max : 0)]);
    })));
    panel.replaceChildren(...done, el('p', 'ask', t('fReg')), box); watch.run(); box.firstChild.focus({ preventScroll: true }); return;
  }
  const row = el('div', 'row'); const out = el('output', 'year', '1995'); const range = el('input'); Object.assign(range, { type: 'range', min: YEARS[0], max: YEARS[1], step: 1, value: 1995 }); range.setAttribute('aria-label', t('gYear'));
  range.oninput = () => { out.textContent = range.value; };
  const step = (d) => { range.value = Number(range.value) + d; range.oninput(); };
  const minus = button('step', '−', () => step(-1)); const plus = button('step', '+', () => step(1)); minus.setAttribute('aria-label', '−1'); plus.setAttribute('aria-label', '+1');
  row.append(minus, range, plus, button('go', t('gOk'), () => {
    const guess = Number(range.value); const points = yearPoints(guess, q.year, max); const right = guess >= q.year.from && guess <= q.year.to; add(points);
    bonus(q, rest, max, [...done, verdict(right, q.year.from === q.year.to ? String(q.year.from) : `${q.year.from}–${q.year.to}`, right ? '' : `✗ ${guess}`, points)]);
  }));
  const ask = el('p', 'ask', t('gYear')); ask.append(' ', out); panel.replaceChildren(...done, ask, row); watch.run(); range.focus({ preventScroll: true });
}
function askZone(q, m, rest, max, done) {
  const paths = m.regions.map((x, i) => { const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', x.d); if (x.n.length) p.dataset.zone = i; return p; });
  zones = m; zone = null; svg.dataset.mode = 'zone'; $('line').setAttribute('d', ''); shapes[q.cc].classList.add('gone'); $('zones').replaceChildren();
  if (m.inset) { const b = document.createElementNS(SVG, 'rect'); ['x', 'y', 'width', 'height'].forEach((k, i) => b.setAttribute(k, m.inset[i])); $('zones').append(b); }
  $('zones').append(...paths); fly(m.box);
  const label = t(q.cc === 'es' || q.cc === 'it' ? 'fProv' : 'fReg'); const names = el('select'); names.setAttribute('aria-label', label);
  names.append(new Option(label, ''), ...m.regions.flatMap((x, i) => (x.n.length ? [new Option(x.n[0], i)] : [])).sort((a, b) => a.text.localeCompare(b.text, lang)));
  const ok = button('go', t('gOk'), () => {
    const goal = m.regions.findIndex((x) => x.n.includes(q.region.name)); const [a, b] = [m.regions[zone].c, m.regions[goal].c]; const right = zone === goal; zones.pick = null;
    const km = right ? 0 : Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / map.km)); const points = regionPoints(km, max);
    paths[zone].classList.remove('sel'); if (!right) { paths[zone].classList.add('bad'); $('line').setAttribute('d', `M${a}L${b}`); } paths[goal].classList.add('good'); $('zones').append(paths[goal]);
    fly(m.box); add(points); bonus(q, rest, max, [...done, verdict(right, q.region.name, right ? '' : `${number(km)} km`, points)]);
  });
  ok.disabled = true;
  m.pick = (i) => { paths[zone]?.classList.remove('sel'); zone = i; paths[i].classList.add('sel'); $('zones').append(paths[i]); names.value = i; ok.disabled = false; };
  names.onchange = () => { if (names.value) m.pick(Number(names.value)); };
  const row = el('div', 'row'); row.append(names, ok); panel.replaceChildren(...done, row); watch.run();
}
function finish() {
  document.body.classList.add('over'); panel.replaceChildren(); $('score').textContent = '';
  const rows = rounds.map((q) => {
    const a = el('a', 'pick-one'); a.href = `./#${q.cc === 'es' ? '' : `${q.cc}/`}${encodeURIComponent(q.text.replace(/ /g, '-'))}`;
    a.append(drawPlate(modules[q.cc], q.result), el('span', 'pick-name', countryName(q.cc)), el('b', '', number(q.points))); return a;
  });
  const big = el('p', 'total', number(total)); big.append(el('small', '', ` / ${number(rounds.length * ROUND_MAX)}`));
  const marks = squares(rounds.map((q) => q.points)); const show = el('p', 'result-row', marks); show.setAttribute('aria-hidden', 'true');
  const share = shareButton(`${t('game')}${daily ? ` #${day}` : ''}\n${marks} ${number(total)} / ${number(rounds.length * ROUND_MAX)}`); const other = el('a', 'more-game', t('older')); other.href = 'older.html';
  if (daily) {
    finishDay(day); const run = el('p', 'streak', t('gDays', { p: number(daysRun(day)) })); const wait = el('p', 'streak');
    const tick = () => { if (dayNumber() !== day) { start(); return; } wait.textContent = t('gWait', { p: untilTomorrow() }); }; tick(); clock = setInterval(tick, 15000);
    share.classList.add('go'); $('end').replaceChildren(el('p', 'which', `${t('gDaily')} #${day}`), big, show, run, share, wait, button('', t('gFree'), () => mode(false)), ...rows, other); share.focus({ preventScroll: true });
  } else {
    const best = Math.max(total, Number(store.get('mapBest')) || 0); store.set('mapBest', best); const again = button('go', t('gAgain'), start);
    $('end').replaceChildren(big, show, el('p', 'streak', t('oBest', { p: number(best) })), again, share, ...rows, other); again.focus({ preventScroll: true });
  }
}
function mode(d) { daily = d; history.replaceState(null, '', d ? location.pathname : '#free'); scrollTo(0, 0); start(); }

try {
  await initLang($('lang')); $('round').textContent = '…';
  map = await fetch(new URL('../data/map.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error('map'); return r.json(); });
  const land = $('land');
  for (const [cc, c] of Object.entries(map.countries)) { const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', c.d); if (c.c) { p.dataset.cc = cc; shapes[cc] = p; } land.append(p); }
  land.append(...Object.values(shapes)); look(0, 0, 1);
  list.append(new Option(t('fCountry'), ''), ...Object.keys(COUNTRIES).map((cc) => new Option(countryName(cc), cc)).sort((a, b) => a.text.localeCompare(b.text, lang)));
  list.onchange = () => { if (list.value) choose(list.value); };
  await Promise.all(Object.keys(COUNTRIES).map(async (cc) => { modules[cc] = await load(cc).catch(() => null); }));
  $('levels').onclick = (e) => { const l = e.target.dataset.level; if (l && (l === 'daily') !== daily) mode(l === 'daily'); };
  start();
} catch (e) { console.error(e); panel.replaceChildren(el('p', 'ask', t('sLoad'))); }
