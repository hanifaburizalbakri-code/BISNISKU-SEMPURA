// Tes permintaan token Google serentak: beberapa bagian aplikasi meminta token bersamaan (simpan, masa coba, Telegram, tester).
// Dulu permintaan kedua menimpa yang pertama sehingga yang pertama menggantung selamanya. Sekarang semuanya dapat token.
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const errors = []; let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
const fakeNative = () => {
  window.__gdn = 0; window.__mode = 'ok';
  window.BisnisAndroid = {
    enc: s => 'K' + btoa(unescape(encodeURIComponent(s))), dec: s => { try { return decodeURIComponent(escape(atob(s.slice(1)))) } catch (e) { return '' } }, installTime: () => Date.now(), setBars: () => { }, bioAvailable: () => false,
    gdToken: () => { window.__gdn++; setTimeout(() => window.__mode === 'gagal' ? window.onGd(null, 'ditolak') : window.onGd('ya29.tok-' + window.__gdn), 40) }, gdAccount: () => 'budi@gmail.com', deviceCode: () => '', gdSetAccount: () => { },
    billRefresh: () => setTimeout(() => window.onBillPurchases('[]'), 5), billPrices: () => { }, billAcct: () => { },
  };
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept());
  await p.route('**/v1/**', r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify({ ok: false }) }));
  await p.addInitScript(fakeNative);
  await p.goto(APP); await p.waitForTimeout(3500);

  step = 'serentak';
  const r = await p.evaluate(async () => {
    const n0 = window.__gdn;
    const lim = (pr) => Promise.race([pr.then(v => 'ok:' + v, e => 'err:' + e.message), new Promise(res => setTimeout(() => res('MENGGANTUNG'), 3000))]);
    const out = await Promise.all([lim(gdTok()), lim(gdTok()), lim(gdTok())]);
    return { out, n: window.__gdn - n0 };
  });
  ok(r.out.every(x => x.startsWith('ok:ya29.')), 'tiga permintaan serentak: semuanya dapat token (tidak ada yang menggantung): ' + r.out.join(' | '));
  ok(r.n === 1, 'tiga permintaan serentak hanya memanggil Google satu kali (' + r.n + ')');

  step = 'berurutan';
  const r2 = await p.evaluate(async () => { const a = await gdTok(), b = await gdTok(); return [a, b] });
  ok(r2[0] !== r2[1], 'permintaan berurutan tetap meminta token baru tiap kali (token tidak basi)');

  step = 'gagal';
  await p.evaluate(() => { window.__mode = 'gagal' });
  const r3 = await p.evaluate(async () => {
    const lim = (pr) => Promise.race([pr.then(v => 'ok', e => 'err:' + e.message), new Promise(res => setTimeout(() => res('MENGGANTUNG'), 3000))]);
    return await Promise.all([lim(gdTok()), lim(gdTok())]);
  });
  ok(r3.every(x => x.startsWith('err:')), 'Google menolak: semua peminta mendapat galat, tidak ada yang menggantung: ' + r3.join(' | '));
  await p.evaluate(() => { window.__mode = 'ok' });
  const r4 = await p.evaluate(() => gdTok().then(v => 'ok:' + v, e => 'err'));
  ok(r4.startsWith('ok:'), 'setelah gagal, permintaan berikutnya normal lagi');

  ok(errors.length === 0, 'tidak ada error halaman: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES TOKEN GOOGLE LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
