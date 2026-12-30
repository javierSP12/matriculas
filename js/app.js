import { normalize } from './countries/es.js';
import { loadSpain } from './data.js';
import { initLang, t, month, value, cap } from './i18n.js';
import { initScene } from './scene.js';
import { readPlates } from './ocr.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const [scene, car, plate, input, status] = [document.querySelector('.scene'), $('car'), $('plate'), $('input'), $('status')];
const SVG = 'http://www.w3.org/2000/svg';

// Status messages are kept as keys so they can be shown again in another language.
let said = '';
const say = (msg) => { said = msg; status.textContent = typeof msg === 'function' ? msg() : msg ? t(msg) : ''; $('more').hidden = $('result').hidden; };
let shownResults; let shownPlate;

let spain;
initScene();
const ready = Promise.all([loadSpain(), initLang($('lang'), () => { say(said); if (shownResults && !$('result').hidden) render(shownResults); if (shownPlate) explain(shownPlate); })]).then(([s]) => { spain = s; });
ready.catch(() => { status.textContent = t('sLoad'); });

for (let i = 0; i < 12; i++) {                    // EU band stars
  const a = (i * Math.PI) / 6; const t = document.createElementNS(SVG, 'circle');
  t.setAttribute('cx', 20 + 15 * Math.sin(a)); t.setAttribute('cy', 20 - 15 * Math.cos(a)); t.setAttribute('r', 2.4); $('stars').append(t);
}

// --- plate look ---
function paint(p = { bg: 'white', fg: 'black', eu: true }) {
  plate.className = `plate bg-${p.bg} fg-${p.fg}${p.eu ? ' has-eu' : ''}${input.value.length > 8 ? ' long' : ''}`;
}
paint();

// --- sticker ---
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
// Real ITV stickers rotate green, yellow and red every three years.
const STICKER = [['#1e8f52', '#fff'], ['#f8c81c', '#a5161c'], ['#cc2a2e', '#ffe04a']];

