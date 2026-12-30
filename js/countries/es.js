// Spanish plates: turns a plate text into type + registration date.
// Pure logic, no DOM. The data comes from data/es/*.json. Texts are message keys (see i18n/es.json):
//   'tOrd' or ['iLast', { p: 'Madrid', x: 'M-6814-ZX' }]. Fact values: text, { t: key }, { veh: n } or { region: 'DE' }.

const CONS = 'BCDFGHJKLMNPRSTVWXYZ';            // letters used since 2000
const FIRST = 'ABCDEFGHIJKLMNOPSTUVWXYZ';       // provincial suffix, 1st letter (no Ñ, Q, R)
const SECOND = 'BCDFGHJKLMNPSTUVWXYZ';          // provincial suffix, 2nd letter (no A, E, I, O either)
const SERIES = `[${CONS}]{3}`;

export const ALIASES = { GI: 'GE', IB: 'PM', OU: 'OR', PA: 'NA', ALB: 'AB', CAC: 'CC', CAS: 'CS', SEG: 'SG', TER: 'TE' };
const ALIAS_NEWER = { GE: 'GI', PM: 'IB', OR: 'OU' };          // GE became GI, etc.
const ALIAS_LAST_YEAR = { PA: 1918, ALB: 1926, CAC: 1926, CAS: 1926, SEG: 1926, TER: 1926 };

const DIPLO = { CD: ['tCD', 'red'], CC: ['tCC', 'green'], OI: ['tOI', 'blue'], TA: ['tTA', 'yellow'] };
// Prefixes assigned to each mission (matriculasdelmundo.com): ISO country codes, or =name for organisations.
// Doubtful ones are left out.
export const DIPLO_CODES = Object.fromEntries(`1 VA|2 DE|3 SA|4 DZ|5 AR|6 AU|7 AT|8 BE|9 BO|10 BR|11 BG|12 CM|13 CA|14 CO|15 KR|16 CI|17 CR|18 CU|19 CZ|20 CL|21 CN|22 DK|23 EC|24 EG|25 SV|26 AE|27 US|28 PH|29 FI|30 FR|31 GA|32 GB|33 GR|34 GT|35 GQ|36 HT|37 HN|38 HU|39 IN|40 ID|41 IQ|42 IR|43 IE|44 IT|45 JP|46 JO|47 KW|48 LB|49 LY|50 MA|51 MR|52 MX|53 NI|54 NG|55 NO|56 =SMOM (Malta)|57 NL|58 PK|59 PA|60 PY|61 PE|62 PL|63 PT|64 KZ|65 DO|66 RO|67 SY|68 ZA|69 SE|70 CH|71 TH|72 TN|73 TR|74 RU|75 UY|76 VE|77 RS|78 CD|80 SK|81 QA|82 HR|83 IL|84 MY|85 AO|86 LU|88 BD|93 GM|94 CY|96 GN|101 MT|102 MC|103 NP|104 NZ|105 SM|107 SN|116 OM|118 YE|122 VN|124 CV|128 AL|131 LT|132 LV|133 SI|134 ML|135 GE|139 BY|140 AD|142 BA|143 GH|144 UA|145 MK|148 EE|150 =Consejo Oleícola Internacional (COI)|151 =Organización de Estados Iberoamericanos (OEI)|152 =World Tourism Organization (UNWTO)|153 EU|155 =League of Arab States|157 =Secretaría General Iberoamericana (SEGIB)|159 =International Labour Organization (ILO)|160 =ICCAT|162 =European Space Agency (ESA)|163 =UNHCR|164 =Organismo Internacional de Juventud (OIJ)|200 PS|300 =EUIPO|303 =EU SatCen|304 =NATO|307 =CAF|309 =UN-Water|310 =ITER|311 =COMJIB|312 =IOM|314 =UNICTF|320 =World Food Programme (WFP)|400 KE|405 SD|406 AF|410 MD|411 MZ|414 UZ|415 AM|416 KP|419 AZ|426 ME`
  .split('|').map((s) => [Number(s.slice(0, s.indexOf(' '))), s.slice(s.indexOf(' ') + 1)]));

