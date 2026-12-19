// Tes langganan (Tahap 4a+4b) dengan Google Play Billing tiruan + server Bisnisku tiruan
// (tanda tangan ECDSA P-256 asli), kunci paket dinyalakan (mode rilis).
const { chromium } = require('playwright');
const path = require('path');
const crypto = require('crypto');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const ENT_URL = 'https://bisnisku-billing.bisnisku-support.workers.dev/v1/verify';
const errors = [];
let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }

// kunci tes (di produksi kunci privat hanya ada di server)
const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = publicKey.export({ format: 'jwk' });
const PUB = '04' + Buffer.from(jwk.x, 'base64url').toString('hex') + Buffer.from(jwk.y, 'base64url').toString('hex');
const sign = msg => crypto.sign('sha256', Buffer.from(msg), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('hex');
// status di "Google" menurut server: token -> {mode, p, e, r}
const SRV = { tok: {}, down: false, calls: [], forge: false };

const fakeNative = () => {
  const b64e = s => btoa(unescape(encodeURIComponent(s))), b64d = s => decodeURIComponent(escape(atob(s)));
  window.__play = { list: [], err: 0, buys: [], acct: '' };
  window.BisnisAndroid = {
    enc: s => 'K' + b64e(s), dec: s => { try { return b64d(s.slice(1)) } catch (e) { return '' } }, installTime: () => Date.now(), setBars: () => { }, bioAvailable: () => false,
    billRefresh: () => setTimeout(() => { const P = window.__play; if (P.err) window.onBillErr(P.err); else window.onBillPurchases(JSON.stringify(P.list)) }, 5),
    billPrices: () => setTimeout(() => window.onBillPrices(JSON.stringify({ pro_bulanan: 'Rp15.000', pro_tahunan: 'Rp150.000', max_bulanan: 'Rp30.000', max_tahunan: 'Rp300.000' })), 5),
    billAcct: a => { window.__play.acct = a },
    billBuy: (a, b) => window.__play.buys.push([a, b]), billBuy2: (a, b, t, m) => window.__play.buys.push([a, b, t, m]),
  };
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept()); await require('./_dlg.cjs').autoYes(p);
  await p.route(ENT_URL, async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' } });
    const q = JSON.parse(route.request().postData() || '{}'); SRV.calls.push(q);
    const H = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
    if (SRV.down) return route.abort('failed');
    const t = SRV.tok[q.token], prod = q.product === 'bisnisku_max' ? 'max' : 'pro';
    let body;
    if (!t) body = { ok: false, code: 'token_tidak_dikenal' };
    else if (t.mode === 'beda' || (t.acct && t.acct !== q.acct)) body = { ok: false, code: 'akun_beda' };
    else if (t.mode === 'mati') body = { ok: false, code: 'tidak_aktif' };
    else if (t.mode === 'google') return route.fulfill({ status: 502, headers: H, body: JSON.stringify({ ok: false, code: 'google_error' }) });
    else {
      const ent = JSON.stringify({ v: 1, a: q.acct, p: prod, e: Date.now() + (t.e || 20 * 864e5), t: Date.now(), s: 'ACTIVE', r: t.r !== false, b: 'bulanan', tp: true, h: 'x' });
      body = { ok: true, ent, sig: SRV.forge ? sign(ent.replace('"pro"', '"max"')) : sign(ent) };
    }
    return route.fulfill({ status: 200, headers: H, body: JSON.stringify(body) });
  });
  await p.addInitScript(fakeNative);
  await p.goto(APP); await p.waitForTimeout(2800);
  await p.evaluate(pub => { PAY_ENFORCE = true; TEST_UNTIL = ''; ENT_PUB = ['0441d861bb5f6f11ff8e62bbefc141f6e07017d5ea11c0dbd6c90368c43571288a370dbf5155acb22335ec7cf8f5d45c5ba1043f184ea1ae15ab76c0f62bc6b5c6', pub]; lsWrite('bisnisku-gacc', 'budi@gmail.com') }, PUB); // kunci lain dulu, lalu kunci yang benar: tetap lolos (ganti kunci tanpa memutus aplikasi)
  const acct = await p.evaluate(() => acctId());
  ok(acct === crypto.createHash('sha256').update('bisnisku:budi@gmail.com').digest('hex'), 'penanda akun = hash email (email asli tidak dikirim)');
  const refresh = async (list, loud) => { await p.evaluate(([l, ld]) => { __play.list = l; __play.err = 0; billRefresh(!!ld) }, [list, loud]); await p.waitForTimeout(350) };
  const st = () => p.evaluate(() => ({ plan: plan(), pro: isPro(), max: isMax(), raw: localStorage.getItem('bisnisku-ent'), info: (planUI(), (document.getElementById('spplan2') || {}).textContent), ban: (renGate(), (document.getElementById('pbn') || {}).innerText || ''), toast: (document.getElementById('toast') || {}).textContent || '' }));
  const PRO = { product: 'bisnisku_pro', state: 1, token: 'T-PRO', auto: true }, MAX = { product: 'bisnisku_max', state: 1, token: 'T-MAX', auto: true };
  SRV.tok = { 'T-PRO': { mode: 'ok' }, 'T-MAX': { mode: 'ok' } };

  step = 'gratis 7 hari tanpa Play';
  await refresh([]);
  let s = await st();
  ok(s.plan === 'trial' && s.pro && /sisa 7 hari/.test(s.info), 'user baru: langsung gratis 7 hari tanpa isi metode bayar');
  await p.evaluate(() => { const t = Date.now() - 3 * 864e5; db.trialA = t; save(); localStorage.removeItem('bisnisku-trialA') });
  s = await st();
  ok(s.plan === 'trial' && /sisa 4 hari/.test(s.info), 'masa coba ikut data (pulih dari Drive tetap lanjut, tidak mulai ulang)');
  await p.evaluate(() => { const t = Date.now() - 8 * 864e5; localStorage.setItem('bisnisku-trialA', String(t)); db.trialA = Date.now(); save() });
  step = 'tanpa langganan';
  s = await st();
  ok(s.plan === 'free' && !s.pro, 'tanpa langganan: mode baca saja');

  step = 'pro aktif';
  await refresh([PRO]);
  s = await st();
  ok(s.plan === 'pro' && s.pro && !s.max, 'Pro aktif (dicek server, tanda tangan cocok): bisa mencatat, fitur Max terkunci');
  ok(s.raw.startsWith('enc1:'), 'status langganan disimpan terenkripsi');
  ok(SRV.calls.at(-1).acct === acct && SRV.calls.at(-1).token === 'T-PRO', 'server menerima token + penanda akun');

  step = 'paket sama';
  let pw = await p.evaluate(() => { PW_CYC = 'm'; pwOpen('', 'pro'); const b = document.getElementById('pwbuy'); __play.buys = []; b.click(); const r = { dis: b.disabled, txt: b.textContent, mg: !!document.getElementById('pwmg'), n: __play.buys.length }; PW_CYC = 'y'; pwRender(); r.y = document.getElementById('pwbuy').textContent; r.ydis = document.getElementById('pwbuy').disabled; pwClose(); PW_CYC = 'm'; return r });
  ok(pw.dis && /sudah berlangganan Pro bulanan/.test(pw.txt) && /otomatis diperpanjang Rp15\.000\/bulan\. Tidak perlu beli lagi/.test(pw.txt) && pw.mg && pw.n === 0, 'paket yang sedang aktif tidak bisa dibeli lagi (kode 5 Google) + tombol Kelola di Play Store');
  ok(!pw.ydis && /Ganti ke Pro tahunan/.test(pw.y), 'ganti bulanan ke tahunan tetap bisa, label "Ganti ke"');

  step = 'pemalsuan lokal';
  await p.evaluate(() => { const e = JSON.parse(lsRead('bisnisku-ent')); e.p = 'max'; lsWrite('bisnisku-ent', JSON.stringify(e)) });
  ok((await st()).plan === 'free', 'status diubah manual jadi Max: ditolak (tidak cocok dengan tanda tangan)');
  await refresh([PRO]);
  await p.evaluate(() => { const e = JSON.parse(lsRead('bisnisku-ent')); e.ent = e.ent.replace('"pro"', '"max"'); e.p = 'max'; lsWrite('bisnisku-ent', JSON.stringify(e)) });
  await p.evaluate(() => plan()); await p.waitForTimeout(150);
  ok((await st()).plan === 'free', 'isi tertanda tangan diubah: tanda tangan gagal, status dihapus');
  SRV.forge = true; await refresh([PRO]); SRV.forge = false;
  ok((await st()).plan === 'free', 'jawaban server palsu (tanda tangan salah): tidak dipercaya');
  await p.evaluate(() => lsWrite('bisnisku-ent', JSON.stringify({ p: 'max', t: Date.now(), tok: 'X', auto: true })));
  ok((await st()).plan === 'free', 'status lama tanpa tanda tangan: tidak dipercaya di mode rilis');

  step = 'kedaluwarsa cache';
  await refresh([PRO]);
  ok((await st()).plan === 'pro', 'cek ulang: Pro aktif lagi');
  await p.evaluate(() => { const e = JSON.parse(lsRead('bisnisku-ent')); e.t = Date.now() - 8 * 864e5; lsWrite('bisnisku-ent', JSON.stringify(e)); plan() });
  await p.waitForTimeout(200); // tanda tangan dicek dulu (tidak dipercaya sebelum terverifikasi)
  s = await st();
  ok(s.plan === 'free' && !s.pro, '8 hari tanpa cek: status Pro tidak dipercaya lagi');
  ok(/perlu dicek/i.test(s.ban) && /sambungkan internet/i.test(s.info), 'muncul ajakan cek langganan');
  await p.evaluate(() => { __play.err = 2 }); await p.evaluate(() => billRefresh(true)); await p.waitForTimeout(150);
  ok((await st()).plan === 'free', 'cek gagal (Google Play offline): tetap tidak dipercaya');

  step = 'lewat masa aktif';
  SRV.tok['T-PRO'] = { mode: 'ok', e: -2 * 864e5 }; await refresh([PRO]);
  ok((await st()).plan === 'free', 'masa aktif dari Google sudah lewat (HP offline lama): tidak dipercaya');
  SRV.tok['T-PRO'] = { mode: 'ok' };

  step = 'mundur jam';
  await refresh([PRO]);
  await p.evaluate(() => { localStorage.setItem('bisnisku-tmax2', String(Date.now() + 10 * 864e5)) });
  ok((await st()).plan === 'free', 'jam HP dimundurkan: tetap dihitung kedaluwarsa');
  await p.evaluate(() => localStorage.removeItem('bisnisku-tmax2'));
  await refresh([PRO]);
  ok((await st()).plan === 'pro', 'cek berhasil lagi: Pro aktif kembali');

  step = 'server tidak terjangkau';
  SRV.down = true; await refresh([PRO]);
  ok((await st()).plan === 'pro', 'server mati sebentar: status sah yang tersimpan tetap dipakai (maks 7 hari)');
  SRV.tok['T-PRO'] = { mode: 'google' }; SRV.down = false; await refresh([PRO]);
  ok((await st()).plan === 'pro', 'Google error sementara: status tersimpan tetap dipakai');
  await p.evaluate(() => lss('bisnisku-ent', null)); SRV.down = true; await refresh([PRO], true);
  s = await st();
  ok(s.plan === 'free' && /perlu dicek/i.test(s.ban), 'beli baru saat server tidak terjangkau: belum aktif, ada tombol Periksa');
  SRV.down = false; SRV.tok['T-PRO'] = { mode: 'ok' }; await p.evaluate(() => document.querySelector('[data-bill="cek"]').click()); await p.waitForTimeout(350);
  s = await st();
  ok(s.plan === 'pro' && !/perlu dicek/i.test(s.ban), 'ketuk Periksa setelah online: Pro aktif');

  step = 'akun lain';
  SRV.tok['T-PRO'] = { mode: 'ok', acct: 'a'.repeat(64) }; await refresh([PRO], true);
  s = await st();
  ok(s.plan === 'free' && /akun Bisnisku lain/.test(s.toast), 'langganan milik akun Bisnisku lain: ditolak + penjelasan');
  SRV.tok['T-PRO'] = { mode: 'ok' }; await refresh([PRO]);
  await p.evaluate(() => lsWrite('bisnisku-gacc', 'siti@gmail.com'));
  ok((await st()).plan === 'free', 'ganti akun di aplikasi: status akun lama tidak berlaku');
  await p.evaluate(() => lsWrite('bisnisku-gacc', 'budi@gmail.com'));
  ok((await st()).plan === 'pro', 'kembali ke akun pemilik: Pro berlaku lagi');

  step = 'berhenti/refund';
  SRV.tok['T-PRO'] = { mode: 'mati' }; await refresh([PRO]);
  ok((await st()).plan === 'free', 'dibatalkan/refund (Google: tidak aktif) walau masih tercatat di HP: kembali mode baca');
  SRV.tok['T-PRO'] = { mode: 'ok' };
  await refresh([]);
  ok((await st()).plan === 'free', 'tidak ada langganan di Google Play: kembali mode baca');
  ok(await p.evaluate(() => !!localStorage.getItem('laporan-lapak-v2')), 'data tidak dihapus saat langganan berakhir');
  ok(await p.evaluate(() => typeof sha256hex === 'function' && sha256hex('a') instanceof Promise), 'fungsi checksum backup Drive tidak tertimpa');

  step = 'menunggu bayar';
  await refresh([{ product: 'bisnisku_max', state: 0, token: 'T-P', auto: true }], true);
  s = await st();
  ok(s.plan === 'free' && /diproses/.test(s.ban) && /Menunggu pembayaran/.test(s.info), 'bayar di minimarket (pending): belum aktif, ada info menunggu');
  await refresh([MAX]);
  s = await st();
  ok(s.plan === 'max' && s.max && !/diproses/.test(s.ban), 'pembayaran diterima: Max aktif');
  await refresh([PRO, MAX]);
  ok((await st()).plan === 'max', 'punya Pro & Max: yang dipakai Max');
  SRV.tok['T-MAX'] = { mode: 'mati' }; await refresh([PRO, MAX]);
  ok((await st()).plan === 'pro', 'Max tidak aktif di Google tapi Pro aktif: turun ke Pro');
  SRV.tok['T-MAX'] = { mode: 'ok' };

  step = 'perpanjangan mati';
  SRV.tok['T-MAX'] = { mode: 'ok', r: false }; await refresh([MAX]);
  ok(/perpanjangan otomatis mati/.test((await st()).info), 'langganan dibatalkan tapi masih aktif: ditandai perpanjangan mati');
  SRV.tok['T-MAX'] = { mode: 'ok' };

  step = 'ganti paket';
  await p.evaluate(() => { const _bb = billBuy; billBuy = function () { const b = document.getElementById('pwbuy'); if (b) delete b.dataset.ld; return _bb.apply(this, arguments) } }); /* penjaga ketuk ganda (tombol 'Membuka Google Play') tidak ikut diuji di sini */
  await refresh([PRO]);
  await p.evaluate(() => { __play.buys = []; __play.acct = ''; billBuy('max', 'bulanan'); billBuy('pro', 'tahunan') });
  let buys = await p.evaluate(() => __play.buys);
  ok(buys[0].join() === 'bisnisku_max,bulanan,T-PRO,up', 'naik Pro ke Max: memakai token lama (tidak jadi 2 langganan)');
  ok(buys[1].join() === 'bisnisku_pro,tahunan,T-PRO,same', 'ganti bulanan ke tahunan: memakai token lama');
  ok((await p.evaluate(() => __play.acct)) === acct, 'pembelian diikat ke akun (obfuscatedAccountId)');
  await refresh([MAX]);
  await p.evaluate(() => { __play.buys = []; billBuy('pro', 'bulanan') }); await p.waitForTimeout(400);
  buys = await p.evaluate(() => __play.buys);
  ok(buys[0].join() === 'bisnisku_pro,bulanan,T-MAX,down', 'turun Max ke Pro: berlaku di akhir periode (DEFERRED)');
  await refresh([]);
  await p.evaluate(() => { __play.buys = []; billBuy('pro', 'bulanan') });
  buys = await p.evaluate(() => __play.buys);
  ok(buys[0].join() === 'bisnisku_pro,bulanan,,', 'pembelian baru tanpa token lama');
  await p.evaluate(() => { __play.buys = []; lss('bisnisku-gacc', null); billBuy('pro', 'bulanan') });
  ok((await p.evaluate(() => __play.buys.length)) === 0, 'belum masuk akun Google: pembelian tidak dibuka');
  await p.evaluate(() => lsWrite('bisnisku-gacc', 'budi@gmail.com'));

  step = 'sudah berlangganan (kode 7)';
  await refresh([]);
  ok((await st()).plan === 'free', 'awal: belum ada langganan tercatat di HP');
  await p.evaluate(PRO => { __play.list = [PRO]; __play.err = 0; onBillErr(7) }, PRO); await p.waitForTimeout(400);
  ok((await st()).plan === 'pro', 'Google Play bilang sudah berlangganan: aplikasi langsung memeriksa ulang dan Pro aktif');

  step = 'kunci server tidak dikenal';
  await refresh([]);
  SRV.forge = true; await refresh([PRO], true);
  s = await st();
  ok(s.plan === 'free' && /belum bisa memastikannya/.test(s.toast), 'tanda tangan server tidak cocok: tetap terkunci, pesan minta perbarui aplikasi (bukan "tidak ada langganan")');
  SRV.forge = false; await refresh([PRO]);
  ok((await st()).plan === 'pro', 'tanda tangan cocok lagi: Pro aktif');

  step = 'mode tester';
  await p.evaluate(() => { PAY_ENFORCE = false });
  ok(await p.evaluate(() => isPro() && isMax()), 'mode tester/pengembang: semua fitur terbuka');

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES LANGGANAN LULUS');
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
