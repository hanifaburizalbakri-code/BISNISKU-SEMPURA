// Tes 18 Des (hasil audit keamanan): PIN pemilik tahan jam HP dimajukan, file cadangan tanpa PIN pemilik,
require('./_tema_kunci.cjs');
// keluar akun menghentikan pengirim Telegram + hapus chat bantuan, ganti akun gagal kembali ke akun lama.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'file://' + path.join(ROOT, 'index.html');
// tes ini untuk Hitam Putih: buka salinan sementara dengan sakelar PRO_TUTUP ditutup
const APPK = path.join(path.dirname(new URL(APP).pathname), '_kunci162.html'); fs.writeFileSync(APPK, fs.readFileSync(new URL(APP).pathname, 'utf8').replace('window.PRO_TUTUP=false', 'window.PRO_TUTUP=true')); process.on('exit', () => { try { fs.unlinkSync(APPK) } catch (e) { } });
const SRC = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const BUILD = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'build.yml'), 'utf8');
const errors = []; let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
async function ev(p, f, a) { for (let i = 0; i < 40; i++) { try { return await p.evaluate(f, a) } catch (e) { await p.waitForTimeout(250) } } throw new Error('halaman tidak siap') }
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    p.on('pageerror', e => errors.push(step + ': ' + e.message));
    await p.goto('file://' + APPK, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3500);

    step = 'umur status paket ' + scheme;
    const r = await ev(p, () => {
      const out = {}; const e0 = entRaw, u0 = upNow, bA = window.BisnisAndroid; window.BisnisAndroid = Object.assign(window.BisnisAndroid || {}, { bootN: () => 7 });
      const T = Date.now();
      entRaw = () => ({ p: 'max', t: T - 864e5, m: 5000, bn: 7, e: 0 });
      lss('bisnisku-tmax2', String(T + 30 * 864e5));            // jam HP dimajukan 30 hari
      upNow = () => 5000 + 864e5;                                // tapi penghitung waktu internal HP baru lewat 1 hari
      out.maju = entStale();
      upNow = () => null;                                        // tanpa penghitung internal (perilaku lama)
      out.lama = entStale();
      upNow = () => 5000 + 9 * 864e5;                            // benar-benar sudah 9 hari tidak dicek
      out.lewat = entStale();
      upNow = () => 100;                                         // HP baru restart: tidak dipercaya, pakai jam biasa
      out.restart = entStale();
      upNow = () => 5000 + 864e5; window.BisnisAndroid.bootN = () => 8; out.reboot = entStale();
      window.BisnisAndroid.bootN = () => 7; upNow = () => null;
      entRaw = e0; upNow = u0; window.BisnisAndroid = bA; lss('bisnisku-tmax2', null);
      return out;
    });
    ok(r.maju === false, scheme + ': jam HP dimajukan 30 hari tapi baru 1 hari sejak cek terakhir: status paket tidak dianggap basi');
    ok(r.lama === true, scheme + ': tanpa penghitung waktu internal tetap pakai cara lama (aman)');
    ok(r.lewat === true, scheme + ': benar-benar sudah lebih dari 7 hari tidak dicek: tetap dianggap basi');
    ok(r.reboot === true, scheme + ': HP sempat restart (hitungan nyala beda): penghitung waktu internal tidak dipercaya, kembali ke jam biasa');
    ok(r.restart === true, scheme + ': setelah HP restart penghitung tidak dipakai, kembali ke jam biasa');

    step = 'entitlement asli ' + scheme;
    const z = await ev(p, () => {
      const out = {}, T = Date.now(), u0 = upNow, pe0 = PAY_ENFORCE, bA = window.BisnisAndroid, pl0 = plan;
      PAY_ENFORCE = true; plan = () => 'free';
      const rec = { p: 'max', t: T - 864e5, m: 5000, bn: 7, ent: JSON.stringify({ p: 'max', a: acctId(), e: T + 10 * 864e5, b: 'bulanan' }), sig: 'x' };
      lsWrite('bisnisku-ent', JSON.stringify(rec)); ENT_CHK = { raw: lsRead('bisnisku-ent'), ok: true };
      ownPut({ h: 'x', len: 4 });
      window.BisnisAndroid = Object.assign(window.BisnisAndroid || {}, { bootN: () => 7 });
      lss('bisnisku-tmax2', String(T + 60 * 864e5));
      upNow = () => 5000 + 864e5;
      out.basi = entStale(); out.pemilik = ownOn(); out.bnTetap = entRaw().bn === 7;
      upNow = () => null; out.pemilikTanpaUp = ownOn();
      upNow = u0; PAY_ENFORCE = pe0; plan = pl0; window.BisnisAndroid = bA; lss('bisnisku-ent', null); lss('bisnisku-tmax2', null); ownPut({ off: 1 }); ENT_CHK = { raw: null, ok: null };
      return out;
    });
    ok(z.bnTetap === true, scheme + ': penghitung restart tidak tertimpa data server');
    ok(z.basi === false && z.pemilik === true, scheme + ': jam dimajukan 60 hari (entitlement asli, langganan sah): status paket dan PIN pemilik tetap berlaku');
    ok(z.pemilikTanpaUp === true, scheme + ': tanpa penghitung internal, jam maju tidak lagi melepas gembok (gagal tertutup)');
    step = 'PIN pemilik ' + scheme;
    const o = await ev(p, () => {
      const out = {}; const e0 = entRaw, pl0 = plan, pe0 = PAY_ENFORCE;
      PAY_ENFORCE = true; plan = () => 'free';
      ownPut({ h: 'x', len: 4 });
      entRaw = () => ({ p: 'max', t: Date.now() - 20 * 864e5, e: 0 });   // paket Max yang sudah basi
      out.maxBasi = ownOn();
      entRaw = () => null; out.tanpaPaket = ownOn();
      entRaw = () => ({ p: 'pro', t: Date.now(), e: 0 }); out.pro = ownOn();
      entRaw = () => ({ p: 'max', t: Date.now(), e: Date.now() - 10 * 864e5 }); out.habis = ownOn();
      ownPut({ off: 1 }); entRaw = () => ({ p: 'max', t: Date.now(), e: 0 }); out.dimatikan = ownOn();
      entRaw = e0; plan = pl0; PAY_ENFORCE = pe0; ownPut({ off: 1 });
      return out;
    });
    ok(o.maxBasi === true, scheme + ': pemilik Max dengan status basi: PIN pemilik tetap diminta');
    ok(o.tanpaPaket === false && o.pro === false, scheme + ': tanpa Max sama sekali (Free atau Pro): PIN pemilik tetap tidak aktif seperti aturan paket');
    ok(o.habis === true, scheme + ': Max yang masa aktifnya lewat menurut jam HP: PIN pemilik tetap aktif sampai server memastikan');
    ok(o.dimatikan === false, scheme + ': PIN pemilik yang dimatikan pemilik tetap mati');

    step = 'kunci laba ' + scheme;
    const kl = await ev(p, () => {
      ownPut({ h: 'x', len: 4, hide: true }); lss('bisnisku-ownm', null);
      db.hm = 'inc'; renDash();
      const t = document.querySelector('.dtrio .dtc.dlk'), r = t && t.getBoundingClientRect();
      const out = { ada: !!t, tampak: !!(r && r.width > 40 && r.height > 20 && getComputedStyle(t).display !== 'none'), teks: t ? t.textContent : '' };
      ownPut({ off: 1 }); renDash();
      return out;
    });
    ok(kl.ada && kl.tampak, scheme + ': mode karyawan dengan laba disembunyikan: kartu kunci "Laba bersih & margin" tampil (tidak tersembunyi)');
    ok(/Khusus pemilik/.test(kl.teks), scheme + ': kartu kunci bertuliskan "Khusus pemilik"');
    step = 'file cadangan ' + scheme;
    const f = await ev(p, async () => {
      const keep = db.own; db.own = { h: 'p2$garam$hash', rc: 'p2$g2$h2', len: 4, t: Date.now() };
      let txt = ''; const sb = saveBlob; saveBlob = (blob) => { blob.text().then(t => txt = t) };
      bkFile(); await new Promise(r => setTimeout(r, 300)); saveBlob = sb;
      const j = JSON.parse(txt || '{}');
      const res = { punyaDays: !!j.days, punyaOwn: 'own' in j, teks: /p2\$garam/.test(txt), dbMasihAda: !!(db.own && db.own.h) };
      db.own = keep; return res;
    });
    ok(f.punyaDays && !f.punyaOwn && !f.teks, scheme + ': file cadangan tetap berisi catatan tapi tanpa PIN pemilik');
    ok(f.dbMasihAda, scheme + ': PIN pemilik di HP ini tidak ikut terhapus saat membuat file');
    await p.close();
  }

  step = 'kode (pemeriksaan sumber)';
  ok(/keepOwn=db&&db\.own;db=o;delete db\.own;if\(keepOwn\)db\.own=keepOwn/.test(SRC), 'pulihkan dari file: PIN pemilik yang ada tidak ditimpa isi file');
  ok(/tgSet\(JSON\.stringify\(\{url:'',on:false,auth:\{\}\}\)\)[^;]*\}catch\(x\)\{\}lapBersih\(\);lss\('bisnisku-gacc',null\);lss\('bisnisku-sup',null\);lss\('bisnisku-supm',null\);wipeLocal\(\)/.test(SRC), 'keluar akun: pengirim Telegram (harian, bulanan, tahunan) di HP dimatikan dan chat bantuan dihapus sebelum data dibersihkan');
  ok(!/wipeLocal\(\)\{[^}]*bisnisku-wa/.test(SRC) && /function accLogout2/.test(SRC) && !/lss\('bisnisku-wa',null\);wipeLocal/.test(SRC), 'nomor WhatsApp tidak ikut dihapus saat keluar akun');
  ok(/return gdRestore\(L\[0\]\.id,'replace'\)\.then\(function\(ok\)\{if\(!ok\)throw new Error\('Gagal mengembalikan data\. Coba lagi\.'\)/.test(SRC) && /if\(sw&&accEmail\(\)!==old\)accSet\(old\)/.test(SRC), 'ganti akun gagal: kembali ke akun lama dan data tidak dikirim ke akun baru');
  ok(/npm install --ignore-scripts --no-save https:\/\/cdn\.sheetjs\.com/.test(BUILD), 'proses pembuatan: paket pembaca file tidak boleh menjalankan skrip pemasangan');
  ok(/npm install @capacitor\/core@8\.6\.3/.test(BUILD) && !/npm install --ignore-scripts @capacitor/.test(BUILD), 'paket Capacitor tidak diubah');
  ok(/bisnisku-pinmig','1'\)\}\}\}catch/.test(SRC), 'tanda migrasi PIN hanya dipasang bila memang ada PIN lama');
  ok(/onNativeProgress=function\(p,n\)\{if\(DLT\)DLT0=Date\.now\(\)\}/.test(SRC), 'kartu unduhan: timer diperpanjang tiap ada kemajuan');
  ok(/alarmSet\(JSON\.stringify\(\{k:'rem',on:false\}\)\),BisnisAndroid\.alarmSet\(JSON\.stringify\(\{k:'wa',on:false\}\)\)/.test(SRC), 'keluar akun: alarm pengingat dan WA dimatikan');
  ok(/max-height:max\(220px,/.test(SRC), 'tabel punya tinggi minimal');
  ok(/public int bootN\(\)/.test(BUILD), 'native: hitungan restart HP tersedia');
  ok(errors.length === 0, 'tidak ada error halaman ' + errors.join('|'));
  await b.close();
  console.log('SEMUA TES VERSI 162 LULUS');
})().catch(e => { console.log(e.message); process.exit(1) });
