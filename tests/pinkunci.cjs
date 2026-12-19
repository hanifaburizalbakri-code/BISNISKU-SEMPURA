// Tes layar PIN saat terkunci karena salah 5 kali: tombol angka mati, pesan menghitung mundur, hidup lagi otomatis.
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const errors = []; let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1') });
  await p.goto(APP); await p.waitForTimeout(2500);
  await p.evaluate(async () => { const h = await pinMake('1234'); ownPut({ h, len: 4, rc: await pinMake('rc:ABCD1234'), hide: false }); lss(ownM(), null); applyOwn(); window.__ran = 0; ownGate('Tes aksi pemilik', function () { window.__ran = 1 }) });
  const tap = async s => { for (const d of s) { await p.click('#lock [data-d="' + d + '"]', { force: true, timeout: 800 }).catch(() => { }) } await p.waitForTimeout(450) };
  const S = () => p.evaluate(() => ({ cd: $('lock').classList.contains('lkcd'), hid: $('lock').hidden, msg: $('lkm').textContent, dots: LK.buf.length, ran: window.__ran, op: getComputedStyle(document.querySelector('#lock [data-d="1"]')).opacity, pe: getComputedStyle(document.querySelector('#lock [data-d="1"]')).pointerEvents, left: ownLockLeft() }));

  step = 'pemilik: 4 salah belum terkunci';
  for (let i = 0; i < 4; i++) await tap('9999');
  let s = await S();
  ok(!s.cd && s.pe !== 'none', '4 kali salah: belum terkunci, tombol masih hidup');

  step = 'pemilik: salah ke-5';
  await tap('9999'); s = await S();
  ok(s.cd && /Coba lagi dalam \d+ detik/.test(s.msg), 'salah ke-5: terkunci dan pesan menghitung mundur muncul');
  ok(s.pe === 'none' && +s.op < 0.2, 'tombol angka mati dan sangat redup');
  const d0 = +s.msg.match(/(\d+) detik/)[1];
  await p.waitForTimeout(2300); s = await S();
  ok(+s.msg.match(/(\d+) detik/)[1] < d0, 'pesan menghitung mundur sendiri (tidak macet)');

  step = 'pemilik: ditekan saat terkunci';
  await tap('1234'); s = await S();
  ok(s.dots === 0 && s.ran === 0 && !s.hid, 'angka tidak masuk dan PIN benar tidak membuka saat terkunci');
  await p.click('#lkdel', { force: true, timeout: 800 }).catch(() => { });

  step = 'pemilik: waktu habis';
  await p.evaluate(() => { const f = JSON.parse(localStorage.getItem('bisnisku-ownf')); f.rem = 1500; localStorage.setItem('bisnisku-ownf', JSON.stringify(f)) });
  await p.waitForTimeout(3200); s = await S();
  ok(!s.cd && s.pe !== 'none' && +s.op > 0.9, 'waktu habis: tombol hidup lagi otomatis');
  ok(/Tes aksi pemilik/.test(s.msg), 'pesan kembali ke keterangan awal');
  await tap('1234'); s = await S();
  ok(s.hid && s.ran === 1, 'setelah waktu habis PIN benar membuka dan aksi jalan');

  step = 'tutup saat terkunci';
  await p.evaluate(() => { window.__ran = 0; ownGate('Tes lagi', function () { window.__ran = 1 }) });
  for (let i = 0; i < 6; i++) await tap('9999');
  s = await S(); ok(s.cd, 'terkunci lagi (masa tunggu makin lama)');
  await p.click('#lkx'); await p.waitForTimeout(300); s = await S();
  ok(s.hid && s.ran === 0 && !s.cd, 'Tutup: layar menutup, aksi tidak jalan, mode pemilik tetap terkunci');
  ok(await p.evaluate(() => !ownIs()), 'mode pemilik tetap terkunci');
  await p.evaluate(() => { window.__ran = 0; ownGate('Tes lagi', function () { window.__ran = 1 }) }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => $('lock').hidden), 'buka gerbang saat masih terkunci: layar PIN tidak muncul, ada pemberitahuan tunggu');

  step = 'PIN buka aplikasi';
  await p.evaluate(async () => { document.querySelectorAll('.sheet,.dlg').forEach(e => { e.hidden = true }); lss('bisnisku-ownf', null); const h = await pinMake('5678'); pinPut(h); lss('bisnisku-pinlen', '4'); lockShow('unlock') });
  await p.waitForTimeout(300);
  const tapU = async x => { for (const d of x) await p.evaluate(d => document.querySelector('#lock [data-d="' + d + '"]').click(), d); await p.waitForTimeout(450) };
  for (let i = 0; i < 5; i++) await tapU('1111');
  s = await p.evaluate(() => ({ cd: $('lock').classList.contains('lkcd'), msg: $('lkm').textContent, pe: getComputedStyle(document.querySelector('#lock [data-d="1"]')).pointerEvents }));
  ok(s.cd && s.pe === 'none' && /Coba lagi dalam \d+ detik/.test(s.msg), 'PIN buka aplikasi: terkunci, tombol mati, hitung mundur');
  await p.evaluate(() => lockHide()); await p.evaluate(() => lockShow('unlock')); await p.waitForTimeout(300);
  ok(await p.evaluate(() => $('lock').classList.contains('lkcd')), 'dibuka ulang saat masih terkunci: langsung tampil terkunci');
  await p.evaluate(() => { const f = JSON.parse(localStorage.getItem('bisnisku-pinf')); f.rem = 1200; localStorage.setItem('bisnisku-pinf', JSON.stringify(f)) });
  await p.waitForTimeout(3000);
  await tapU('5678');
  ok(await p.evaluate(() => $('lock').hidden), 'setelah waktu habis PIN benar membuka aplikasi');

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES PIN TERKUNCI LULUS');
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
