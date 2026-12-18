// Tes 18 Des: gembok PIN pemilik tetap nyala walau jam HP dimajukan melewati masa aktif Max (gagal tertutup).
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.join(path.resolve(__dirname, '..'), 'index.html');
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
async function ev(p, f, a) { for (let i = 0; i < 40; i++) { try { return await p.evaluate(f, a) } catch (e) { await p.waitForTimeout(250) } } throw new Error('halaman tidak siap') }
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(APP, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3500);
    const r = await ev(p, () => {
      const out = {}; const g0 = ownGet, e0 = entRaw, n0 = nowSafe, u0 = upNow, pn = pNoMax, bA = window.BisnisAndroid;
      const T = Date.now();
      ownGet = () => ({ h: 'x', off: false });
      pNoMax = () => true;                                       // jam maju: paket dianggap turun
      entRaw = () => ({ p: 'max', t: T, e: T + 864e5, m: 1, bn: 1 });
      nowSafe = () => T + 60 * 864e5; upNow = () => null;       // jam dimajukan 60 hari, penghitung internal tak ada
      out.maju = ownOn();
      entRaw = () => ({ p: 'free', t: T, e: 0 });                 // server memang bilang tidak ada Max
      out.free = ownOn();
      entRaw = () => null; out.kosong = ownOn();
      ownGet = g0; entRaw = e0; nowSafe = n0; upNow = u0; pNoMax = pn; window.BisnisAndroid = bA;
      return out;
    });
    ok(r.maju === true, scheme + ': jam maju 60 hari melewati masa aktif Max: PIN pemilik tetap diminta');
    ok(r.free === false, scheme + ': server bilang paket bukan Max: gembok lepas');
    ok(r.kosong === false, scheme + ': tanpa status paket sama sekali: gembok lepas (perilaku lama)');
    await p.close();
  }
  await b.close();
  if (errors.length) throw new Error('error halaman: ' + errors.join('; '));
  console.log('SEMUA OK');
})().catch(e => { console.error(e.message); process.exit(1) });
