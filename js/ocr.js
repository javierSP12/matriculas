// Page side of the plate reader: talks to the worker and settles ambiguous characters.
let worker; let seq = 0; const pending = new Map();

function start() {
  worker = new Worker(new URL('./ocr-worker.js', import.meta.url), { type: 'module' });
  const fail = (msg) => { pending.forEach((p) => p.reject(new Error(msg))); pending.clear(); worker = undefined; };
  worker.onmessage = ({ data }) => {
    const p = pending.get(data.id); pending.delete(data.id);
    if (data.error) p?.reject(new Error(data.error)); else p?.resolve(data.plates);
  };
  worker.onerror = (e) => fail(e.message || 'worker');
}

// Tries the most likely spellings first and keeps the best one that is a possible plate.
export function resolve(slots, color, plausibility) {
  let beam = [['', 1]];
  for (const options of slots) {
    beam = beam.flatMap(([t, p]) => options.filter(([, v], i) => i === 0 || v > 0.004).map(([c, v]) => [t + (c === '_' ? '' : c), p * v]))
      .sort((a, b) => b[1] - a[1]).slice(0, 60);
  }
  const raw = beam[0];
  // A valid spelling may win over a likelier invalid one, but not by an unreasonable margin.
  let best = null;
  for (const [text, p] of beam) {
    const v = plausibility(text, color);
    const score = p * [0.0005, 0.02, 1][v];
    if (!best || score > best.score) best = { text, p, valid: v === 2, score };
  }
  return { ...best, raw: raw[0] };
}

export async function readPlates(file, plausibility) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  if (!worker) start();
  const id = ++seq;
  const plates = await new Promise((ok, reject) => { pending.set(id, { resolve: ok, reject }); worker.postMessage({ id, bitmap }); });
  const seen = new Set();
  return {
    bitmap,
    plates: plates.map((p) => ({ box: p.box, color: p.color, ...resolve(p.slots, p.color, plausibility) }))
      .filter((p) => p.text.length >= 3).sort((a, b) => b.valid - a.valid || (a.box.whole ? 1 : 0) - (b.box.whole ? 1 : 0))
      .filter((p) => !seen.has(p.text) && seen.add(p.text)),
  };
}
