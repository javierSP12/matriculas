// Day and night, rain and snow. Colours and the sun's path are CSS; the falling drops and flakes are a canvas.
import { store, t } from './i18n.js';

const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');

export function initScene() {
  const $ = (id) => document.getElementById(id);
  const hour = new Date().getHours();
  let night = store.get('sky') ? store.get('sky') === 'night' : hour < 7 || hour >= 20;
  let weather = store.get('weather') || 'clear';
  let turning;

  function apply(animate) {
    root.dataset.sky = night ? 'night' : 'day'; root.dataset.weather = weather;
    const key = night ? 'day' : 'night';          // the button offers the other one
    const b = $('sky'); b.dataset.tLabel = key;
    const label = t(key); if (label !== key) { b.setAttribute('aria-label', label); b.title = label; }
    for (const w of ['rain', 'snow']) $(w).setAttribute('aria-pressed', weather === w);
    if (animate) {
      root.classList.remove('turning'); void root.offsetWidth; root.classList.add('turning');
      clearTimeout(turning); turning = setTimeout(() => root.classList.remove('turning'), 3200);
    }
    fall();
  }
  $('sky').addEventListener('click', () => { night = !night; store.set('sky', night ? 'night' : 'day'); apply(true); });
  for (const w of ['rain', 'snow']) $(w).addEventListener('click', () => { weather = weather === w ? 'clear' : w; store.set('weather', weather); apply(false); });

  // --- precipitation ---
  const canvas = $('weather'); const g = canvas.getContext('2d');
  let drops = []; let W = 0; let H = 0; let frame = 0; let last = 0; let kind = 'clear';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const make = (y) => (kind === 'rain' ? { x: rnd(-0.1, 1.2) * W, y, z: rnd(0.5, 1), end: rnd(0.8, 1) * H } : { x: rnd(-0.05, 1.05) * W, y, z: rnd(0.25, 1), p: rnd(0, 6.3), end: H + 8 });

  function size() {
    const k = Math.min(1.5, devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * k; canvas.height = H * k; g.setTransform(k, 0, 0, k, 0, 0);
  }
  function draw(dt) {
    g.clearRect(0, 0, W, H);
    if (kind === 'rain') {
      g.strokeStyle = night ? 'rgba(190,210,230,.5)' : 'rgba(70,95,110,.5)'; g.lineWidth = 1.3; g.beginPath();
      for (const d of drops) {
        d.y += 1150 * d.z * dt; d.x -= 190 * d.z * dt;
        if (d.y > d.end) { g.moveTo(d.x - 5, d.end - 4); g.lineTo(d.x, d.end); g.lineTo(d.x + 5, d.end - 4); Object.assign(d, make(rnd(-120, 0))); continue; }
        g.moveTo(d.x, d.y); g.lineTo(d.x + 4.5 * d.z, d.y - 27 * d.z);
      }
      g.stroke();
    } else {
      g.fillStyle = '#fff'; g.strokeStyle = night ? 'transparent' : 'rgba(120,145,160,.35)'; g.lineWidth = 1; g.beginPath();
      for (const d of drops) {
        d.y += (45 + 95 * d.z) * dt; d.p += dt * 1.4; d.x += Math.sin(d.p) * 24 * d.z * dt - 10 * dt;
        if (d.y > d.end) Object.assign(d, make(-8));
        const r = 1 + 3 * d.z; g.moveTo(d.x + r, d.y); g.arc(d.x, d.y, r, 0, 6.3);
      }
      g.fill(); g.stroke();
    }
  }
  function tick(now) { draw(Math.min(0.05, (now - last) / 1000)); last = now; frame = requestAnimationFrame(tick); }
  function fall() {
    cancelAnimationFrame(frame); frame = 0;
    if (weather === 'clear') { kind = 'clear'; g.clearRect(0, 0, W, H); return; }
    if (kind !== weather) { kind = weather; size(); drops = Array.from({ length: Math.min(380, Math.round(W * H / 3000)) }, () => make(rnd(0, 1) * H)); }
    if (still.matches) draw(0); else if (!document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  addEventListener('resize', () => { kind = 'clear'; fall(); });
  document.addEventListener('visibilitychange', fall); still.addEventListener('change', fall);
  // No point in animating what is scrolled out of view
  new IntersectionObserver(([e]) => { root.classList.toggle('away', !e.isIntersecting); if (e.isIntersecting) fall(); else cancelAnimationFrame(frame); }).observe(canvas);
  apply(false);
}