function stick(date) {
  const st = $('sticker'); st.classList.remove('on'); car.classList.remove('sweep', 'nudge', 'flash');
  if (!date) return;
  const [bg, ink] = STICKER[date.from % 3];
  st.style.setProperty('--st', bg); st.style.setProperty('--st-ink', ink);
  const span = date.from !== date.to;
  $('stYear').textContent = span ? `${date.from}–${String(date.to).slice(2)}` : date.from;
  $('stYear').classList.toggle('span', span);
  const holes = new Set((date.months || []).map(([, m]) => m));
  $('stMonths').replaceChildren(...ROMAN.map((r, i) => {
    const x = -56 + (i % 6) * 22.4; const y = i < 6 ? 34 : 51;
    if (holes.has(i)) { const c = document.createElementNS(SVG, 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', y - 4); c.setAttribute('r', 7); c.setAttribute('class', 'st-hole'); return c; }
    const t = document.createElementNS(SVG, 'text'); t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('class', 'st-t st-m'); t.textContent = r; return t;
  }));
  void car.getBoundingClientRect();               // restart the animation
  st.classList.add('on'); car.classList.add('sweep', 'nudge', 'flash');
}

// --- texts ---
function dateText(d) {
  if (!d.months) return d.from === d.to ? String(d.from) : `${d.from}–${d.to}`;
  const [[y1, m1], [y2, m2]] = d.months;
  if (y1 === y2) return month(m1 === m2 ? m1 : [m1, m2], y1);
  return `${month(m1, y1)} ${d.recent ? '–' : '/'} ${month(m2, y2)}`;
}
// "Matrícula provincial · Madrid", "Guardia Civil · Policía"
const typeText = (r) => {
  const province = r.facts.find(([k]) => k === 'fProv');
  return [r.name, t(r.type), province && value(province[1])].filter(Boolean).join('\u00a0· ');
};

function headline(r) {
  if (r.invalid) return t('hNone');
  if (r.date) return cap(dateText(r.date));
  if (r.since && r.until) return `${r.since}–${r.until}`;
  if (r.since) return t('hSince', { a: r.since });
  if (r.until) return t('hUntil', { a: r.until });
  return t('hNoDate');
}

function render(results) {
  const box = $('result'); const [r, ...rest] = results;
  shownResults = results;
  box.replaceChildren(el('p', 'big', headline(r)), el('p', 'kind', typeText(r)));
  [r.text, r.invalid, r.why].filter(Boolean).forEach((k) => box.append(el('p', '', t(k))));
  if (r.facts.length) {
    const dl = el('dl', 'facts'); r.facts.forEach(([k, v]) => dl.append(el('dt', '', t(k)), el('dd', '', value(v)))); box.append(dl);
  }
  r.notes.forEach((n) => box.append(el('p', '', t(n))));
  const g = r.date?.range;
  if (g) {
    const w = el('div', 'range'); const bar = el('div', 'track'); const i = el('i'); i.style.left = `${g.pos * 100}%`; bar.append(i);
    const span = r.kind === 'provincial' && r.date.from !== r.date.to ? `${r.date.from}–${r.date.to}` : g.year;
    const ends = el('div', 'ends');
    [[t('first'), g.first], [t(g.open ? 'lastKnown' : 'last'), g.last]].forEach(([k, v]) => { const s = el('span', '', v); s.prepend(el('small', '', k)); ends.append(s); });
    w.append(el('h3', '', t('range', { y: span })), bar, ends); box.append(w);
  }
  rest.forEach((a) => {
    const d = el('div', 'alt'); d.append(el('h3', '', `${t('also')}: ${typeText(a)}`), el('p', '', [a.facts[0] && a.facts[0][0] !== 'fProv' && value(a.facts[0][1]), headline(a)].filter(Boolean).join(', ')));
    a.notes.forEach((n) => d.append(el('p', '', t(n)))); box.append(d);
  });
  box.hidden = false;
}

function look(color) {
  if (!spain) return;
  const text = input.value.trim();
  if (!text) { say('sEmpty'); input.focus(); return; }
  const results = spain.analyze(text, { color });
  if (!results.length) {
    stick(); paint(); $('result').hidden = true;
    say(['sFormat', { x: '1234 BCD, M-1234-AB, B-123456' }]);
    plate.classList.add('no'); return;
  }
  const r = results[0];
  input.value = r.plate.groups.join(r.kind === 'provincial' ? '-' : ' ');
  paint(r.plate); render(results);
  stick(r.date);
  if (r.invalid) plate.classList.add('no');
  say(() => (r.invalid ? t(r.invalid) : `${typeText(r)}: ${r.date ? dateText(r.date) : headline(r)}`));
  history.replaceState(null, '', `#${encodeURIComponent(input.value.replace(/ /g, '-'))}`);
}

$('form').addEventListener('submit', (e) => { e.preventDefault(); input.blur(); $('reading').hidden = true; look(); });
input.addEventListener('input', () => { stick(); paint(); $('result').hidden = true; say(''); });

// --- photo ---
function explain(p) { shownPlate = p; $('readingText').textContent = t(p.valid && p.p > 0.6 ? 'rOk' : 'rDoubt'); }
let job = 0;
async function photo(file) {
  if (!file || !file.type.startsWith('image/')) { say('sNotImg'); return; }
  const mine = ++job;
  stick(); $('result').hidden = true; $('reading').hidden = true; input.value = ''; paint();
  car.classList.add('busy');
  try {
    await ready; say('sReading');
    const { bitmap, plates } = await readPlates(file, spain.plausibility);
    if (mine !== job) return;
    car.classList.remove('busy');
    if (!plates.length) { say('sNone'); return; }
    const shown = plates.some((p) => p.valid) ? plates.filter((p) => p.valid) : plates.slice(0, 1);
    const choose = (p) => {
      const b = p.box; const c = $('crop'); const k = Math.min(1, 460 / b.w); c.width = Math.max(1, b.w * k); c.height = Math.max(1, b.h * k);
      c.getContext('2d').drawImage(bitmap, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
      explain(p);
      $('choices').replaceChildren(...(shown.length > 1 ? shown.map((o) => { const x = el('button', '', o.text); x.type = 'button'; x.setAttribute('aria-pressed', o === p); x.onclick = () => choose(o); return x; }) : []));
      $('reading').hidden = false; input.value = p.text; look(p.color);
    };
    choose(shown[0]);
  } catch (e) {
    if (mine !== job) return;
    console.error(e); car.classList.remove('busy'); say('sFail');
  }
}
$('file').addEventListener('change', (e) => { photo(e.target.files[0]); e.target.value = ''; });
$('photoBtn').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); } });
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])][0]; if (f) { e.preventDefault(); photo(f); } });
addEventListener('dragover', (e) => { e.preventDefault(); scene.classList.add('drag'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) scene.classList.remove('drag'); });
addEventListener('drop', (e) => { e.preventDefault(); scene.classList.remove('drag'); if (e.dataTransfer.files[0]) photo(e.dataTransfer.files[0]); });

// Shareable links: …/#1234-BCD
function fromHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h && normalize(h) !== normalize(input.value)) { input.value = h.slice(0, 14); look(); }
}
$('more').addEventListener('click', (e) => { e.preventDefault(); $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
ready.then(fromHash, () => {}); addEventListener('hashchange', fromHash);
