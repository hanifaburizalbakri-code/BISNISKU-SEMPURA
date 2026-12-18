// Tes 18 Des: kartu unduhan titik+centang, loading logo titik, pesan syarat fitur, PIN & sidik jari per akun.
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const errors = []; let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
async function ev(p, f, a) { for (let i = 0; i < 40; i++) { try { return await p.evaluate(f, a) } catch (e) { await p.waitForTimeout(250) } } throw new Error('halaman tidak siap') }
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    p.on('pageerror', e => errors.push(step + ': ' + e.message));
    await p.goto(APP, { waitUntil: 'domcontentloaded' });
    step = 'loading logo ' + scheme;
    await p.waitForTimeout(500);
    const sp = await ev(p, () => ({ dots: document.querySelectorAll('#spl .sbd i').length, bar: document.querySelectorAll('#spl .sb').length, anim: getComputedStyle(document.querySelector('#spl .sbd i')).animationName }));
    ok(sp.dots === 4 && sp.bar === 0 && sp.anim === 'sbdb', scheme + ': layar buka aplikasi memakai 4 titik naik turun, garis lurus sudah tidak ada');
    await p.waitForTimeout(2800);

    step = 'unduhan ' + scheme;
    await ev(p, () => { dlSim('laporan.png') });
    await p.waitForTimeout(400);
    let d = await ev(p, () => ({ on: $('dlp').classList.contains('on'), ok: $('dlp').classList.contains('ok'), t: $('dln').textContent, f: $('dlf').textContent, dots: getComputedStyle(document.querySelector('#dlp .bzs')).display, chk: getComputedStyle(document.querySelector('#dlp .dlck')).display, pe: getComputedStyle($('dlp')).pointerEvents }));
    ok(d.on && !d.ok && d.t === 'Menyimpan file' && d.f === 'laporan.png', scheme + ': saat menyimpan, kartu tampil dengan judul dan nama file');
    ok(d.dots === 'flex' && d.chk === 'none', scheme + ': saat menyimpan yang tampil titik, bukan centang');
    ok(d.pe === 'auto', scheme + ': kartu menutupi layar sementara supaya tombol di belakangnya tidak kepencet');
    await ev(p, () => { window.onNativeProgress(30, 'laporan.png') });
    ok(await ev(p, () => $('dlp').classList.contains('on') && !$('dlp').classList.contains('ok')), scheme + ': kabar kemajuan dari HP tidak membuat kartu salah tampil');
    await ev(p, () => { window.onNativeDone(true, 'laporan.png', 'Galeri, album Bisnisku') });
    await p.waitForTimeout(300);
    d = await ev(p, () => ({ ok: $('dlp').classList.contains('ok'), t: $('dln').textContent, w: $('dlw').textContent, dots: getComputedStyle(document.querySelector('#dlp .bzs')).display, chk: getComputedStyle(document.querySelector('#dlp .dlck')).display }));
    ok(d.ok && d.t === 'Berhasil tersimpan' && /Galeri/.test(d.w), scheme + ': selesai: judul Berhasil tersimpan dan lokasi simpan tampil');
    ok(d.dots === 'none' && d.chk === 'block', scheme + ': titik berubah jadi centang');
    await p.waitForTimeout(700);
    const dash = await ev(p, () => getComputedStyle(document.querySelector('#dlp .dlck path')).strokeDashoffset);
    ok(parseFloat(dash) === 0, scheme + ': garis centang selesai digambar');
    ok(await ev(p, () => $('dlp').classList.contains('on')), scheme + ': kartu diam sebentar setelah berhasil');
    await p.waitForTimeout(1900);
    ok(await ev(p, () => !$('dlp').classList.contains('on') && getComputedStyle($('dlp')).pointerEvents === 'none'), scheme + ': kartu menutup sendiri dan layar bisa disentuh lagi');
    // gagal / tidak ada jawaban: kartu tidak boleh menyangkut
    await ev(p, () => { dlSim('a.pdf') }); await p.waitForTimeout(300);
    await ev(p, () => { window.onNativeDone(false, 'a.pdf', '') }); await p.waitForTimeout(400);
    ok(await ev(p, () => !$('dlp').classList.contains('on')), scheme + ': kalau batal/gagal, kartu langsung hilang');
    // ketuk kartu setelah berhasil menutupnya lebih cepat
    await ev(p, () => { dlSim('b.png'); window.onNativeDone(true, 'b.png', 'Folder Download') }); await p.waitForTimeout(300);
    await p.mouse.click(195, 100); await p.waitForTimeout(500);
    ok(await ev(p, () => !$('dlp').classList.contains('on')), scheme + ': ketuk layar saat sudah berhasil menutup kartu');
    // pengaman 20 detik
    await ev(p, () => { dlSim('c.png'); window.__t0 = Date.now(); const real = Date.now; Date.now = () => real() + 21000 });
    await p.waitForTimeout(900);
    ok(await ev(p, () => !$('dlp').classList.contains('on')), scheme + ': kalau HP tidak menjawab, kartu pasti tertutup sendiri');
    await ev(p, () => { Date.now = Date.prototype.constructor.now });

    step = 'syarat ' + scheme;
    const dlgState = () => ev(p, () => { const e = document.getElementById('dlg'); return e && !e.hidden ? { t: e.querySelector('h3').textContent, btn: [].map.call(e.querySelectorAll('button'), x => x.textContent) } : null });
    const closeDlg = () => ev(p, () => { dlgEnd(0) });
    // Telegram tanpa penerima
    await ev(p, () => { TGS.st = { chats: [] }; openSub('tg') }); await p.waitForTimeout(400);
    await ev(p, () => { try { tgUI() } catch (e) { } });
    ok(await ev(p, () => !$('tgtest').disabled), scheme + ': tombol Kirim tes tidak mati diam-diam');
    await p.locator('#tgtest').click(); await p.waitForTimeout(400);
    let g = await dlgState();
    ok(g && g.t === 'Penerima Telegram belum ada' && g.btn.includes('Tambah penerima'), scheme + ': tes tanpa penerima memunculkan pesan dengan tombol Tambah penerima');
    await closeDlg(); await p.waitForTimeout(300);
    await ev(p, () => { while (closeSub()); });
    // nota tanpa produk
    await ev(p, () => { db.prod = []; notaOpen() }); await p.waitForTimeout(400);
    g = await dlgState();
    ok(g && g.t === 'Produk belum ada' && g.btn.includes('Ke menu Kasir'), scheme + ': nota tanpa produk memunculkan pesan dengan tombol Ke menu Kasir');
    await closeDlg(); await p.waitForTimeout(300);
    // izin notifikasi: tombol memanggil Android buka halaman notifikasi aplikasi
    await ev(p, () => { window.__nc = 0; window.BisnisAndroid = Object.assign(window.BisnisAndroid || {}, { openNotifSettings: () => { window.__nc++; return true } }); needNotif() }); await p.waitForTimeout(400);
    g = await dlgState();
    ok(g && g.t === 'Notifikasi belum diizinkan' && g.btn.includes('Buka pengaturan'), scheme + ': izin notifikasi: pesan dengan tombol Buka pengaturan');
    await p.locator('#dlg button[data-v="1"]').click(); await p.waitForTimeout(300);
    ok(await ev(p, () => window.__nc === 1), scheme + ': tombol langsung membuka halaman notifikasi Bisnisku (bukan beranda pengaturan)');
    // sidik jari tanpa PIN
    await ev(p, () => { localStorage.removeItem(PINK); window.BisnisAndroid = Object.assign(window.BisnisAndroid || {}, { bioAvailable: () => false }); openSub('pin'); pinUI() }); await p.waitForTimeout(400);
    ok(await ev(p, () => !$('biob').hidden), scheme + ': baris sidik jari tetap terlihat walau PIN belum dibuat');
    await ev(p, () => { $('bioon').checked = true; $('bioon').onchange() }); await p.waitForTimeout(400);
    g = await dlgState();
    ok(g && g.t === 'PIN belum dibuat' && g.btn.includes('Buat PIN'), scheme + ': sidik jari tanpa PIN: pesan dengan tombol Buat PIN');
    ok(await ev(p, () => !$('bioon').checked), scheme + ': saklar sidik jari kembali mati');
    await closeDlg(); await p.waitForTimeout(300);
    await ev(p, () => { while (closeSub()); });
    await p.close();
  }

  // ---- PIN & sidik jari per akun ----
  step = 'pin per akun';
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  await p.goto(APP); await p.waitForTimeout(3200);
  const r = await ev(p, async () => {
    const out = {};
    // HP lama: satu PIN untuk semua (kunci lama) + akun A sudah masuk
    const h = await pinMake('1357');
    localStorage.setItem('bisnisku-pin', h); localStorage.setItem('bisnisku-bio', '1'); localStorage.setItem('bisnisku-pinlen', '4'); localStorage.removeItem('bisnisku-pinmig');
    lsWrite('bisnisku-gacc', 'a@x.com'); pinKeys();
    out.aOn = pinOn(); out.aKey = PINK; out.legacyGone = !localStorage.getItem('bisnisku-pin');
    out.aCheck = await pinCheck('1357');
    // ganti ke akun B: belum ada PIN, tidak diminta PIN akun A
    accSet('b@x.com');
    out.bOn = pinOn(); out.bKey = PINK; out.bBio = lsg(BIOK);
    const h2 = await pinMake('2468'); pinPut(h2); lss(PLK, '6'); lss(BIOK, '1');
    out.bCheck = await pinCheck('2468'); out.bRejectA = await pinCheck('1357'); out.bLen = pinLen();
    // balik ke A: PIN A masih sama, tidak ikut berubah
    accSet('a@x.com');
    out.aBack = await pinCheck('1357'); out.aRejectB = await pinCheck('2468'); out.aLen = pinLen();
    // tanpa akun: tidak memakai kunci akun
    lss('bisnisku-gacc', null); pinKeys(); out.guestOn = pinOn();
    // pindah akun C yang belum punya PIN: PIN A dan B tidak disentuh
    accSet('c@x.com'); out.cOn = pinOn();
    out.keys = Object.keys(localStorage).filter(k => /^bisnisku-pin\./.test(k)).length;
    return out;
  });
  ok(r.aOn && r.aCheck && r.legacyGone && /^bisnisku-pin\./.test(r.aKey), 'PIN lama dipindah sekali ke akun yang sedang aktif, data PIN tidak hilang');
  ok(!r.bOn && r.bBio === null, 'akun baru belum punya PIN dan sidik jari, tidak ditanya PIN akun lain');
  ok(r.bCheck && !r.bRejectA && r.bLen === 6, 'akun B punya PIN sendiri (beda panjang) yang tidak cocok dengan PIN akun A');
  ok(r.aBack && !r.aRejectB && r.aLen === 4, 'balik ke akun A: PIN A tidak berubah walau akun B sudah mengatur PIN');
  ok(!r.guestOn, 'tanpa akun, tidak ada PIN akun yang ikut berlaku');
  ok(!r.cOn && r.keys === 2, 'akun C belum punya PIN; PIN akun A dan B tetap utuh');
  await p.close();
  await b.close();
  if (errors.length) { console.log('Galat halaman:', errors); process.exit(1) }
  console.log('SEMUA OK');
})().catch(e => { console.error(e.message); process.exit(1) });
