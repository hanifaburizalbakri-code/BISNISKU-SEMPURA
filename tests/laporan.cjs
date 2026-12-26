// Laporan bulanan & tahunan (Telegram otomatis, WhatsApp kirim sendiri): jadwal, kunci jadwal, titipan ke HP & server,
// contoh laporan di dua tema, angka sama dengan Dasbor, mode karyawan, dan keluar akun.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ct = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ct, body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1') });
  await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2200);
  ok(await p.evaluate(() => !window.LAP && !document.querySelector('script[src*="laporan"]')), 'mesin laporan tidak ikut dimuat saat aplikasi dibuka (tidak membebani)');
  await p.evaluate(() => {
    try { bkSkip = true } catch (e) { } db.onb = 1; db.coach = { off: 1 }; db.prof = { name: 'Warung Uji' };
    ownGate = function (w, fn) { (window.__og = window.__og || []).push(w); fn() };
    db.prod = [{ id: 'a', name: 'Molen keju', price: 2000, cost: 900 }, { id: 'c', name: 'Piscok', price: 3000, cost: 1000 }]; db.days = {}; db.sales = {};
    const n = new Date();
    for (let i = 0; i < 14; i++) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1), q = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); for (let h = 1; h <= (i ? 20 : 1); h++) { const k = q + '-' + String(h).padStart(2, '0'); db.days[k] = { omset: 400000 + h * 10000, modal: 150000 }; db.sales[k] = { a: 30 + h, c: 12 } } }
    db.tgr = { on: false, t: '21:00', chats: [{ c: '1', n: 'Hanif', at: Date.now() }] }; save();
    window.__c = []; window.__n = []; window.__st = { ok: true, chats: [{ c: '1', n: 'Hanif' }], last: '' };
    window.fetch = (u, o) => { const e = String(u).split('/').pop(); if (/\/tg\//.test(u)) window.__c.push([e, JSON.parse(o.body)]); return Promise.resolve({ ok: true, json: () => Promise.resolve(e === 'state' ? window.__st : { ok: true, sent: 1 }) }) };
    window.BisnisAndroid = { enc: s => btoa(unescape(encodeURIComponent(s))), dec: s => decodeURIComponent(escape(atob(s))), tgDone: () => '', tgBusy: () => false, tgSet() { }, tgMsg2() { }, tgEmpty() { }, itgToken: () => '', alarmExactOk: () => true, alarmBatteryOk: () => true, tgPDone: () => window.__pd || '', tgFoto: (j, per, fk, a, c) => window.__n.push(['foto', j, per, fk, a.slice(0, 8), a.length]), tgTitip: (j, x) => window.__n.push(['titip', j, JSON.parse(x)]) };
    tab(4); openSub('tg');
  });
  await p.waitForTimeout(700);
  console.log('— Hitungan jadwal');
  const J = await p.evaluate(() => {
    const D = Date, H = (y, m, d, h, i) => { const t = new D(y, m, d, h, i || 0).getTime(); window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(t) } static now() { return t } } };
    const f = (j, o) => { const x = jdNext(j, Object.assign({ on: true, d: 1, mo: 1, t: '08:00' }, o)); if (!x) return null; const d = new D(x.at); return [d.getFullYear(), d.getMonth() + 1, d.getDate(), x.per, x.due].join(' ') }, R = {};
    H(2026, 11, 26, 10); R.a = f('b', { d: 5 }); R.b = f('b', { d: 28 }); R.c = f('t', { d: 7, mo: 2 });
    H(2027, 0, 5, 9); R.d = f('b', { d: 5 }); R.e = f('b', { d: 5, last: '2026-12' }); R.f = f('b', { d: 5, lewat: '2026-12' });
    H(2027, 0, 9, 9); R.g = f('b', { d: 5 }); H(2027, 1, 7, 9); R.h = f('t', { d: 7, mo: 2 }); R.i = f('t', { d: 7, mo: 2, last: '2026' });
    H(2026, 11, 26, 10); R.k = f('b', { d: 31 }); R.l = f('b', { d: 31, last: '2026-12' }); R.m = f('t', { d: 31, mo: 12 }); R.n = f('t', { d: 31, mo: 2 }); H(2027, 1, 10, 9); R.o = f('b', { d: 31 }); H(2027, 2, 2, 9); R.p = f('b', { d: 31 }); R.q = f('b', { d: 31, last: '2027-02' });
    window.Date = D; return R
  });
  ok(J.k === '2026 12 31 2026-12 false' && J.l === '2027 1 31 2027-01 false', 'akhir bulan: tanggal 31, isi bulan itu sendiri; sudah terkirim pindah ke Januari');
  ok(J.o === '2027 2 28 2027-02 false' && J.p === '2027 2 28 2027-02 true' && J.q === '2027 3 31 2027-03 false', 'akhir bulan di Februari jadi tanggal 28; telat 2 hari masih dikirim');
  ok(J.m === '2026 12 31 2026 false' && J.n === '2027 2 28 2026 false', 'tahunan akhir Desember: isi tahun itu; akhir Februari: isi tahun sebelumnya');
  ok(J.a === '2027 1 5 2026-12 false', 'tanggal 5 sudah lewat: berikutnya 5 Januari, isi laporan Desember');
  ok(J.b === '2026 12 28 2026-11 false', 'tanggal 28 belum lewat: kirim bulan ini, isi bulan sebelumnya');
  ok(J.c === '2027 2 7 2026 false', 'tahunan 7 Februari: isi laporan satu tahun penuh sebelumnya');
  ok(J.d === '2027 1 5 2026-12 true' && J.e === '2027 2 5 2027-01 false' && J.f === J.e, 'sudah waktunya: kirim; sudah terkirim / dilewati: pindah ke bulan depan');
  ok(J.g === '2027 2 5 2027-01 false', 'lewat lebih dari 3 hari: tidak dikirim telat, tunggu bulan depan');
  ok(J.h === '2027 2 7 2026 true' && J.i === '2028 2 7 2027 false', 'tahunan: sekali setahun');

  console.log('— Atur jadwal bulanan & tahunan');
  await p.click('#tgjs [data-lj="b"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => $('tgpc').hidden && $('tgfm').hidden), 'belum dinyalakan: tanpa contoh');
  await p.click('#tgon'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelectorAll('[data-ltg]').length === 29 && !!document.querySelector('[data-ltg="31"]') && !!$('tgts') && !db.tgr.b.on), 'dinyalakan: pilih tanggal 1-28 atau akhir bulan + jam, belum aktif sebelum disimpan');
  const tg = await p.evaluate(() => { const d = new Date().getDate(); return d === 28 ? 27 : Math.min(28, d + 1) });
  await p.click(`[data-ltg="${tg}"]`); await p.fill('#tgt', '08:15'); await p.click('#tgts'); await p.waitForTimeout(400);
  await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(1800);
  ok(await p.evaluate(t => { const o = db.tgr.b; return o.on && o.d === t && o.t === '08:15' && o.ed === todayK().slice(0, 7) && !$('tgtc') && !$('tgts') }, tg), 'disimpan: aktif, tertutup, dan terkunci sampai bulan depan');
  ok(await p.evaluate(() => db.tgr.on === false && !(db.tgr.th && db.tgr.th.on)), 'harian & tahunan tidak ikut berubah');
  ok(await p.evaluate(() => window.__n.some(x => x[0] === 'titip' && x[1] === 'b' && x[2].on === 1 && x[2].at > Date.now() && x[2].auth.id === db.tgr.id && /Warung Uji/.test(x[2].text))), 'isi bulanan dititipkan ke HP');
  ok(await p.evaluate(() => window.__c.some(x => x[0] === 'psimpan' && x[1].j === 'b' && x[1].on === 1 && x[1].text && !x[1].img)), 'cadangan di server hanya teks, tanpa gambar');
  ok(await p.evaluate(() => !!$('tgpc').querySelector('img.lpgb')), 'contoh gambar tampil dari data asli');
  await p.evaluate(() => { db.tgr.b.ed = '2020-01'; tgUI() });
  ok(await p.evaluate(() => !!$('tgtc')), 'bulan sudah berganti: jadwal bisa diganti lagi');
  await p.click('#tgjs [data-lj="t"]'); await p.waitForTimeout(250); await p.click('#tgon'); await p.waitForTimeout(250);
  await p.click('[data-lmo="2"]'); await p.click('[data-ltg="7"]'); await p.click('#tgts'); await p.waitForTimeout(350); await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(900);
  ok(await p.evaluate(() => { const o = db.tgr.th; return o.on && o.mo === 2 && o.d === 7 && o.ed === todayK().slice(0, 4) && !$('tgtc') && /7 Februari/.test($('tgca').innerText) }), 'tahunan 7 Februari tersimpan, terkunci sampai tahun depan');

  console.log('— Waktunya tiba saat aplikasi dibuka');
  await p.evaluate(() => { const n = new Date(Date.now() - 6e4), o = db.tgr.b; o.d = Math.min(28, n.getDate()); if (n.getDate() > 28) { window.__skip = 1; return } o.t = String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); delete o.last; delete o.lewat; db.tgr.th.on = false; window.__c = []; jdKejar() }); await p.waitForTimeout(1500);
  if (!await p.evaluate(() => window.__skip)) {
    ok(await p.evaluate(() => { const q = window.__c.filter(x => x[0] === 'psend'); return q.length === 1 && q[0][1].fmt === 'img' && /^iVBOR/.test(q[0][1].img) && db.tgr.b.last === q[0][1].per }), 'dikirim sekali, dengan gambar, lalu ditandai');
    await p.evaluate(() => { window.__c = []; jdKejar() }); await p.waitForTimeout(500);
    ok(await p.evaluate(() => !window.__c.some(x => x[0] === 'psend')), 'tidak dikirim dua kali');
    await p.evaluate(() => { const x = db.tgr.b; window.__pd = db.tgr.id.slice(0, 6) + x.last; delete x.last; window.__c = []; jdKejar() }); await p.waitForTimeout(500);
    ok(await p.evaluate(() => !window.__c.some(x => x[0] === 'psend') && !!db.tgr.b.last), 'HP sudah mengirim sendiri saat aplikasi tertutup: tidak dobel');
  }

  console.log('— Angka laporan = angka Dasbor, dua tema');
  const A = await p.evaluate(() => { const n = new Date(), y = n.getFullYear(), m = n.getMonth(), D = LAP.bulanan(m ? y : y - 1, (m + 11) % 12), s = stat(pre(m ? y : y - 1, (m + 11) % 12)); return { t: LAP.teks(D, true), i: rpf(s.inc), l: rpf(s.inc - s.out) } });
  ok(A.t.includes(A.i) && A.t.includes(A.l), 'pemasukan & laba bersih sama persis dengan Dasbor');
  const G = await p.evaluate(async () => { const n = new Date(), m = n.getMonth(), y = n.getFullYear(), D = LAP.bulanan(m ? y : y - 1, (m + 11) % 12), R = []; for (const s of ['modern', 'warna']) { db.style = s; document.documentElement.dataset.style = s; for (const X of [D, LAP.tahunan(y), LAP.harian(todayK()), LAP.contoh('b')]) { const c = await LAP.gambar(X, true), a = await LAP.png(c); R.push([s, c.width, c.height, a.length]) } } return R });
  ok(G.every(x => x[1] === 1080 && x[2] > 700 && x[3] > 20000 && x[3] < 1300000), 'gambar 1080 px untuk semua jenis & muat batas kirim');
  ok(G[0][2] !== G[4][2], 'susunan gambar dua tema memang berbeda, bukan hanya warnanya');

  ok(await p.evaluate(() => { const o = db.days, n = new Date(), q = pre(n.getFullYear(), n.getMonth()); db.days = {}; db.days[q + '-01'] = { omset: 500000 }; db.days[q + '-02'] = { omset: 500000 }; const x = LAP.teks(LAP.bulanan(n.getFullYear(), n.getMonth()), true); db.days = o; return /Omset merata/.test(x) && !/paling sepi/i.test(x) }), 'omset semua hari sama: tidak menyebut hari yang sama paling ramai sekaligus paling sepi');
  console.log('— WhatsApp kirim sendiri');
  await p.evaluate(() => { while (closeSub()); window.__wa = []; BisnisAndroid.shareWa = (...a) => { window.__wa.push(a); return true }; openSub('wa') }); await p.waitForTimeout(400);
  await p.click('#wajs [data-lj="b"]'); await p.waitForTimeout(250); await p.click('#waper1 [data-lnv="-1"]'); await p.waitForTimeout(1500);
  await p.click('#wago1'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => window.__wa.length === 1 && /^iVBOR/.test(window.__wa[0][0]) && /\.png$/.test(window.__wa[0][1])), 'gambar laporan bulan lalu dibuka di WhatsApp');
  await p.click('#wafm [data-tf="txt"]'); await p.click('#wago1'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => window.__wa.length === 2 && !window.__wa[1][0] && /\*/.test(window.__wa[1][4]) && !/<b>/.test(window.__wa[1][4])), 'bentuk teks memakai tebal gaya WhatsApp');
  await p.evaluate(() => { window.__lh = labaHid; labaHid = () => true; window.__og = []; waLap() }); await p.waitForTimeout(900);
  ok(await p.evaluate(() => /hanya bisa dilihat pemilik/.test($('wapv').innerText) && !$('wapv').querySelector('img,.tgm')), 'mode karyawan: isi laporan tidak terlihat');
  await p.evaluate(() => { labaHid = window.__lh; while (closeSub()); });

  console.log('— Hitungan pesanan & keluar akun');
  ok(await p.evaluate(() => { db.psn = {}; psnTambah('2026-12-01', { a: 3, c: 0 }); psnTambah('2026-12-02', { a: 1 }); return db.psn['2026-12'].a === 2 && !('c' in db.psn['2026-12']) }), 'Paling sering dipesan: dihitung per pesanan, bukan per buah');
  await p.evaluate(() => { window.__n = []; lapBersih() });
  ok(await p.evaluate(() => window.__n.length === 2 && window.__n.every(x => x[0] === 'titip' && !Object.keys(x[2]).length) && !localStorage.getItem('bisnisku-lapt')), 'keluar akun: titipan di HP dibersihkan');
  await p.evaluate(() => { db.tgr.b.on = true; window.__n = []; return lapTitip() });
  ok(await p.evaluate(() => window.__n.length === 0), 'saat proses keluar: data akun lama tidak dititipkan lagi');
  ok(!errors.length, 'tanpa error halaman ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES LAPORAN LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
