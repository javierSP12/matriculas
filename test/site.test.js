import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from '../site/build.mjs';

test('built site: links work, titles are unique, addresses are absolute', async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  try {
    await build({ out, url: 'https://example.org/x' });
    const files = fs.readdirSync(out, { recursive: true }).filter((f) => f.endsWith('.html')); const titles = new Map();
    assert.ok(files.length > 300);
    for (const l of ['es', 'en']) assert.ok(fs.readFileSync(path.join(out, l, 'info.html'), 'utf8').split('class="sample"').length > 80, 'plate types are listed');
    for (const f of files) {
      const html = fs.readFileSync(path.join(out, f), 'utf8');
      assert.doesNotMatch(html, /\{\{|undefined|NaN|<!-- (head|footer|samples|updated)/, f);
      if (!['info.html', 'play.html', 'older.html'].includes(f)) assert.ok(html.includes(`<link rel="canonical" href="https://example.org/x/${f.replace(/index\.html$/, '')}">`), f);
      for (const [, h] of html.matchAll(/(?:href|src|action)="([^"]*)"/g)) {
        if (/^(https?:|#)/.test(h)) continue;
        let p = path.join(out, path.dirname(f), h.split('#')[0]); if (h.split('#')[0].endsWith('/') || h.startsWith('./#') || h === './') p = path.join(p, 'index.html');
        assert.ok(fs.existsSync(p), `${f} -> ${h}`);
      }
      if (f.includes('espana')) { const t = html.match(/<title>(.*?)</)[1]; assert.ok(!titles.has(t), `${t}: ${f} ${titles.get(t)}`); titles.set(t, f); }
    }
  } finally { fs.rmSync(out, { recursive: true }); }
});
