// Plate reading, entirely on the device: YOLOv9 finds plates, a small transformer reads them.
import * as ort from '../vendor/ort/ort.wasm.min.mjs';

ort.env.wasm.wasmPaths = new URL('../vendor/ort/', import.meta.url).href;
ort.env.wasm.numThreads = 1;                      // GitHub Pages can't send the headers threads need

const DET = 384; const W = 128; const H = 64; const SLOTS = 10;
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_';
const model = (f) => new URL(`../models/${f}`, import.meta.url).href;

let ready;
const load = () => (ready ??= Promise.all([
  ort.InferenceSession.create(model('yolo-v9-t-384-license-plates-end2end.onnx')),
  ort.InferenceSession.create(model('cct_s_v2_global.onnx')),
]).catch((e) => { ready = undefined; throw e; }));

function pixels(img, sx, sy, sw, sh, w, h, dx = 0, dy = 0, dw = w, dh = h) {
  const c = new OffscreenCanvas(w, h);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = 'rgb(114,114,114)'; g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  return g.getImageData(0, 0, w, h).data;
}

async function detect(session, img) {
  const k = Math.min(DET / img.width, DET / img.height);
  const dw = Math.round(img.width * k); const dh = Math.round(img.height * k);
  const dx = Math.floor((DET - dw) / 2); const dy = Math.floor((DET - dh) / 2);
  const px = pixels(img, 0, 0, img.width, img.height, DET, DET, dx, dy, dw, dh);
  const x = new Float32Array(3 * DET * DET); const n = DET * DET;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = px[i * 4 + c] / 255;
  const { output0 } = await session.run({ images: new ort.Tensor('float32', x, [1, 3, DET, DET]) });
  const boxes = [];
  for (let i = 0; i < output0.dims[0]; i++) {
    const [, x1, y1, x2, y2, , score] = output0.data.slice(i * 7, i * 7 + 7);
    if (score < 0.3) continue;
    const a = Math.max(0, (x1 - dx) / k); const b = Math.max(0, (y1 - dy) / k);
    boxes.push({ x: a, y: b, w: Math.min(img.width, (x2 - dx) / k) - a, h: Math.min(img.height, (y2 - dy) / k) - b, score });
  }
  return boxes.filter((b) => b.w > 8 && b.h > 4).sort((a, b) => b.w * b.h * b.score - a.w * a.h * a.score).slice(0, 6);
}

// Per position: the three most likely characters, so the page can fix O/0, B/8… using plate formats.
async function read(session, img, box) {
  const px = pixels(img, box.x, box.y, box.w, box.h, W, H);
  const x = new Uint8Array(W * H * 3);
  for (let i = 0; i < W * H; i++) { x[i * 3] = px[i * 4]; x[i * 3 + 1] = px[i * 4 + 1]; x[i * 3 + 2] = px[i * 4 + 2]; }
  const { plate } = await session.run({ input: new ort.Tensor('uint8', x, [1, H, W, 3]) });
  const slots = [];
  for (let s = 0; s < SLOTS; s++) {
    const p = Array.from(plate.data.slice(s * ALPHABET.length, (s + 1) * ALPHABET.length));
    slots.push(p.map((v, i) => [ALPHABET[i], v]).sort((a, b) => b[1] - a[1]).slice(0, 3));
  }
  return { slots, color: background(px) };
}

// Background colour from the median of the mid-to-bright pixels, skipping the blue EU band.
function background(px) {
  const count = { white: 0, red: 0, yellow: 0, green: 0, blue: 0 }; let total = 0;
  for (let y = 10; y < H - 10; y++) for (let x = 24; x < W - 8; x++) {
    const i = (y * W + x) * 4; const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
    const max = Math.max(r, g, b); const d = max - Math.min(r, g, b);
    if (max < 50) continue;
    total++;
    if (d / max < 0.38) { count.white++; continue; }
    const h = ((max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360;
    if (h < 24 || h > 335) count.red++; else if (h < 70) count.yellow++; else if (h < 188) count.green++; else if (h < 265) count.blue++;
  }
  const [name, n] = Object.entries(count).filter(([c]) => c !== 'white').sort((a, b) => b[1] - a[1])[0];
  return n > total * 0.45 ? name : 'white';
}

self.onmessage = async ({ data: { id, bitmap } }) => {
  try {
    const [det, ocr] = await load();
    const boxes = await detect(det, bitmap);
    const ratio = bitmap.width / bitmap.height;
    // A tight crop of a plate may not be "found": also read the whole picture.
    if (!boxes.length || (ratio > 2.5 && ratio < 7)) boxes.push({ x: 0, y: 0, w: bitmap.width, h: bitmap.height, score: 0, whole: true });
    const plates = [];
    for (const box of boxes) plates.push({ box, ...(await read(ocr, bitmap, box)) });
    self.postMessage({ id, plates });
  } catch (e) {
    self.postMessage({ id, error: String(e?.message || e) });
  }
};
