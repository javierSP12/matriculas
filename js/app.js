import { load, homeOf, COUNTRIES, DATED, PLACED } from './countries/index.js';
import { guess, written } from './countries/guess.js';
import { drawPlate, star } from './plate.js';
import { dayNumber, played, daysRun, untilTomorrow, number } from './daily.js';
import { initLang, t, value, lang, store, countryName } from './i18n.js';
import { dateText, typeText, headline } from './text.js';
import { initScene } from './scene.js';
import { readPlates } from './ocr.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const [scene, car, plate, input, status] = [document.querySelector('.scene'), $('car'), $('plate'), $('input'), $('status')];
const SVG = 'http://www.w3.org/2000/svg';

const show = (text) => { status.textContent = text; offer(false); $('more').hidden = $('result').hidden; };
const say = (key) => show(key ? t(key) : '');

let country;                                      // the module of the country on show
let auto = true;                                  // the site works out the country, unless the visitor picks one
let modules = {};                                 // every country, loaded when auto is on
let first = null;                                 // country named by the link that was opened
const SEP = '/';                                  // links look like #fr/AB-123-CD; without a country they are Spanish
initScene();
const linked = () => decodeURIComponent(location.hash.slice(1)).split(SEP);
function wear(c) {                                // dress the plate as country c
  country = c; car.classList.toggle('rhd', ['gb', 'ie'].includes(c.cc));   // where the driver sits; the sticker goes on the passenger side
  $('band').textContent = c.band; $('stars').style.display = c.stars ? '' : 'none';
  input.placeholder = c.sample; document.querySelector('.st-itv').textContent = c.label;
}
async function setCountry(cc) {
  auto = cc === 'auto'; $('country').value = cc;
  wear(await load(auto ? homeOf(lang) : cc)); paint();
  if (auto) { await Promise.all(Object.keys(COUNTRIES).map(async (k) => { modules[k] = await load(k).catch(() => null); })); example(); }
}
const guesses = (color) => guess(input.value, modules, { color, first, home: homeOf(lang) });
const ready = initLang($('lang')).then(() => {
  $('country').append(new Option(t('auto'), 'auto'));
  for (const list of [DATED, PLACED]) {
    const g = document.createElement('optgroup'); g.label = t(list === DATED ? 'look' : 'fReg');
    g.append(...list.map((cc) => new Option(countryName(cc), cc)).sort((a, b) => a.text.localeCompare(b.text, lang))); $('country').append(g);
  }
  const saved = store.get('land');
  return setCountry(COUNTRIES[saved] ? saved : 'auto');
});
ready.catch(() => { status.textContent = t('sLoad'); });

for (let i = 0; i < 12; i++) $('stars').append(star(i));

// --- plate look ---
// Small label on the plate when it is a special one: "Trailer", "Police · Guardia Civil"
const tagText = (r) => { const type = t(r.type).split(':')[0]; return r.name?.startsWith(type) ? r.name : [type, r.name].filter(Boolean).join(' · '); };
function paint(p = country?.blank || { bg: 'white', fg: 'black', eu: true }) {
  $('tag').hidden = true;
  plate.className = `plate bg-${p.bg} fg-${p.fg}${p.eu ? ' has-eu' : ''}${input.value.length > 8 ? ' long' : ''}`;
}
paint();

// --- sticker ---
const BARE = { bg: 'white', fg: 'black', eu: false };
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
// Real ITV stickers rotate green, yellow and red every three years.
const STICKER = [['#1e8f52', '#fff'], ['#f8c81c', '#a5161c'], ['#cc2a2e', '#ffe04a']];

