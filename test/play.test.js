import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COUNTRIES } from '../js/countries/index.js';
import { written } from '../js/countries/guess.js';
import { makeRounds, nextPlate, yearsBetween, countryPoints, yearPoints, timeBonus, duelPoints } from '../js/rounds.js';
import { dayNumber, seeded, squares } from '../js/daily.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const modules = Object.fromEntries(Object.entries(COUNTRIES).map(([cc, c]) => [cc, c.create(c.files.map(read))]));

test('the map has every country', () => { const m = read('map').countries; for (const cc of Object.keys(COUNTRIES)) assert.ok(m[cc]?.c, cc); });
test('rounds are fair and every country comes up', () => {
  const seen = {};
  for (let i = 0; i < 400; i++) {
    const rounds = makeRounds(modules, 5); assert.equal(rounds.length, 5); assert.equal(new Set(rounds.map((q) => q.cc)).size, 5); assert.ok(rounds.filter((q) => q.year).length >= 1);
    for (const q of rounds) {
      (seen[q.cc] ??= []).push(q.text); const r = modules[q.cc].analyze(q.text)[0]; assert.equal(written(r), q.text); assert.ok(!r.invalid && (q.region || q.year));
      if (q.region) { assert.equal(new Set(q.region.options).size, 4, q.text); assert.ok(q.region.options.includes(q.region.name)); }
      if (q.year) assert.ok(q.year.to - q.year.from <= 9);
    }
  }
  assert.deepEqual(Object.keys(COUNTRIES).filter((cc) => !seen[cc]), []);
  if (process.env.SHOW) for (const [cc, l] of Object.entries(seen)) console.log(cc, l.length, l.slice(0, 7).join(' | '));
});
test('region maps use the names of the plates', () => {
  for (const f of fs.readdirSync(new URL('../data/regions/', import.meta.url))) {
    const cc = f.slice(0, 2); const drawn = read(`regions/${cc}`).regions.flatMap((x) => x.n); const names = new Set(Object.values(modules[cc].regions));
    for (const n of drawn) assert.ok(names.has(n), `${cc} ${n}`); assert.ok(drawn.length >= names.size * 0.85, cc);
  }
});
test('points', () => {
  assert.equal(countryPoints(0), 3000); assert.ok(countryPoints(300) > countryPoints(1500)); assert.ok(countryPoints(1) < 3000);
  assert.equal(yearPoints(2016, { from: 2015, to: 2016 }, 1000), 1000); assert.equal(yearPoints(1970, { from: 2015, to: 2016 }, 1000), 0); assert.equal(yearPoints(2012, { from: 2015, to: 2016 }, 1000), 750);
});
test('speed is worth points, but only with a good answer', () => {
  assert.equal(timeBonus(5000, 3), 1000); assert.equal(timeBonus(5000, 20), 0); assert.equal(timeBonus(5000, 500), 0); assert.equal(timeBonus(0, 1), 0);
  assert.ok(timeBonus(5000, 6) > timeBonus(5000, 15)); assert.ok(timeBonus(5000, 10) > timeBonus(2000, 10));
  assert.equal(duelPoints(1, 0), 300); assert.equal(duelPoints(-1, 0), 300); assert.equal(duelPoints(40, 99), 100); assert.ok(duelPoints(3, 2) > duelPoints(15, 2)); assert.ok(duelPoints(3, 2) > duelPoints(3, 8));
});
test('older or newer: always one right answer, both ways, and closer as the streak grows', () => {
  let older = 0; let n = 0; const gaps = { start: [], end: [] };
  for (let g = 0; g < 60; g++) {
    const blind = g % 2 === 1; let last = nextPlate(modules, null, 0, blind); assert.ok(last.year);
    for (let streak = 0; streak < 20; streak++) {
      const q = nextPlate(modules, last, streak, blind); const gap = yearsBetween(last.year, q.year);
      assert.ok(gap !== 0, `${last.text} ${q.text}`); assert.equal(gap > 0, q.year.from > last.year.to); n += 1; if (gap < 0) older += 1;
      if (streak < 3) gaps.start.push(Math.abs(gap)); if (streak > 12) gaps.end.push(Math.abs(gap)); last = q;
    }
  }
  assert.ok(older / n > 0.35 && older / n < 0.65, `older ${older / n}`);
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length; assert.ok(mean(gaps.start) > mean(gaps.end));
});
test('daily challenge: the same for everyone, different every day', () => {
  const of = (d) => makeRounds(modules, 5, seeded(d)).map((q) => q.text + (q.region?.options ?? '')).join('|');
  assert.equal(of(5), of(5)); assert.equal(new Set(Array.from({ length: 60 }, (_, i) => of(i + 1))).size, 60);
  assert.equal(dayNumber(new Date(2026, 11, 30, 23, 59)), 1); assert.equal(dayNumber(new Date(2026, 11, 31, 0, 1)), 2); assert.equal(dayNumber(new Date(2027, 11, 30, 12)), 366);
  assert.equal(squares([5000, 3200, 1500, 0]), '🟩🟨🟧🟥');
});
