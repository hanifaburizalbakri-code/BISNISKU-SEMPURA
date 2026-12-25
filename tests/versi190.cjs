// Tes versi 190 (5 poin dari tes HP 1.0.189): logo di atas tutup polos saat ganti akun dan langsung tampil saat akun dipilih,
// onboarding tidak tembus di Mode Tamu, pesan support gagal tetap ada + Kirim ulang, titik oranye dari frame pertama, badge Pemilik ikut saat paket terbaca.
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
  await p.route('https://bisnisku.test/**', require('./_tema_kunci.cjs')(serve, ROOT));
  await p.route('https://**', r => r.request().url().startsWith('https://bisnisku.test/') ? r.fallback() : r.abort());
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1') });
  await p.goto(APP); await p.waitForTimeout(3200);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); db.prof = { name: 'Uji' }; const n = new Date(); for (let i = 0; i < 12; i++) { const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - i); db.days[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = { omset: 900000 + i * 1000, modal: 300000 } } save(); tab(0); renDash() });
  await p.waitForTimeout(2200);
  await p.waitForTimeout(2200);

  /* poin 1: layar logo di atas tutup polos (bukan layar kosong) */
  await p.evaluate(() => cvNow('Menyiapkan akun', 'b@contoh.id'));
  await p.waitForTimeout(150);
  let r = await p.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return { inSpl: !!(e && e.closest('#spl')), tag: e && (e.id || e.tagName), z: getComputedStyle($('spl')).zIndex } });
  ok(r.inSpl, 'ganti akun: logo tampil di atas tutup polos (' + JSON.stringify(r) + ')');
  await p.evaluate(() => cvOff()); await p.waitForTimeout(200);

  /* poin 1: begitu akun dipilih (sebelum email terbaca) layar logo langsung menutup */
  await p.evaluate(() => { cvOff(); document.documentElement.classList.remove('spcv'); ACC.ls = true; ACC.sw = true; ACC.cb = { res() { }, rej() { } }; onAccPicked() });
  await p.waitForTimeout(150);
  r = await p.evaluate(() => { const R = document.documentElement, e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return { spon: R.classList.contains('spon'), inSpl: !!(e && e.closest('#spl')) } });
  ok(r.spon && r.inSpl, 'akun dipilih: layar logo langsung tampil (' + JSON.stringify(r) + ')');
  await p.evaluate(() => { ACC.ls = false; ACC.sw = false; ACC.cb = null; cvOff() }); await p.waitForTimeout(200);

  /* poin 4: titik oranye sudah tampil sebelum animasi logo dimulai */
  await p.evaluate(() => { const R = document.documentElement; R.classList.remove('spgo'); spFresh(); R.classList.add('spon') });
  await p.waitForTimeout(80);
  r = await p.evaluate(() => { const d = document.querySelector('#spl .spi path'), b = d.getBoundingClientRect(); return { w: Math.round(b.width), op: +getComputedStyle(d).opacity } });
  ok(r.w >= 30 && r.op > .9, 'logo: huruf B tampil sejak frame pertama (' + JSON.stringify(r) + ')');
  await p.evaluate(() => { document.documentElement.classList.remove('spon') }); await p.waitForTimeout(200);

  /* poin 5: badge Pemilik ikut diperbarui begitu paket akun terbaca */
  r = await p.evaluate(async () => { let n = 0; const o = window.applyOwn; window.applyOwn = function () { n++; return o.apply(this, arguments) }; ENT_READY = false; const er = window.entRaw; window.entRaw = function () { return { p: 'max' } }; entReady(); await new Promise(z => setTimeout(z, 50)); window.entRaw = er; window.applyOwn = o; return n });
  ok(r >= 1, 'badge Pemilik: diperbarui saat paket terbaca (' + r + ')');

  /* poin 3: pesan support yang gagal tetap ada dengan tombol Kirim ulang, lalu bisa dikirim ulang */
  r = await p.evaluate(async () => { supS('bisnisku-supm', '[]'); openSub('supc'); window.__sc = window.supCall; window.supCall = function () { return Promise.resolve({ ok: false, code: 'gagal_kirim' }) }; $('sct').value = 'Halo tes'; supSend(); await new Promise(z => setTimeout(z, 500)); const L = supCache(); return { n: L.length, err: L[0] && L[0].err, inp: $('sct').value, btn: !!document.querySelector('#scb [data-scr]') } });
  ok(r.n === 1 && /meneruskan/.test(r.err || '') && r.inp === '' && r.btn, 'support: pesan gagal tetap di chat dengan Kirim ulang (' + JSON.stringify(r) + ')');
  r = await p.evaluate(async () => { window.supCall = function () { return Promise.resolve({ ok: true, id: 7, at: Date.now() }) }; document.querySelector('#scb [data-scr]').click(); await new Promise(z => setTimeout(z, 400)); const L = supCache(); window.supCall = window.__sc; return { n: L.length, id: L[0] && L[0].id, err: L[0] && L[0].err } });
  ok(r.n === 1 && r.id === 7 && !r.err, 'support: Kirim ulang berhasil, pesan terkirim (' + JSON.stringify(r) + ')');
  await p.evaluate(() => { supS('bisnisku-supm', '[]'); history.back && 0; try { closeSub() } catch (e) { } });

  /* poin 2: masuk Mode Tamu: isi onboarding hilang dulu sebelum dasbor kelihatan */
  await p.evaluate(() => { glogShow() }); await p.waitForTimeout(900);
  await p.evaluate(() => { glogDone() });
  await p.waitForTimeout(200);
  r = await p.evaluate(() => { const g = $('glog'); if (!g) return { gone: true }; return { kid: Math.max(...[...g.children].map(c => +getComputedStyle(c).opacity)) } });
  ok(r.gone || r.kid < .05, 'Mode Tamu: tulisan onboarding sudah hilang saat dasbor mulai tampil (' + JSON.stringify(r) + ')');
  await p.waitForTimeout(500);
  ok(await p.evaluate(() => !$('glog')), 'Mode Tamu: layar onboarding tertutup penuh');

  ok(!errors.length, 'tidak ada error halaman: ' + errors.join(' | '));
  await b.close(); console.log('semua lulus'); process.exit(0);
})().catch(e => { console.error(e.message || e); process.exit(1) });
