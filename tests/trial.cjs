// Tes masa coba 7 hari per akun Google: server mengingat tanggal mulai, pasang ulang tidak memberi masa coba baru.
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const URLT = 'https://bisnisku-billing.bisnisku-support.workers.dev/v1/trial';
const errors = []; let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
const SRV = { t: 0, down: false, calls: [] };
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' };
const fakeNative = () => {
  const b64e = s => btoa(unescape(encodeURIComponent(s))), b64d = s => decodeURIComponent(escape(atob(s)));
  window.BisnisAndroid = {
    enc: s => 'K' + b64e(s), dec: s => { try { return b64d(s.slice(1)) } catch (e) { return '' } }, installTime: () => Date.now(), setBars: () => { }, bioAvailable: () => false,
    gdToken: () => setTimeout(() => window.onGd('ya29.tok-tes-akun-budi-1234567890'), 5), gdAccount: () => 'budi@gmail.com', deviceCode: () => window.__dev || '', gdSetAccount: () => { },
    billRefresh: () => setTimeout(() => window.onBillPurchases('[]'), 5), billPrices: () => { }, billAcct: () => { },
  };
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept());
  await p.route(URLT, async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: H });
    SRV.calls.push(JSON.parse(route.request().postData() || '{}'));
    if (SRV.down) return route.abort('failed');
    return route.fulfill({ status: 200, headers: H, body: JSON.stringify({ ok: true, t: SRV.t }) });
  });
  await p.addInitScript(fakeNative);
  await p.goto(APP); await p.waitForTimeout(2800);
  await p.evaluate(() => { PAY_ENFORCE = true; TEST_UNTIL = '' });
  const left = () => p.evaluate(() => trialLeft());
  const sync = async () => { await p.evaluate(() => trialSync()); await p.waitForTimeout(500) };
  const D = 864e5;

  step = 'tanpa akun';
  await p.evaluate(() => { localStorage.removeItem('bisnisku-gacc'); localStorage.removeItem('bisnisku-trialS') });
  await sync();
  ok(SRV.calls.length === 0, 'belum masuk akun Google: tidak menghubungi server');
  ok(await left() === 7, 'tanpa akun: masa coba 7 hari seperti biasa');

  step = 'pasang ulang, akun lama';
  await p.evaluate(() => lsWrite('bisnisku-gacc', 'budi@gmail.com'));
  SRV.t = Date.now() - 6 * D;
  await sync();
  ok(SRV.calls.length === 1 && /^ya29\./.test(SRV.calls[0].token) && Math.abs(SRV.calls[0].l - Date.now()) < 20000, 'mengirim token Google dan tanggal mulai di HP ini');
  ok(!JSON.stringify(SRV.calls[0]).includes('budi@gmail.com'), 'email tidak ikut terkirim');
  ok(await left() === 1, 'akun yang sudah pakai 6 hari: sisa 1 hari (pasang ulang tidak mulai lagi)');
  ok(await p.evaluate(() => Math.abs(+localStorage.getItem('bisnisku-trialA') - (Date.now() - 6 * 864e5)) < 20000 && Math.abs(+db.trialA - (Date.now() - 6 * 864e5)) < 20000), 'tanggal mulai dari server tersimpan di HP dan data aplikasi');
  ok(await p.evaluate(() => plan()) === 'trial', 'masih masa coba');

  step = 'sudah sinkron';
  await sync();
  ok(SRV.calls.length === 1, 'sudah sinkron untuk akun ini: tidak bertanya lagi');

  step = 'masa coba akun sudah habis';
  await p.evaluate(() => localStorage.removeItem('bisnisku-trialS'));
  SRV.t = Date.now() - 9 * D;
  await sync();
  ok(await left() === 0 && await p.evaluate(() => plan()) === 'free' && !(await p.evaluate(() => isPro())), 'akun yang masa cobanya sudah habis: fitur Pro terkunci');

  step = 'server tanggal lebih baru';
  await p.evaluate(() => { const t = Date.now() - 5 * 864e5; localStorage.setItem('bisnisku-trialA', String(t)); db.trialA = t; save(); localStorage.removeItem('bisnisku-trialS') });
  SRV.t = Date.now() - 1 * D;
  await sync();
  ok(await left() === 2, 'tanggal server lebih baru dari HP: yang lebih awal tetap dipakai (tidak memperpanjang)');

  step = 'server mati';
  await p.evaluate(() => { localStorage.removeItem('bisnisku-trialS') });
  SRV.down = true; const n0 = SRV.calls.length;
  await sync();
  ok(SRV.calls.length === n0 + 1 && await left() === 2, 'server tidak terjangkau: aplikasi jalan biasa, masa coba tidak berubah');
  ok(await p.evaluate(() => localStorage.getItem('bisnisku-trialS')) === null, 'gagal sinkron: dicoba lagi lain waktu');
  SRV.down = false;

  step = 'paywall';
  await p.evaluate(() => { const t = Date.now() - 2 * 864e5; localStorage.setItem('bisnisku-trialA', String(t)); db.trialA = t; save(); pwOpen('', 'pro') });
  await p.waitForTimeout(300);
  const txt = await p.evaluate(() => document.getElementById('pwv').innerText);
  ok(/Coba gratis · sisa 5 hari/.test(txt) && /tanpa kartu dan tanpa tagihan/.test(txt) && /Langganan Pro/.test(txt), 'layar paket: chip sisa hari, catatan trial aplikasi, tombol Langganan');
  await p.evaluate(() => { const t = Date.now() - 9 * 864e5; localStorage.setItem('bisnisku-trialA', String(t)); db.trialA = t; save(); pwOpen('', 'pro') });
  await p.waitForTimeout(300);
  const txt2 = await p.evaluate(() => document.getElementById('pwv').innerText);
  ok(!/Coba gratis/.test(txt2) && /sudah selesai/.test(txt2), 'trial habis: chip hilang, catatan "sudah selesai"');

  step = 'mode tamu';
  const DEV = 'ab'.repeat(32);
  await p.evaluate(() => { localStorage.removeItem('bisnisku-gacc'); localStorage.removeItem('bisnisku-trialS'); const t = Date.now(); localStorage.setItem('bisnisku-trialA', String(t)); db.trialA = t; save(); window.__dev = '' });
  let n1 = SRV.calls.length; await sync();
  ok(SRV.calls.length === n1, 'tamu tanpa kode perangkat dan tanpa akun: tidak menghubungi server');
  await p.evaluate(d => { window.__dev = d }, DEV);
  SRV.t = Date.now() - 6 * D; n1 = SRV.calls.length; await sync();
  const c = SRV.calls[SRV.calls.length - 1];
  ok(SRV.calls.length === n1 + 1 && c.d === DEV && !c.token, 'tamu: hanya kode perangkat yang dikirim, tanpa token dan tanpa email');
  ok(await left() === 1, 'tamu yang pasang ulang di perangkat yang sama: sisa 1 hari (tidak mulai dari nol)');
  await sync();
  ok(SRV.calls.length === n1 + 1, 'tamu sudah sinkron: tidak bertanya lagi');
  SRV.t = Date.now() - 9 * D; await p.evaluate(() => localStorage.removeItem('bisnisku-trialS')); await sync();
  ok(await left() === 0 && await p.evaluate(() => plan()) === 'free', 'perangkat yang masa cobanya habis: fitur Pro terkunci walau tamu');
  await p.evaluate(() => { lsWrite('bisnisku-gacc', 'budi@gmail.com'); localStorage.removeItem('bisnisku-trialS') });
  n1 = SRV.calls.length; await sync();
  const c2 = SRV.calls[SRV.calls.length - 1];
  ok(SRV.calls.length === n1 + 1 && c2.d === DEV && /^ya29\./.test(c2.token), 'tamu lalu login: kirim token dan kode perangkat sekaligus');
  await p.evaluate(() => { window.__dev = 'xyz' }); await p.evaluate(() => localStorage.removeItem('bisnisku-trialS')); n1 = SRV.calls.length; await sync();
  ok(!('d' in SRV.calls[SRV.calls.length - 1]), 'kode perangkat rusak tidak dikirim');

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES MASA COBA LULUS');
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
