// Makes the questions of the map game: a plate, its country and, when the plate tells, its region and year.
import { DATED, PLACED } from './countries/index.js';
import { written } from './countries/guess.js';

// R region code, L letter, D digit; anything else as is. Repeated entries come up more often.
const SHAPES = {
  es: ['DDDD LLL', 'DDDD LLL', 'R-DDDD-LL', 'R-DDDD-LL', 'R-DDDDDD'], gb: ['LLDD LLL', 'LLDD LLL', 'LLDD LLL', 'LDDD LLL', 'LLL DDDL'], ie: ['DDD-R-DDDDD', 'DDD-R-DDDD', 'DD-R-DDDD'],
  fr: ['LL-DDD-LL', 'LL-DDD-LL', 'LL-DDD-LL', 'DDD LLL R'], it: ['LL DDD LL', 'LL DDD LL', 'LL DDD LL', 'R DLDDDD'], nl: ['L-DDD-LL', 'LL-DDD-L', 'DD-LLL-D', 'D-LLL-DD', 'DD-LL-LL', 'LL-DD-LL'], pt: ['LL-DD-LL'], be: ['2-LLL-DDD'],
  dk: ['LL DD DDD'], hu: ['LLL-DDD'], se: ['LLL DDD'], de: ['R-L DDDD', 'R-LL DDD', 'R-LL DDDD'], at: ['R-DDD LL', 'R-DDDDD L'], ch: ['R DDDDD', 'R DDDDDD'], pl: ['R DDDLL', 'R DDDDD'], cz: ['DRD DDDD'], sk: ['R-DDDLL'],
  si: ['R DDLLL'], hr: ['R DDD-LL', 'R DDDD-LL'], rs: ['R DDDD-LL', 'R DDD-LL'], me: ['R LLDDD'], mk: ['R DDDD LL'], xk: ['R-DDD-LL'], gr: ['RL DDDD'], bg: ['R DDDD LL'], ro: ['R DD LLL'], ua: ['R DDDD LL'], by: ['DDDD LL-R'], tr: ['R LLL DDD', 'R LL DDDD'], no: ['R DDDDD'],
};
const LETTERS = { es: 'BCDFGHJKLMNPRSTVWXYZ', nl: 'BDFGHJKLNPRSTVXZ', gr: 'ABEZHIKMNOPTYX', bg: 'ABEKMHOPCTYX', ua: 'ABEKMHOPCTYXI', by: 'ABEKMHOPCTYXI' };
const NO_ZERO = ['de', 'at', 'ch', 'ie', 'no', 'dk'];   // their numbers never start with 0
const RUDE = /SS|KKK|SEX|FUK|FUC|FCK|NIG|FAG|KUT|NSU|JEW|JUD|GAS|HH|AH|CUL|PIS|ASS|TIT|WTF|KZ|SA$/;
export const YEARS = [1960, new Date().getFullYear()];

// The tools both games share. `unique` drops plates that another country could have too.
function workshop(modules, random, unique) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const place = (r) => r.region?.name ?? r.facts.find(([k]) => k === 'fProv')?.[1];

  function twins(cc, text, r) {                    // another country with a plate that looks exactly the same
    const me = modules[cc];
    return Object.keys(modules).some((k) => {
      if (k === cc || !modules[k]) return false;
      const o = modules[k].analyze(text)[0];
      return o && !o.invalid && written(o) === text && o.plate.bg === r.plate.bg && o.plate.fg === r.plate.fg && Boolean(o.plate.eu) === Boolean(r.plate.eu) && (!r.plate.eu || modules[k].stars === me.stars);
    });
  }
  function make(cc) {
    const m = modules[cc]; const codes = Object.keys(m.regions || {}); const letters = LETTERS[cc] || 'ABCDEFGHJKLMNPRSTUVWXYZ';
    for (let i = 0; i < 600; i++) {
      let free = '';
      const text = [...pick(SHAPES[cc])].map((x) => { if (x === 'R') return pick(codes); if (x === 'D') return pick('0123456789'); if (x !== 'L') return x; const l = pick(letters); free += l; return l; }).join('');
      if (RUDE.test(free) || /(^|\D)0+(\D|$)/.test(text)) continue;
      if (NO_ZERO.includes(cc) && /\D0[\d ]*( ?[A-Z]+)?$/.test(text)) continue;
      const r = m.analyze(text)[0];
      if (!r || r.invalid || r.type === 'tEl' || written(r) !== text) continue;
      const name = place(r); const names = [...new Set(Object.values(m.regions || {}))];
      const region = names.includes(name) && names.length >= 4 ? { name, options: shuffle([name, ...shuffle(names.filter((x) => x !== name)).slice(0, 3)]) } : null;
      const year = r.date && r.date.to - r.date.from <= 9 && r.date.from >= YEARS[0] ? { from: r.date.from, to: r.date.to } : null;
      if ((!region && !year) || (unique && twins(cc, text, r))) continue;
      return { cc, text, result: r, region, year };
    }
    return null;
  }
  return { pick, shuffle, make };
}

