// Every country except Spain: one engine, one data file per country (data/eu/<cc>.json).
// A data file lists plate formats. Each format may carry:
//   series [[first key, 'YYYY-MM'], …]  plates issued in order: the date is that of the last series that starts before the plate
//   years  { key: [from, to] }          dates per letter group (years or 'YYYY-MM')
//   span | since | until                the years a format was in use
//   reg                                 which group is the region code
const LOOK = {};
[...'АВЕКМНОРСТУХІ'].forEach((c, i) => { LOOK[c] = 'ABEKMHOPCTYXI'[i]; });      // Cyrillic letters used on plates
[...'ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ'].forEach((c, i) => { LOOK[c] = 'ABEZHIKMNOPTYX'[i]; });     // and Greek ones
const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const tidy = (text) => [...text.toUpperCase()].map((c) => LOOK[c] || c).join('').normalize('NFC');

const month = (s) => { const [y, m] = String(s).split('-').map(Number); return { y, m: m ? m - 1 : null }; };
function between(a, b) {
  a = month(a); b = month(b);
  const near = a.m !== null && b.m !== null && (b.y - a.y) * 12 + b.m - a.m <= 7;
  return { from: a.y, to: b.y, ...(near ? { months: [[a.y, a.m], [b.y, b.m]] } : {}) };
}

// United Kingdom: the plate carries its age. Dates are [year, month] of the first and last month.
const SUFFIX = 'ABCDEFGHJKLMNPRSTVWXY'; const PREFIX = 'ABCDEFGHJKLMNPRSTVWXY';
function britishSuffix(l) {
  const i = SUFFIX.indexOf(l); if (i < 0) return null;
  if (i < 4) return [`${1963 + i}-01`, `${1963 + i}-12`];
  if (i === 4) return ['1967-01', '1967-07'];
  return [`${1962 + i}-08`, `${1963 + i}-07`];
}
function britishPrefix(l) {
  const i = PREFIX.indexOf(l); if (i < 0) return null;
  const late = { S: ['1998-08', '1999-02'], T: ['1999-03', '1999-08'], V: ['1999-09', '2000-02'], W: ['2000-03', '2000-08'], X: ['2000-09', '2001-02'], Y: ['2001-03', '2001-08'] };
  return late[l] || [`${1983 + i}-08`, `${1984 + i}-07`];
}