function stick(date) {
  const st = $('sticker'); st.classList.remove('on'); car.classList.remove('sweep', 'nudge', 'flash');
  if (!date) return;
  const place = date.code !== undefined;
  const [bg, ink] = place ? ['#1f4f9c', '#fff'] : STICKER[date.from % 3];
  st.style.setProperty('--st', bg); st.style.setProperty('--st-ink', ink);
  const span = !place && date.from !== date.to;
  $('stYear').textContent = place ? date.code : span ? `${date.from}–${String(date.to).slice(2)}` : date.from;
  $('stYear').classList.toggle('span', span);
  const holes = new Set((date.months || []).map(([, m]) => m));
  $('stMonths').replaceChildren(...(place ? [] : ROMAN).map((r, i) => {
    const x = -56 + (i % 6) * 22.4; const y = i < 6 ? 34 : 51;
    if (holes.has(i)) { const c = document.createElementNS(SVG, 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', y - 4); c.setAttribute('r', 7); c.setAttribute('class', 'st-hole'); return c; }
    const t = document.createElementNS(SVG, 'text'); t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('class', 'st-t st-m'); t.textContent = r; return t;
  }));
  void car.getBoundingClientRect();               // restart the animation
  st.classList.add('on'); car.classList.add('sweep', 'nudge', 'flash');
}

function render(results) {
  const box = $('result'); const [r, ...rest] = results;
  box.replaceChildren(el('p', 'big', headline(r)), el('p', 'kind', typeText(r)));
  [r.text, r.invalid, r.why, r.region && !country.dated && 'wReg'].filter(Boolean).forEach((k) => box.append(el('p', '', t(k))));
  if (r.region && r.until) box.append(el('p', '', t('hUntil', { a: r.until })));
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
  if (!country) return;
  const text = input.value.trim();
  if (!text) { say('sEmpty'); input.focus(); return; }
  if (auto) {
    const found = guesses(color);
    if (found.length > 1 && !first) { ask(found); return; }
    if (found.length) { reveal(found, 0); return; }
  }
  const results = auto ? [] : country.analyze(text, { color });
  if (!results.length) {
    stick(); paint(auto ? BARE : undefined); $('result').hidden = true;
    show(t('sFormat', { x: auto ? 'LK18 KTA, GF-482-KT, 1234 BCD' : country.cc === 'es' ? '1234 BCD, M-1234-AB, B-123456' : country.sample }));
    if (!auto) elsewhere(text, color);
    plate.classList.add('no'); return;
  }
  put(results);
}
function put(results, others = []) {
  const r = results[0];
  input.value = written(r);
  paint(r.plate); render(results);
  stick(r.date || (!r.invalid && r.region));
  if (r.invalid) plate.classList.add('no');
  else if (!['tOrd', 'tProv'].includes(r.type)) { $('tag').textContent = tagText(r); $('tag').hidden = false; }
  const answer = r.date ? dateText(r.date) : headline(r);
  const province = r.facts.find(([k]) => k === 'fProv');
  const where = r.region ? r.date && r.region.name : province && !/:/.test(province[1]) && value(province[1]);   // España - Madrid: 1984
  show(r.invalid ? t(r.invalid) : auto ? `${countryName(country.cc)}${where ? ` - ${where}` : ''}: ${answer}` : `${typeText(r)}: ${answer}`);
  history.replaceState(null, '', `#${country.cc === 'es' ? '' : country.cc + SEP}${encodeURIComponent(input.value.replace(/ /g, '-'))}`);
}
// A button with the plate drawn the way that country writes it.
function option(f) {
  const b = el('button', 'pick-one'); b.type = 'button';
  b.append(drawPlate(modules[f.cc], f.results[0]), el('span', 'pick-name', countryName(f.cc))); return b;
}
// Several countries fit: let the visitor pick, each plate drawn the way that country writes it.
function ask(found) {
  let picked = 0;                                 // closing it without choosing shows the likeliest
  stick(); $('result').hidden = true; say('');
  $('pickList').replaceChildren(...found.map((f, i) => {
    const b = option(f); b.onclick = () => { picked = i; $('pick').close(); };
    return b;
  }));
  $('pick').onclose = () => reveal(found, picked);
  $('pick').showModal();
}
$('pickClose').addEventListener('click', () => $('pick').close());
// Games: a menu with today's challenge and the records; the red dot means it hasn't been played yet
function games() {
  const day = dayNumber(); const points = played(day); const run = daysRun(day); const done = points.length >= 5; const line = (k, v) => (Number(v) ? t(k, { p: number(Number(v)) }) : '');
  $('playBtn').classList.toggle('new', !done);
  $('gDaily').textContent = [done && `✓ ${t('gPts', { p: number(points.reduce((a, b) => a + b, 0)) })}`, run && t('gDays', { p: number(run) }), done && t('gWait', { p: untilTomorrow() })].filter(Boolean).join(' · ');
  $('gMap').textContent = line('oBest', localBest('mapBest')); const top = (k) => Math.max(localBest(`${k}-easy`), localBest(`${k}-pro`)); const streak = top('olderBest'); const pts = top('olderPoints');
  $('gOlder').textContent = streak ? t('oBest', { p: [pts && t('gPts', { p: number(pts) }), t('oRun', { p: number(streak) })].filter(Boolean).join(' · ') }) : '';
}
const localBest = (k) => Number(store.get(k)) || 0;
$('playBtn').addEventListener('click', (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); games(); $('games').showModal(); });
$('gamesClose').addEventListener('click', () => $('games').close());
$('games').addEventListener('click', (e) => { if (e.target === $('games')) $('games').close(); });
games(); addEventListener('pageshow', games);
$('pick').addEventListener('click', (e) => { if (e.target === $('pick')) $('pick').close(); });

// When several countries fit, the plate works as a select: hover it (or tap it, or press an arrow key) and the list opens above.
const swap = $('swap'); let closing;
function openSwap(on) {
  clearTimeout(closing); const can = on && !swap.hidden;
  const was = swap.classList.contains('open'); swap.classList.toggle('open', can); car.classList.toggle('choosing', can);
  if (!swap.hidden) input.setAttribute('aria-expanded', can);
  if (can && !was) { const box = $('swapList').firstElementChild; box.scrollTop = box.scrollHeight; }
}
function offer(on) {                              // is there anything to choose from?
  swap.hidden = !on; car.classList.toggle('many', on); openSwap(false);
  for (const [k, v] of [['role', 'combobox'], ['aria-haspopup', 'true'], ['aria-controls', 'swapList'], ['aria-expanded', 'false']]) { if (on) input.setAttribute(k, v); else input.removeAttribute(k); }
}
function swapper(found, i) {
  // Only the other countries; the likeliest at the bottom, next to the plate.
  const order = [...found.keys()].filter((k) => k !== i).reverse();
  $('swapList').firstElementChild.replaceChildren(...order.map((k) => {
    const f = found[k]; const b = option(f);
    b.onclick = (e) => { reveal(found, k); if (!e.pointerType) input.focus(); };
    return b;
  }));
  offer(true);
}
for (const area of [plate, swap]) {
  area.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) openSwap(true); });
  area.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { clearTimeout(closing); closing = setTimeout(openSwap, 180, false); } });
}
// Touch: the first tap opens the list, a second one edits the plate.
plate.addEventListener('touchend', (e) => { if (e.cancelable && !swap.hidden && !swap.classList.contains('open') && document.activeElement !== input) { e.preventDefault(); openSwap(true); } });
document.addEventListener('pointerdown', (e) => { if (!swap.contains(e.target) && !plate.contains(e.target)) openSwap(false); });
swap.addEventListener('focusout', (e) => { if (e.relatedTarget && !swap.contains(e.relatedTarget)) openSwap(false); });
addEventListener('keydown', (e) => {
  if (swap.hidden) return;
  const all = [...swap.querySelectorAll('button')]; const at = all.indexOf(document.activeElement);
  if (e.key === 'Escape' && swap.classList.contains('open')) { if (at >= 0) input.focus(); openSwap(false); return; }
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!step) return;
  if (at >= 0) { e.preventDefault(); all[(at + step + all.length) % all.length].focus(); }
  else if (document.activeElement === input && /Up|Down/.test(e.key)) { e.preventDefault(); openSwap(true); all.at(-1).focus(); }
});

