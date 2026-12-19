// Tes versi 176: PIN pemilik per akun, laba tersembunyi selama paket belum kebaca, layar "Menyiapkan akun", layar masuk tanpa jeda kosong.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); route.fulfill({ status: 200, contentType: f.endsWith('.html') ? 'text/html' : 'application/octet-stream', body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) }
async function open(b, init, scheme) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme || 'light' });
  p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(i => { if (!sessionStorage.getItem('t')) { localStorage.clear(); sessionStorage.setItem('t', '1'); localStorage.setItem('bisnisku-r1', '1'); if (i) for (const k in i) localStorage.setItem(k, i[k]) } }, init || null);
  await p.goto(APP);
  return p;
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  /* 1. PIN pemilik per akun */
  let p = await open(b, { 'bisnisku-gacc': 'a@contoh.id', 'bisnisku-own': JSON.stringify({ h: 'p2$00$00', len: 4, t: 1 }) });
  await p.waitForTimeout(2800);
  let r = await p.evaluate(() => { const f = accSfx(); return { f, k: ownK(), old: localStorage.getItem('bisnisku-own'), nw: !!localStorage.getItem('bisnisku-own' + f), on: ownOn() } });
  ok(r.f && r.k === 'bisnisku-own' + r.f, 'kunci PIN pemilik memakai akhiran akun');
  ok(r.old === null && r.nw, 'PIN lama milik HP dipindah ke akun pertama yang masuk');
  ok(r.on, 'PIN pemilik aktif untuk akun pertama');
  await p.evaluate(() => { delete db.own; localStorage.setItem('bisnisku-gacc', 'b@contoh.id') });
  r = await p.evaluate(() => ({ k: ownK(), on: ownOn(), got: ownGet() }));
  ok(r.k.indexOf('bisnisku-own.') === 0 && !r.on && !r.got, 'akun lain di HP yang sama tidak membawa PIN akun pertama');
  await p.evaluate(() => { localStorage.setItem('bisnisku-gacc', 'a@contoh.id') });
  r = await p.evaluate(() => ({ on: ownOn() }));
  ok(r.on, 'kembali ke akun pertama, PIN-nya masih ada');
  await p.close();
  /* 2. laba tersembunyi selama paket belum kebaca */
  p = await open(b, { 'bisnisku-gacc': 'a@contoh.id' });
  await p.waitForTimeout(2800);
  r = await p.evaluate(() => {
    PAY_ENFORCE = true; ENT_READY = false; window.plan = function () { return 'free' };
    ownPut({ h: 'p2$00$00', len: 4, hide: true });
    const a = { pend: ownPend(), hid: labaHid() };
    entReadySet();
    return Object.assign(a, { pend2: ownPend() });
  });
  ok(r.pend && r.hid, 'paket belum kebaca: laba disembunyikan');
  ok(!r.pend2, 'setelah paket kebaca: tidak lagi menahan (bukan paket Max, kunci PIN tidak berlaku)');
  await p.close();
  /* 3. layar Menyiapkan akun */
  for (const sc of ['light', 'dark']) {
    p = await open(b, { 'bisnisku-gacc': 'a@contoh.id', 'bisnisku-cover': String(Date.now()) }, sc);
    await p.waitForTimeout(400);
    r = await p.evaluate(() => ({ cv: document.documentElement.classList.contains('cv'), t: document.getElementById('dln').textContent, vis: getComputedStyle(document.getElementById('dlp')).opacity }));
    ok(r.cv && r.t === 'Menyiapkan akun' && r.vis === '1', 'layar Menyiapkan akun tampil sejak awal (' + sc + ')');
    await p.waitForTimeout(1800);
    r = await p.evaluate(() => ({ t: document.getElementById('dln').textContent, okc: document.getElementById('dlp').classList.contains('ok'), em: document.getElementById('dlf').textContent }));
    ok(r.t === 'Berhasil masuk' && r.okc && r.em === 'a@contoh.id', 'berganti ke Berhasil masuk + email (' + sc + ')');
    await p.waitForTimeout(2600);
    r = await p.evaluate(() => ({ cv: document.documentElement.classList.contains('cv'), pre: document.documentElement.classList.contains('pre'), flag: localStorage.getItem('bisnisku-cover'), dlp: document.getElementById('dlp').classList.contains('on') }));
    ok(!r.cv && !r.pre && r.flag === null && !r.dlp, 'layar tertutup rapi, dashboard terbuka (' + sc + ')');
    await p.close();
  }
  p = await open(b, { 'bisnisku-gacc': 'a@contoh.id', 'bisnisku-cover': String(Date.now() - 5 * 60 * 1000) });
  await p.waitForTimeout(500);
  r = await p.evaluate(() => document.documentElement.classList.contains('cv'));
  ok(!r, 'tanda lama (lebih dari 2 menit) diabaikan, tidak membuat layar macet');
  await p.close();
  /* 4. layar masuk pertama tanpa jeda kosong */
  p = await open(b, null);
  await p.addInitScript(() => { }); await p.evaluate(() => { });
  await p.close();
  p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(() => { localStorage.clear(); localStorage.setItem('bisnisku-r1', '1'); window.BisnisAndroid = { gdLogin() { }, gdToken() { return '' }, gdAccount() { return '' }, itgToken() { return '' }, isAndroid() { return true } } });
  await p.goto(APP); await p.waitForTimeout(900);
  r = await p.evaluate(() => { const g = document.getElementById('glog'); return g && { op: getComputedStyle(g.firstElementChild).opacity, bg: getComputedStyle(g).opacity } });
  ok(r && r.bg === '1' && +r.op > 0.9, 'layar masuk sudah terlihat dalam 1 detik (tidak kosong 2 detik)');
  await p.close();
  await b.close();
  const real = errors.filter(e => !/ResizeObserver|Failed to load resource|net::/i.test(e));
  if (real.length) throw new Error('GAGAL: galat halaman:\n' + real.join('\n'));
  console.log('SEMUA OK (versi176)');
})().catch(e => { console.error(e.message || e); process.exit(1) });
