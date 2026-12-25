// Yang diuji di sini robot biasa di HP (AI dimatikan). Robot dibantu AI diuji di robotai.cjs.
// Tes fitur 04-12 m: dialog bergaya aplikasi (tanpa dialog bawaan HP), harga bahan per ½ kg, bar keranjang Stok di bawah,
// Nota baru tidak berkedip, teks struk, asisten membaca bulan dari pertanyaan + cara pakai + cek angka, QRIS dengan PIN pemilik.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript', '.wav': 'audio/wav' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ty, body: fs.readFileSync(f) }) };
const errors = [], native = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => { native.push(d.message()); d.dismiss() });
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1'); localStorage.setItem('bisnisku-ai', '{"tamu":0}') });
  await p.goto(APP); await p.waitForTimeout(2500);
  const dlg = () => p.evaluate(() => { const d = document.getElementById('dlg'); return d && !d.hidden ? d.innerText : '' });
  await p.evaluate(() => {
    try { bkSkip = true } catch (e) { } db.onb = 1; ensureX();
    const now = new Date(), y = now.getFullYear(), m = now.getMonth(), pm = m ? m - 1 : 11, py = m ? y : y - 1, pk = (yy, mo, d) => yy + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    for (let d = 1; d <= 20; d++) db.days[pk(py, pm, d)] = { omset: 400000 + d * 1000, modal: 150000 };
    db.days[pk(py, pm, 21)] = { omset: 41000000, modal: 150000 };
    db.prod = [{ id: 'p1', name: 'Piscok', price: 10000, cost: 4000 }, { id: 'p2', name: 'Molen', price: 2000, cost: 900 }];
    db.bahan = [{ id: 'b1', name: 'Mesis', unit: 'kg', price: 30000, stock: 0, min: 0, ph: [{ d: pk(py, pm, 1), p: 30000 }] }];
    save(); tab(3); try { seg(6) } catch (e) { }
  });

  console.log('— dialog bergaya aplikasi');
  await p.evaluate(() => bDetail('b1')); await p.waitForTimeout(200);
  await p.evaluate(() => { db.buy.push({ id: 'x1', date: todayK(), bid: 'b1', qty: 1, total: 30000, m: true }); save(); bDetail('b1') });
  await p.click('#gsb [data-bx="x1"]'); await p.waitForTimeout(250);
  ok(/Hapus catatan belanja ini\?/.test(await dlg()) && await p.evaluate(() => !!document.querySelector('#dlg .dlx') && !document.getElementById('gs').hidden), 'hapus catatan: dialog di tengah layar dengan tombol merah, lembar di belakang tetap ada');
  await p.click('#dlg [data-v="0"]'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => db.buy.some(x => x.id === 'x1')), 'Batal: catatan tidak dihapus');
  await p.click('#gsb [data-bx="x1"]'); await p.waitForTimeout(250); await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !db.buy.some(x => x.id === 'x1')), 'Hapus: catatan dihapus');

  console.log('— harga bahan per ½ kg');
  await p.evaluate(() => bDetail('b1')); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelectorAll('#gsb [data-pq]').length === 5), 'ubah harga: ada pilihan ¼ ⅓ ½ ¾ 1 kg');
  await p.click('#gsb [data-pq="0.5"]'); await p.fill('#bnp', '13000'); await p.waitForTimeout(100);
  ok(/26\.000 per kg/.test(await p.evaluate(() => document.getElementById('bpqi').textContent)), 'isi harga ½ kg Rp13.000: terlihat Rp26.000 per kg');
  await p.click('#gsb [data-a="sp"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => bahanOf('b1').price === 26000), 'harga tersimpan Rp26.000 per kg');
  await p.evaluate(() => gsClose());

  console.log('— tambah bahan: harga per ½ kg / per gram');
  await p.evaluate(() => { gsClose(); bAdd() }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => [...document.querySelectorAll('#gsb [data-pq]')].map(b => b.textContent.split(' ')[0]).join(',') === '¼,⅓,½,¾,1'), 'satuan kg: pilihan harga untuk ¼ ⅓ ½ ¾ 1 kg');
  await p.fill('#bnn', 'Meses'); await p.click('#gsb [data-pq="0.5"]'); await p.fill('#bnh', '13000'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.getElementById('bnn').value === 'Meses' && /26\.000 per kg/.test(document.getElementById('bpqi2').textContent)), 'isi ½ kg Rp13.000: nama tetap, terlihat Rp26.000 per kg');
  await p.click('#gsb [data-a="ok"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const b = db.bahan.find(x => x.name === 'Meses'); return b && b.unit === 'kg' && b.price === 26000 }), 'bahan baru tersimpan Rp26.000 per kg');
  await p.evaluate(() => bAdd()); await p.waitForTimeout(150); await p.fill('#bnn', 'Vanili'); await p.click('#gsb [data-u="gram"]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.querySelector('#gsb [data-pq][aria-pressed="true"]').textContent.startsWith('100')), 'satuan gram: bawaan harga untuk 100 gram');
  await p.fill('#bnh', '2500'); await p.click('#gsb [data-a="ok"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const b = db.bahan.find(x => x.name === 'Vanili'); return b && b.unit === 'gram' && b.price === 25 }), '100 gram Rp2.500 tersimpan Rp25 per gram');
  await p.evaluate(() => gsClose());

  console.log('— header');
  ok(await p.evaluate(() => { tab(0); const h = document.getElementById('hd'), sub = document.getElementById('sub'); return !h.querySelector('#eye') && getComputedStyle(sub).whiteSpace === 'nowrap' }), 'tombol tema tidak di header lagi (ada di Pengaturan), tulisan bawah nama usaha satu baris');

  console.log('— bar keranjang Stok di bawah');
  await p.evaluate(() => { tab(3); try { seg(6) } catch (e) { } bTap('b1') }); await p.waitForTimeout(400);
  const bar = await p.evaluate(() => { const e = document.getElementById('bcart'); const r = e.getBoundingClientRect(); return { pos: getComputedStyle(e).position, bottom: r.bottom } });
  ok(bar.pos === 'fixed' && bar.bottom > 844 - 140, 'bar Belanja sekarang menempel di bawah (di atas tab), walau bahannya sedikit');

  console.log('— Nota baru tidak berkedip');
  await p.evaluate(() => { gsClose(); notaOpen() }); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__row = document.querySelector('#gsb .klr') });
  for (let i = 0; i < 3; i++) await p.click('#gsb [data-np="p1"]');
  await p.waitForTimeout(200);
  ok(await p.evaluate(() => window.__row.isConnected && window.__row.querySelector('.kst b').textContent === '3' && /30\.000/.test(document.querySelector('#gsb [data-a="go"]').textContent)), 'ketuk + berkali-kali: lembar tidak dimuat ulang, jumlah & total ikut berubah');
  await p.evaluate(() => gsClose());

  console.log('— teks struk');
  await p.evaluate(() => stxSetup()); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.getElementById('stxe').readOnly && document.querySelector('#gsb .stc').hidden), 'teks struk: awalnya terkunci, ada tombol Ubah teks');
  await p.click('#gsb [data-a="ed"]'); await p.waitForTimeout(150);
  await p.click('#gsb .stc[data-for="stxs"] button >> nth=0'); await p.fill('#stxe', 'Terima kasih, selamat menikmati!');
  ok(/Selamat menikmati/.test(await p.evaluate(() => document.getElementById('stxp').innerText)), 'pratinjau struk ikut berubah');
  await p.click('#gsb [data-a="sv"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { NQ = { p1: 2 }; NPAY = 0; const t = notaTxt(notaData()); return db.stx.s === 'Selamat menikmati' && /_Selamat menikmati_/.test(t) && /Terima kasih, selamat menikmati!$/.test(t) }), 'Simpan & terapkan: dipakai di nota WhatsApp');
  await p.evaluate(() => gsClose());

  console.log('— asisten');
  await p.evaluate(() => botOpen()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('#ais .amon')).display === 'none'), 'tidak ada geser bulan lagi');
  const ask = async q => { await p.evaluate(q => chatAsk(q), q); await p.waitForTimeout(900); return p.evaluate(() => { const L = document.querySelectorAll('#chat .msg.b'); return L[L.length - 1].innerText }) };
  const prevM = await p.evaluate(() => BL[new Date().getMonth() ? new Date().getMonth() - 1 : 11]);
  let a = await ask('omset bulan ' + prevM.toLowerCase() + ' berapa?');
  ok(new RegExp('Omset ' + prevM).test(a), 'tanya "omset bulan ' + prevM + '": jawab pakai data ' + prevM);
  a = await ask('untung bulan lalu?'); console.log('    > ' + a.slice(0, 160)); ok(new RegExp('Laba bersih ' + prevM).test(a), 'tanya "bulan lalu": pakai bulan lalu');
  ok(await p.evaluate(() => yy === new Date().getFullYear() && mm === new Date().getMonth()), 'bulan di dasbor tidak ikut berubah');
  a = await ask('cara pasang qris gimana?'); ok(/QRIS usaha/.test(a), 'tanya cara pakai aplikasi (QRIS)');
  a = await ask('cara catat pengeluaran'); ok(/Catat/.test(a) && !/Akun Google/.test(a), 'pertanyaan cara catat pengeluaran tidak salah tangkap');
  a = await ask('cek angka bulan ' + prevM.toLowerCase() + ' yang tidak cocok'); ok(/kelebihan angka nol/.test(a), 'cek angka: menemukan omset yang kelebihan angka nol');
  a = await ask('omset hari ini berapa?'); ok(/Belum ada catatan|omset/.test(a), 'tanya hari ini');
  await p.evaluate(() => botClose());

  console.log('— QRIS dengan PIN pemilik');
  ok(await p.evaluate(async () => { db.qris = { p: '000201', nm: 'Toko' }; ownPut({ h: await pinMake('1357'), len: 4 }); qrisSetup(); const r = LK.m === 'ogate' && !document.getElementById('lock').hidden; OWN.g = null; lockHide(); return r }), 'ganti QRIS: minta PIN pemilik');
  ok(await p.evaluate(() => { const t = document.getElementById('toast'); toast('Tes'); return ['rgb(21, 26, 94)', 'rgb(30, 39, 132)', 'rgb(17, 17, 17)', 'rgb(242, 242, 245)'].includes(getComputedStyle(t).backgroundColor) }), 'pesan singkat bergaya kartu');

  ok(native.length === 0, 'tidak ada dialog bawaan HP: ' + native.join(' | '));
  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  console.log('SEMUA TES FITUR LULUS');
  await b.close();
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
