# ¿De qué año y de dónde es esta matrícula?

Static site: type a European plate (or give it a photo) and get its year, or its region where plates carry no date. 30 countries. Photos are read in the browser.

    npm start    # builds to dist/ and serves http://localhost:8000
    npm test

Needs Node 20 or later, no packages.

## Deploy to GitHub Pages

Push this folder to a repository (branch `main` or `master`), then Settings → Pages → Source: **GitHub Actions**. `.github/workflows/pages.yml` tests, builds and publishes on every push, using the address set in Settings → Pages, so a custom domain needs no code change (run the workflow again after setting it).

Once it is live, add the site to Google Search Console and submit `sitemap.xml`.

## What gets built

`site/build.mjs` writes, from the templates in `site/templates/`:

- `/<language>/` and `/<language>/info.html`: 40 languages, linked to each other for search engines. The bare address adapts to the visitor's browser.
- `/<language>/<country>/`: formats, dates and region codes of each country, in its own languages and English, from `site/country.mjs`.
- `/es/espana/…`: tables by province and by year, plate types and the latest plate, from `site/countries/es.mjs`.
- `sitemap.xml`, `robots.txt`, canonical links and share previews (`img/og.jpg`).

## Map game

`/<language>/play.html` (`site/templates/play.html`, `js/play.js`, `css/play.css`): five plates, tap the country, then its region and year. `js/rounds.js` invents the plates from `SHAPES`, checks them with the same country modules as the detector, and drops any that looks identical in another country. 5000 points a round: 3000 for the country (less with distance), 2000 for region and year. Speed adds up to 1000 more (`timeBonus`), in proportion to the points earned: full for the first 3 seconds, nothing after 20. The clock (`js/clock.js`) stops between questions and running out has no other penalty.

The region is picked on a map for the countries in `data/regions/` (Natural Earth 1:10m provinces, same projection; `n` holds the region names used by the country module) and from four options elsewhere.

`data/map.json` comes from Natural Earth 1:50m (public domain), equal-area projection. Crimea is drawn as part of Ukraine, matching the plate codes.

## Daily challenge

`js/daily.js`: the map game opens with five plates seeded by the visitor's calendar day (number 1 is 2026-12-30), the same for everyone on the same version of the site. `play.html#free` is endless practice. Progress, days in a row and records stay in `localStorage`; the share button uses the phone's share sheet or copies the text. Changing `SHAPES`, the seed or the plate data changes the plates of the day.

## Older or newer game

`/<language>/older.html` (`site/templates/older.html`, `js/older.js`): one plate shows its year, the visitor says whether the next is older or newer, and a mistake ends the streak. `nextPlate` in `js/rounds.js` only uses plates dated within ten years whose dates don't overlap; the gap starts at 10 years and shrinks to 1. Beginners see the country; in Pro it is hidden until the answer, and plates that fit another country are left out. Points and streak are separate scores: a right answer is worth 100, plus up to 100 for close dates and up to 100 for answering within 10 seconds (`duelPoints`). The best of each, per level, stays in the browser (`localStorage`).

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

`js/scene.js` handles day/night, rain and snow; the drawing is SVG in `site/templates/index.html` and the motion is in `css/style.css`. Everything stops for visitors who ask for reduced motion. The plate types page is `info.html`.

## Countries

Spain has its own module (`js/countries/es.js`, `data/es/`). The other 29 share `js/countries/europe.js`, with one file each in `data/eu/`.

| | Countries | What a plate gives |
|---|---|---|
| Date | GB, IE, FR, IT, NL, PT, BE, DK, HU, SE | Month or year. Older or newer formats sometimes only give a wide span or a region |
| Region | DE, AT, CH, PL, CZ, SK, SI, HR, RS, ME, MK, XK, GR, BG, RO, UA, BY, TR, NO | District, city or county, no date |

Not included: Finland, Estonia, Latvia, Lithuania, Luxembourg, Iceland, Malta, Cyprus, Albania, Bosnia and Herzegovina, Moldova. No reliable public table was found that ties their current plates to a date or place. Russia (region codes exist, the names still need checking) and the microstates are also missing.

Sources are listed in `src` in each file. The Dutch ranges were computed from the open RDW register (first registration of non-imported cars, 5th to 95th percentile). Region names come from Wikidata (CC0), checked against Wikipedia. The Swedish, Hungarian, Italian and Danish tables are enthusiasts' or trade compilations.

**Detecting the country**: `js/countries/guess.js` ranks every country whose rules fit, by how the plate is split (`GF-482-KT` or `GF 482 KT`), the visitor's language, the plate's age and, in photos, its colour. If more than one fits, a dialog shows the plate as each country writes it and the visitor picks; after that the plate itself works as a select (hover, tap or arrow keys) to change it. Visitors can also set the country beforehand. While the box is empty, the example plate rotates through the countries in `TOUR` (`js/app.js`).

**Monthly update**: add the newest series to `series` (or `years`) in `fr`, `pt`, `be`, `it`, `nl` and `dk`, and raise `max`, the first series not yet assigned. GB and IE follow a rule and need nothing.

**Adding a country**: write `data/eu/<cc>.json` (fields explained at the top of `europe.js`), list it in `js/countries/index.js`, change `COUNT` in `js/i18n.js`, and give its page a language in `site/country.mjs`. `npm test` checks the rest.
