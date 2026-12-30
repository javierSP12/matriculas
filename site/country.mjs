// A reference page for any country in data/eu: its plate formats with their dates, and its region codes.
import { t, month, countryName, cap } from '../js/i18n.js';

export const LANGS_OF = Object.fromEntries(Object.entries({ gb: 'en', ie: 'en', fr: 'fr', it: 'it', nl: 'nl', pt: 'pt', be: 'nl fr', dk: 'da', hu: 'hu', se: 'sv', de: 'de', at: 'de', ch: 'de fr it', pl: 'pl', cz: 'cs', sk: 'sk', si: 'sl', hr: 'hr',
  rs: 'sr', me: 'sr', mk: 'mk', xk: 'sq', gr: 'el', bg: 'bg', ro: 'ro', ua: 'uk', by: 'be', tr: 'tr', no: 'no' }).map(([cc, l]) => [cc, [...new Set([...l.split(' '), 'en'])]]));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const ascii = (s) => s.toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const nameIn = (cc, l) => new Intl.DisplayNames([l], { type: 'region' }).of(cc.toUpperCase());
export const slugOf = (cc, lang) => { const s = ascii(nameIn(cc, lang)); return s.length > 3 ? s : ascii(nameIn(cc, 'en')); };

const when = (s) => { const [y, m] = String(s).split('-').map(Number); return m ? month(m - 1, y) : String(y); };
const span = (a, b) => (a === b ? when(a) : `${when(a)} – ${when(b)}`);
// '^([A-Z]{2})(\\d{3})([A-Z]{2})$' → 'AA-000-AA'
const shape = (f) => { const g = [...f.re.matchAll(/\(([^()]*)\)/g)].map(([, x]) => { const n = Number(x.match(/\{(\d)/)?.[1] || 1); return (x.startsWith('\\d') ? '0' : 'A').repeat(n); }); return f.join ? f.join.replace(/\{(\d)\}/g, (_, i) => g[i]) : g.join(f.sep); };
const table = (rows) => `<table><tbody>${rows.map(([a, b]) => `<tr><th scope="row"><b>${esc(a)}</b></th><td>${esc(b)}</td></tr>`).join('')}</tbody></table>`;

function dates(cc, d, api) {
  const out = [];
  if (cc === 'gb') {
    const year = (p) => { const r = api.analyze(p)[0]?.date; return r && cap(r.months ? span(...r.months.map(([y, m]) => `${y}-${m + 1}`)) : `${r.from}–${r.to}`); };
    const now = []; for (let y = 1; y <= 26; y++) for (const n of [y, y + 50]) { const p = String(n).padStart(2, '0'); const v = year(`LK${p}KTA`); if (v) now.push([`AA${p} AAA`, v]); }
    const L = [...'ABCDEFGHJKLMNPRSTVWXY'];
    out.push(['AA00 AAA', now.reverse()], ['A000 AAA', L.map((l) => [`${l}000 AAA`, year(`${l}482KTA`)]).reverse()], ['AAA 000A', L.map((l) => [`AAA 000${l}`, year(`KTA482${l}`)]).reverse()]);
    return out;
  }
  for (const f of d.formats) {
    const name = shape(f);
    if (f.series) out.push([name, f.series.map(([k, a], i) => [k, a]).filter(([, a], i, all) => i === 0 || a !== all[i - 1][1]).map(([k, a]) => [k.length > 2 && cc !== 'pt' ? k.slice(0, 2) : cc === 'pt' ? `${k.slice(0, 2)}-00-${k.slice(2)}` : cc === 'be' ? `2-${k}` : k, cap(when(a))])]);
    else if (f.years) {
      const by = {};
      for (const [k, [a, b]] of Object.entries(f.years)) { const s = k.slice(0, 2); const o = by[s]; by[s] = o ? [String(a) < String(o[0]) ? a : o[0], String(b) > String(o[1]) ? b : o[1]] : [a, b]; }
      out.push([name, Object.entries(by).sort((x, y) => String(x[1][0]).localeCompare(String(y[1][0])) || x[0].localeCompare(y[0])).map(([k, [a, b]]) => [k, cap(span(a, b))])]);
    } else if (f.span) out.push([name, [[name, f.span.join('–')]]]);
    else if (f.reg === undefined && (f.since || f.until)) out.push([name, [[name, f.since ? t('hSince', { a: f.since }) : t('hUntil', { a: f.until })]]]);
  }
  return out;
}

export function countryPage({ cc, lang, country, head }) {
  const [d] = country.data; const name = countryName(cc); const title = `${name}: ${t('title')}`; const home = `../`;
  const parts = dates(cc, d, country.api); const regions = Object.entries(d.regions || {});
  const plates = d.samples.map((s) => `<a class="sample" href="${home}#${cc}/${encodeURIComponent(s.replace(/ /g, '-'))}"><span class="mini bg-${d.bg || 'white'} fg-${d.fg || 'black'}">${esc(s)}</span></a>`).join('');
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${head({ title, desc: `${name}. ${t('desc')}` })}
<link rel="icon" href="../../favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../../css/style.css">
</head>
<body class="info page">
<header class="bar"><a class="back" href="${home}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7"/></svg><span>${esc(t('back'))}</span></a></header>
<main>
<h1>${esc(title)}</h1>
<form class="lookup" action="${home}" data-country="${cc}/"><label class="sr" for="plate">${esc(t('plate'))}</label><input id="plate" name="plate" maxlength="14" placeholder="${esc(d.samples[0])}" autocomplete="off" autocapitalize="characters" spellcheck="false" required><button>${esc(t('find'))}</button></form>
<div class="samples">${plates}</div>
${!parts.length && cc !== 'ie' ? `<p>${esc(t('wReg'))}</p>` : ''}${d.own ? `<p>${esc(t('nOwn'))}</p>` : ''}
${parts.map(([h, rows]) => `<h2>${esc(h)}</h2>${table(rows)}`).join('\n')}
${regions.length ? `<h2>${esc(t('fReg'))}</h2>${table(regions)}` : ''}
<p>${esc(t('srcs'))}: ${d.src.map((s) => `<a href="${esc(s)}">${esc(new URL(s).hostname.replace(/^www\./, ''))}</a>`).join(', ')}</p>
</main>
<footer class="site"><p>${esc(t('p2'))}</p><nav><a href="${home}">${esc(t('back'))}</a><a href="${home}info.html">${esc(t('info'))}</a></nav></footer>
<script type="module" src="../../js/lookup.js"></script>
</body>
</html>
`;
}
