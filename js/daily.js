// Daily challenge, records and sharing, used by the home page and both games. Everything stays in the browser.
import { t, lang, store } from './i18n.js';

const FIRST = Date.UTC(2026, 11, 30);              // challenge number 1
const read = (k) => { try { return JSON.parse(store.get(k)) || null; } catch { return null; } };

// Challenge number for the visitor's own calendar day
export const dayNumber = (d = new Date()) => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - FIRST) / 864e5) + 1);

// Same number, same sequence, so everyone gets the same plates (mulberry32)
export function seeded(n) {
  let a = Math.imul(n, 0x9E3779B1) >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

export const played = (day) => { const d = read('daily'); return d?.day === day && Array.isArray(d.points) ? d.points : []; };
export const save = (day, points) => store.set('daily', JSON.stringify({ day, points }));
// Days in a row, counting only challenges finished; still alive until tomorrow ends
export const daysRun = (day) => { const r = read('dailyRun'); return r && (r.day === day || r.day === day - 1) ? r.run : 0; };
export function finishDay(day) {
  const r = read('dailyRun'); if (r?.day === day) return;
  store.set('dailyRun', JSON.stringify({ day, run: r?.day === day - 1 ? r.run + 1 : 1 }));
}
export function untilTomorrow(now = new Date()) {
  const m = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 6e4); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}
export const squares = (points) => points.map((p) => (p >= 4000 ? '🟩' : p >= 3000 ? '🟨' : p >= 1000 ? '🟧' : '🟥')).join('');
export const number = (n) => new Intl.NumberFormat(lang).format(n);

// A share button: the phone's share sheet, otherwise copies the text and says so.
export function shareButton(text) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'share'; b.textContent = t('gShare');
  b.onclick = async () => {
    const full = `${text}\n${location.origin}${location.pathname}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ text: full }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    let ok = false;
    try { await navigator.clipboard.writeText(full); ok = true; } catch {   // no clipboard outside https
      const a = document.createElement('textarea'); a.value = full; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); b.focus({ preventScroll: true });
    }
    if (!ok) { prompt(t('gShare'), full); return; }
    b.textContent = `${t('gCopied')} ✓`; setTimeout(() => { b.textContent = t('gShare'); }, 2000);
  };
  return b;
}
