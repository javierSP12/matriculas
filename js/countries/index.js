// Countries the site knows, with sample plates. Spain has its own module; the rest share europe.js.
// To add one: write data/eu/<cc>.json (see europe.js) and list it here.
import { createSpain } from './es.js';
import { createCountry } from './europe.js';

const spain = {
  files: ['es/national', 'es/provincial'],
  create: ([national, provincial]) => ({ ...createSpain({ national, provincial }), cc: 'es', band: 'E', stars: true, sample: '1234 BCD', label: 'ITV' }),
  samples: ['5000 KXB', 'M-1234-GB', 'B-226299', 'PGC 1234 N', 'CNP 2031 RP', 'CME 1234', 'CGPC 3 012', 'E 1660', 'CD 11 010', 'CC 50 074', 'OI 303 073', 'TA 304 864',
    'ET 123456', 'EA 12343', 'FN 12345', 'PME 1234 A', 'FAE 1234 A', 'C 1282 BVS', 'R 0911 BCH', 'E 2314 BGB', 'H 7010 BBD', 'P 5755 BBX', 'S 6581 BCB', 'V 1234 BCB', 'M 1234 BBB'],
};
// DATED countries show when the car was registered; the others show where.
export const DATED = ['es', 'gb', 'ie', 'fr', 'it', 'nl', 'pt', 'be', 'dk', 'hu', 'se'];
export const PLACED = ['de', 'at', 'ch', 'pl', 'cz', 'sk', 'si', 'hr', 'rs', 'me', 'mk', 'xk', 'gr', 'bg', 'ro', 'ua', 'by', 'tr', 'no'];
export const COUNTRIES = Object.fromEntries([...DATED, ...PLACED].map((cc) => [cc, cc === 'es' ? spain : { files: [`eu/${cc}`], create: ([d]) => createCountry(cc, d) }]));

const cache = {};
const get = (f) => fetch(new URL(`../../data/${f}.json`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
export const load = (cc) => (cache[cc] ??= Promise.all(COUNTRIES[cc].files.map(get)).then(COUNTRIES[cc].create).catch((e) => { delete cache[cc]; throw e; }));

// Country a visitor most likely wants, from the page language.
const HOME = { es: 'es', ca: 'es', gl: 'es', eu: 'es', oc: 'es', ast: 'es', an: 'es', en: 'gb', cs: 'cz', da: 'dk', el: 'gr', sv: 'se', ga: 'ie', sl: 'si', sr: 'rs', uk: 'ua', be: 'by', sq: 'xk' };
export const homeOf = (lang) => HOME[lang] || (COUNTRIES[lang] ? lang : 'es');
