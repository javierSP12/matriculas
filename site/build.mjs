// Writes the finished site to dist/: one front page per language, plus the reference pages of each country.
// SITE_URL is the public address (the GitHub Action sets it); search engines need it for canonical links and the sitemap.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, useDict, t, month, cap, countryName } from '../js/i18n.js';
import { COUNTRIES } from '../js/countries/index.js';
import { countryPage, LANGS_OF, slugOf } from './country.mjs';

const SRC = fileURLToPath(new URL('..', import.meta.url));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const read = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');

export async function build({ out = path.join(SRC, 'dist'), url = process.env.SITE_URL || 'http://localhost:8000' } = {}) {
  url = url.replace(/\/*$/, '/');
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  for (const d of ['css', 'js', 'data', 'i18n', 'models', 'vendor', 'img', 'favicon.svg']) fs.cpSync(path.join(SRC, d), path.join(out, d), { recursive: true });
  const dicts = Object.fromEntries(LANGS.map(([c]) => [c, JSON.parse(read(`i18n/${c}.json`))]));
  const sitemap = [];
  const write = (file, html) => { const f = path.join(out, file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };
  const clean = (file) => file.replace(/index\.html$/, '');

  const head = ({ file, title, desc, alternates = '', ld }) => `<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}${clean(file)}">
${alternates}<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}${clean(file)}">
<meta property="og:image" content="${url}img/${/play\.html$/.test(file) ? 'og-play' : /older\.html$/.test(file) ? 'og-older' : 'og'}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}`;

  const countries = {};
  for (const [cc, c] of Object.entries(COUNTRIES)) {
    const data = c.files.map((f) => JSON.parse(read(`data/${f}.json`)));
    const file = `site/countries/${cc}.mjs`;
    countries[cc] = { ...c, data, api: c.create(data), samples: c.samples || data[0].samples, site: fs.existsSync(path.join(SRC, file)) ? await import(`./countries/${cc}.mjs`) : null };
  }

  // Front page and plate types, once per language. The bare address adapts to the visitor's browser.
  const templates = { 'index.html': read('site/templates/index.html'), 'info.html': read('site/templates/info.html'), 'play.html': read('site/templates/play.html'), 'older.html': read('site/templates/older.html') };
  for (const [name, tpl] of Object.entries(templates)) {
    const alternates = `${LANGS.map(([c]) => `<link rel="alternate" hreflang="${c}" href="${url}${c}/${clean(name)}">`).join('\n')}\n<link rel="alternate" hreflang="x-default" href="${url}${name === 'index.html' ? '' : `en/${name}`}">\n`;
    for (const code of [...LANGS.map(([c]) => c), ...(name === 'index.html' ? [null] : [])]) {
      const lang = code || 'en'; const root = code ? '../' : './'; const file = code ? `${code}/${name}` : name;
      useDict(lang, dicts[lang]);
      const isHome = name === 'index.html'; const isInfo = name === 'info.html'; const title = t(isHome ? 'title' : isInfo ? 'info' : name === 'older.html' ? 'older' : 'game'); const desc = isHome ? t('desc') : isInfo ? `${title}. ${t('desc')}` : t(name === 'older.html' ? 'oDesc' : 'gDesc');
      const names = new Intl.DisplayNames([lang, 'en'], { type: 'region' });
      const refs = Object.entries(countries).filter(([, c]) => c.site).map(([cc, c]) => (lang === c.site.lang
        ? `<a href="${root}${c.site.lang}/${c.site.base}/">Tablas de matrículas por provincia y año</a><a href="${root}${c.site.lang}/${c.site.base}/ultima-matricula.html">Última matrícula</a>`
        : `<a href="${root}${c.site.lang}/${c.site.base}/" hreflang="${c.site.lang}">${esc(cap(names.of(cc.toUpperCase())))} (${esc(LANGS.find(([l]) => l === c.site.lang)[1])})</a>`)).join('');
      const own = Object.keys(countries).filter((cc) => LANGS_OF[cc]?.includes(lang)).map((cc) => `<a href="${root}${lang}/${slugOf(cc, lang)}/">${esc(countryName(cc))}</a>`).join('');
      const footer = `<footer class="site"><p data-t="desc">${esc(t('desc'))}</p><nav>${isHome ? `<a href="${root}${lang}/info.html" data-lang-link="info.html" data-t="info">${esc(t('info'))}</a><a href="${root}${lang}/play.html" data-lang-link="play.html" data-t="game">${esc(t('game'))}</a><a href="${root}${lang}/older.html" data-lang-link="older.html" data-t="older">${esc(t('older'))}</a>` : ''}${refs}${own}</nav>
<nav>${LANGS.map(([c, n]) => `<a href="${root}${c}/${clean(name)}" hreflang="${c}" lang="${c}">${n}</a>`).join('')}</nav></footer>`;
      const byName = !isInfo ? [] : Object.entries(countries).sort(([a], [b]) => (b === 'es') - (a === 'es') || countryName(a).localeCompare(countryName(b), lang));
      const samples = byName.map(([cc, c]) => `<h2>${esc(countryName(cc))}</h2><div class="samples">${c.samples.map((text) => {
        const r = c.api.analyze(text)[0];
        return `<a class="sample" href="./#${cc === 'es' ? '' : `${cc}/`}${encodeURIComponent(text.replace(/ /g, '-'))}"><span class="mini bg-${r.plate.bg} fg-${r.plate.fg}">${text}</span><span>${esc([r.name || r.region?.name, r.region ? '' : t(r.type)].filter(Boolean).join(' · '))}</span></a>`;
      }).join('')}</div>`).join('\n');
      const [y, m] = countries.es.api.updated.split('-');
      const ld = isHome ? { '@context': 'https://schema.org', '@type': 'WebApplication', name: title, description: t('desc'), url: url + clean(file), inLanguage: lang, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' } } : null;
      let html = tpl.replace(/<html lang="es"/, `<html lang="${lang}" data-root="${root}" data-file="${isHome ? '' : name}"${code ? '' : ' data-auto'}`)
        .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
        .replace('<!-- head -->', () => head({ file, title, desc, alternates, ld }))
        .replace('<!-- footer -->', () => footer).replace('<!-- samples -->', () => samples).replace('<!-- spain -->', () => esc(countryName('es'))).replace('<!-- updated -->', () => esc(cap(t('upd', { d: month(m - 1, y) }))))
        .replace(/(data-t="(\w+)"[^>]*>)[^<]*/g, (_, a, k) => a + esc(t(k)))
        .replace(/data-t-label="(\w+)"(?: aria-label="[^"]*")?/g, (_, k) => `data-t-label="${k}" aria-label="${esc(t(k))}" title="${esc(t(k))}"`)
        .replace(/(href|src)="(css|js|vendor|favicon)/g, `$1="${root}$2`);
      if (!code) html = html.replace('href="info.html"', 'href="en/info.html"').replace('href="play.html"', 'href="en/play.html"').replace('href="older.html"', 'href="en/older.html"');
      write(file, html); sitemap.push(file);
    }
  }

  // Reference pages
  for (const c of Object.values(countries)) {
    if (!c.site) continue;
    const { lang, base, name, pages } = c.site; useDict(lang, dicts[lang]);
    for (const p of pages({ data: c.data, api: c.api, t, dict: dicts[lang] })) {
      const file = `${lang}/${base}/${p.path || 'index.html'}`; const root = '../'.repeat(file.split('/').length - 1);
      const trail = [[t('title'), `${lang}/`], [name, `${lang}/${base}/`], ...(p.path ? [[p.crumb, file]] : [])];
      const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map(([n, f], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: url + f })) };
      const lookup = `<form class="lookup" action="${root}${lang}/"><label class="sr" for="plate">${esc(t('plate'))}</label><input id="plate" name="plate" maxlength="14" placeholder="${esc(p.sample)}" autocomplete="off" autocapitalize="characters" spellcheck="false" required><button>${esc(t('look'))}</button></form>`;
      write(file, `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
${head({ file, title: p.title, desc: p.description, ld })}
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}css/style.css">
</head>
<body class="info page">
<header class="bar"><a class="back" href="${root}${lang}/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7"/></svg><span>${esc(t('back'))}</span></a></header>
<main>
${p.path ? `<nav class="crumbs"><a href="${root}${lang}/${base}/">Matrículas de ${name}</a></nav>` : ''}
<h1>${esc(p.title)}</h1>
${p.html.replace('{{lookup}}', () => lookup)}
</main>
<footer class="site"><p>${esc(t('p1'))}</p><p>${esc(t('p2'))}</p><nav><a href="${root}${lang}/">${esc(t('back'))}</a><a href="${root}${lang}/${base}/">Matrículas de ${name}</a><a href="${root}${lang}/info.html">${esc(t('info'))}</a></nav></footer>
<script type="module" src="${root}js/lookup.js"></script>
</body>
</html>
`);
      sitemap.push(file);
    }
  }
  // /info.html and the games without a language send visitors to theirs
  for (const [name, key] of [['info.html', 'info'], ['play.html', 'game'], ['older.html', 'older']]) write(name, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(dicts.en[key])}</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${url}en/${name}">
<script type="module">import { preferred } from './js/i18n.js'; location.replace(preferred() + '/${name}' + location.hash);</script>
<noscript><meta http-equiv="refresh" content="0; url=en/${name}"></noscript>
</head>
<body><p><a href="en/${name}">${esc(dicts.en[key])}</a></p></body>
</html>
`);

  // One page per country, in its own languages and in English
  for (const [cc, langs] of Object.entries(LANGS_OF)) {
    const alternates = langs.map((l) => `<link rel="alternate" hreflang="${l}" href="${url}${l}/${slugOf(cc, l)}/">\n`).join('');
    for (const lang of langs) {
      useDict(lang, dicts[lang]); const file = `${lang}/${slugOf(cc, lang)}/index.html`;
      write(file, countryPage({ cc, lang, country: countries[cc], head: (o) => head({ file, alternates, ...o }) })); sitemap.push(file);
    }
  }
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map((f) => `<url><loc>${url}${clean(f)}</loc></url>`).join('\n')}\n</urlset>\n`);
  write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${url}sitemap.xml\n`);
  write('.nojekyll', '');
  return sitemap.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`${await build()} pages in dist/`);
