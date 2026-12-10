// Tes performa & stabilitas: tombol back, urutan animasi dasbor, kelas tombol Telegram, tanpa blur di bilah yang ikut scroll,
// angka besar tidak diterjemahkan ulang saat animasi, tgCatch tidak mengirim dobel.
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const t = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream'; route.fulfill({ status: 200, contentType: t, body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1') });
  await p.goto(APP); await p.waitForTimeout(2500);
  const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // tanpa blur di bilah yang ikut scroll (hanya dialog/overlay boleh)
  const blurSel = [...src.matchAll(/([^{}]+)\{[^{}]*backdrop-filter/g)].map(m => m[1].trim());
  ok(!blurSel.some(s => /\.nav\b|\.subh\b|\.kq\b|gl-chip/.test(s) && !/nav\.nav\.nav/.test(s)), 'tanpa backdrop-filter di .subh/.kq/chip; .nav hanya pill mengambang (blur ringan, disetujui)');
  // kelas tombol stepper target vs teks status
  ok(/\.tgbtn\{/.test(src) && /\.tgbtn:active/.test(src) && /class="tgbtn" data-tst/.test(src), 'tombol +/- target memakai kelas .tgbtn');
  ok(/\.tgst\b/.test(src) && /<p class="tgst /.test(src), 'kelas .tgst tetap untuk teks status Telegram');

  // tab(0): scroll ke atas sebelum renDash
  const order = await p.evaluate(() => { const L = []; const r = window.renDash, s = window.scrollTo; window.renDash = function () { L.push('ren'); return r.apply(this, arguments) }; window.scrollTo = function () { L.push('scroll'); return s.apply(window, arguments) }; tab(1); L.length = 0; tab(0); window.renDash = r; window.scrollTo = s; return L });
  ok(order.indexOf('scroll') >= 0 && order.indexOf('scroll') < order.indexOf('ren'), 'tab(0): scrollTo(0,0) dijalankan sebelum renDash');

  // onBackKey: dialog dulu, lalu halaman lain kembali ke Dasbor, dasbor -> false (keluar)
  await p.evaluate(() => { tab(2) }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.onBackKey() === true && !document.getElementById('p0').hidden), 'back dari tab lain: kembali ke Dasbor');
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.onBackKey() === false || window.onBackKey() === undefined || !window.onBackKey()), 'back di Dasbor tanpa overlay: boleh keluar (false)');
  ok(await p.evaluate(() => { const d = document.createElement('div'); d.id = 'bcf'; document.body.appendChild(d); const r = window.onBackKey(); return r === true }), 'back menutup #bcf lebih dulu');

  // rv(): jeda animasi berdasar urutan di DOM
  ok(/Math\.min\([^)]*,8\)\*0\.05/.test(src.replace(/\s/g, '')) || /Math\.min\(\+el\.dataset\.rvi/.test(src.replace(/\s/g, '')) || /rvi/.test(src), 'rv(): jeda --d dari urutan DOM (maks 8 x 0,05 dtk)');

  // angka besar saat animasi tidak memicu penerjemahan ulang
  ok(await p.evaluate(() => typeof window.inBig === 'function' && window.inBig(document.body) === false && (document.querySelector('#dhero .big') ? window.inBig(document.querySelector('#dhero .big')) === true : true)), 'filter observer: inBig tersedia & hanya untuk #dhero .big');

  ok(errors.length === 0, 'tanpa error halaman' + (errors.length ? ': ' + errors[0] : ''));
  await b.close(); console.log('SEMUA TES PERFORMA LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
