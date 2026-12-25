// Tes perbaikan 04-12 o: profil usaha bisa dibuka dari kartu usaha & Pengaturan dan nama bisa diganti tanpa terlempar,
require('./_tema_kunci.cjs');
// riwayat nota per pelanggan (berhasil/gagal, filter tanggal, cetak per nota, simpan 7 hari), konfirmasi "Belanja sekarang"
// + rincian belanja di laporan harian, kartu target tiang vertikal (sisi belakang: input bebas, harian/bulanan, stepper).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript', '.wav': 'audio/wav' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ path: f, contentType: ty }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
async function open(b, init) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialog bawaan: ' + d.message()); d.dismiss() });
  await p.route('https://bisnisku.test/**', require('./_tema_kunci.cjs')(serve, ROOT));
  await p.addInitScript(init || (() => { localStorage.setItem('bisnisku-r1', '1') }));
  await p.goto(APP); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; db.coach = { off: 1 }; save() });
  return p;
}
const vis = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return !!(e && e.getClientRects().length && !e.closest('[hidden]')) }, s);

(async () => {
  const b = await chromium.launch();
  let p = await open(b);

  // ===== Profil usaha =====
  await p.evaluate(() => { db.prof = { name: 'Molen' }; save(); prof(); tab(0) });
  await p.click('#nm'); await p.waitForTimeout(400); await p.click('#accset'); await p.waitForTimeout(700);
  ok(await vis(p, '#sp-prof'), 'kartu usaha → "Atur nama & foto usaha ini" langsung membuka Profil usaha');
  await p.click('#pnb'); await p.fill('#pnm', 'Molen Josjis'); await p.click('#pnb'); await p.waitForTimeout(400);
  await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => db.prof.name === 'Molen Josjis' && $('nm').textContent === 'Molen Josjis') && await vis(p, '#sp-prof'), 'nama usaha diganti, tetap di halaman Profil (tidak terlempar)');
  await p.evaluate(() => { while (closeSub()); tab(4) }); await p.click('[data-sp="prof"]'); await p.waitForTimeout(500);
  ok(await vis(p, '#sp-prof'), 'Pengaturan punya baris Profil usaha');
  await p.evaluate(() => { while (closeSub()); });

  // ===== Riwayat nota per pelanggan =====
  await p.evaluate(() => { db.prod = [{ id: 'a', name: 'Molen', price: 2000, cost: 800 }, { id: 'b', name: 'Piscok', price: 2500 }]; db.kords = {}; db.qris = { p: '00020101021126570011ID.DANA.WWW011893600915300000000000215000000000000000303UMI51440014ID.CO.QRIS.WWW0215ID10200000000000303UMI5204899953033605802ID5909Molen Hjs6007Jakarta61051234562070703A016304ABCD', nm: 'Molen' }; save(); tab(5) });
  await p.waitForTimeout(400);
  await p.click('#kas2 .kt[data-k="a"]'); await p.click('#kas2 .kt[data-k="a"]'); await p.click('#kqr'); await p.waitForTimeout(400);
  await p.click('#gsb [data-gx="1"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const A = db.kords[todayK()]; return A.length === 1 && A[0].st === 'gagal' && A[0].tot === 4000 && /QRIS/.test(A[0].why) && kOrdSum().q === 2 }), 'QRIS ditutup tanpa dibayar: tercatat GAGAL, pesanan tetap ada untuk dicoba lagi');
  await p.click('#ktn'); await p.waitForTimeout(300); await p.click('#gsb [data-kp]'); await p.click('#gsb [data-a="go"]'); await p.waitForTimeout(400); await p.evaluate(() => gsClose());
  ok(await p.evaluate(() => { const A = db.kords[todayK()]; return A.length === 2 && A[1].st === 'ok' && A[1].m === 'tunai' && kOrdSum().q === 0 }), 'dibayar tunai: tercatat BERHASIL');
  await p.click('#kas2 .kt[data-k="b"]'); await p.evaluate(() => kTap('b', -1)); await p.evaluate(() => kTap('a', -1));
  ok(await p.evaluate(() => { const A = db.kords[todayK()]; return A.length === 4 && A[2].st === 'gagal' && A[2].m === 'batal' && /sebelum dibayar/.test(A[2].why) && A[3].st === 'gagal' && /setelah tercatat/.test(A[3].why) }), 'produk dibatalkan sebelum bayar / dikurangi setelah tercatat: keduanya tercatat GAGAL');
  await p.evaluate(() => kTap('a', -1));
  ok(await p.evaluate(() => { const A = db.kords[todayK()]; return A.length === 4 && A[3].L[0].q === 2 }), 'beberapa pengurangan dalam 1 menit digabung jadi 1 catatan');
  await p.evaluate(() => { NQ = { b: 2 }; NPAY = 0; NADD = false; notaDone() });
  ok(await p.evaluate(() => { const A = db.kords[todayK()]; const o = A[A.length - 1]; return o.m === 'nota' && o.st === 'ok' && o.tot === 5000 }), 'nota manual ikut tercatat di riwayat');
  await p.evaluate(() => { tab(0); notaHist() }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.querySelectorAll('#gsb .nhn').length === 5 && document.querySelectorAll('#gsb .nhn.bad').length === 3 && /2 berhasil/.test(document.querySelector('#gsb .nhs').innerText)), 'riwayat nota: tiap pelanggan 1 nota, status Berhasil/Gagal');
  ok(await p.evaluate(() => !document.querySelector('#gsb [data-del],#gsb .dng')), 'tidak ada tombol hapus nota (karyawan tidak bisa menghilangkan transaksi)');
  await p.click('#gsb [data-nf="y"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelectorAll('#gsb .nhn').length === 0 && /Belum ada nota/.test($('gsb').innerText)), 'filter Kemarin: kosong');
  await p.evaluate(() => { const y = dk2(new Date(Date.now() - 864e5)), o8 = dk2(new Date(Date.now() - 8 * 864e5)), o6 = dk2(new Date(Date.now() - 6 * 864e5)); db.kords[y] = [{ no: 9, t: Date.now() - 864e5, tot: 7000, m: 'qris', L: [{ n: 'Molen', q: 3, p: 2000, t: 6000 }], st: 'ok' }]; db.kords[o8] = [{ no: 1, t: Date.now() - 8 * 864e5, tot: 1, m: 'qris', L: [], st: 'ok' }]; db.kords[o6] = [{ no: 2, t: Date.now() - 6 * 864e5, tot: 1, m: 'qris', L: [], st: 'ok' }]; notaHist() });
  ok(await p.evaluate(() => !db.kords[dk2(new Date(Date.now() - 8 * 864e5))] && !!db.kords[dk2(new Date(Date.now() - 6 * 864e5))]), 'riwayat lebih dari 7 hari terhapus otomatis');
  await p.click('#gsb [data-nf="w"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelectorAll('#gsb .nhn').length === 7), 'filter 7 hari terakhir');
  await p.click('#gsb [data-nf="c"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { const y = dk2(new Date(Date.now() - 864e5)); $('nha').value = y; $('nhb').value = y; $('nha').dispatchEvent(new Event('change')) }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelectorAll('#gsb .nhn').length === 1 && /0009/.test($('gsb').innerText)), 'filter Custom (dari–sampai)');
  await p.click('#gsb [data-nf="d"]'); await p.waitForTimeout(300);
  await p.click('#gsb .nhn.bad'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /Transaksi gagal/.test($('gsb').innerText) && /Tidak masuk omset/.test($('gsb').innerText)), 'ketuk nota gagal: detail + alasan, tidak masuk omset');
  // cetak semua: satu kiriman, per pelanggan (dipotong per nota)
  await p.evaluate(() => { window.__prn = []; window.BisnisAndroid = Object.assign(window.BisnisAndroid || {}, { prnSend: (t, a, port, b64) => { window.__prn.push(atob(b64)); setTimeout(() => window.onPrint(true), 10) } }); db.prn = { t: 'net', h: '10.0.0.9' }; notaHist() }); await p.waitForTimeout(300);
  await p.click('#gsb [data-a="prn"]'); await p.waitForTimeout(500);
  const pr = await p.evaluate(() => { const s = window.__prn[0] || ''; return { n: window.__prn.length, cuts: s.split('\x1dVB').length - 1, gagal: (s.match(/TRANSAKSI GAGAL/g) || []).length } });
  ok(pr.n === 1 && pr.cuts === 5 && pr.gagal === 3, 'cetak 5 nota sekaligus: tiap pelanggan dipotong sendiri, yang gagal diberi tanda (' + JSON.stringify(pr) + ')');
  await p.evaluate(() => { window.__sv = []; saveBlob = (b, n) => window.__sv.push(n); notaHist() }); await p.click('#gsb [data-a="img"]'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => window.__sv.length === 1 && /^Nota-/.test(window.__sv[0])), 'simpan gambar: semua nota disusun memanjang per pelanggan');
  await p.evaluate(() => gsClose());

  // ===== Belanja sekarang: konfirmasi dulu =====
  await p.evaluate(() => { db.bahan = [{ id: 'tp', name: 'Tepung', unit: 'kg', price: 15000, stock: 0, min: 0 }, { id: 'mn', name: 'Minyak', unit: 'liter', price: 20000 }]; db.buy = []; const k = todayK(); db.days[k] = { omset: 500000 }; save(); BC = { tp: 2, mn: 1 }; tab(3); seg(6) });
  await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('[data-bgo]').click()); await p.waitForTimeout(300);
  ok(await vis(p, '#bcf') && /Catat belanja Rp50\.000\?/.test(await p.evaluate(() => $('bcf').innerText)) && await p.evaluate(() => !(db.days[todayK()].modal > 0)), 'Belanja sekarang: muncul konfirmasi dulu, belum masuk modal');
  ok(await p.evaluate(() => { const t = $('bcf').innerText; return /Tepung/.test(t) && /2 kg/.test(t) && /Minyak/.test(t) && /Catat ke tabel saja/.test(t) && /Catat & kirim ke Telegram/.test(t) && /Tutup \(Batal\)/.test(t) }), 'konfirmasi: rincian bahan + 3 tombol');
  await p.click('#bcf [data-bc="0"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !$('bcf') && !(db.days[todayK()].modal > 0) && Object.keys(BC).length === 2), 'Tutup (Batal): tidak ada yang dicatat, keranjang tetap');
  await p.evaluate(() => document.querySelector('[data-bgo]').click()); await p.waitForTimeout(300); await p.click('#bcf [data-bc="1"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => db.days[todayK()].modal === 50000 && db.buy.length === 2), 'Catat ke tabel saja: masuk Modal belanja hari ini');
  ok(await p.evaluate(() => { const L = buyLines(todayK()); return L.length === 2 && L[0].n === 'Tepung' && L[0].q === 2 && L[0].u === 'kg' && L[0].t === 30000 }), 'rincian belanja hari ini tersimpan (nama, jumlah, satuan, subtotal)');

  // ===== Target: tidak ada di Dasbor; hanya di Pembukuan kalau fitur dinyalakan =====
  await p.evaluate(() => { const n = new Date(), k2 = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0'); db.tgm[k2] = { m: 2000000, d: 0 }; save(); tab(0) }); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !document.querySelector('#dtgt')), 'Dasbor: tidak ada kartu target');
  await p.evaluate(() => { tab(1); renTarD() }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const e = document.getElementById('ptarD'); return e.hidden && e.innerHTML === '' }), 'fitur target mati (bawaan): Pembukuan tidak menampilkan target');
  await p.evaluate(() => { tab(4); openSub('fit') }); await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('fttg').click()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => db.feat && db.feat.target === true), 'saklar Fitur tambahan menyalakan target');
  await p.evaluate(() => { document.querySelectorAll('.subp').forEach(e => { e.hidden = true }); tab(1); renTarD() }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !!document.querySelector('#ptarD svg.tgch') && /Target/.test(document.getElementById('ptarD').innerText)), 'Pembukuan: grafik omset dengan garis target tampil');
  await p.click('[data-tv="B"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /dari target Rp2\.000\.000/.test(document.getElementById('ptarD').innerText) && !!document.querySelector('#ptarD line[stroke-dasharray]')), 'tampilan bulanan: omset terkumpul dari target, garis putus-putus');
  await p.click('#tgat'); await p.waitForTimeout(300);
  await p.fill('#xtd', '200000'); await p.fill('#xtm', '250000000'); await p.click('#tgsD'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => { const n = new Date(), k2 = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0'); return db.tgm[k2].m === 250000000 && db.tgm[k2].d === 200000 }), 'atur target harian dan bulanan (Rp250 juta tersimpan)');

  console.log('— Riwayat nota: data lama tetap aman');
  await p.evaluate(() => { const k = todayK(); db.kords = db.kords || {}; db.kords[k] = (db.kords[k] || []).concat([{ no: 99, tot: 12000, m: 'tunai' }, { no: 100, tot: 5000, m: 'qris', L: [{ n: 'Molen', q: 1, p: 5000 }] }]); save(); tab(0); notaHist() });
  await p.waitForTimeout(500);
  ok(await p.evaluate(() => !!document.querySelector('.nhn') && /No\. 0099/.test(document.getElementById('gsb').innerText) && /Rp5\.000/.test(document.getElementById('gsb').innerText)), 'nota lama tanpa jam/rincian tetap tampil tanpa error');
  await p.evaluate(() => gsClose()); await p.waitForTimeout(300);

  console.log('— Laporan Telegram: format teks / gambar');
  await p.evaluate(() => { TG_API = 'https://bisnisku.test/tgapi/'; const k = todayK(); db.prof = Object.assign(db.prof || {}, { name: 'Molen Hanif' }); db.days[k] = Object.assign(db.days[k] || {}, { omset: 850000, modal: 24000 });
    db.bahan = [{ id: 'bt1', name: 'Tepung', unit: 'kg', price: 12000 }]; db.buy = [{ date: k, bid: 'bt1', qty: 2, total: 24000, m: 1 }]; db.tgr = { on: true, t: '21:00', chats: [{ c: '1', n: 'Hanif', at: Date.now() }] }; save(); tab(4); openSub('tg') });
  await p.waitForTimeout(700);
  ok(await p.evaluate(() => /Omzet/.test($('tgpv').innerText) && /Tepung/.test($('tgpv').innerText) && !!$('tgpv').querySelector('i')), 'teks biasa: contoh tampil, rincian belanja miring');
  const pt = await p.evaluate(() => tgPayload(todayK()));
  ok(pt.html === 1 && pt.fmt === 'txt' && /<b>/.test(pt.text) && /<i>/.test(pt.text) && !pt.img && pt.sub === 1, 'kirim teks: HTML aman, rincian miring, tanpa gambar');
  await p.click('#tgdt'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => db.tgr.det === false && /<blockquote expandable>/.test(tgPayload(todayK()).text)), 'rincian dimatikan: rincian dilipat (ketuk untuk buka di Telegram)');
  await p.click('#tgdt'); await p.click('#tgfs [data-tf="img"]'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => db.tgr.fmt === 'img' && !!$('tgpv').querySelector('canvas.tgimg') && !!document.querySelector('[data-thc]') && !!$('tghn')), 'gambar struk: pratinjau gambar, pilihan warna & nama');
  await p.click('#tgeu'); await p.waitForTimeout(200);
  await p.click('[data-thc]:last-child'); await p.fill('#tghn', 'Molen Enak'); await p.dispatchEvent('#tghn', 'change'); await p.click('#tges'); await p.waitForTimeout(400);
  const pi = await p.evaluate(() => { const x = tgPayload(todayK()); return { fmt: x.fmt, a: (x.img || '').slice(0, 8), b: (x.img2 || '').slice(0, 8), hc: db.tgr.hc, hn: db.tgr.hn } });
  ok(pi.fmt === 'img' && pi.a === 'iVBORw0K' && pi.b === 'iVBORw0K' && pi.hc && pi.hn === 'Molen Enak', 'kirim gambar: PNG dengan & tanpa rincian, warna & nama tersimpan');
  await p.click('#tgfs [data-tf="txt"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => db.tgr.fmt === 'txt' && !$('tgpv').querySelector('canvas')), 'kembali ke teks biasa');
  await p.evaluate(() => { while (closeSub()); });

  ok(!errors.length, 'tanpa error halaman' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('SEMUA TES PERBAIKAN LULUS'); await b.close();
})().catch(e => { console.error(e.message); process.exit(1) });
