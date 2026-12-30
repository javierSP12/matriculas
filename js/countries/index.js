// Countries the site knows. To add one: write <cc>.js and data/<cc>/, add it here, and optionally site/countries/<cc>.mjs for its pages.
import { createSpain } from './es.js';

export const COUNTRIES = {
  es: {
    data: ['national', 'provincial'],
    create: ([national, provincial]) => createSpain({ national, provincial }),
    samples: ['5000 KXB', 'M-1234-GB', 'B-226299', 'PGC 1234 N', 'CNP 2031 RP', 'CME 1234', 'CGPC 3 012', 'E 1660', 'CD 11 010', 'CC 50 074', 'OI 303 073', 'TA 304 864',
      'ET 123456', 'EA 12343', 'FN 12345', 'PME 1234 A', 'FAE 1234 A', 'C 1282 BVS', 'R 0911 BCH', 'E 2314 BGB', 'H 7010 BBD', 'P 5755 BBX', 'S 6581 BCB', 'V 1234 BCB', 'M 1234 BBB'],
  },
};

const get = (cc, f) => fetch(new URL(`../../data/${cc}/${f}.json`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
export const load = (cc) => Promise.all(COUNTRIES[cc].data.map((f) => get(cc, f))).then(COUNTRIES[cc].create);
