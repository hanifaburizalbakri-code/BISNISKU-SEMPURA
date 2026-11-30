// Tes otomatis Bisnisku: buka aplikasi dengan data contoh, jalankan alur utama, gagal kalau ada error.
const { chromium } = require('playwright');
const path = require('path');
const days = {};
for (let d = 1; d <= 28; d++) { const k = '2026-10-' + String(d).padStart(2, '0'); days[k] = { modal: 300000 + d * 1000, omset: 1000000 + d * 5000, pribadi: 20000, ops: 30000 }; }
const data = { days, sa: {}, man: {}, prof: { name: 'Toko Contoh' }, tgm: { '2026-10': { d: 1100000, m: 30000000 } } };
const errors = [];
let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept());
  await p.addInitScript(d => { if (!sessionStorage.getItem('t')) { localStorage.setItem('laporan-lapak-v2', d); sessionStorage.setItem('t', '1') } }, JSON.stringify(data));
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await p.waitForTimeout(2500);
  step = 'buka'; ok(await p.evaluate(() => localStorage.getItem('bisnisku-step')) === 'ok', 'aplikasi selesai dimuat');
  step = 'dasbor'; ok(await p.evaluate(() => document.getElementById('dash').innerText.includes('Laba bersih')), 'dasbor tampil');
  step = 'tab'; for (const t of [1, 2, 3, 4, 0]) await p.evaluate(t => tab(t), t); ok(true, 'semua tab bisa dibuka');
  step = 'catat'; await p.evaluate(() => qeOpen()); await p.fill('#qe_omset', '1500000'); await p.click('#qes');
  ok(await p.evaluate(() => db.days[todayK()].omset) === 1500000, 'catat cepat menyimpan omset');
  step = 'produk'; await p.evaluate(() => { tab(3); seg(2) }); await p.fill('#xpn', 'Molen'); await p.fill('#xpp', '2000'); await p.fill('#xpc', '900'); await p.click('#psv');
  ok(await p.evaluate(() => db.prod.length) === 1, 'produk tersimpan');
  step = 'kasir'; await p.evaluate(() => seg(5)); await p.click('.kt >> nth=0'); await p.click('.kt >> nth=0');
  ok(await p.evaluate(() => db.sales[todayK()][db.prod[0].id]) === 2, 'kasir menghitung');
  step = 'belanja'; await p.evaluate(() => seg(6)); await p.fill('#ybn', 'Tepung'); await p.fill('#ybk', '3'); await p.click('#ybsv');
  await p.fill('#ybq', '5'); await p.fill('#ybt', '60000'); await p.click('#ybs');
  ok(await p.evaluate(() => db.bahan[0].stock) === 8, 'belanja menambah stok');
  step = 'asisten'; await p.evaluate(() => { yy = 2026; mm = 9; botOpen(); chatAsk('Bulan ini untung berapa?') }); await p.waitForTimeout(900);
  ok(await p.evaluate(() => /Laba bersih/.test([...document.querySelectorAll('#chat .msg.b')].pop().innerText)), 'asisten menjawab');
  step = 'kembali'; ok(await p.evaluate(() => onBackKey() && document.getElementById('ais').hidden), 'tombol kembali menutup asisten');
  step = 'pengaturan'; await p.evaluate(() => { tab(4); ['prof', 'tema', 'bot', 'wa', 'rem', 'pin', 'gd', 'bk', 'up', 'priv', 'ab'].forEach(n => { openSub(n); closeSub() }) }); ok(true, 'semua sub-menu pengaturan');
  step = 'pin'; await p.evaluate(() => { openSub('pin') }); await p.click('#pinset');
  for (const r of [1, 2]) { for (const d of '2468') await p.click(`#lock [data-d="${d}"]`); await p.waitForTimeout(400) }
  ok(await p.evaluate(() => pinOn()), 'PIN aktif');
  await p.reload(); await p.waitForTimeout(3200);
  ok(await p.evaluate(() => !document.getElementById('lock').hidden), 'terkunci setelah dibuka ulang');
  for (const d of '2468') await p.click(`#lock [data-d="${d}"]`); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.getElementById('lock').hidden), 'PIN benar membuka');
  step = 'xss'; await p.evaluate(() => { db.prod.push({ id: 'z', name: '<img src=x onerror=window.__x=1>', price: 1, cost: 0 }); save(); tab(3); seg(5); seg(2) }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !window.__x), 'nama berisi kode tidak dijalankan');
  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES LULUS');
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