// While the box is empty, the example plate goes round the countries.
const TOUR = ['gb', 'fr', 'de', 'es', 'nl', 'it', 'pl', 'be', 'tr', 'pt', 'gr', 'se', 'cz', 'ie', 'ro', 'hr', 'no', 'ch', 'hu', 'ua'];
let stop = Math.floor(Math.random() * TOUR.length);
function example(move) {
  const c = auto && !input.value && modules[TOUR[stop]]; if (!c) return;
  if (move) { stop = (stop + 1) % TOUR.length; if (!modules[TOUR[stop]]) return; }
  wear(modules[TOUR[stop]]); paint();
  if (move) input.animate([{ opacity: 0 }, { opacity: 1 }], 350);
}
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => { if (!document.hidden && !car.classList.contains('busy')) example(true); }, 2600);

// Show guess number i; the other countries become buttons.
function reveal(found, i) {
  const others = found.filter((_, k) => k !== i); first = found[i].cc;   // looking it up again keeps this country
  wear(modules[found[i].cc]); put(found[i].results, others); if (others.length) swapper(found, i);
  const box = $('result'); box.prepend(el('p', 'where', countryName(found[i].cc)));
  if (!others.length) return;
  const list = el('div', 'choices');
  list.append(...others.map((o) => {
    const b = el('button', '', `${countryName(o.cc)}: ${headline(o.results[0])}`); b.type = 'button';
    b.onclick = () => { reveal(found, found.indexOf(o)); scene.scrollIntoView(); }; return b;
  }));
  box.querySelector('.kind').after(el('p', '', t('wTry')), list);
}