export function createCountry(cc, d, now = () => new Date()) {
  const regions = d.regions || {}; const loose = {};
  for (const k of Object.keys(regions)) loose[plain(k)] ??= k;
  const region = (c) => regions[c] || regions[loose[plain(c)]];
  const today = () => `${now().getFullYear()}-${String(now().getMonth() + 1).padStart(2, '0')}`;
  const formats = d.formats.map((f) => ({ ...f, rx: new RegExp(f.re, 'u') }));
  const look = (groups, extra) => ({ bg: d.bg || 'white', fg: d.fg || 'black', eu: Boolean(d.band), sep: '-', groups, ...extra });
  const base = (groups, extra) => ({ kind: 'national', type: 'tOrd', plate: look(groups, extra), facts: [], notes: d.own ? ['nOwn'] : [] });

  function withRegion(r, code) {
    const name = region(code); if (!name) return null;
    r.facts.push(['fReg', name]); r.region = { code, name }; return r;
  }
  function british(s) {
    let m; let span; let r;
    if ((m = s.match(/^([A-Z]{2})(\d{2})([A-Z]{3})$/))) {
      const n = Number(m[2]); const sept = n > 50; const y = 2000 + (sept ? n - 50 : n);
      if (y < 2001 || (y === 2001 && !sept) || n === 50) return [];
      r = base([m[1] + m[2], m[3]], { sep: ' ' }); span = sept ? [`${y}-09`, `${y + 1}-02`] : [`${y}-03`, `${y}-08`];
      if (span[0] > today()) return [{ ...r, invalid: 'iYet' }];
      withRegion(r, m[1][0]);
    } else if ((m = s.match(/^([A-Z])(\d{1,3})([A-Z]{3})$/)) && (span = britishPrefix(m[1]))) r = base([m[1] + m[2], m[3]], { sep: ' ', eu: false });
    else if ((m = s.match(/^([A-Z]{3})(\d{1,3})([A-Z])$/)) && (span = britishSuffix(m[3]))) r = base([m[1], m[2] + m[3]], { sep: ' ', eu: false });
    else if ((m = s.match(/^([A-Z]{1,3})(\d{1,3}|(?<=^[A-Z]{1,2})\d{4})$/) || s.match(/^(\d{1,3})([A-Z]{1,3})$/) || s.match(/^(\d{4})([A-Z]{1,2})$/))) return [{ ...base([m[1], m[2]], { sep: ' ', eu: false }), until: 1963 }];
    else return [];
    return [{ ...r, date: between(...span) }];
  }
  function irish(s) {
    const m = s.match(/^(\d{2})([12]?)([A-Z]{1,2})(\d{1,6})$/); if (!m || !region(m[3])) return [];
    const y = Number(m[1]) + (Number(m[1]) >= 87 ? 1900 : 2000);
    if (y < 1987 || (y >= 2013) !== Boolean(m[2])) return [];
    const r = withRegion(base([m[1] + m[2], m[3], m[4]]), m[3]);
    if (y > now().getFullYear()) return [{ ...r, invalid: 'iYet' }];
    return [{ ...r, date: m[2] ? between(`${y}-0${m[2] === '1' ? 1 : 7}`, `${y}-${m[2] === '1' ? '06' : '12'}`) : { from: y, to: y } }];
  }
  function german(s, text) {
    const parts = tidy(text).match(/\p{L}+|\d+/gu) || []; const out = [];
    const m = s.match(/^(\p{L}{2,5})(\d{1,4})([EH]?)$/u); if (!m) return out;
    for (let n = Math.min(3, m[1].length - 1); n > 0; n--) {
      const code = m[1].slice(0, n); const mid = m[1].slice(n);
      if (mid.length > 2 || !region(code)) continue;
      const r = withRegion(base([code, `${mid} ${m[2]}${m[3]}`]), code);
      if (m[3]) { r.type = m[3] === 'H' ? 'tH' : 'tEl'; }
      if (parts.length > 2 && parts[0] === code && /^\p{L}/u.test(parts[1])) return [r];
      out.push(r);
    }
    return out;
  }

  // A dated plate says when the plate was issued; the car can be older.
  const analyze = (text) => read(text).map((r) => (r.date && !d.own ? { ...r, notes: [...r.notes, 'p2'] } : r));
  function read(text) {
    const s = tidy(text).replace(/[^0-9\p{L}]/gu, '');
    if (d.rule === 'gb') return british(plain(s));
    if (d.rule === 'ie') return irish(plain(s));
    if (d.rule === 'de') return german(s, text);
    for (const f of formats) {
      const m = s.match(f.rx) || plain(s).match(f.rx); if (!m) continue;
      const g = m.slice(1);
      const r = base(f.join ? [f.join.replace(/\{(\d)\}/g, (_, i) => g[i])] : g, { sep: f.sep });
      if (d.electric?.includes(g[0])) return [{ ...r, type: 'tEl' }];
      if (f.reg !== undefined) {
        if (withRegion(r, g[f.reg])) return [{ ...r, until: f.until }];
        if (f.other) return [{ ...r, since: f.other }];
        continue;
      }
      if (f.series) {
        const key = f.key.map((i) => g[i]).join('');
        if (f.max && key >= f.max) return [{ ...r, invalid: 'iYet' }];
        let i = f.series.length - 1; while (i >= 0 && f.series[i][0] > key) i--;
        if (i < 0) continue;
        const to = f.series[i + 1]?.[1] || f.end || today();
        return [{ ...r, date: between(f.series[i][1], to) }];
      }
      if (f.years) {
        const y = f.years[g[f.yk]];
        if (y) return [{ ...r, date: between(...y) }];
        return [f.max && g[f.yk] >= f.max ? { ...r, invalid: 'iYet' } : r];
      }
      if (f.span) return [{ ...r, date: { from: f.span[0], to: f.span[1] } }];
      return [{ ...r, since: f.since, until: f.until }];
    }
    return [];
  }
  const plausibility = (text) => { const r = analyze(text); return !r.length ? 0 : r[0].invalid ? 1 : 2; };
  return { cc, regions, dated: d.formats.some((f) => f.reg === undefined) || ['gb', 'ie'].includes(cc), analyze, plausibility, band: d.band || '', stars: !d.nostars, blank: look([]), sample: d.samples[0], label: d.band || cc.toUpperCase() };
}
