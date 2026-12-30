import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COUNTRIES } from '../js/countries/index.js';
import { guess } from '../js/countries/guess.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const modules = Object.fromEntries(Object.entries(COUNTRIES).map(([cc, c]) => [cc, c.create(c.files.map(read))]));
const top = (p, o) => guess(p, modules, o)[0]?.cc;

test('guesses the country', () => {
  for (const [p, cc] of [['LK18 KTA', 'gb'], ['182-D-48215', 'ie'], ['2-FKT-482', 'be'], ['34 KTA 482', 'tr'], ['4A8 2157', 'cz'], ['GF-482-KT', 'fr'], ['GF 482 KT', 'it'], ['DK 48215', 'no'], ['DP 48 215', 'dk'],
    ['M-1234-GB', 'es'], ['5000 KXB', 'es'], ['M-KT 482', 'de'], ['NKT-482', 'hu'], ['BA-482KT', 'sk'], ['KR 482KT', 'pl']]) assert.equal(top(p), cc, p);
});
test('the visitor, a link and a photo tip the balance; unknown text gives nothing', () => {
  assert.equal(top('GF482KT', { home: 'it' }), 'it'); assert.equal(top('GF482KT', { home: 'fr' }), 'fr');
  assert.equal(top('5000 KXB', { home: 'gb' }), 'es'); assert.equal(top('KTA 482', { home: 'gb' }), 'gb'); assert.equal(top('AB 1234', { home: 'gb' }), 'gb'); assert.equal(modules.gb.analyze('ABC 1234').length, 0);
  assert.equal(top('GF-482-KT', { first: 'it', home: 'fr' }), 'it');
  assert.equal(top('BC48KT', { color: 'yellow' }), 'nl');
  assert.deepEqual(guess('???', modules), []);
  const all = guess('GF-482-KT', modules).map((g) => g.cc); assert.ok(all.includes('it') && all.includes('sk')); assert.equal(new Set(all).size, all.length);
});
test('most sample plates are guessed right', () => {
  let n = 0; const wrong = [];
  for (const cc of Object.keys(COUNTRIES)) for (const p of cc === 'es' ? COUNTRIES.es.samples : read(`eu/${cc}`).samples) { n++; const g = top(p); if (g !== cc) wrong.push(`${cc} ${p} → ${g}`); }
  console.log(`${n - wrong.length}/${n}`, wrong.join('; ')); assert.ok(wrong.length / n < 0.15, wrong.join('\n'));
});
