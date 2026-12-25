// Tes versi 188 (12 poin dari tes HP 1.0.187): layar ganti akun langsung bergerak tanpa email, angka laba beranimasi sekali,
require('./_tema_kunci.cjs');
// popup paket Free tidak muncul di layar masuk, popup konfirmasi punya tombol tutup, ikon PIN pemilik tanpa bingkai.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); route.fulfill({ status: 200, contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.png') ? 'image/png' : f.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream', body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) }
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.dismiss());
  await p.route('https://bisnisku.test/**', serve);
  await p.route('https://**', r => r.request().url().startsWith('https://bisnisku.test/') ? r.fallback() : r.abort());
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1') });
  await p.goto(APP); await p.waitForTimeout(3200);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); db.prof = { name: 'Uji' }; const n = new Date(); for (let i = 0; i < 12; i++) { const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - i); db.days[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = { omset: 900000 + i * 1000, modal: 300000 } } save(); tab(0); renDash() });
  await p.waitForTimeout(2200);

  /* poin 2: angka laba tidak menghitung ulang saat dasbor digambar ulang (mis. sesudah cek data Drive) */
  const big0 = await p.evaluate(() => document.querySelector('#dhero .big').textContent);
  await p.evaluate(() => { renDash() });
  const seen = [];
  for (let i = 0; i < 8; i++) { await p.waitForTimeout(60); seen.push(await p.evaluate(() => document.querySelector('#dhero .big').textContent)) }
  ok(seen.every(t => t === big0), 'angka laba tetap, tidak menghitung ulang saat dasbor digambar ulang (' + big0 + ' / ' + [...new Set(seen)].join(',') + ')');

  /* poin 11: popup konfirmasi punya tombol tutup di pojok, tombol aksi yang jelas */
  await p.evaluate(() => { window.__r = 'x'; ask('Hapus catatan ini?', 'Uji', 'Hapus catatan', 'del').then(v => { window.__r = v }) });
  await p.waitForTimeout(350);
  let r = await p.evaluate(() => { const c = document.querySelector('#dlg .dlc'), x = c && c.querySelector('.dlxx'); if (!x) return null; const cr = c.getBoundingClientRect(), xr = x.getBoundingClientRect(); return { right: cr.right - xr.right, top: xr.top - cr.top, y: c.querySelector('[data-v="1"]').textContent } });
  ok(r && r.right < 30 && r.top < 30 && r.y === 'Hapus catatan', 'popup: tombol tutup di pojok kanan atas, tombol aksi "Hapus catatan" (' + JSON.stringify(r) + ')');
  await p.click('#dlg .dlxx'); await p.waitForTimeout(350);
  ok(await p.evaluate(() => window.__r === false && $('dlg').hidden), 'popup: tombol tutup = batal, popup tertutup');

  /* poin 12: ikon layar PIN pemilik tanpa bingkai */
  r = await p.evaluate(async () => { const h = await pinMake('1234'); pinPut(h); lss('bisnisku-pinlen', '4'); lockShow('unlock'); $('lock').classList.add('lkown'); return getComputedStyle($('lklg')).boxShadow });
  ok(!/0px 0px 0px 3px/.test(r), 'PIN pemilik: ikon tanpa garis bingkai (' + r + ')');
  await p.evaluate(() => lockHide()); await p.waitForTimeout(300);

  /* poin 7: popup "paket Free" tidak muncul di atas layar masuk / selama masuk */
  await p.evaluate(() => { lss('bisnisku-freeinfo', null); window.pFree = function () { return true }; const g = document.createElement('div'); g.id = 'glog'; document.body.appendChild(g); pwAuto() });
  await p.waitForTimeout(600);
  ok(await p.evaluate(() => $('dlg') ? $('dlg').hidden : true), 'paket Free: tidak muncul selama layar masuk masih tampil');
  await p.evaluate(() => { $('glog').remove() });
  await p.waitForTimeout(2000);
  ok(await p.evaluate(() => !$('dlg').hidden && /paket Free/.test($('dlg').innerText)), 'paket Free: baru muncul sesudah layar masuk selesai');
  await p.evaluate(() => dlgEnd(0)); await p.waitForTimeout(300);

  /* poin 1 & 5: layar logo saat ganti akun langsung bergerak (bukan layar polos), tanpa email */
  await p.evaluate(() => cvNow('Menyiapkan akun', 'b@contoh.id'));
  await p.waitForTimeout(120);
  r = await p.evaluate(() => { const R = document.documentElement, i = $('spi'); return { go: R.classList.contains('spgo'), wait: R.classList.contains('spwait'), ps: getComputedStyle(i).animationPlayState, m: $('spm').textContent, op: +getComputedStyle($('spl')).opacity } });
  ok(r.go && r.wait && r.ps === 'running' && r.m === '' && r.op > .9, 'ganti akun: logo langsung bergerak dengan titik loading, tanpa email (' + JSON.stringify(r) + ')');
  await p.evaluate(() => cvOff());

  ok(!errors.length, 'tidak ada error halaman: ' + errors.join(' | '));
  await b.close(); console.log('semua lulus'); process.exit(0);
})().catch(e => { console.error(e.message || e); process.exit(1) });
