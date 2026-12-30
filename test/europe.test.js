import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COUNTRIES, DATED, PLACED, homeOf } from '../js/countries/index.js';
import { createCountry } from '../js/countries/europe.js';
import { LANGS } from '../js/i18n.js';

const data = (cc) => JSON.parse(fs.readFileSync(new URL(`../data/eu/${cc}.json`, import.meta.url)));
const at = () => new Date(2026, 11, 30);
const make = (cc) => createCountry(cc, data(cc), at);
const first = (cc, p) => make(cc).analyze(p)[0];
const range = (cc, p) => { const d = first(cc, p)?.date; return d && (d.months ? d.months.map(([y, m]) => `${y}-${String(m + 1).padStart(2, '0')}`).join(' ') : `${d.from} ${d.to}`); };

test('30 countries, and every sample plate is recognised', () => {
  assert.equal(Object.keys(COUNTRIES).length, 30);
  assert.match(fs.readFileSync(new URL('../js/i18n.js', import.meta.url), 'utf8'), /const COUNT = 30;/);
  for (const cc of [...DATED, ...PLACED].filter((c) => c !== 'es')) for (const p of data(cc).samples) {
    const r = first(cc, p); assert.ok(r && !r.invalid, `${cc} ${p}`);
    if (PLACED.includes(cc)) assert.ok(r.region || r.type === 'tEl', `${cc} ${p}`); else assert.ok(r.date || r.since || r.until, `${cc} ${p}`);
  }
  for (const [l] of LANGS) assert.ok(COUNTRIES[homeOf(l)], l);
});
test('dated plates', () => {
  const cases = { gb: [['LK18 KTA', '2018-03 2018-08'], ['LK68KTA', '2018-09 2019-02'], ['LK51 KTA', '2001-09 2002-02'], ['T482 KTA', '1999-03 1999-08'], ['A1 KTA', '1983 1984'], ['KTA 482K', '1971 1972'], ['KTA 482Y', '1982 1983'], ['KTA 1E', '1967-01 1967-07']],
    ie: [['182-D-48215', '2018-07 2018-12'], ['05-C-1234', '2005 2005'], ['99 D 1', '1999 1999']],
    fr: [['AA-001-AA', '2009-04 2009-06'], ['GF-482-KT', '2022-03 2022-04'], ['BA-100-BB', '2010-09 2010-10']], it: [['FG 245 KM', '2016 2016'], ['AB 123 CD', '1994 1998']],
    pt: [['12-AB-34', '2005 2020'], ['12-34-AB', '1992 2005'], ['AA-10-AA', '2020-03 2020-03']], be: [['2-FKT-482', '2024-03 2024-10'], ['1-ABC-123', '2010 2021']], hu: [['NKT-482', '2015 2016']], dk: [['DP 48 215', '2018 2018']] };
  for (const [cc, list] of Object.entries(cases)) for (const [p, want] of list) assert.equal(range(cc, p), want, `${cc} ${p}`);
  for (const [cc, p] of [['fr', 'ZA-001-AA'], ['gb', 'LK27 KTA'], ['ie', '271-D-1'], ['be', '2-ZZA-001'], ['pt', 'ZA-10-AA']]) assert.equal(first(cc, p).invalid, 'iYet', `${cc} ${p}`);
  assert.equal(first('ie', '13-D-1'), undefined); assert.equal(first('gb', 'LK50 KTA'), undefined);
});
test('regions', () => {
  const cases = { de: [['M-KT 482', 'München'], ['B-AB 1234', 'Berlin'], ['GÖ-A 1', 'Landkreis Göttingen'], ['GO A 1', undefined]], at: [['W-48215 K', 'Wien']], ch: [['ZH 482157', 'Zürich']], pl: [['KR 482KT', 'Kraków']], cz: [['4A8 2157', 'Praha']], bg: [['СВ 4821 КТ', 'Sofia']], gr: [['ΝΒΑ 1234', 'Thessaloniki']], no: [['SV 12345', 'Bergen']], tr: [['34 KTA 482', 'İstanbul']], hr: [['ŠI 123-AB', 'Šibenik'], ['SI 123-AB', 'Šibenik']], fr: [['482 KTA 75', 'Paris'], ['12 AB 2A', 'Corse-du-Sud']] };
  for (const [cc, list] of Object.entries(cases)) for (const [p, want] of list) if (want) assert.equal(first(cc, p)?.region?.name, want, `${cc} ${p}`);
  assert.equal(make('de').analyze('BAB1234').length >= 1, true); assert.equal(first('de', 'HH-KT 48E').type, 'tEl');
});
test('series tables are in order', () => {
  for (const cc of DATED.filter((c) => c !== 'es')) for (const f of data(cc).formats) for (let i = 1; i < (f.series?.length || 0); i++) {
    assert.ok(f.series[i - 1][0] < f.series[i][0], `${cc} ${f.series[i][0]}`); assert.ok(f.series[i - 1][1].slice(0, 4) <= f.series[i][1].slice(0, 4), `${cc} ${f.series[i][0]}`);
  }
});
