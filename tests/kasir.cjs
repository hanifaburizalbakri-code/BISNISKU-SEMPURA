// Tes kasir per pelanggan: pesanan, Jadikan omset, QRIS (pasang dari foto + nominal otomatis), tunai + kembalian, struk & printer, bar tidak berubah tinggi.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
// pustaka QR dari node_modules (di APK ada di lib/)
const findLib = rel => { for (const base of [process.env.LIBNM, path.join(ROOT, 'node_modules'), path.join(process.cwd(), 'node_modules')].filter(Boolean)) { const f = path.join(base, rel); if (fs.existsSync(f)) return f } throw new Error('pustaka tidak ada: ' + rel + ' (npm install jsqr@1.4.0 qrcode-generator@1.4.4)') };
const LIB = { '/lib/jsQR.js': findLib('jsqr/dist/jsQR.js'), '/lib/qrcode.js': findLib('qrcode-generator/qrcode.js') };
const serve = route => { const u = new URL(route.request().url()); if (LIB[u.pathname]) return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(LIB[u.pathname]) }); const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript', '.wav': 'audio/wav' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ty, body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', serve);
  await p.route('https://cdn.jsdelivr.net/**', r => r.abort());
  await p.addInitScript(() => {
    window.__prn = [];
    const b64e = s => btoa(unescape(encodeURIComponent(s))), b64d = s => decodeURIComponent(escape(atob(s)));
    window.BisnisAndroid = { enc: s => 'K' + b64e(s), dec: s => { try { return b64d(s.slice(1)) } catch (e) { return '' } }, prnList: () => setTimeout(() => window.onPrnList(JSON.stringify([{ n: 'RPP02N', a: '00:11:22:33:44:55' }])), 30), prnSend: (t, a, port, b64) => { window.__prn.push({ t, a, b64 }); setTimeout(() => window.onPrint(true), 30) } };
    localStorage.setItem('bisnisku-r1', '1');
  });
  await p.goto(APP); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; db.kasAuto = true; db.prof = Object.assign(db.prof || {}, { name: 'Molen Josjis' }); db.prod = [{ id: 'a', name: 'Pisang Molen', price: 10000 }, { id: 'b', name: 'Piscok', price: 5000 }]; save(); tab(5) }); await p.waitForTimeout(1600);
  const bar = () => p.evaluate(() => { const b = document.querySelector('#kas2 .kbar2'); return { h: Math.round(b.getBoundingClientRect().height), ord: b.querySelector('.kbo').innerText.replace(/\s+/g, ' '), day: b.querySelector('.kday').innerText.replace(/\s+/g, ' '), dis: ['kqr', 'ktn', 'kgo'].map(i => document.getElementById(i).disabled) } });
  const tap = async id => { await p.click(`#kas2 [data-k="${id}"]`); await p.waitForTimeout(120) };
  const gs = () => p.evaluate(() => document.getElementById('gs').hidden ? '' : document.getElementById('gsb').innerText);

  console.log('— kasir per pelanggan');
  let s0 = await bar();
  ok(/Pesanan baru/.test(s0.ord) && /Rp0/.test(s0.ord) && s0.dis.every(Boolean), 'awal: Pesanan baru Rp0, tombol bayar pudar');
  await tap('a'); await tap('a');
  let s1 = await bar();
  ok(/2 porsi/.test(s1.ord) && /20\.000/.test(s1.ord) && /20\.000/.test(s1.day) && !s1.dis[0], 'ketuk 2× molen: pesanan ini Rp20.000, hari ini Rp20.000');
  ok(s1.h === s0.h, 'tinggi bar tetap (' + s0.h + 'px) walau ada pesanan');
  await p.click('#kas2 [data-k="b"]'); await p.waitForTimeout(350);
  const fl = await p.evaluate(() => { const f = document.querySelector('.kfly'); if (!f) return null; const r = f.getBoundingClientRect(); return { y: r.top } });
  const srcY = await p.evaluate(() => document.querySelector('#kas2 [data-k="b"]').getBoundingClientRect().top);
  ok(fl && fl.y !== srcY, 'animasi: foto produk sedang melayang ke bar (' + Math.round(fl ? fl.y : 0) + 'px)');
  await p.waitForTimeout(900);
  ok(await p.evaluate(() => !document.querySelector('.kfly')), 'animasi selesai & hilang sendiri (± 0,9 detik, pelan)');
  await p.click('#kun'); await p.waitForTimeout(150);
  await p.click('#kgo'); await p.waitForTimeout(200);
  let s2 = await bar();
  ok(/Rp0/.test(s2.ord) && /20\.000/.test(s2.day) && s2.h === s0.h, 'Jadikan omset: pesanan kembali Rp0, hari ini tetap Rp20.000, bar tidak berubah tinggi');
  ok(await p.evaluate(() => { const k = todayK(), A = db.kords[k].filter(o => o.st !== 'gagal'); return A.length === 1 && A[0].tot === 20000 && A[0].m === 'manual' }), 'pesanan tersimpan di riwayat (manual)');
  ok(await p.evaluate(() => { const k = todayK(), G = db.kords[k].filter(o => o.st === 'gagal'); return G.length === 1 && G[0].m === 'batal' }), 'ketukan yang dibatalkan ikut tercatat sebagai GAGAL di riwayat nota');
  ok(await p.evaluate(() => { const k = todayK(), c = dcols().filter(c => c.id === 'omset')[0] || dcols().filter(c => c.type === 'in')[0]; return db.days[k][c.id] === 20000 }), 'omset hari ini = Rp20.000');

  console.log('— undo ikut mengurangi pesanan');
  await tap('b'); await p.click('#kun'); await p.waitForTimeout(150);
  let s3 = await bar(); ok(/Rp0/.test(s3.ord) && /20\.000/.test(s3.day), 'batal ketukan terakhir: pesanan & hari ini kembali');

  console.log('— QRIS');
  ok(await p.evaluate(() => crc16('123456789') === '29B1'), 'CRC16 QRIS sesuai standar (29B1)');
  const stat = await p.evaluate(() => { const body = '00020101021126570011ID.DANA.WWW011893600915300000000002091234567890303UMI51440014ID.CO.QRIS.WWW0215ID10200000000010303UMI5204581253033605802ID5912MOLEN JOSJIS6007BANDUNG61054011162070703A01'; return body + '6304' + crc16(body + '6304') });
  ok(await p.evaluate(s => { const r = qrisParse(s); return r.ok && r.nm === 'MOLEN JOSJIS' && r.nmid === 'ID1020000000001' && !r.dyn }, stat), 'baca QRIS statis: nama merchant & NMID');
  ok(await p.evaluate(() => !qrisParse('https://contoh.com').ok && qrisParse('https://contoh.com').err === 'bukan'), 'QR biasa ditolak (bukan QRIS)');
  ok(await p.evaluate(s => !qrisParse(s.slice(0, -1) + (s.slice(-1) === 'A' ? 'B' : 'A')).ok, stat), 'QRIS rusak (CRC salah) ditolak');
  const dyn = await p.evaluate(s => { const d = qrisDyn(s, 15000), r = qrisParse(d), T = tlv(d), M = {}; T.forEach(e => M[e[0]] = e[1]); return { ok: r.ok, dyn: r.dyn, amt: M['54'], order: T.map(e => e[0]).join(',') } }, stat);
  ok(dyn.ok && dyn.dyn && dyn.amt === '15000' && /53,54,58/.test(dyn.order), 'QRIS nominal: tag 54 = 15000, sebelum 58, CRC benar');
  await tap('a'); await tap('b');
  await p.click('#kqr'); await p.waitForTimeout(200);
  ok(/Pasang QRIS usahamu/.test(await gs()), 'belum ada QRIS: muncul ajakan pasang QRIS');
  // buat gambar QRIS lalu "pilih dari galeri"
  await p.evaluate(async s => { await needLib('qrgen'); const q = qrcode(0, 'M'); q.addData(s); q.make(); const img = new Image(); img.src = q.createDataURL(6, 4); await img.decode(); const c = document.createElement('canvas'); c.width = img.width + 200; c.height = img.height + 300; const g = c.getContext('2d'); g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 100, 150); const blob = await new Promise(r => c.toBlob(r, 'image/png')); window.__qf = new File([blob], 'qris.png', { type: 'image/png' }) }, stat);
  await p.evaluate(() => qrisRead(window.__qf, () => kQris()));
  await p.waitForFunction(() => /QRIS terbaca/.test(document.getElementById('gsb').innerText), null, { timeout: 8000 });
  ok(/MOLEN JOSJIS/.test(await gs()) && /ID1020000000001/.test(await gs()), 'QRIS dari foto terbaca, tampil nama & NMID untuk dicek');
  await p.click('#gsb [data-a="ok"]'); await p.waitForTimeout(500);
  let g1 = await gs();
  ok(/Bayar pakai QRIS/.test(g1) && /Rp15\.000/.test(g1), 'setelah simpan, langsung tampil QRIS Rp15.000 (pesanan ini saja)');
  await p.waitForSelector('#qrb img', { timeout: 5000 });
  const shown = await p.evaluate(async () => { const im = document.querySelector('#qrb img'); await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); await needLib('jsqr'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height); const r = jsQR(d.data, c.width, c.height); return r && r.data });
  ok(!!shown, 'kode QR di layar bisa di-scan');
  ok(await p.evaluate(s => { const r = qrisParse(s); const M = {}; tlv(s).forEach(e => M[e[0]] = e[1]); return r.ok && M['54'] === '15000' }, shown), 'isi QR terverifikasi: nominal 15000');
  await p.click('#gsb [data-a="paid"]'); await p.waitForTimeout(300);
  let g2 = await gs();
  ok(/Pembayaran selesai/.test(g2) && /QRIS/.test(g2) && /Rp15\.000/.test(g2), 'Sudah dibayar: layar selesai + tawaran struk');
  let s4 = await bar(); ok(/Rp0/.test(s4.ord) && /35\.000/.test(s4.day) && s4.h === s0.h, 'pesanan kosong lagi, hari ini Rp35.000');

  console.log('— struk ke printer');
  await p.click('#gsb [data-a="prn"]'); await p.waitForTimeout(300);
  ok(/Printer struk/.test(await gs()) && /RPP02N/.test(await gs()), 'printer belum diatur: muncul daftar printer Bluetooth');
  await p.click('#gsb .prr'); await p.click('#gsb [data-x="save"]'); await p.waitForTimeout(500);
  const pr = await p.evaluate(() => window.__prn.map(x => ({ a: x.a, t: atob(x.b64) })));
  ok(pr.length === 1 && pr[0].a === '00:11:22:33:44:55' && /TOTAL/.test(pr[0].t) && /15\.000/.test(pr[0].t) && /QRIS/.test(pr[0].t) && /Molen Josjis/i.test(pr[0].t), 'struk terkirim ke printer: nama toko, total, cara bayar');
  ok(pr[0].t.replace(/\x1b(@|[a!][\s\S])/g, '').replace(/\x1dV[\s\S]{2}/g, '').split('\n').every(l => l.length <= 32), 'baris struk muat kertas 58 mm (32 huruf)');
  await p.evaluate(() => gsClose());

  console.log('— tunai');
  await tap('a');
  await p.click('#ktn'); await p.waitForTimeout(200);
  ok(/Bayar tunai/.test(await gs()) && /Uang pas/.test(await gs()), 'Tunai: total pesanan + pilihan uang');
  await p.click('#gsb [data-kp="20000"]'); await p.waitForTimeout(100);
  ok(/Kembalian\s*Rp\s?10\.000/.test(await gs()), 'uang Rp20.000 → kembalian Rp10.000');
  await p.click('#ktgo'); await p.waitForTimeout(300);
  const g3 = await gs();
  ok(/Pembayaran selesai/.test(g3) && /Kembalian/.test(g3) && /10\.000/.test(g3), 'selesai tunai: struk menampilkan kembalian');
  await p.evaluate(() => gsClose());
  await p.click('#kmore'); await p.waitForTimeout(200);
  const g4 = await gs();
  ok(/3 pesanan/.test(g4) && /QRIS Rp15\.000/.test(g4) && /Tunai Rp10\.000/.test(g4), 'riwayat pesanan hari ini: jumlah & rincian QRIS/tunai');
  await p.evaluate(() => gsClose());

  console.log('— ganti QRIS perlu PIN kalau kunci aktif');
  ok(await p.evaluate(() => { localStorage.setItem('bisnisku-pin', 'x'); qrisSetup(); const shown = !document.getElementById('lock').hidden; SECG = null; lockHide(); localStorage.removeItem('bisnisku-pin'); return shown }), 'QRIS sudah ada + PIN aktif: minta PIN dulu');

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  console.log('SEMUA TES KASIR LULUS');
  await b.close();
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
