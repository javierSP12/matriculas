# ¿De qué año es esta matrícula?

Static site: type a Spanish plate (or give it a photo) and get its registration date and plate type. No build step, no server; photos are read in the browser.

    npm start    # http://localhost:8000 (opening index.html directly won't work)
    npm test

## Deploy to GitHub Pages

Push this folder to a repository, then Settings → Pages → Deploy from a branch → `main`, `/ (root)`. All paths are relative, so it works under `/<repo>/`.

## Monthly update

In `data/es/national.json`, add the last series assigned that month to `monthEnd` (12 values per year, January first, `null` if unknown) and change `updated`. For a new year, add a key with its list. `yearEndNumber` is optional: the last number used in the December series.

Plates newer than the table are shown as estimates, or as not yet assigned if they are too far ahead.

## Data

- `national.json`: last series of each month since September 2000. Majority vote across five published tables, which differ by one or two series in some months. November 2026 comes from two tables that differ more (NVL / NVR).
- `provincial.json`: last plate of each year, 52 provinces. `num` runs from `numFrom` to 1971, `alpha` from 1971 to 2000. `canarias` is the TE code before 1926. 1972–2000 merges infolaso.com and matriculas.com.es; where they differ (34 values), the one that keeps the sequence in order was used, or infolaso.com if both did.

These are third-party compilations, not a DGT register.

## Languages

`js/i18n.js` lists the 40 languages; each has a file in `i18n/` with the same keys as `es.json` (`npm test` checks this). The visitor's browser language is used unless they pick another; `?lang=ca` forces one.

## Scene

`js/scene.js` handles day/night, rain and snow; the drawing is SVG in `index.html` and the motion is in `css/style.css`. Everything stops for visitors who ask for reduced motion. The plate types page is `info.html`.

## Adding a country

Write `js/countries/<cc>.js` with the same `analyze` / `plausibility` functions as `es.js`, and its data under `data/<cc>/`. The plate reader already handles other Latin-alphabet plates.