// Positions in the 'veh' list of the i18n files
const V = { car: 0, van: 1, moto: 2, offroad: 3, bus: 4, goods: 5, special: 6, sidecar: 7, office: 8, prisoner: 9, transport: 10, detachment: 11, services: 12, photo: 13, reports: 14, representation: 15, general: 16, rental: 17 };
export const PGC = {
  D: V.detachment, U: V.detachment, E: V.services, F: V.photo, I: V.reports, L: V.moto, K: V.moto, J: V.moto, V: V.moto, W: V.moto, Y: V.moto,
  M: V.goods, P: V.bus, R: V.representation, S: V.general, B: V.general, C: V.general, G: V.general, H: V.general,
  T: V.offroad, N: V.offroad, O: V.offroad, Q: V.offroad, X: V.sidecar, Z: V.special,
};
export const CNP = { 2: V.car, 3: V.van, 4: V.moto, 6: V.office, 7: V.prisoner, 8: V.offroad, 9: V.transport };
export const CME = ['Especial', 'Barcelona', 'Metropolitana Norte', 'Metropolitana Sur', 'Girona', 'Pirineo Occidental', 'Ponent', "Terres de l'Ebre", 'Tarragona', 'Centro'];
export const CGPC = { 1: 'Lanzarote', 2: 'Fuerteventura', 3: 'Gran Canaria', 4: 'Tenerife', 5: 'La Palma', 6: 'La Gomera', 7: 'El Hierro' };

// One-letter prefix + 0000 BBB
const PREFIXED = {
  C: { type: 'tC', bg: 'yellow', fg: 'black', from: 1999 },
  E: { type: 'tE', bg: 'white', fg: 'red', from: 1999 },
  R: { type: 'tR', bg: 'red', fg: 'black', from: 1999 },
  H: { type: 'tH', bg: 'white', fg: 'black', from: 1999, why: 'wHist' },
  P: { type: 'tP', bg: 'green', fg: 'white', from: 1999, why: 'wTmp' },
  S: { type: 'tS', bg: 'red', fg: 'white', from: 1999, why: 'wFirm' },
  V: { type: 'tV', bg: 'red', fg: 'white', from: 1999, why: 'wFirm' },
  T: { type: 'tT', bg: 'white', fg: 'black', from: 1999, to: 2019 },
  M: { type: 'tM', bg: 'white', fg: 'black', from: 2026 },
};

// code: [type, official name]
const STATE = {
  ET: ['tArmy'], EA: ['tAir'], FN: ['tNavy'], FAE: ['tNato'], GOR: ['tUs'],
  PME: ['tState', 'Parque Móvil del Estado'], PMM: ['tState', 'Parque Móvil Ministerial'], MF: ['tState', 'Ministerio de Fomento'],
  MOP: ['tState', 'Ministerio de Obras Públicas'], MMA: ['tState', 'Ministerio de Medio Ambiente'], EPC: ['tPol', 'Escola de Policia de Catalunya'],
};

const fmtNat = (n, s) => `${n} ${s}`;
const pad4 = (n) => String(n).padStart(4, '0');

function serieIndex(s) { return [...s].reduce((a, c) => a * 20 + CONS.indexOf(c), 0); }
function serieAt(i) { return CONS[Math.floor(i / 400)] + CONS[Math.floor(i / 20) % 20] + CONS[i % 20]; }

export function alphaKey(num, letters) {
  const a = FIRST.indexOf(letters[0]);
  if (a < 0) return null;
  if (letters.length === 1) return a * 10000 + num;
  const b = SECOND.indexOf(letters[1]);
  return b < 0 ? null : (24 + a * 20 + b) * 10000 + num;
}
function alphaAt(key) {
  const s = Math.floor(key / 10000);
  const l = s < 24 ? FIRST[s] : FIRST[Math.floor((s - 24) / 20)] + SECOND[(s - 24) % 20];
  return [pad4(key % 10000), l];
}

export function normalize(text) {
  return text.toUpperCase().normalize('NFD').replace(/[^0-9A-Z]/g, '');
}

