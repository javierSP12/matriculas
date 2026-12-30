# ¿De qué año es esta matrícula?

Static site: type a Spanish plate (or give it a photo) and get its year and plate type. Photos are read in the browser. Built so other countries can be added.

    npm start    # builds to dist/ and serves http://localhost:8000
    npm test

Needs Node 20 or later, no packages.

## Deploy to GitHub Pages

Push this folder to a repository (branch `main` or `master`), then Settings → Pages → Source: **GitHub Actions**. `.github/workflows/pages.yml` tests, builds and publishes on every push, using the address set in Settings → Pages, so a custom domain needs no code change (run the workflow again after setting it).

Once it is live, add the site to Google Search Console and submit `sitemap.xml`.

## What gets built

`site/build.mjs` writes, from `index.html` and `info.html`:

- `/<language>/` and `/<language>/info.html`: 40 languages, linked to each other for search engines. The bare address adapts to the visitor's browser.
- `/es/espana/…`: tables by province and by year, plate types and the latest plate, from `site/countries/es.mjs`.
- `sitemap.xml`, `robots.txt`, canonical links and share previews (`img/og.jpg`).

## Promo video

`python3 promo/video.py es your-address.com` records a 26-second vertical video from the real site (needs Python Playwright, Chrome and ffmpeg). `en` makes the English one.

## Monthly update

In `data/es/national.json`, add the last series assigned that month to `monthEnd` (12 values per year, January first, `null` if unknown) and change `updated`. For a new year, add a key with its list. `yearEndNumber` is optional: the last number used in the December series.

Plates newer than the table are shown as estimates, or as not yet assigned if they are too far ahead.

## Data

- `national.json`: last series of each month since September 2000. Majority vote across five published tables, which differ by one or two series in some months. November 2026 comes from two tables that differ more (NVL / NVR).
- `provincial.json`: last plate of each year, 52 provinces. `num` runs from `numFrom` to 1971, `alpha` from 1971 to 2000. `canarias` is the TE code before 1926. 1972–2000 merges infolaso.com and matriculas.com.es; where they differ (34 values), the one that keeps the sequence in order was used, or infolaso.com if both did.

These are third-party compilations, not a DGT register.

## Languages

`js/i18n.js` lists the 40 languages; each has a file in `i18n/` with the same keys as `es.json` (`npm test` checks this). The visitor's browser language is used unless they pick another; `/ca/` is always Catalan.

## Scene

`js/scene.js` handles day/night, rain and snow; the drawing is SVG in `index.html` and the motion is in `css/style.css`. Everything stops for visitors who ask for reduced motion. The plate types page is `info.html`.

## Adding a country

1. Write `js/countries/<cc>.js` with the same `analyze` / `plausibility` functions as `es.js`, and its data under `data/<cc>/`.
2. Add it to `js/countries/index.js`, with sample plates.
3. Optionally write `site/countries/<cc>.mjs` for its reference pages, in the language people there search in. They go to `/<language>/<country>/`.

Still tied to Spain and to change with the second country: `app.js` loads only `es`, the blue band shows "E", the sticker is the Spanish ITV one, and the texts in `i18n/` say "Spanish plate". The plate reader already handles other Latin-alphabet plates.
