// Tes: pemilik/tester gratis mengirim token Google ke server Telegram (supaya dikenali sebagai Max); orang lain tidak.
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const URLT = 'https://bisnisku-billing.bisnisku-support.workers.dev/v1/tg/';
const errors = []; let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
const CALLS = [];
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-itg', 'access-control-allow-methods': 'POST' };
const fakeNative = () => {
  const b64e = s => btoa(unescape(encodeURIComponent(s))), b64d = s => decodeURIComponent(escape(atob(s)));
  window.__gdn = 0;
  window.BisnisAndroid = {
    enc: s => 'K' + b64e(s), dec: s => { try { return b64d(s.slice(1)) } catch (e) { return '' } }, installTime: () => Date.now(), setBars: () => { }, bioAvailable: () => false,
    gdToken: () => { window.__gdn++; setTimeout(() => window.onGd('ya29.tok-tes-akun-budi-1234567890'), 30) }, gdAccount: () => 'budi@gmail.com', deviceCode: () => '', gdSetAccount: () => { },
    billRefresh: () => setTimeout(() => window.onBillPurchases('[]'), 5), billPrices: () => { }, billAcct: () => { },
  };
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept());
  await p.route(URLT + '**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: H });
    CALLS.push({ path: route.request().url().split('/').pop(), body: JSON.parse(route.request().postData() || '{}') });
    return route.fulfill({ status: 200, headers: H, body: JSON.stringify({ ok: true }) });
  });
  await p.route('**/v1/**', r => r.request().url().startsWith(URLT) ? r.fallback() : r.fulfill({ status: 200, headers: H, body: JSON.stringify({ ok: false }) }));
  await p.addInitScript(fakeNative);
  await p.goto(APP); await p.waitForTimeout(2800);

  step = 'bukan tester';
  await p.evaluate(() => { lsWrite('bisnisku-gacc', 'budi@gmail.com'); lss('bisnisku-tester', null) });
  await p.evaluate(() => tgCall('send', { date: '2027-01-01' })); 
  ok(CALLS.at(-1).path === 'send' && !('tok' in CALLS.at(-1).body), 'bukan tester: tidak ada token dikirim');
  ok(await p.evaluate(() => window.__gdn) <= 1, 'bukan tester: paling banyak 1x cek ke server (dibatasi), lalu tidak minta lagi');
  await p.evaluate(() => tgCall('send', { date: '2027-01-01' }));
  ok(await p.evaluate(() => window.__gdn) <= 1, 'bukan tester: panggilan berikutnya tidak minta token lagi (jeda 2 menit)');

  step = 'tester baru ditambahkan (cache lama bilang bukan tester)';
  await p.evaluate(() => { TSTAT = 0; window.__gdn = 0; lss('bisnisku-tester', JSON.stringify({ e: 'budi@gmail.com', u: null, t: Date.now() - 3600e3 })) });
  await p.unroute('**/v1/**');
  await p.route('**/v1/tester', async route => { if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: H }); return route.fulfill({ status: 200, headers: H, body: JSON.stringify({ ok: true, tester: true, until: '2027-12-14T23:59:59+07:00' }) }) });
  await p.evaluate(() => tgCall('send', { date: '2027-01-01' }));
  ok(CALLS.at(-1).body.tok === 'ya29.tok-tes-akun-budi-1234567890', 'cache lama "bukan tester" dicek ulang ke server dan token ikut terkirim');
  await p.evaluate(() => { lss('bisnisku-tester', null); TSTAT = 0 });

  step = 'tester';
  await p.evaluate(() => { lss('bisnisku-tester', JSON.stringify({ e: 'budi@gmail.com', u: '2027-12-14T23:59:59+07:00', t: Date.now() })) });
  await p.evaluate(() => tgCall('send', { date: '2027-01-01' }));
  ok(CALLS.at(-1).body.tok === 'ya29.tok-tes-akun-budi-1234567890', 'tester: token Google ikut dikirim ke jalur send');
  await p.evaluate(() => tgCall('state', {}));
  ok(CALLS.at(-1).path === 'state' && !('tok' in CALLS.at(-1).body), 'jalur state (sering dipanggil) tidak membawa token');

  step = 'serentak';
  await p.evaluate(() => { TGTK = null; window.__gdn = 0 });
  await p.evaluate(() => Promise.all([tgCall('simpan', { date: 'a' }), tgCall('link', {}), tgCall('note', {})]));
  const n = CALLS.slice(-3);
  ok(n.every(c => c.body.tok), 'tiga panggilan serentak semuanya membawa token');
  ok(await p.evaluate(() => window.__gdn) === 1, 'token Google hanya diminta sekali untuk tiga panggilan serentak');
  await p.evaluate(() => tgCall('send', {}));
  ok(await p.evaluate(() => window.__gdn) === 1, 'token dipakai ulang (tidak minta lagi dalam 40 menit)');

  step = 'token gagal';
  await p.evaluate(() => { TGTK = null; window.BisnisAndroid.gdToken = () => { window.__gdn++; setTimeout(() => window.GDCB && GDCB.rej && GDCB.rej(new Error('x')), 10) } });
  await p.evaluate(() => tgCall('send', {}));
  ok(!('tok' in CALLS.at(-1).body), 'token gagal diambil: laporan tetap dikirim tanpa token (tidak macet)');
  ok(errors.length === 0, 'tidak ada error halaman: ' + errors.join(' | '));
  await b.close();
  console.log('SEMUA TES TELEGRAM TESTER LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
