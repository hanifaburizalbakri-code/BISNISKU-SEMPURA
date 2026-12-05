// Tes HP lama: WebView/Chrome < 111 diminta memperbarui (tampilan & login tidak bisa dilewati); HP baru tidak terganggu.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); return route.fulfill({ path: f }) };
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  for (const [ver, lama] of [[69, true], [83, true], [110, true], [111, false], [124, false]]) {
    const ctx = await b.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 11; HP) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/' + ver + '.0.0.0 Mobile Safari/537.36; wv', viewport: { width: 360, height: 760 } });
    const p = await ctx.newPage(); const err = [];
    p.on('pageerror', e => err.push(e.message));
    await p.route('https://bisnisku.test/**', serve);
    await p.addInitScript(() => localStorage.setItem('bisnisku-r1', '1'));
    await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(1500);
    const v = await p.evaluate(() => { const e = document.getElementById('wvold'); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 500 });
    ok(v === lama, 'WebView ' + ver + ': ' + (lama ? 'diminta memperbarui, layar penuh' : 'langsung jalan'));
    if (lama) ok(await p.evaluate(() => document.elementFromPoint(180, 700).closest('#wvold') !== null), 'WebView ' + ver + ': aplikasi di belakang tidak bisa disentuh');
    ok(!err.length, 'WebView ' + ver + ': tanpa error');
    await ctx.close();
  }
  console.log('SEMUA TES KOMPATIBILITAS LULUS'); await b.close();
})().catch(e => { console.error(e.message); process.exit(1) });
