// Draws a small plate the way its country writes it.
import { written } from './countries/guess.js';
const SVG = 'http://www.w3.org/2000/svg';
const span = (cls, text) => { const e = document.createElement('span'); e.className = cls; if (text != null) e.textContent = text; return e; };

export function star(i) {                          // one of the twelve stars of the blue band
  const a = (i * Math.PI) / 6; const c = document.createElementNS(SVG, 'circle');
  c.setAttribute('cx', 20 + 15 * Math.sin(a)); c.setAttribute('cy', 20 - 15 * Math.cos(a)); c.setAttribute('r', 2.4); return c;
}
export function drawPlate(country, r, cls = 'tiny') {
  const text = written(r); const p = span(`plate ${cls} bg-${r.plate.bg} fg-${r.plate.fg}${r.plate.eu ? ' has-eu' : ''}${text.length > 9 ? ' long' : ''}`);
  const band = span('eu'); band.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('viewBox', '0 0 40 40'); const g = document.createElementNS(SVG, 'g'); g.setAttribute('fill', '#ffd617'); g.setAttribute('class', 'stars');
  if (country.stars) for (let i = 0; i < 12; i++) g.append(star(i));
  const b = document.createElement('b'); b.textContent = country.band; svg.append(g); band.append(svg, b);
  p.append(band, span('num', text)); return p;
}