export function makeRounds(modules, n = 5, random = Math.random) {
  const { shuffle, make } = workshop(modules, random, true);
  // At least two countries of each kind, so there are always years and regions to guess.
  const kinds = [shuffle(DATED), shuffle(PLACED)]; const rounds = [];
  for (let i = 0; rounds.length < n && (kinds[0].length || kinds[1].length); i++) {
    const cc = (kinds[i % 2].length ? kinds[i % 2] : kinds[1 - i % 2]).pop(); const q = modules[cc] && make(cc); if (q) rounds.push(q);
  }
  return shuffle(rounds);
}

// Years between two plates: negative when b is older, 0 when their dates overlap.
export const yearsBetween = (a, b) => (b.from > a.to ? b.from - a.to : b.to < a.from ? b.to - a.from : 0);

// "Older or newer?": a plate that can be dated and never overlaps the previous one. The gap shrinks as the streak grows.
// `blind`: the country is hidden, so the plate must not fit another one.
export function nextPlate(modules, last, streak = 0, blind = false, random = Math.random) {
  const { pick, make } = workshop(modules, random, blind); const dated = DATED.filter((cc) => modules[cc]);
  const min = Math.max(1, 10 - streak); const side = random() < 0.5 ? -1 : 1; let spare = null;
  for (let i = 0; i < 400; i++) {
    const q = make(pick(dated)); if (!q?.year) continue; if (!last) return q;
    const gap = yearsBetween(last.year, q.year); if (!gap || q.text === last.text) continue;
    if (Math.abs(gap) >= min) { if (gap * side > 0 || i > 60) return q; spare = q; } else spare ??= q;
  }
  return spare;
}

// A round of the map game: up to 1000 more for speed, in proportion to the points earned, so rushing a wrong answer doesn't pay.
export const ROUND_TIME = 20; export const ROUND_MAX = 6000;
export const timeBonus = (points, secs) => Math.round(points / 5 * within(secs, 3, ROUND_TIME) / 10) * 10;
// Older or newer: 100 for being right, up to 100 for close dates and up to 100 for speed.
export const DUEL_TIME = 10;
export const duelPoints = (gap, secs) => 100 + Math.round(10 * Math.max(0, 1 - (Math.abs(gap) - 1) / 20)) * 10 + Math.round(10 * within(secs, 1, DUEL_TIME)) * 10;
const within = (secs, free, limit) => Math.min(1, Math.max(0, (limit - secs) / (limit - free)));   // 1 during the first `free` seconds, 0 at the limit

// 5000 points a round before the time bonus: 3000 for the country and 2000 for the rest.
export const countryPoints = (km) => (km === 0 ? 3000 : Math.round(1800 * Math.exp(-km / 700) / 10) * 10);
export const regionPoints = (km, max) => (km === 0 ? max : Math.round((max / 2) * Math.exp(-km / 150) / 10) * 10);
export const yearPoints = (year, { from, to }, max) => Math.max(0, Math.round(max * (1 - Math.max(from - year, year - to, 0) / 12) / 10) * 10);
