// Tes langganan (Tahap 4a) dengan Google Play Billing tiruan, kunci paket dinyalakan (mode rilis).
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const errors = [];
let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
const fakeNative = () => {
  const b64e = s => btoa(unescape(encodeURIComponent(s))), b64d = s => decodeURIComponent(escape(atob(s)));
  window.__play = { list: [], err: 0, buys: [] };
  window.BisnisAndroid = {
    enc: s => 'K' + b64e(s), dec: s => { try { return b64d(s.slice(1)) } catch (e) { return '' } }, installTime: () => Date.now(), setBars: () => { }, bioAvailable: () => false,
    billRefresh: () => setTimeout(() => { const P = window.__play; if (P.err) window.onBillErr(P.err); else window.onBillPurchases(JSON.stringify(P.list)) }, 5),
    billPrices: () => setTimeout(() => window.onBillPrices(JSON.stringify({ pro_bulanan: 'Rp15.000', pro_tahunan: 'Rp150.000', max_bulanan: 'Rp30.000', max_tahunan: 'Rp300.000' })), 5),
    billBuy: (a, b) => window.__play.buys.push([a, b]), billBuy2: (a, b, t, m) => window.__play.buys.push([a, b, t, m]),
  };
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept());
  await p.addInitScript(fakeNative);
  await p.goto(APP); await p.waitForTimeout(2800);
  await p.evaluate(() => { PAY_ENFORCE = true; TEST_UNTIL = ''; });
  const refresh = async (list, loud) => { await p.evaluate(([l, ld]) => { __play.list = l; __play.err = 0; billRefresh(!!ld) }, [list, loud]); await p.waitForTimeout(80) };
  const st = () => p.evaluate(() => ({ plan: plan(), pro: isPro(), max: isMax(), raw: localStorage.getItem('bisnisku-ent'), info: (planUI(), (document.getElementById('spplan2') || {}).textContent), ban: (renGate(), (document.getElementById('pbn') || {}).innerText || '') }));

  step = 'tanpa langganan';
  await refresh([]);
  let s = await st();
  ok(s.plan === 'free' && !s.pro, 'tanpa langganan: mode baca saja');

  step = 'pro aktif';
  await refresh([{ product: 'bisnisku_pro', state: 1, token: 'T-PRO', auto: true }]);
  s = await st();
  ok(s.plan === 'pro' && s.pro && !s.max, 'Pro aktif: bisa mencatat, fitur Max tetap terkunci');
  ok(s.raw.startsWith('enc1:'), 'status langganan disimpan terenkripsi');

  step = 'kedaluwarsa cache';
  await p.evaluate(() => { const e = entRaw(); e.t = Date.now() - 8 * 864e5; lsWrite('bisnisku-ent', JSON.stringify(e)) });
  s = await st();
  ok(s.plan === 'free' && !s.pro, '8 hari tanpa cek ke Google: status Pro tidak dipercaya lagi');
  ok(/perlu dicek/i.test(s.ban) && /sambungkan internet/i.test(s.info), 'muncul ajakan cek langganan');
  await p.evaluate(() => { __play.err = 2 }); await p.evaluate(() => billRefresh(true)); await p.waitForTimeout(80);
  ok((await st()).plan === 'free', 'cek gagal (offline): tetap tidak dipercaya');

  step = 'mundur jam';
  await refresh([{ product: 'bisnisku_pro', state: 1, token: 'T-PRO', auto: true }]);
  await p.evaluate(() => { localStorage.setItem('bisnisku-tmax2', String(Date.now() + 10 * 864e5)) });
  ok((await st()).plan === 'free', 'jam HP dimundurkan: tetap dihitung kedaluwarsa');
  await p.evaluate(() => localStorage.removeItem('bisnisku-tmax2'));
  await refresh([{ product: 'bisnisku_pro', state: 1, token: 'T-PRO', auto: true }]);
  ok((await st()).plan === 'pro', 'cek berhasil lagi: Pro aktif kembali');

  step = 'berhenti/refund';
  await refresh([]);
  ok((await st()).plan === 'free', 'langganan berakhir/refund (tidak ada di Google Play): kembali mode baca');
  ok(await p.evaluate(() => Object.keys(db.days).length >= 0 && !!localStorage.getItem('laporan-lapak-v2')), 'data tidak dihapus saat langganan berakhir');

  step = 'menunggu bayar';
  await refresh([{ product: 'bisnisku_max', state: 0, token: 'T-P', auto: true }], true);
  s = await st();
  ok(s.plan === 'free' && /diproses/.test(s.ban) && /Menunggu pembayaran/.test(s.info), 'bayar di minimarket (pending): belum aktif, ada info menunggu');
  await refresh([{ product: 'bisnisku_max', state: 1, token: 'T-MAX', auto: true }]);
  s = await st();
  ok(s.plan === 'max' && s.max && !/diproses/.test(s.ban), 'pembayaran diterima: Max aktif');

  step = 'perpanjangan mati';
  await refresh([{ product: 'bisnisku_max', state: 1, token: 'T-MAX', auto: false }]);
  ok(/perpanjangan otomatis mati/.test((await st()).info), 'langganan dibatalkan tapi masih aktif: ditandai perpanjangan mati');

  step = 'ganti paket';
  await refresh([{ product: 'bisnisku_pro', state: 1, token: 'T-PRO', auto: true }]);
  await p.evaluate(() => { __play.buys = []; billBuy('max', 'bulanan'); billBuy('pro', 'tahunan') });
  let buys = await p.evaluate(() => __play.buys);
  ok(buys[0].join() === 'bisnisku_max,bulanan,T-PRO,up', 'naik Pro ke Max: memakai token lama (tidak jadi 2 langganan)');
  ok(buys[1].join() === 'bisnisku_pro,tahunan,T-PRO,same', 'ganti bulanan ke tahunan: memakai token lama');
  await refresh([{ product: 'bisnisku_max', state: 1, token: 'T-MAX', auto: true }]);
  await p.evaluate(() => { __play.buys = []; billBuy('pro', 'bulanan') });
  buys = await p.evaluate(() => __play.buys);
  ok(buys[0].join() === 'bisnisku_pro,bulanan,T-MAX,down', 'turun Max ke Pro: berlaku di akhir periode (DEFERRED)');
  await refresh([]);
  await p.evaluate(() => { __play.buys = []; billBuy('pro', 'bulanan') });
  buys = await p.evaluate(() => __play.buys);
  ok(buys[0].join() === 'bisnisku_pro,bulanan,,', 'pembelian baru tanpa token lama');

  step = 'mode tester';
  await p.evaluate(() => { PAY_ENFORCE = false });
  ok(await p.evaluate(() => isPro() && isMax()), 'mode tester/pengembang: semua fitur terbuka');

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES LANGGANAN LULUS');
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
