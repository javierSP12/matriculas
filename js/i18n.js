// Interface languages. Each one is a JSON file in /i18n with the same keys as es.json.
export const LANGS = [["es", "Español"], ["ca", "Català · Valencià"], ["gl", "Galego"], ["eu", "Euskara"], ["oc", "Aranés (occitan)"], ["ast", "Asturianu"], ["an", "Aragonés"], ["da", "Dansk"], ["de", "Deutsch"], ["et", "Eesti"], ["en", "English"], ["fr", "Français"], ["ga", "Gaeilge"], ["hr", "Hrvatski"], ["it", "Italiano"], ["lv", "Latviešu"], ["lt", "Lietuvių"], ["lb", "Lëtzebuergesch"], ["hu", "Magyar"], ["mt", "Malti"], ["nl", "Nederlands"], ["no", "Norsk"], ["pl", "Polski"], ["pt", "Português"], ["ro", "Română"], ["sq", "Shqip"], ["sk", "Slovenčina"], ["sl", "Slovenščina"], ["fi", "Suomi"], ["sv", "Svenska"], ["tr", "Türkçe"], ["is", "Íslenska"], ["cs", "Čeština"], ["el", "Ελληνικά"], ["be", "Беларуская"], ["bg", "Български"], ["mk", "Македонски"], ["ru", "Русский"], ["sr", "Српски"], ["uk", "Українська"]];

const codes = LANGS.map(([c]) => c);
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const COUNT = 30;                                 // countries covered, for the descriptions (checked by the tests)
let dict = {}; export let lang = 'es';

export function preferred() {
  const wanted = [new URLSearchParams(location.search).get('lang'), store.get('lang'), ...(navigator.languages || [])];
  for (const w of wanted) {
    const c = (w || '').toLowerCase().split('-')[0];
    const code = { nb: 'no', nn: 'no', bs: 'hr', me: 'sr' }[c] || c;
    if (codes.includes(code)) return code;
  }
  return 'es';
}

export function useDict(code, d) { dict = d; lang = code; }

async function load(code) {
  const r = await fetch(new URL(`../i18n/${code}.json`, import.meta.url));
  if (!r.ok) throw new Error(code);
  useDict(code, await r.json());
}

// The built pages are already written in their language (data-lang). Only the front page (data-auto) adapts to the visitor.
export async function initLang(select) {
  const html = document.documentElement; const { root = './', file = '' } = html.dataset;
  const auto = 'auto' in html.dataset;
  for (const [label, list] of [['España', LANGS.slice(0, 7)], ['Europa', LANGS.slice(7)]]) {
    const g = document.createElement('optgroup'); g.label = label;
    list.forEach(([c, n]) => { const o = new Option(n, c); o.lang = c; g.append(o); });
    select.append(g);
  }
  select.addEventListener('change', () => { store.set('lang', select.value); location.href = `${root}${select.value}/${file}${location.hash}`; });
  try { await load(auto ? preferred() : html.lang); } catch { await load('es'); }
  if (auto) {
    html.lang = lang; document.title = t(html.dataset.title);
    document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t); });
    document.querySelectorAll('[data-t-label]').forEach((e) => { e.setAttribute('aria-label', t(e.dataset.tLabel)); e.title = t(e.dataset.tLabel); });
    document.querySelectorAll('[data-lang-link]').forEach((e) => { e.setAttribute('href', `${root}${lang}/${e.dataset.langLink}`); });
  }
  select.value = lang;
}

export const cap = (s) => s.charAt(0).toLocaleUpperCase(lang) + s.slice(1);

// t('hSince', { a: 1999 }) or t(['hSince', { a: 1999 }])
export function t(key, params) {
  if (Array.isArray(key)) [key, params] = key;
  return (dict[key] ?? key).replace(/\{(\w)\}/g, (_, k) => params?.[k] ?? (k === 'n' ? COUNT : ''));
}

export const month = (m, y) => t('my', { m: [].concat(m).map((i) => dict.months[i]).join(' / '), y });

// Fact values coming from the country modules
export function value(v) {
  if (typeof v === 'string') return v;
  if (v.t) return t(v.t);
  if (v.veh !== undefined) return dict.veh[v.veh];
  const backup = ['oc', 'ast', 'an'].includes(lang) ? 'es' : 'en';
  return cap(new Intl.DisplayNames([lang, backup], { type: 'region' }).of(v.region));
}
export const countryName = (cc) => cap(new Intl.DisplayNames([lang, ['oc', 'ast', 'an'].includes(lang) ? 'es' : 'en'], { type: 'region' }).of(cc.toUpperCase()));
export { store };
