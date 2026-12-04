// Tes keamanan: PIN 4/6 angka (disimpan teracak PBKDF2), jeda setelah salah berkali-kali, gerbang PIN untuk aksi sensitif,
// batas ganti: nama usaha 1×/minggu, foto 3×/minggu, nomor WA laporan 3×/minggu (pemasangan pertama tidak dihitung).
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
  p.on('dialog', d => d.accept());
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(() => localStorage.setItem('bisnisku-r1', '1'));
  await p.goto(APP); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; save() });
  const press = async digits => { for (const d of digits) await p.click(`#lock [data-d="${d}"]`); await p.waitForTimeout(400) };
  const gs = () => p.evaluate(() => document.getElementById('gs').hidden ? '' : document.getElementById('gsb').innerText);

  console.log('— PIN 6 angka');
  await p.evaluate(() => { tab(4); openSub('pin') }); await p.click('#pinset'); await p.waitForTimeout(200);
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
  await p.evaluate(() => { db.prof = { name: 'Molen Josjis' }; db.rl = {}; localStorage.removeItem('bisnisku-rl'); save(); while (closeSub()); openSub('prof') });
  await p.click('#pnb'); await p.fill('#pnm', 'Molen Josjis 2'); await p.click('#pnb'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => db.prof.name === 'Molen Josjis 2' && rlLeft('nama') === 0), 'ganti nama pertama minggu ini berhasil');
  await p.click('#pnb'); await p.waitForTimeout(200);
  ok(/belum bisa diganti/.test(await gs()) && /1 kali dalam seminggu/.test(await gs()), 'ganti nama kedua dalam seminggu ditolak dengan penjelasan + kapan boleh lagi');
  await p.evaluate(() => gsClose());
  ok(await p.evaluate(() => { localStorage.removeItem('bisnisku-rl'); return rlLeft('nama') === 0 }), 'hapus catatan di HP tidak membuka batas (ikut data usaha)');
  ok(await p.evaluate(() => { const a = db.rl.nama; db.rl = {}; localStorage.setItem('bisnisku-rl', JSON.stringify({ nama: a })); return rlLeft('nama') === 0 }), 'pulihkan data lama tidak membuka batas (ikut catatan HP)');
  ok(await p.evaluate(() => { db.rl.nama = [Date.now() - 8 * 864e5]; localStorage.removeItem('bisnisku-rl'); return rlLeft('nama') === 1 }), 'setelah 7 hari boleh ganti lagi');
  // foto
  ok(await p.evaluate(() => { db.rl = {}; localStorage.removeItem('bisnisku-rl'); rlUse('foto'); rlUse('foto'); rlUse('foto'); return rlLeft('foto') === 0 && !rlOk('foto') }), 'foto: maksimal 3 kali seminggu');
  await p.evaluate(() => gsClose());
  // nomor WA
  await p.evaluate(() => { db.rl = {}; localStorage.removeItem('bisnisku-rl'); lss('bisnisku-wa', null); while (closeSub()); openSub('wa') });
  const setWa = async v => { await p.evaluate(() => { const i = document.getElementById('wan'); if (i.readOnly) document.getElementById('wansv').click() }); await p.fill('#wan', v); await p.click('#wansv'); await p.waitForTimeout(150) };
  await setWa('081234567890');
  ok(await p.evaluate(() => waNum() === '081234567890' && rlLeft('wa') === 3), 'isi nomor pertama kali tidak dihitung');
  await setWa('081111111111'); await setWa('082222222222'); await setWa('083333333333');
  ok(await p.evaluate(() => waNum() === '083333333333' && rlLeft('wa') === 0), 'ganti nomor 3 kali minggu ini');
  await p.evaluate(() => document.getElementById('wansv').click()); await p.waitForTimeout(150);
  ok(/belum bisa diganti/.test(await gs()) && await p.evaluate(() => document.getElementById('wan').readOnly), 'ganti ke-4 ditolak, nomor tetap terkunci');

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  console.log('SEMUA TES KEAMANAN LULUS');
  await b.close();
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