export function createSpain({ national, provincial }, now = () => new Date()) {
  // --- national series, 2000 → today ---
  const ends = [];
  for (const [y, list] of Object.entries(national.monthEnd)) {
    list.forEach((s, m) => { if (s) ends.push({ y: Number(y), m, i: serieIndex(s) }); });
  }
  ends.sort((a, b) => a.y - b.y || a.m - b.m);
  const lastEnd = ends[ends.length - 1];

  function nationalDate(num, letters) {
    const i = serieIndex(letters);
    const k = ends.findIndex((e) => i <= e.i);
    if (k < 0) return afterLastKnown(i);
    const e = ends[k];
    const next = ends[k + 1];
    const limit = national.yearEndNumber[e.y];
    let from = e; let to = e;
    if (i === e.i && next) {                      // the series was split between two months
      to = next;
      if (e.m === 11 && limit !== undefined) { if (num <= limit) to = e; else from = next; }
    }
    const yearStart = (y) => { const p = ends.filter((x) => x.y < y).pop(); return p ? p.i + 1 : 0; };
    const range = (y) => {
      const yEnds = ends.filter((x) => x.y === y);
      const a = yearStart(y); const b = yEnds[yEnds.length - 1].i;
      return { year: y, first: fmtNat('0000', serieAt(a)), last: fmtNat('9999', serieAt(b)), open: y === lastEnd.y && lastEnd.m !== 11,
        pos: Math.min(1, Math.max(0, (i + num / 10000 - a) / (b + 1 - a))) };
    };
    return { from: from.y, to: to.y, months: [[from.y, from.m], [to.y, to.m]], range: range(from.y) };
  }

  function afterLastKnown(i) {
    const today = now();
    const elapsed = (today.getFullYear() - lastEnd.y) * 12 + today.getMonth() - lastEnd.m;
    if (i > lastEnd.i + Math.max(0, elapsed) * 16 + 8) return { notIssued: true };
    const first = lastEnd.m === 11 ? [lastEnd.y + 1, 0] : [lastEnd.y, lastEnd.m + 1];
    const cur = [today.getFullYear(), today.getMonth()];
    const last = cur[0] * 12 + cur[1] < first[0] * 12 + first[1] ? first : cur;
    return { from: first[0], to: last[0], months: [first, last], recent: true };
  }

  // --- provincial series ---
  // Finds the first year whose last plate is >= value; gaps in the data widen the answer.
  function findYear(list, firstYear, value, start) {
    let prevYear = firstYear - 1; let prev = start - 1;
    for (let k = 0; k < list.length; k++) {
      if (list[k] == null) continue;
      if (value <= list[k]) return { from: prevYear + 1, to: firstYear + k, first: prev + 1, last: list[k] };
      prevYear = firstYear + k; prev = list[k];
    }
    return null;
  }
  const alphaLists = {};
  for (const [c, p] of Object.entries(provincial.provinces)) {
    alphaLists[c] = p.alpha.map((a) => (a ? alphaKey(Number(a.slice(0, 4)), a.slice(4)) : null));
  }

  function rangeFrom(hit, value, fmt) {
    return { year: hit.from, first: fmt(hit.first), last: fmt(hit.last), pos: hit.last > hit.first ? (value - hit.first) / (hit.last - hit.first) : 0.5 };
  }

  function aliasNote(sigla) {
    if (ALIAS_LAST_YEAR[sigla]) return [['nAlias', { a: sigla, b: ALIASES[sigla] }]];
    const [a, b] = Object.entries(ALIAS_NEWER).find((x) => x.includes(sigla)) || [];
    return a ? [['nAlias', { a, b }]] : [];
  }

  function provincialNumeric(sigla, n) {
    const code = ALIASES[sigla] || sigla;
    const p = provincial.provinces[code];
    if (!p || n < 1) return [];
    const plate = { bg: 'white', fg: 'black', groups: [sigla, String(n)] };
    const base = { kind: 'provincial', type: 'tProv', text: 'dNum', plate, facts: [['fProv', p.name]], notes: aliasNote(sigla) };
    const out = [];
    const hit = findYear(p.num, p.numFrom, n, 1);
    if (!hit) {
      out.push({ ...base, invalid: ['iLast', { p: p.name, x: `${sigla}-${p.num[p.num.length - 1]} (1971)` }] });
    } else if (!(hit.from > (ALIAS_LAST_YEAR[sigla] ?? 9999)) && !(sigla === 'TE' && hit.to < 1926)) {
      out.push({ ...base, date: { from: hit.from, to: hit.to, range: rangeFrom(hit, n, (v) => `${sigla}-${v}`) } });
    }
    if (sigla === 'TE') {                          // TE was Tenerife (Canary Islands) until 1926
      const c = provincial.canarias;
      const h = findYear(c.num, c.from, n, 1);
      if (h) out.push({ ...base, facts: [['fProv', 'Canarias']], notes: ['nTE'], date: { from: h.from, to: h.to, range: rangeFrom(h, n, (v) => `TE-${v}`) } });
    }
    return out;
  }

  function provincialAlpha(sigla, digits, letters) {
    const code = ALIASES[sigla] || sigla;
    const p = provincial.provinces[code];
    if (!p || ALIAS_LAST_YEAR[sigla]) return [];
    const key = alphaKey(Number(digits), letters);
    const plate = { bg: 'white', fg: 'black', groups: [sigla, digits, letters] };
    const base = { kind: 'provincial', type: 'tProv', text: 'dAlpha', plate, facts: [['fProv', p.name]], notes: aliasNote(sigla) };
    if (key === null) return [{ ...base, invalid: ['iEnd', { x: letters }] }];
    const fmt = (v) => { const [n, l] = alphaAt(v); return `${sigla}-${n}-${l}`; };
    const hit = findYear(alphaLists[code], 1971, key, 0);
    if (!hit) return [{ ...base, invalid: ['iLast', { p: p.name, x: `${fmt(alphaLists[code].filter(Boolean).pop())} (2000)` }] }];
    return [{ ...base, date: { from: hit.from, to: hit.to, range: rangeFrom(hit, key, fmt) } }];
  }

  // `text` may keep separators: they help to tell CC-12-345 (consular) from CC-12345 (Cáceres).
  // `color` is the plate background when it was read from a photo.
  function analyze(text, { color } = {}) {
    const s = normalize(text);
    const groups = text.toUpperCase().match(/[A-Z]+|\d+/g) || [];
    const out = [];
    let m;
    const special = (type, plate, extra = {}) => out.push({ kind: 'special', type, plate, facts: [], notes: [], ...extra });
    const white = (...g) => ({ bg: 'white', fg: 'black', groups: g });

    if ((m = s.match(new RegExp(`^(\\d{4})(${SERIES})$`)))) {
      const d = nationalDate(Number(m[1]), m[2]);
      const taxi = color === 'blue';
      const base = {
        kind: 'national',
        type: taxi ? 'tTaxi' : 'tOrd',
        text: taxi ? 'dTaxi' : 'dNat',
        plate: taxi ? { bg: 'blue', fg: 'white', eu: true, groups: [m[1], m[2]] } : { ...white(m[1], m[2]), eu: true },
        facts: [], notes: [],
      };
      if (d.notIssued) out.push({ ...base, invalid: 'iYet' });
      else {
        if (d.recent) base.notes.push('nNew');
        out.push({ ...base, date: d });
      }
      return out;
    }

    if ((m = s.match(new RegExp(`^([CERHPSVTM])(\\d{4})(${SERIES})$`)))) {
      const t = PREFIXED[m[1]];
      special(t.type, { bg: t.bg, fg: t.fg, groups: [m[1], m[2], m[3]] }, {
        since: t.from, until: t.to,
        why: t.why || 'wSer',
      });
      return out;
    }

    // --- diplomatic ---
    if ((m = s.match(/^(CD|CC|OI|TA)(\d{4,6})$/))) {
      const [type, bg] = DIPLO[m[1]];
      const split = groups.length === 3 ? [groups[1], groups[2]] : [m[2].slice(0, -3), m[2].slice(-3)];
      const who = DIPLO_CODES[Number(split[0])];
      const diplo = {
        kind: 'special', type, plate: { bg, fg: bg === 'yellow' ? 'black' : 'white', groups: [m[1], ...split] },
        facts: [...(who ? [who[0] === '=' ? ['fOrg', who.slice(1)] : ['fCountry', { region: who }]] : []), ['fNum', split[1]]],
        notes: [], why: 'wInt',
      };
      if (m[1] === 'CC') {
        const caceres = provincialNumeric('CC', Number(m[2])).filter((r) => r.date);
        const consularFirst = color ? color === 'green' : groups.length === 3;
        if (color === 'green' || !caceres.length) out.push(diplo);
        else out.push(...(consularFirst ? [diplo, ...caceres] : [...caceres, diplo]));
      } else out.push(diplo);
      return out;
    }

    // --- police and state ---
    if ((m = s.match(/^PGC(\d{4})([A-Z])$/) || s.match(/^PGC([A-Z])(\d{4})$/))) {
      const [n, l] = /\d/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]];
      special('tPol', { ...white('PGC', n, l), eu: true }, { name: 'Guardia Civil', facts: l in PGC ? [['fVeh', { veh: PGC[l] }]] : [], why: 'wInt' });
    } else if ((m = s.match(/^(CNP|DGP)(\d{4})([A-Z]{1,2})$/))) {
      const facts = [];
      if (m[1] === 'CNP' && m[2][0] in CNP) facts.push(['fVeh', { veh: CNP[m[2][0]] }]);
      if (m[1] === 'CNP' && m[3][0] === 'R') facts.push(['fVeh', { veh: V.rental }]);
      special('tPol', { ...white(m[1], m[2], m[3]), eu: true }, { name: 'Policía Nacional', facts, ...(m[1] === 'CNP' ? { since: 2008 } : { until: 2008 }), why: 'wInt' });
    } else if ((m = s.match(/^CME(\d{4})$/))) {
      special('tPol', white('CME', m[1]), { name: "Mossos d'Esquadra", facts: [['fProv', `Catalunya: ${CME[m[1][0]]}`]], why: 'wInt' });
    } else if ((m = s.match(/^CGPC(\d)(\d{3})$/))) {
      special('tPol', white('CGPC', m[1], m[2]), { name: 'Policía Canaria', facts: CGPC[m[1]] ? [['fProv', `Canarias: ${CGPC[m[1]]}`]] : [], since: 2017, why: 'wInt' });
    } else if ((m = s.match(/^E(\d{4})$/))) {
      special('tPol', white('E', m[1]), { name: 'Ertzaintza', facts: [['fProv', 'Euskadi']], why: 'wInt' });
    } else if ((m = s.match(/^(ET|EA|FN|PME|PMM|MF|MOP|MMA|FAE|GOR|EPC)(\d{3,6})([A-Z]{0,2})$/))) {
      const [type, name] = STATE[m[1]];
      const ve = m[3] === 'VE'; const r = m[3] === 'R';
      special(type, { bg: r ? 'red' : 'white', fg: ve ? 'red' : 'black', groups: [m[1], m[2], m[3]].filter(Boolean), eu: !ve && !r }, {
        name, facts: ve ? [['fVeh', { t: 'tE' }]] : r ? [['fVeh', { t: 'tR' }]] : [], why: 'wInt' });
    }
    if (out.length) return out;

    // --- provincial special plates ---
    const prov = (c) => provincial.provinces[ALIASES[c] || c];
    if (((m = s.match(/^([A-Z]{1,2})(\d{1,6})VE$/)) || (m = s.match(/^([A-Z]{1,2})VE(\d{1,6})$/))) && prov(m[1])) {
      special('tE', { bg: 'white', fg: 'red', groups: [m[1], m[2], 'VE'] }, { facts: [['fProv', prov(m[1]).name]], until: 2000, why: 'wSer' });
      return out;
    }
    if ((m = s.match(/^([A-Z]{1,2})(\d{1,6})R$/)) && prov(m[1])) {
      special('tR', { bg: 'red', fg: 'black', groups: [m[1], m[2], 'R'] }, { facts: [['fProv', prov(m[1]).name]], until: 2000, why: 'wSer' });
      return out;
    }
    if (((m = s.match(/^VH([A-Z]{1,2})(\d{1,5})$/)) || (m = s.match(/^([A-Z]{1,2})(\d{1,5})VH$/))) && prov(m[1])) {
      special('tH', white('VH', m[1], m[2]), { facts: [['fProv', prov(m[1]).name]], until: 2000, why: PREFIXED.H.why });
      return out;
    }
    if (color === 'green' && (m = s.match(/^([A-Z]{1,2})(\d{4})(R[A-Z])$/)) && prov(m[1])) {
      special('tP', { bg: 'green', fg: 'white', groups: [m[1], m[2], m[3]] }, { facts: [['fProv', prov(m[1]).name]], until: 2000, why: PREFIXED.P.why });
      return out;
    }

    // --- provincial ordinary plates ---
    if ((m = s.match(/^([A-Z]{1,2})(\d{4})([A-Z]{1,2})$/))) out.push(...provincialAlpha(m[1], m[2], m[3]));
    else if ((m = s.match(/^([A-Z]{1,3})0*(\d{1,6})$/))) out.push(...provincialNumeric(m[1], Number(m[2])));
    if (color === 'blue') {
      for (const r of out) { r.type = 'tTaxi'; r.plate = { ...r.plate, bg: 'blue', fg: 'white', eu: true }; r.notes = ['dTaxi', ...r.notes]; }
    }
    return out;
  }

  // Score used to choose between OCR readings: 2 = valid, 1 = right shape but impossible, 0 = unknown.
  function plausibility(text, color) {
    const r = analyze(text, { color });
    if (!r.length) return 0;
    return r.some((x) => !x.invalid) ? 2 : 1;
  }

  const regions = Object.fromEntries(Object.entries(provincial.provinces).map(([k, p]) => [k, p.name]));
  return { analyze, plausibility, regions, updated: national.updated };
}
