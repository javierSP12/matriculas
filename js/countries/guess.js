// Which countries could a plate come from? Best guess first.
import { COUNTRIES } from './index.js';

// Used only to break ties: roughly, from most to fewest cars.
const FLEET = ['de', 'it', 'fr', 'gb', 'pl', 'es', 'tr', 'ua', 'nl', 'ro', 'cz', 'be', 'gr', 'pt', 'se', 'at', 'ch', 'hu', 'by', 'bg', 'no', 'dk', 'sk', 'ie', 'rs', 'hr', 'si', 'mk', 'xk', 'me'];

export const written = (r) => r.plate.groups.join(r.plate.sep ?? (r.kind === 'provincial' ? '-' : ' '));
const clean = (s) => s.toUpperCase().trim().replace(/[\s.·-]+/g, (x) => (x.includes('-') ? '-' : ' '));

// modules: { cc: country module }. opts: color (plate background in a photo), home (the visitor's country), first (country named by a link)
export function guess(text, modules, { color, home, first } = {}) {
  const typed = clean(text); const parted = /[ -]/.test(typed);
  const found = [];
  for (const cc of Object.keys(COUNTRIES)) {
    const results = modules[cc]?.analyze(text, { color }) || []; const r = results[0]; if (!r) continue;
    let score = 0;
    if (parted) {                                    // the way it is split says a lot: GF-482-KT is French, GF 482 KT Italian
      const own = written(r);
      if (own === typed) score += 4; else if (own.replace(/ /g, '-') === typed.replace(/ /g, '-')) score += 2;
    }
    if (cc === home) score += 2;
    const last = r.date?.to || r.until || 9999;      // few cars still carry very old plates
    score -= last < 1990 ? 2 : last < 2010 ? 1 : 0;
    if (color === 'yellow' && (cc === 'nl' || cc === 'gb')) score += 2;
    if (color === 'white' && cc === 'nl') score -= 2;
    if (cc === first) score += 100;
    if (r.invalid && cc !== first) score -= 50;
    found.push({ cc, results, score, invalid: Boolean(r.invalid) });
  }
  found.sort((a, b) => b.score - a.score || FLEET.indexOf(a.cc) - FLEET.indexOf(b.cc));
  return found.filter((f, i) => i === 0 || !f.invalid);
}