// The plate does not fit the chosen country: offer the ones it does fit.
async function elsewhere(text, color) {
  const found = [];
  for (const cc of Object.keys(COUNTRIES)) {
    const c = await load(cc).catch(() => null); const r = c?.analyze(text, { color })[0];
    if (r && !r.invalid && cc !== country.cc) found.push(cc);
  }
  if (!found.length || input.value.trim() !== text) return;
  const box = $('result'); const list = el('div', 'choices');
  list.append(...found.slice(0, 8).map((cc) => { const b = el('button', '', countryName(cc)); b.type = 'button'; b.onclick = async () => { await setCountry(cc); look(color); scene.scrollIntoView(); }; return b; }));
  box.replaceChildren(el('p', '', t('wTry')), list); box.hidden = false; $('more').hidden = false;
}
$('country').addEventListener('change', async () => { first = null; store.set('land', $('country').value); await setCountry($('country').value); if (input.value.trim()) look(); });
$('form').addEventListener('submit', (e) => { e.preventDefault(); input.blur(); $('reading').hidden = true; ready.then(() => look()); });
input.addEventListener('input', () => {
  first = null; stick();
  if (auto && country) {
    const top = input.value.trim() && guesses()[0];
    if (top) { wear(modules[top.cc]); paint(top.results[0].plate); } else if (input.value) paint(BARE); else example();
  } else paint(country?.analyze(input.value)[0]?.plate);
  $('result').hidden = true; say(''); });

// --- photo ---
function explain(p) { $('readingText').textContent = t(p.valid && p.p > 0.6 ? 'rOk' : 'rDoubt'); }
const anywhere = (text, color) => Math.max(...Object.values(modules).map((c) => (c ? c.plausibility(text, color) : 0)));
let job = 0;
async function photo(file) {
  if (!file || !file.type.startsWith('image/')) { say('sNotImg'); return; }
  const mine = ++job;
  stick(); $('result').hidden = true; $('reading').hidden = true; input.value = ''; first = null; paint();
  car.classList.add('busy');
  try {
    await ready; say('sReading');
    const { bitmap, plates } = await readPlates(file, auto ? anywhere : country.plausibility);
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
async function fromHash() {
  const parts = linked(); const cc = parts.length > 1 && COUNTRIES[parts[0]] ? parts[0] : 'es'; const h = parts.at(-1);
  if (h && auto) first = cc; else if (h && cc !== country.cc) await setCountry(cc);
  if (h && h.replace(/\W/g, '') !== input.value.replace(/\W/g, '')) { input.value = h.slice(0, 14); look(); }
}
// Phones scroll the page to make room for the keyboard: go back to the top once it closes, unless the visitor tapped something further down.
if (matchMedia('(pointer: coarse)').matches) {
  const vv = window.visualViewport; const size = () => vv.height * vv.scale;
  let tall = vv ? size() : 0; let wide = innerWidth; let up = false; let stay = false; let later;
  const home = () => { if (!stay && scrollY + (vv?.offsetTop ?? 0) > 0) scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  input.addEventListener('focus', () => { clearTimeout(later); stay = false; });
  input.addEventListener('blur', () => { later = setTimeout(home, 400); });
  document.addEventListener('click', (e) => { if (e.target.closest('#more, #result, #reading')) stay = true; }, true);
  vv?.addEventListener('resize', () => {            // Android can close the keyboard and keep the focus
    if (innerWidth !== wide) { wide = innerWidth; tall = 0; up = false; }
    const h = size(); tall = Math.max(tall, h);
    if (h < tall - 120) { if (document.activeElement === input && !up) { up = true; stay = false; } } else if (up) { up = false; home(); }
  });
}
$('more').addEventListener('click', (e) => { e.preventDefault(); $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
ready.then(fromHash, () => {}); addEventListener('hashchange', fromHash);
