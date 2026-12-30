import { loadSpain } from './data.js';
import { initLang, t, month, cap } from './i18n.js';

const $ = (id) => document.getElementById(id);
const SAMPLES = ['5000 KXB', 'M-1234-GB', 'B-226299', 'PGC 1234 N', 'CNP 2031 RP', 'CME 1234', 'CGPC 3 012', 'E 1660', 'CD 11 010', 'CC 50 074', 'OI 303 073', 'TA 304 864',
  'ET 123456', 'EA 12343', 'FN 12345', 'PME 1234 A', 'FAE 1234 A', 'C 1282 BVS', 'R 0911 BCH', 'E 2314 BGB', 'H 7010 BBD', 'P 5755 BBX', 'S 6581 BCB', 'V 1234 BCB', 'M 1234 BBB'];
let spain;

function draw() {
  $('samples').replaceChildren(...SAMPLES.map((text) => {
    const r = spain.analyze(text)[0]; const a = document.createElement('a');
    a.className = 'sample'; a.href = `./#${text.replace(/ /g, '-')}`;
    const plate = document.createElement('span'); plate.className = `mini bg-${r.plate.bg} fg-${r.plate.fg}`; plate.textContent = text;
    const name = document.createElement('span'); name.textContent = r.name ? `${r.name} · ${t(r.type)}` : t(r.type);
    a.append(plate, name); return a;
  }));
  const [y, m] = spain.updated.split('-');
  $('updated').textContent = cap(t('upd', { d: month(m - 1, y) }));
}
spain = await loadSpain();
await initLang($('lang'), draw);
draw();
