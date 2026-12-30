// Turns the results of a country module into sentences in the current language.
import { t, month, value, cap } from './i18n.js';

export function dateText(d) {
  if (!d.months) return d.from === d.to ? String(d.from) : `${d.from}–${d.to}`;
  const [[y1, m1], [y2, m2]] = d.months;
  if (y1 === y2) return month(m1 === m2 ? m1 : [m1, m2], y1);
  return `${month(m1, y1)} ${d.recent ? '–' : '/'} ${month(m2, y2)}`;
}
// "Matrícula provincial · Madrid", "Guardia Civil · Policía"
export const typeText = (r) => {
  const province = r.facts.find(([k]) => k === 'fProv');
  return [r.name, t(r.type), province && value(province[1])].filter(Boolean).join('\u00a0· ');
};

export function headline(r) {
  if (r.invalid) return t('hNone');
  if (r.region && !r.date) return r.region.name;
  if (r.date) return cap(dateText(r.date));
  if (r.since && r.until) return `${r.since}–${r.until}`;
  if (r.since) return t('hSince', { a: r.since });
  if (r.until) return t('hUntil', { a: r.until });
  return t('hNoDate');
}
