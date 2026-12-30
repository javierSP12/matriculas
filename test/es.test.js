import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSpain } from '../js/countries/es.js';

const load = (f) => JSON.parse(fs.readFileSync(new URL(`../data/es/${f}.json`, import.meta.url)));
const national = load('national'); const provincial = load('provincial');
const es = createSpain({ national, provincial }, () => new Date(2026, 11, 30));
const years = (t, o) => { const d = es.analyze(t, o)[0].date; return [d.from, d.to]; };

test('national plates', () => {
  assert.deepEqual(years('0000 BBB'), [2000, 2000]);
  assert.deepEqual(years('5000 GKH'), [2008, 2008]);
  assert.deepEqual(years('9000 GKH'), [2009, 2009]);           // GKH 50xx was the last of 2008
  assert.deepEqual(es.analyze('1234 LBN')[0].date.months, [[2019, 8], [2019, 9]]);
  assert.deepEqual(es.analyze('1234 LGH')[0].date.months, [[2020, 3], [2020, 4]]);
  assert.deepEqual(years('1000 NWC'), [2026, 2026]);
  assert.ok(es.analyze('1000 NWC')[0].date.recent);
  assert.match(es.analyze('1000 ZZZ')[0].invalid, /iYet/);
  assert.equal(es.analyze('1234 AEI').length, 0);
});

test('monthly table is ordered', () => {
  const all = Object.values(national.monthEnd).flat().filter(Boolean);
  assert.deepEqual(all, [...all].sort());
});

test('every provincial year-end plate maps back to its own year', () => {
  for (const [c, p] of Object.entries(provincial.provinces)) {
    p.alpha.forEach((a, i) => assert.deepEqual(years(`${c}-${a.slice(0, 4)}-${a.slice(4)}`), [1971 + i, 1971 + i], `${c} ${a}`));
    p.num.forEach((n, i) => { if (c !== 'TE' && c !== 'CC' && n !== p.num[i - 1]) assert.equal(years(`${c}-${n}`)[0], p.numFrom + i, `${c} ${n}`); });
  }
});

test('provincial plates', () => {
  assert.deepEqual(years('M-960985'), [1971, 1971]);
  assert.match(es.analyze('M-960986')[0].invalid[1].x, /960985/);
  assert.match(es.analyze('M-9999-ZZ')[0].invalid[1].x, /M-6814-ZX/);
  assert.equal(es.analyze('GI-8826-BT')[0].date.from, 2000);
  assert.equal(es.analyze('TE-300').length, 2);                 // Teruel or, before 1926, Canarias
});

test('special plates', () => {
  const type = (t, o) => (es.analyze(t, o)[0].name || es.analyze(t, o)[0].type);
  assert.equal(type('CD 11 010'), 'tCD');
  assert.equal(es.analyze('CD11010')[0].facts[0][1].region, 'BG');
  assert.equal(type('CC 10 014'), 'tCC');
  assert.equal(type('CC-10014'), 'tProv');
  assert.equal(type('CC10014', { color: 'green' }), 'tCC');
  assert.equal(type('PGCN5408'), 'Guardia Civil');
  assert.equal(type('PGC 5408 N'), 'Guardia Civil');
  assert.equal(type('CNP2031RP'), 'Policía Nacional');
  assert.equal(type('BVE19400'), 'tE');
  assert.equal(type('SS04269R'), 'tR');
  assert.equal(type('VH-M-1234'), 'tH');
  assert.equal(type('4030KDB', { color: 'blue' }), 'tTaxi');
  assert.equal(type('GC 9472 CB', { color: 'blue' }), 'tTaxi');
  for (const [p, t] of [['C', 'tC'], ['E', 'tE'], ['R', 'tR'], ['H', 'tH']]) assert.equal(type(`${p}1234BBC`), t);
});

test('every language has the same keys and placeholders as Spanish', async () => {
  const { LANGS } = await import('../js/i18n.js');
  const read = (c) => JSON.parse(fs.readFileSync(new URL(`../i18n/${c}.json`, import.meta.url)));
  const holes = (s) => (String(s).match(/\{\w\}/g) || []).sort();
  const base = read('es');
  for (const [c] of LANGS) {
    const d = read(c);
    assert.deepEqual(Object.keys(d), Object.keys(base), c);
    for (const k of Object.keys(base)) { assert.deepEqual(holes(d[k]), holes(base[k]), `${c}.${k}`); assert.equal(d[k].length > 0, true, `${c}.${k}`); }
    assert.equal(d.months.length, 12); assert.equal(d.veh.length, base.veh.length);
  }
});
