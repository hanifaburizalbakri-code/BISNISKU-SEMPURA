// Tes keamanan: PIN 4/6 angka (disimpan teracak PBKDF2), jeda setelah salah berkali-kali, gerbang PIN untuk aksi sensitif,
require('./_tema_kunci.cjs');
// batas ganti: nama usaha 1×/minggu, foto 3×/minggu, nomor WA laporan 2×/minggu + PIN pemilik (pemasangan pertama tidak dihitung),
// mode pemilik & karyawan (PIN pemilik terpisah, kode pemulihan, laba bisa disembunyikan, pengingat tidak bisa dimatikan karyawan).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript', '.wav': 'audio/wav' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ty, body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.accept()); await require('./_dlg.cjs').autoYes(p);
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(() => localStorage.setItem('bisnisku-r1', '1'));
  await p.goto(APP); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; save() });
  const press = async digits => { for (const d of digits) await p.click(`#lock [data-d="${d}"]`); await p.waitForTimeout(400) };
  const gs = () => p.evaluate(() => { const d = document.getElementById('dlg'); return d && !d.hidden ? d.innerText : '' });

  console.log('— PIN 6 angka');
  await p.evaluate(() => { tab(4); openSub('pin') }); await p.click('label[for="pintg"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !document.getElementById('lkln').hidden && document.querySelectorAll('#lkd i').length === 4), 'buat PIN: bisa pilih panjang, bawaan 4 angka');
  await p.click('#lkln [data-pl="6"]');
  ok(await p.evaluate(() => document.querySelectorAll('#lkd i').length === 6), 'pilih 6 angka: titik jadi 6');
  await press('123456'); await press('123456'); await p.waitForTimeout(1500);
  const st = await p.evaluate(() => ({ on: pinOn(), len: pinLen(), raw: localStorage.getItem('bisnisku-pin') }));
  ok(st.on && st.len === 6, 'PIN 6 angka aktif');
  ok(!/123456/.test(st.raw || ''), 'PIN tidak tersimpan apa adanya (teracak)');
  ok(await p.evaluate(async () => (await pinCheck('123456')) === true && (await pinCheck('1234')) === false), 'PIN benar diterima, PIN lain ditolak');
  await p.evaluate(() => lockShow('unlock'));
  ok(await p.evaluate(() => document.querySelectorAll('#lkd i').length === 6 && document.getElementById('lkln').hidden), 'layar buka kunci memakai 6 titik, tanpa pilihan panjang');
  await press('654321'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !document.getElementById('lock').hidden), 'PIN salah: tetap terkunci');
  for (let i = 0; i < 4; i++) { await press('000000'); await p.waitForTimeout(800) }
  ok(await p.evaluate(() => pinLockLeft() > 0), 'salah 5 kali: harus menunggu dulu (anti tebak)');
  await p.evaluate(() => { pinGood(); });
  await press('123456'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => document.getElementById('lock').hidden), 'PIN benar membuka');
  ok(await p.evaluate(() => !/wajah/i.test(document.body.innerHTML.replace(/<script[\s\S]*?<\/script>/g, ''))), 'tidak ada tulisan "wajah", hanya PIN dan sidik jari');

  console.log('— gerbang PIN');
  await p.click('#pinset'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => LK.m === 'gate'), 'ganti PIN: minta PIN lama dulu');
  await press('123456'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => LK.m === 'set1' && !document.getElementById('lock').hidden), 'PIN lama benar → boleh buat PIN baru');
  await p.click('#lkln [data-pl="4"]'); await press('2468'); await press('2468'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => pinOn() && pinLen() === 4), 'ganti ke PIN 4 angka');

  console.log('— batas ganti nama, foto, nomor WA');
  await p.evaluate(() => { db.prof = { name: 'Molen Josjis' }; db.rl = {}; localStorage.removeItem('bisnisku-batas'); save(); while (closeSub()); openSub('prof') });
  await p.click('#pnb'); await p.fill('#pnm', 'Molen Josjis 2'); await p.click('#pnb'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => db.prof.name === 'Molen Josjis 2' && rlLeft('nama') === 0), 'ganti nama pertama minggu ini berhasil');
  await p.click('#pnb'); await p.waitForTimeout(200);
  ok(/belum bisa diganti/.test(await gs()) && /1 kali dalam seminggu/.test(await gs()), 'ganti nama kedua dalam seminggu ditolak dengan penjelasan + kapan boleh lagi');
  await p.evaluate(() => dlgEnd(0));
  ok(await p.evaluate(() => { localStorage.removeItem('bisnisku-batas'); return rlLeft('nama') === 0 }), 'hapus catatan di HP tidak membuka batas (ikut data usaha)');
  ok(await p.evaluate(() => { const a = db.rl.nama; db.rl = {}; localStorage.setItem('bisnisku-batas', JSON.stringify({ nama: a })); return rlLeft('nama') === 0 }), 'pulihkan data lama tidak membuka batas (ikut catatan HP)');
  ok(await p.evaluate(() => { db.rl.nama = [Date.now() - 8 * 864e5]; localStorage.removeItem('bisnisku-batas'); return rlLeft('nama') === 1 }), 'setelah 7 hari boleh ganti lagi');
  // foto
  ok(await p.evaluate(() => { db.rl = {}; localStorage.removeItem('bisnisku-batas'); rlUse('foto'); rlUse('foto'); rlUse('foto'); return rlLeft('foto') === 0 && !rlOk('foto') }), 'foto: maksimal 3 kali seminggu');
  await p.evaluate(() => dlgEnd(0));
  // nomor WA: pertama kali bebas, ganti selalu perlu PIN pemilik, tanpa batas per minggu
  await p.evaluate(() => { db.rl = {}; localStorage.removeItem('bisnisku-batas'); lss('bisnisku-wa', null); while (closeSub()); openSub('wa') });
  await p.fill('#wan', '081234567890'); await p.click('#wansv'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => waNum() === '081234567890' && document.getElementById('wan').readOnly && !!document.getElementById('wanch')), 'isi nomor pertama kali, lalu terkunci dengan tombol Ganti nomor');
  await p.click('#wanch'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => LK.m === 'oset1' && !document.getElementById('lock').hidden), 'ganti nomor tanpa PIN pemilik: diajak membuat PIN pemilik dulu');
  await press('2468');
  ok(/beda dengan PIN buka aplikasi/.test(await p.evaluate(() => document.getElementById('lkm').textContent)), 'PIN pemilik tidak boleh sama dengan PIN buka aplikasi');
  await press('1357'); await press('1357'); await p.waitForTimeout(1500);
  const rc = await p.evaluate(() => { const d = document.getElementById('dlg'); return d && !d.hidden && d.dataset.ty === 'rc' ? document.getElementById('rcc').textContent : '' });
  ok(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(rc), 'PIN pemilik dibuat: kode pemulihan ditampilkan sekali');
  const em = await p.evaluate((rc) => {
    const b = document.querySelector('#dlg [data-em]'), r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const hit = document.elementFromPoint(cx, cy) === b || b.contains(document.elementFromPoint(cx, cy));
    const cp = document.querySelector('#dlg [data-cp]').getBoundingClientRect();
    localStorage.setItem('bisnisku-gacc', 'pemilik@example.com');
    const u1 = rcMail(rc); localStorage.removeItem('bisnisku-gacc'); const u2 = rcMail(rc);
    return { hit, h: r.height, w: r.width, apart: cp.right <= r.left || cp.bottom <= r.top || r.bottom <= cp.top, u1, u2, label: b.textContent };
  }, rc);
  ok(em.hit && em.h >= 28 && em.apart, 'tombol Kirim kode ke email: bisa diketuk, tidak tertumpuk tombol Salin kode');
  ok(em.u1.startsWith('mailto:pemilik@example.com?subject=') && decodeURIComponent(em.u1).includes(rc) && !/undefined|null/.test(decodeURIComponent(em.u1)), 'email berisi kode dan dikirim ke email Google pemilik');
  ok(em.u2.startsWith('mailto:?subject=') && decodeURIComponent(em.u2).includes(rc), 'tanpa email Google: tetap terbuka, pemilik isi tujuan sendiri');
  ok(await p.evaluate(() => ownOn() && !/1357/.test(JSON.stringify(ownGet())) && !ownIs()), 'PIN pemilik tersimpan teracak, aplikasi di mode karyawan');
  await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !document.getElementById('wan').readOnly && !!document.getElementById('wansv')), 'setelah PIN pemilik dibuat: nomor bisa diedit, ada tombol Simpan nomor');
  await p.fill('#wan', '081111111111'); await p.click('#wansv'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => waNum() === '081111111111' && document.getElementById('wan').readOnly), 'Simpan nomor: tersimpan, terkunci lagi');
  await p.click('#wanch'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => LK.m === 'ogate'), 'ganti nomor berikutnya: minta PIN pemilik');
  await press('0000'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => LK.m === 'ogate' && !document.getElementById('lock').hidden && document.getElementById('wan').readOnly), 'PIN pemilik salah: tetap terkunci');
  await press('1357'); await p.waitForTimeout(1200);
  await p.fill('#wan', '082222222222'); await p.click('#wansv'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => waNum() === '082222222222'), 'ganti nomor ke-2 berhasil');
  for (const n of ['083333333333', '084444444444', '085555555555']) {
    await p.click('#wanch'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => LK.m === 'ogate' && !document.getElementById('lock').hidden), 'ganti nomor lagi: tetap minta PIN pemilik, tanpa batas minggu');
    await press('1357'); await p.waitForTimeout(1200);
    await p.fill('#wan', n); await p.click('#wansv'); await p.waitForTimeout(400);
    ok(await p.evaluate((n) => waNum() === n, n), 'nomor berhasil diganti ke ' + n);
  }
  await p.evaluate(() => dlgEnd(0));

  console.log('— mode pemilik & karyawan');
  await p.evaluate(() => { while (closeSub()); ensureX(); db.rem.on = true; save(); openSub('rem') });
  await p.click('#remon'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => LK.m === 'ogate' && document.getElementById('remon').checked && db.rem.on), 'mode karyawan: mematikan pengingat minta PIN pemilik');
  await press('1357'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !document.getElementById('remon').checked && !db.rem.on), 'PIN pemilik benar: pengingat dimatikan');
  await p.evaluate(() => { while (closeSub()); openSub('own') });
  ok(await p.evaluate(() => /Mode karyawan/.test(document.getElementById('ownc').innerText)), 'halaman Pemilik & karyawan: menampilkan mode karyawan');
  await p.click('#owhd'); await p.waitForTimeout(200); await press('1357'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => ownGet().hide === true && labaHid()), 'sembunyikan laba dari karyawan (perlu PIN pemilik)');
  await p.evaluate(() => { while (closeSub()); db.days[todayK()] = { omset: 500000, modal: 200000 }; save(); tab(0) }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !/Laba bersih ·/.test(document.getElementById('dash').innerText) && !!document.querySelector('#dash .dlk')), 'mode karyawan: laba bersih tidak tampil di dasbor');
  await p.evaluate(() => ownEnter()); await press('1357'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => ownIs() && !labaHid() && !document.getElementById('ownb').hidden && /Laba bersih/.test(document.getElementById('dash').innerText)), 'masuk mode pemilik: laba tampil, tanda Pemilik muncul di atas');
  await p.click('#ownb'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !ownIs() && labaHid() && document.getElementById('ownb').hidden), 'ketuk tanda Pemilik: kembali ke mode karyawan (manual)');
  await p.evaluate(() => { tab(4); openSub('own') }); await p.click('#owfg'); await p.waitForTimeout(300);
  await p.fill('#rcin', 'AAAA-BBBB'); await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(1500);
  ok(/Kode pemulihan salah/.test(await gs()), 'lupa PIN: kode pemulihan salah ditolak');
  await p.evaluate(() => dlgEnd(0)); await p.click('#owfg'); await p.waitForTimeout(300);
  await p.fill('#rcin', rc.toLowerCase().replace('-', ' ')); await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => LK.m === 'oset1'), 'lupa PIN: kode pemulihan benar → buat PIN pemilik baru');
  await press('8642'); await press('8642'); await p.waitForTimeout(1500); await p.evaluate(() => dlgEnd(1)); await p.waitForTimeout(300);
  ok(await p.evaluate(async () => ownOn() && await hVerify(ownGet().h, '8642')), 'PIN pemilik baru aktif');
  ok(await p.evaluate(() => { localStorage.removeItem('bisnisku-own'); return ownOn() }), 'hapus catatan di HP tidak menghapus PIN pemilik (ikut data usaha)');
  await p.evaluate(() => { ownSync(); while (closeSub()); openSub('pin') }); await p.click('label[for="pintg"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => LK.m === 'ogate'), 'ganti PIN buka aplikasi: minta PIN pemilik');
  await p.evaluate(() => { OWN.g = null; lockHide() });

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  console.log('SEMUA TES KEAMANAN LULUS');
  await b.close();
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
