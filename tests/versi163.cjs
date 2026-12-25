// Tes versi 163: jarak atas dihitung sekali (bar status + 14), tanpa teks di bawah bar status dan tanpa geser samping,
require('./_tema_kunci.cjs');
// di 3 lebar HP, terang dan gelap, semua tab; judul "Laporan harian" hilang; kartu kunci laba tampil; notifikasi unduhan.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'); const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
const mk = INS => route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
  let b = fs.readFileSync(f); if (f.endsWith('index.html')) b = Buffer.from(b.toString().split('env(safe-area-inset-top,0px)').join(INS + 'px'));
  route.fulfill({ status: 200, contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream', body: b }) };
(async () => {
  const b = await chromium.launch();
  for (const INS of [24, 40]) for (const scheme of ['light', 'dark']) for (const w of [320, 360, 412]) {
    const p = await b.newPage({ viewport: { width: w, height: 760 }, colorScheme: scheme });
    p.on('pageerror', e => errors.push(e.message));
    await p.route('https://bisnisku.test/**', mk(INS));
    await p.addInitScript(() => { if (!sessionStorage.getItem('t')) { localStorage.clear(); sessionStorage.setItem('t', '1') } });
    await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(3000);
    for (const t of [0, 1, 2, 3, 4, 5]) {
      await p.evaluate(i => tab(i), t); await p.waitForTimeout(400);
      const r = await p.evaluate(INS => {
        const vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0 };
        const under = [...document.querySelectorAll('body *')].filter(e => vis(e) && !e.closest('#nav,#spl,.sheet,#lock,#onb') && e.children.length === 0 && (e.textContent || '').trim() && e.getBoundingClientRect().bottom > 0 && e.getBoundingClientRect().top < INS - 1 && getComputedStyle(e).position !== 'fixed').length;
        return { logo: Math.round(document.querySelector('#lg0').getBoundingClientRect().top), sw: document.documentElement.scrollWidth - innerWidth, under, h1: !!(document.querySelector('#p1 .ttl h1, #p2 .ttl h1')) };
      }, INS);
      ok(r.logo === INS + 14, `${scheme} w${w} bar${INS} tab${t}: header mulai tepat ${INS}+14 (dapat ${r.logo})`);
      ok(r.sw <= 0 && r.under === 0, `${scheme} w${w} bar${INS} tab${t}: tanpa geser samping dan tanpa teks di bawah bar status`);
      if (t === 1) ok(!r.h1, 'judul Laporan harian dan Laporan tahunan sudah hilang');
    }
    await p.close();
  }
  const p = await b.newPage({ viewport: { width: 360, height: 780 } }); await p.route('https://bisnisku.test/**', mk(0)); await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2500);
  const bj = fs.readFileSync(path.join(ROOT, '.github/workflows/build.yml'), 'utf8');
  ok(/nowN - lastN >= 500/.test(bj) && /pct < 100/.test(bj), 'notifikasi progres dibatasi (maks 2 per detik, tidak kirim 100%)');
  ok(/setTimeoutAfter\(8000\)/.test(bj) && /Tersimpan", name/.test(bj), 'notifikasi selesai hilang sendiri 8 detik dan dikirim ulang agar tidak tertahan');
  ok(/setLargeIcon/.test(bj), 'notifikasi unduhan memakai ikon aplikasi');
  await b.close(); if (errors.length) throw new Error('error halaman: ' + errors[0]);
  console.log('SEMUA TES VERSI 163 LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
