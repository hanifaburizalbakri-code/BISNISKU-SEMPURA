// Tes versi 168: Laporan keuangan (Arus kas, Neraca, Alat) paket Max, mati secara bawaan.
// Angka dihitung ulang dengan tangan di sini, bukan dari kode aplikasi. Dasbor tidak boleh berubah.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream'; route.fulfill({ status: 200, contentType: ty, body: fs.readFileSync(f) }) };
const errors = [];
let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
function eq(a, b, m) { ok(a === b, m + ' (' + a + ' = ' + b + ')'); }
async function open(b, w, scheme) {
  const p = await b.newPage({ viewport: { width: w || 390, height: 844 }, colorScheme: scheme || 'light' });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept());
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(() => { if (!sessionStorage.getItem('t')) { localStorage.clear(); sessionStorage.setItem('t', '1'); localStorage.setItem('bisnisku-r1', '1') } });
  await p.goto(APP); await p.waitForTimeout(2600);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); save() });
  return p;
}
/* data tetap di tahun 2024 supaya tidak tergantung tanggal hari ini */
const DATA = () => {
  db.days['2024-06-10'] = { omset: 1000000, modal: 300000, ops: 50000 };
  db.days['2024-07-12'] = { omset: 2000000, modal: 500000 };
  db.days['2024-08-09'] = { omset: 800000, modal: 200000 };
  db.mv['2024-06'] = Object.assign(db.mv['2024-06'] || {}, { sewa: 100000 });
  db.mv['2024-07'] = Object.assign(db.mv['2024-07'] || {}, { sewa: 100000 });
  db.mv['2024-08'] = Object.assign(db.mv['2024-08'] || {}, { sewa: 100000 });
  db.fin = { s: '2024-06', kas: 2000000, mod: 1500000, utg: 500000, alat: [{ id: 'a1', nama: 'Gerobak', harga: 4000000, umur: 48, tgl: '2024-07-10' }], tx: [{ id: 't1', jenis: 'pinjam', jumlah: 3000000, tgl: '2024-07-15', ket: 'Koperasi' }, { id: 't2', jenis: 'cicil', pokok: 500000, bunga: 20000, tgl: '2024-08-05', ket: '' }, { id: 't3', jenis: 'modal', jumlah: 200000, tgl: '2024-08-20', ket: '' }] };
  save();
};
(async () => {
  const b = await chromium.launch();

  step = 'hitungan';
  let p = await open(b, 390);
  const base = await p.evaluate(() => ({ feat: !!(db.feat && db.feat.fin), fin: db.fin === undefined }));
  ok(base.feat === false && base.fin === true, 'bawaan: fitur mati dan belum ada data keuangan');
  await p.evaluate(DATA);
  const R = await p.evaluate(() => { const S = fxSeries(fxMi('2024-12')); return S.rows.map(r => ({ p: r.p, net: r.net, susut: r.susut, laba: r.laba, kas: r.kas, utg: r.utg, mod: r.mod, V: r.V, aset: r.aset, diff: r.diff, beli: r.beli, masuk: r.masuk, keluar: r.keluar })).concat([{ D: S.D }]) });
  const j = R[1], a = R[2], ag = R[0];
  eq(ag.net, 550000, 'Juni: untung Pembukuan 550.000'); eq(ag.kas, 2550000, 'Juni: uang tersisa 2.550.000'); eq(ag.mod, 2050000, 'Juni: modal 2.050.000');
  eq(j.net, 1400000, 'Juli: untung Pembukuan 1.400.000'); eq(j.susut, 83333, 'Juli: susut gerobak 83.333');
  eq(j.laba, 1316667, 'Juli: untung setelah susut 1.316.667'); eq(j.kas, 2950000, 'Juli: uang tersisa 2.950.000 (beli alat 4jt, pinjaman 3jt)');
  eq(j.V, 3916667, 'Juli: nilai gerobak 3.916.667'); eq(j.utg, 3500000, 'Juli: utang 3.500.000'); eq(j.mod, 3366667, 'Juli: modal 3.366.667'); eq(j.aset, 6866667, 'Juli: total punya 6.866.667');
  eq(a.susut, 83334, 'Agustus: susut 83.334 (pembulatan, jumlah 2 bulan 166.667)'); eq(a.kas, 3130000, 'Agustus: uang tersisa 3.130.000 (cicilan 500rb + bunga 20rb, modal 200rb)');
  eq(a.utg, 3000000, 'Agustus: utang turun jadi 3.000.000'); eq(a.mod, 3963333, 'Agustus: modal 3.963.333'); eq(a.V, 3833333, 'Agustus: nilai gerobak 3.833.333');
  eq(R[6].V, 3500000, 'Desember: nilai gerobak 3.500.000 (contoh yang diberikan)');
  ok(R.slice(0, 7).every(r => r.diff === 0), 'Neraca seimbang di semua bulan (punya = utang + modal)');
  ok(R.slice(0, 7).every(r => r.aset === r.utg + r.mod), 'punya = utang + modal, dihitung ulang');
  // jembatan untung ke uang tersisa
  const br = await p.evaluate(() => { const A = fxPer({ t: 't', y: 2024, m: 0 }), s = A.sum; return { lhs: s.laba + s.susut - s.beli + s.pinj - s.pokok + s.setor, rhs: A.end.kas - A.kas0, d: s.masuk - s.keluar, kas0: A.kas0, kasEnd: A.end.kas } });
  eq(br.lhs, br.rhs, 'jembatan: untung + susut - beli alat + pinjaman - cicilan + modal = perubahan uang tersisa'); eq(br.d, br.rhs, 'uang masuk - uang keluar = perubahan uang tersisa');
  eq(br.kas0, 2000000, 'Tahun 2024: uang tersisa awal = saldo awal'); eq(br.kasEnd, 3130000, 'Tahun 2024: uang tersisa akhir');
  // susut: sisa bulan terakhir, berhenti setelah umur habis
  const su = await p.evaluate(() => { const a = { harga: 1000000, umur: 3, tgl: '2024-01-05' }; return [0, 1, 2, 3, 4, 10].map(k => fxCum(a, fxMi('2024-01') + k - 1 + (k ? 0 : 0))).concat([fxCum({ harga: 4000000, umur: 48, tgl: '2024-07-10' }, fxMi('2028-06')), fxCum({ harga: 4000000, umur: 48, tgl: '2024-07-10' }, fxMi('2034-01'))]) });
  eq(su[1], 333333, 'susut bulan 1 dari 1.000.000 per 3 bulan'); eq(su[2], 666667, 'susut kumulatif bulan 2'); eq(su[3], 1000000, 'bulan terakhir pas habis'); eq(su[4], 1000000, 'setelah umur habis tidak bertambah'); eq(su[6], 4000000, 'gerobak 48 bulan: habis tepat'); eq(su[7], 4000000, 'gerobak: tetap habis jauh sesudahnya');
  // saldo awal tidak cocok -> selisih tetap, ada peringatan
  const im = await p.evaluate(() => { db.fin.kas = 2100000; const A = fxPer({ t: 'b', y: 2024, m: 6 }), w = fxWarn(A), ds = fxSeries(fxMi('2024-12')).rows.map(r => r.diff); db.fin.kas = 2000000; return { w, ds, D: fxSeries(fxMi('2024-12')).D } });
  ok(im.ds.every(d => d === 100000), 'selisih saldo awal tetap 100.000 tiap bulan'); ok(im.w.some(t => t.indexOf('Neraca belum seimbang') === 0), 'peringatan Neraca belum seimbang muncul'); eq(im.D, 0, 'dan hilang setelah saldo dibetulkan');
  const pre = await p.evaluate(() => { db.fin.alat.push({ id: 'a0', nama: 'Kompor', harga: 1200000, umur: 24, tgl: '2024-01-05' }); const S = fxSeries(fxMi('2024-12')), r = S.rows; const out = { V0: S.V0, D: S.D, same: r.every(x => x.diff === S.D), beli: r[0].beli, susut: r[0].susut, kasJun: r[0].kas }; db.fin.alat = db.fin.alat.filter(x => x.id !== 'a0'); return out });
  eq(pre.V0, 950000, 'alat sebelum bulan mulai: nilai awal 950.000 (Jan sampai Mei = 5 x 50.000 sudah disusutkan)'); eq(pre.beli, 0, 'alat lama tidak mengurangi uang'); eq(pre.susut, 50000, 'alat lama tetap disusutkan sejak bulan mulai'); eq(pre.D, 950000, 'selisih saldo awal = nilai alat lama'); ok(pre.same, 'selisih tetap sepanjang bulan');
  const wn = await p.evaluate(() => { const Z = fxPer({ t: 'b', y: 2024, m: 5 }); db.fin.kas = 0; const ng = fxWarn(fxPer({ t: 'b', y: 2024, m: 5 })); db.fin.kas = 2000000; const ok1 = fxWarn(Z); db.fin.tx.push({ id: 'x9', jenis: 'cicil', pokok: 9000000, bunga: 0, tgl: '2024-09-01' }); const ut = fxWarn(fxPer({ t: 'b', y: 2024, m: 8 })); db.fin.tx.pop(); return { ok1, ut } });
  eq(wn.ok1.length, 0, 'tidak ada peringatan kalau semua cocok'); ok(wn.ut.some(t => t.indexOf('Utang minus') === 0), 'peringatan utang minus kalau cicilan melebihi utang');
  // Dasbor tidak berubah
  const dsh = await p.evaluate(() => { const keep = db.fin, f0 = db.feat; db.fin = undefined; db.feat = {}; renDash(); const off = { h: document.getElementById('dash').innerHTML, st: JSON.stringify(stat('2024-07')), p6: JSON.stringify(stat('2024-06')) }; db.fin = keep; db.feat = { fin: true }; renDash(); const on = { h: document.getElementById('dash').innerHTML, st: JSON.stringify(stat('2024-07')), p6: JSON.stringify(stat('2024-06')) }; db.feat = f0 || {}; renDash(); return { off, on } });
  eq(dsh.on.st, dsh.off.st, 'untung Dasbor (stat) Juli sama persis dengan atau tanpa data keuangan'); eq(dsh.on.p6, dsh.off.p6, 'untung Dasbor (stat) Juni sama persis');
  ok(dsh.on.h === dsh.off.h, 'tampilan Dasbor sama persis saat fitur nyala dan mati');
  // cadangan
  const bk = await p.evaluate(() => JSON.stringify(JSON.parse(JSON.stringify(db)).fin) === JSON.stringify(db.fin) && Array.isArray(JSON.parse(JSON.stringify(db)).fin.alat));
  ok(bk, 'data keuangan ikut tersimpan di cadangan');
  // data rusak tidak membuat error
  const bad = await p.evaluate(() => { const keep = db.fin; db.fin = { s: 'rusak', alat: 'x', tx: 5 }; let r1 = fxS(); db.fin = { s: '2024-06', kas: 'abc', mod: -5, utg: null, alat: [null, { tgl: 'x' }, { tgl: '2024-07-01', harga: 'q', umur: 'z' }], tx: [null, { tgl: '2024-07-01', jenis: 'pinjam', jumlah: 'q' }] }; let ok2 = true; try { const A = fxPer({ t: 't', y: 2024, m: 0 }); ok2 = A.end.diff === fxSeries(fxMi('2024-12')).D } catch (e) { ok2 = false } db.fin = keep; return [r1 === '', ok2] });
  ok(bad[0] && bad[1], 'data keuangan rusak tidak membuat error dan tidak menghasilkan angka aneh');
  await p.close();

  step = 'tampilan';
  for (const [w, sch] of [[390, 'light'], [320, 'dark'], [390, 'dark']]) {
    p = await open(b, w, sch);
    await p.evaluate(DATA);
    await p.evaluate(() => { db.theme = sch0(); try { applyTheme() } catch (e) { } function sch0() { return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' } });
    // pengaturan: switch di Fitur tambahan
    await p.evaluate(() => { openSub('fit') }); await p.waitForTimeout(500);
    ok(await p.evaluate(() => document.getElementById('ftfin') && !document.getElementById('ftfin').checked), w + sch + ' switch Arus kas dan Neraca ada dan mati');
    const ptT = await p.evaluate(() => { const r = document.querySelector('label[for="ftfin"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] });
    const hit = await p.evaluate(() => { const r = document.querySelector('label[for="ftfin"]').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e.closest('label[for="ftfin"]') });
    ok(hit, w + sch + ' tidak ada yang menutupi baris switch');
    await p.mouse.click(ptT[0], ptT[1]); await p.waitForTimeout(600);
    ok(await p.evaluate(() => db.feat.fin === true && document.getElementById('ftfin').checked), w + sch + ' ketuk baris: fitur menyala dan tersimpan');
    ok(await p.evaluate(() => !(db.feat.target)), w + sch + ' Target omset tidak ikut berubah');
    await p.evaluate(() => { closeSub(); tab(2) }); await p.waitForTimeout(500);
    const bd = await p.evaluate(() => [...document.querySelectorAll('#p2 [data-fx] .bdg')].map(x => x.textContent).join());
    eq(bd, 'Aktif,Aktif', w + sch + ' menu Pembukuan: dua baris aktif');
    // buka Arus kas lewat ketukan asli
    await p.evaluate(() => { document.querySelector('#p2 [data-fx="kas"]').scrollIntoView({ block: 'center' }) }); await p.waitForTimeout(300);
    const pt = await p.evaluate(() => { const r = document.querySelector('#p2 [data-fx="kas"]').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [r.left + r.width / 2, r.top + r.height / 2, !!e.closest('[data-fx="kas"]')] });
    ok(pt[2], w + sch + ' baris Arus kas bisa diketuk (tidak tertutup)');
    await p.mouse.click(pt[0], pt[1]); await p.waitForTimeout(700);
    await p.evaluate(() => { FXS.m = 'b'; FXS.y = 2024; FXS.mo = 6; fxRender() }); await p.waitForTimeout(300);
    const t1 = await p.evaluate(() => document.getElementById('fxb').innerText);
    ok(/Uang tersisa akhir Juli 2024/.test(t1) && /Rp2\.950\.000/.test(t1), w + sch + ' Arus kas Juli 2024 menampilkan uang tersisa Rp2.950.000');
    ok(/Rp3\.000\.000/.test(t1) && /Rp4\.000\.000/.test(t1), w + sch + ' pinjaman dan beli alat tampil di rincian');
    ok(/Perlu dicek|Semua cocok/.test(t1), w + sch + ' ada satu kotak peringatan di bawah');
    ok(await p.evaluate(() => document.querySelectorAll('#fxb .fxw').length === 1 && document.getElementById('fxb').lastElementChild.classList.contains('fxw')), w + sch + ' kotak peringatan hanya satu dan paling bawah');
    const noEmoji = await p.evaluate(() => !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(document.getElementById('fxb').innerText));
    ok(noEmoji, w + sch + ' tidak ada emoji');
    ok(await p.evaluate(() => !/\b(lu|gua|gue)\b/i.test(document.getElementById('fxb').innerText)), w + sch + ' bahasa netral (tanpa lu atau gua)');
    // tab Neraca
    await p.click('[data-fxt="ner"]'); await p.waitForTimeout(300);
    const t2 = await p.evaluate(() => document.getElementById('fxb').innerText);
    ok(/Rp6\.866\.667/.test(t2) && /Rp3\.916\.667/.test(t2) && /Rp3\.500\.000/.test(t2) && /Rp3\.366\.667/.test(t2), w + sch + ' Neraca Juli: punya, nilai alat, utang, modal sesuai hitungan');
    ok(!/Selisih saldo awal/.test(t2), w + sch + ' tidak ada selisih saat seimbang');
    // tab Alat
    await p.click('[data-fxt="alat"]'); await p.waitForTimeout(300);
    const t3 = await p.evaluate(() => document.getElementById('fxb').innerText);
    ok(/Gerobak/.test(t3) && /Rp3\.916\.667/.test(t3) && /4 tahun/.test(t3) && /Rp83\.333/.test(t3), w + sch + ' Alat: gerobak, umur 4 tahun, susut 83.333, nilai 3.916.667');
    // Tahun
    await p.click('[data-fxt="kas"]'); await p.click('[data-fxm="t"]'); await p.waitForTimeout(300);
    const t4 = await p.evaluate(() => document.getElementById('fxb').innerText);
    ok(/Tahun 2024/.test(t4) && /Uang tersisa akhir tahun 2024/.test(t4) && /Rp3\.130\.000/.test(t4), w + sch + ' mode Tahun: Desember 2024 uang tersisa Rp3.130.000');
    // tidak ada geser samping
    const ov = await p.evaluate(() => { const sp = document.getElementById('sp-fx'); return [sp.scrollWidth, sp.clientWidth, [...document.querySelectorAll('#sp-fx *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1) }).length] });
    ok(ov[0] <= ov[1] && ov[2] === 0, w + sch + ' tidak ada yang keluar layar (' + ov.join('/') + ')');
    // semua tombol di layar bisa diketuk (tidak tertutup)
    const blocked = await p.evaluate(() => [...document.querySelectorAll('#sp-fx button:not([disabled])')].filter(b => { const r = b.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return false; const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(e && b.contains(e)) }).map(b => b.textContent.trim() || b.dataset.fxn));
    eq(blocked.join(), '', w + sch + ' tidak ada tombol yang tertutup');
    // navigasi bulan: tidak bisa lewat bulan sekarang dan tidak sebelum bulan mulai
    await p.evaluate(() => { FXS.m = 'b'; FXS.y = 2024; FXS.mo = 5; fxRender() });
    ok(await p.evaluate(() => document.querySelector('[data-fxn="-1"]').disabled), w + sch + ' tidak bisa mundur sebelum bulan mulai');
    await p.screenshot({ path: '/tmp/fx_' + w + sch + '.png' });
    await p.close();
  }

  step = 'form';
  p = await open(b, 390);
  await p.evaluate(() => { db.feat = { fin: true }; save(); renDash() });
  await p.evaluate(() => { FXS.m = 'b'; const d = new Date(); FXS.y = d.getFullYear(); FXS.mo = d.getMonth(); openSub('fx') }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !!document.getElementById('fxsa')), 'belum ada saldo awal: tampil ajakan Isi saldo awal');
  await p.click('#fxsa'); await p.waitForTimeout(500);
  await p.fill('#fxk', '2000000'); await p.fill('#fxm', '1500000'); await p.fill('#fxu', '500000');
  eq(await p.inputValue('#fxk'), 'Rp2.000.000', 'angka diberi titik ribuan');
  await p.click('#fxsv'); await p.waitForTimeout(700);
  ok(await p.evaluate(() => fxS() !== '' && db.fin.kas === 2000000 && db.fin.mod === 1500000 && db.fin.utg === 500000), 'saldo awal tersimpan');
  ok(await p.evaluate(() => !!document.getElementById('fxcat') && !document.getElementById('sp-fxf').hidden === false), 'kembali ke Laporan keuangan setelah simpan');
  await p.click('#fxcat'); await p.waitForTimeout(500);
  await p.click('[data-fxf="alat"]'); await p.waitForTimeout(500);
  await p.click('#fxsv'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => db.fin.alat.length === 0), 'alat kosong ditolak');
  await p.fill('#fxn', 'Gerobak'); await p.fill('#fxh', '4000000'); await p.fill('#fxa', '4');
  await p.evaluate(() => { document.getElementById('fxt').value = fxS() + '-10'; document.getElementById('fxt').dispatchEvent(new Event('input', { bubbles: true })) });
  const ef = await p.evaluate(() => document.getElementById('fxef').innerText);
  ok(/Pengaruh ke laporan/.test(ef) && /Rp83\.333/.test(ef) && /Tidak berubah/.test(ef), 'kotak Pengaruh ke laporan: susut 83.333 dan untung Dasbor tidak berubah');
  await p.click('#fxsv'); await p.waitForTimeout(700);
  ok(await p.evaluate(() => db.fin.alat.length === 1 && db.fin.alat[0].umur === 48 && db.fin.alat[0].harga === 4000000), 'alat tersimpan, 4 tahun = 48 bulan');
  await p.click('[data-fxf="pinjam"]'); await p.waitForTimeout(500);
  await p.fill('#fxj', '3000000'); await p.evaluate(() => { document.getElementById('fxt').value = fxS() + '-15' });
  await p.click('#fxsv'); await p.waitForTimeout(600);
  await p.click('[data-fxf="cicil"]'); await p.waitForTimeout(500);
  await p.fill('#fxp', '9000000'); await p.evaluate(() => { document.getElementById('fxt').value = fxS() + '-20' });
  await p.click('#fxsv'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => db.fin.tx.filter(t => t.jenis === 'cicil').length === 0), 'cicilan pokok melebihi utang ditolak');
  await p.fill('#fxp', '500000'); await p.fill('#fxi', '20000'); await p.click('#fxsv'); await p.waitForTimeout(600);
  await p.click('[data-fxf="modal"]'); await p.waitForTimeout(500);
  await p.fill('#fxj', '200000'); await p.evaluate(() => { document.getElementById('fxt').value = fxS() + '-21' }); await p.click('#fxsv'); await p.waitForTimeout(600);
  const cnt = await p.evaluate(() => [db.fin.alat.length, db.fin.tx.length, document.querySelectorAll('#fxcb [data-fxd]').length]);
  eq(cnt.join(), '1,3,4', 'riwayat: 1 alat, 3 catatan, 4 baris dengan tombol hapus');
  const dateIn = await p.evaluate(() => { const s = fxS(), a = new Date(+s.slice(0, 4), +s.slice(5, 7) - 2, 10), v = a.getFullYear() + '-' + String(a.getMonth() + 1).padStart(2, '0') + '-10'; return v });
  await p.click('[data-fxf="modal"]'); await p.waitForTimeout(500);
  await p.fill('#fxj', '100000'); await p.evaluate(v => { document.getElementById('fxt').value = v }, dateIn); await p.click('#fxsv'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => db.fin.tx.length === 3), 'catatan sebelum bulan mulai ditolak');
  await p.evaluate(() => closeSub()); await p.waitForTimeout(400);
  // hapus satu catatan lewat tombol asli
  const before = await p.evaluate(() => { const A = fxPer({ t: 'b', y: +fxS().slice(0, 4), m: +fxS().slice(5, 7) - 1 }); return A.end.kas });
  await p.evaluate(() => { const o = document.querySelector('#sp-fxc'); if (o.hidden) openSub('fxc') }); await p.waitForTimeout(500);
  await p.evaluate(() => { document.querySelector('[data-fxd^="t:"]').scrollIntoView({ block: 'center' }) });
  const del = await p.evaluate(() => { const r = document.querySelector('[data-fxd^="t:"]').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [r.left + r.width / 2, r.top + r.height / 2, e === document.querySelector('[data-fxd^="t:"]')] });
  ok(del[2], 'tombol hapus tidak tertutup'); await p.mouse.click(del[0], del[1]); await p.waitForTimeout(500);
  const yes = await p.evaluate(() => { const d = document.getElementById('dlg'); return d && !d.hidden }); ok(yes, 'hapus meminta konfirmasi dulu');
  await p.evaluate(() => { const bt = [...document.querySelectorAll('#dlg button')].find(x => /Hapus/.test(x.textContent)); bt && bt.click() }); await p.waitForTimeout(600);
  eq(await p.evaluate(() => db.fin.tx.length), 2, 'setelah konfirmasi, satu catatan terhapus');
  await p.close();

  step = 'gerbang';
  p = await open(b, 390);
  await p.evaluate(DATA); await p.evaluate(() => openSub('fit')); await p.waitForTimeout(400);
  await p.evaluate(() => { const o = isMax; isMax = function () { return false }; window.__o = o; });
  const t0 = await p.evaluate(() => { const c = document.getElementById('ftfin'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); return c.checked });
  await p.waitForTimeout(500);
  ok(t0 === false && await p.evaluate(() => !(db.feat && db.feat.fin)), 'bukan paket Max: switch ditolak dan tetap mati');
  await p.evaluate(() => { isMax = window.__o; closeSub(); try { closeSub() } catch (e) { } });
  await p.evaluate(() => { db.feat = { fin: true }; save(); fxMenu(); const o = isMax; isMax = function () { return false }; window.__o = o; fxMenu() });
  ok(await p.evaluate(() => [...document.querySelectorAll('[data-fx] .bdg')].every(x => x.textContent === 'Nonaktif')), 'turun dari Max: menu kembali Nonaktif walau saklar tersimpan');
  await p.evaluate(() => { document.querySelector('#p2 [data-fx="kas"]').click() }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.getElementById('sp-fx').hidden), 'bukan Max: laporan tidak terbuka');
  await p.evaluate(() => { isMax = window.__o; fxMenu(); window.__g = 0; window.labaHid = function () { return true }; window.ownSoft = function (w, fn) { window.__g = w } });
  await p.evaluate(() => { document.querySelector('#p2 [data-fx="ner"]').click() }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__g === 'Laporan keuangan' && document.getElementById('sp-fx').hidden), 'mode karyawan dengan laba disembunyikan: minta PIN pemilik dulu, laporan belum terbuka');
  await p.close();

  step = 'unduh';
  p = await open(b, 390);
  await p.evaluate(DATA); await p.evaluate(() => { db.feat = { fin: true }; save(); yy = 2024; mm = 6; dy = 2024; });
  const ex = await p.evaluate(async () => {
    openExport(1); const vis1 = !document.getElementById('exlkr').hidden, w0 = EXC.width, h0 = EXC.height;
    const cb = document.getElementById('exlk'); cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true }));
    const imgs = document.querySelectorAll('#exv img').length, comb = exComb(), pdf = pdfMulti([EXC, FXE], EXC.dkr), head = String.fromCharCode.apply(null, pdf.slice(0, 8)), txt = new TextDecoder('latin1').decode(pdf);
    const r = { vis1, imgs, sameW: comb.width === w0, taller: comb.height === h0 + FXE.height, head, pages: /\/Count 2/.test(txt) && /\/Count 2/.test(txt), eof: txt.slice(-6).indexOf('%%EOF') >= 0, ewidth: FXE.width === w0 };
    cb.checked = false; cb.dispatchEvent(new Event('change', { bubbles: true })); r.imgs0 = document.querySelectorAll('#exv img').length; r.same0 = exComb() === EXC;
    document.getElementById('ex').hidden = true;
    db.feat.fin = false; openExport(1); r.hiddenOff = document.getElementById('exlkr').hidden; document.getElementById('ex').hidden = true;
    db.feat.fin = true; yy = 2023; mm = 0; openExport(1); r.hiddenBefore = document.getElementById('exlkr').hidden; document.getElementById('ex').hidden = true;
    dy = 2024; openExport(2); r.vis2 = !document.getElementById('exlkr').hidden; document.getElementById('ex').hidden = true;
    return r;
  });
  ok(ex.vis1 && ex.vis2, 'Unduh laporan: pilihan Sertakan Arus kas dan Neraca muncul (bulanan dan tahunan)');
  ok(ex.imgs === 2 && ex.sameW && ex.taller && ex.ewidth, 'dicentang: satu file, bagian keuangan ditempel di bawah laporan dengan lebar sama');
  ok(ex.head.indexOf('%PDF-1.4') === 0 && ex.pages && ex.eof, 'PDF dua halaman terbentuk sah');
  ok(ex.imgs0 === 1 && ex.same0, 'dilepas: kembali ke laporan biasa seperti sebelumnya');
  ok(ex.hiddenOff && ex.hiddenBefore, 'pilihan disembunyikan kalau fitur mati atau periode belum dimulai');
  await p.close();
  await b.close();
  const real = errors.filter(e => !/ResizeObserver|Failed to load resource|net::/i.test(e));
  if (real.length) throw new Error('GAGAL: galat halaman:\n' + real.join('\n'));
  console.log('SEMUA OK (versi168)');
})().catch(e => { console.error(e.message || e); process.exit(1) });
