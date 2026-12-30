"""Records the vertical video (1080x1920) and the share image from the real site.

    npm run build && python3 promo/video.py [es|en] [address shown at the end]

Needs Python Playwright, Google Chrome and ffmpeg. Time is stepped frame by frame, so the motion is always smooth."""
import functools, http.server, os, subprocess, sys, threading
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); DIST = os.path.join(HERE, '..', 'dist'); FPS = 30
lang = sys.argv[1] if len(sys.argv) > 1 else 'es'; address = sys.argv[2] if len(sys.argv) > 2 else ''
TEXT = {
    'es': ['¿Sabes de qué año\nes este coche?', '1984, de Madrid', 'En las de ahora,\nhasta el mes', 'Septiembre de 2017', '¿Y una matrícula roja?', 'Diplomático\nde Bulgaria', 'También las antiguas', '1960, de Barcelona', 'Prueba con la tuya', 'Escríbela o hazle una foto'],
    'en': ['Can you guess\nthis car\'s year?', '1984, from Madrid', 'On newer Spanish\nplates, the month too', 'September 2017', 'And a red plate?', 'A Bulgarian\ndiplomat', 'Old ones work too', '1960, from Barcelona', 'Try a Spanish plate', 'Type it or take a photo'],
}[lang]

STEP = '''() => { const now = performance.now();
  for (const a of document.getAnimations()) { if (a._s === undefined) { a.pause(); a._s = now - (a.currentTime || 0); } a.currentTime = now - a._s; } }'''
HELPERS = '''() => {
  const css = document.createElement('style');
  css.textContent = `.scene > .bar, .scene > h1, .scene > .foot { visibility: hidden } .site { display: none }
    #cap { position: fixed; z-index: 9; top: 66px; left: 0; right: 0; text-align: center; font: 600 35px/1.42 Barlow; color: #fff; white-space: pre-line }
    #cap span { background: #1c2321; padding: 3px 14px; border-radius: 8px; box-decoration-break: clone; -webkit-box-decoration-break: clone } #cap .y { background: #ffd617; color: #1c2321 } #cap small { font-size: 25px }`;
  document.head.append(css); const c = document.createElement('div'); c.id = 'cap'; document.body.append(c);
  window.cap = (t, y, small) => { c.replaceChildren(); [t, small].forEach((x, i) => { if (!x) return; const s = document.createElement('span'); s.textContent = x; if (y) s.className = 'y'; const w = i ? document.createElement('small') : c; w.append(s); if (i) c.append(document.createElement('br'), w); }); };
  window.put = (v) => { const i = document.getElementById('input'); i.value = v; i.dispatchEvent(new Event('input')); };
  window.go = () => document.getElementById('form').requestSubmit(); window.press = (id) => document.getElementById(id).click();
}'''


def typing(at, text):
    return [(at + 0.09 * i, f'put({text[:i + 1]!r})') for i in range(len(text))]


end = f'cap({TEXT[8]!r}, true, {(address or TEXT[9])!r})'
SCRIPT = sorted([
    (0, f'put("M-1234-GB"); cap({TEXT[0]!r})'), (2.0, 'go()'), (3.9, f'cap({TEXT[1]!r}, true)'),
    (6.0, f'press("sky"); put(""); cap({TEXT[2]!r})'), *typing(7.2, '4821 KCW'), (8.6, 'go()'), (10.4, f'cap({TEXT[3]!r}, true)'),
    (12.4, f'press("rain"); put(""); cap({TEXT[4]!r})'), *typing(13.0, 'CD 11 010'), (14.4, 'go()'), (15.0, f'cap({TEXT[5]!r}, true)'),
    (17.2, f'press("sky"); press("snow"); put(""); cap({TEXT[6]!r})'), *typing(18.2, 'B-226299'), (19.5, 'go()'), (21.3, f'cap({TEXT[7]!r}, true)'),
    (23.2, f'put(""); {end}'),
], key=lambda x: x[0])
LENGTH = 26

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=DIST); handler.log_message = lambda *a: None
http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler); threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/{lang}/'

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    if lang == 'es':        # share image
        g = b.new_page(viewport={'width': 1200, 'height': 630}); g.add_init_script("localStorage.sky='day';localStorage.weather='clear'")
        g.goto(base + '#M-1234-GB'); g.add_style_tag(content='.scene > .bar, .scene > h1, .scene > .foot, .actions { visibility: hidden } .car { --w: 780px; margin-bottom: -40px } .scene { min-height: 630px; max-height: 630px } .scene > .bar, .scene > h1 { position: absolute }')
        g.wait_for_timeout(3500); g.screenshot(path=os.path.join(HERE, '..', 'img', 'og.jpg'), type='jpeg', quality=88); g.close()
    g = b.new_page(viewport={'width': 540, 'height': 960}, device_scale_factor=2)
    g.add_init_script("localStorage.sky='day';localStorage.weather='clear'"); g.on('pageerror', lambda e: print('ERR', e))
    g.clock.install(time=1_800_000_000); g.goto(base); g.wait_for_load_state('networkidle'); g.clock.pause_at(1_800_000_060)
    g.evaluate(HELPERS); g.evaluate('document.fonts.ready')
    out = os.path.join(HERE, f'video-{lang}.mp4')
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', str(FPS), '-i', '-', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest',
                           '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
    todo = list(SCRIPT)
    for n in range(LENGTH * FPS):
        while todo and todo[0][0] <= n / FPS: g.evaluate(todo.pop(0)[1])
        g.clock.run_for(33 if n % 3 else 34); g.evaluate(STEP); ff.stdin.write(g.screenshot(type='jpeg', quality=95))
    ff.stdin.close(); ff.wait(); b.close(); print(out)
