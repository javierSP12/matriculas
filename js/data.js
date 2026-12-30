import { createSpain } from './countries/es.js';

const json = (f) => fetch(new URL(`../data/es/${f}.json`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
export const loadSpain = () => Promise.all([json('national'), json('provincial')]).then(([national, provincial]) => createSpain({ national, provincial }));
