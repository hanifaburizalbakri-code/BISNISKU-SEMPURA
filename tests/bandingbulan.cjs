// Tes: banding bulan lalu memakai tanggal yang sama (1-24 lawan 1-24), di Dasbor dan jawaban robot.
require('./_tema_kunci.cjs');
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ty, body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  const buka = async (iso, w) => {
    const p = await b.newPage({ viewport: { width: w || 390, height: 844 } });
    p.on('pageerror', e => errors.push(e.message));
    await p.route('https://bisnisku.test/**', serve);
    await p.clock.install({ time: new Date(iso) });
    await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1') });
    await p.goto('https://bisnisku.test/index.html'); await p.clock.runFor(2500);
    await p.evaluate(() => {
      try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); db.days = {}; db.mv = {};
      window.isi = (y, m, a, z, o, k) => { for (let d = a; d <= z; d++) db.days[pre(y, m) + '-' + String(d).padStart(2, '0')] = { omset: o, modal: k } };
      window.lihat = () => { DPER = 'm'; const P = perData('m'); save(); DASH_H = ''; renDash(); return { cur: P.cur, prv: P.prv, plab: P.plab, chg: document.querySelector('#dhero .chg').textContent } };
    });
    return p };
  let p = await buka('2026-12-24T12:00:00');

  console.log('— Dasbor');
  let r = await p.evaluate(() => { isi(2026, 10, 1, 30, 500000, 200000); isi(2026, 11, 1, 24, 500000, 200000); return lihat() });
  ok(r.prv.inc === 12000000 && r.prv.out === 4800000, 'pembanding hanya 1-24 November');
  ok(r.cur.inc === 12000000, 'angka Desember sendiri tidak berubah');
  ok(r.plab === '1–24 November' && /0,0% dari 1–24 November/.test(r.chg), 'usaha yang tetap tidak lagi kelihatan turun: ' + r.chg);
  r = await p.evaluate(() => { isi(2026, 11, 1, 24, 550000, 200000); return lihat() });
  ok(/^▲ 16,7% dari 1–24 November$/.test(r.chg), 'naik dihitung benar: ' + r.chg);
  r = await p.evaluate(() => { const b = {}; dcols; const C = vis().filter(c => !c.daily && c.type !== 'in')[0]; if (!C) return null; db.mv['2026-11'] = { [C.id]: 300000 }; db.mv['2026-12'] = { [C.id]: 300000 }; const x = lihat(); db.mv = {}; return x });
  if (r) ok(r.prv.out === 5100000 && r.cur.out === 5100000, 'biaya yang diisi per bulan tetap ikut utuh di dua sisi');
  r = await p.evaluate(() => { db.days = {}; isi(2026, 11, 1, 24, 500000, 200000); isi(2026, 10, 26, 30, 500000, 200000); return lihat() });
  ok(/^Belum ada pembanding 1–24 November$/.test(r.chg), 'bulan lalu belum ada catatan di tanggal yang sama: dibilang belum ada');
  r = await p.evaluate(() => { db.days = {}; isi(2026, 11, 1, 24, 500000, 200000); db.mv['2026-11'] = { omset: 15000000, modal: 6000000 }; const x = lihat(); db.mv = {}; return x });
  ok(r.prv.inc === 15000000 && r.plab === 'November', 'bulan lalu cuma diisi totalnya: tetap dibanding sebulan penuh dan ditulis November');

  console.log('— Tahun ini');
  const thn = () => p.evaluate(() => { DPER = 'y'; const P = perData('y'); save(); DASH_H = ''; renDash(); const x = { cur: P.cur, prv: P.prv, plab: P.plab, chg: document.querySelector('#dhero .chg').textContent }; DPER = 'm'; return x });
  await p.evaluate(() => { db.days = {}; db.mv = {}; for (const y of [2025, 2026]) { isi(y, 10, 1, 30, 100000, 0); isi(y, 11, 1, y === 2025 ? 31 : 24, 100000, 0) } });
  r = await thn();
  ok(r.prv.inc === 5400000 && r.cur.inc === 5400000, 'Desember tahun lalu hanya sampai tanggal 24, bulan lain tetap penuh');
  ok(/^▲ 0,0% dari 2025 \(periode sama\)$/.test(r.chg), 'tahun yang sama persis tidak kelihatan turun: ' + r.chg);
  await p.evaluate(() => { for (const k of Object.keys(db.days)) if (k.startsWith('2025')) delete db.days[k]; db.mv['2025-12'] = { omset: 3100000 } });
  r = await thn(); await p.evaluate(() => { db.mv = {} });
  ok(r.prv.inc === 3100000, 'tahun lalu cuma diisi totalnya: tetap dipakai sebulan penuh');

  console.log('— robot');
  const tanya = f => p.evaluate(f => { mm = 11; yy = 2026; return window[f]().replace(/<[^>]+>/g, '') }, f);
  await p.evaluate(() => { db.days = {}; db.mv = {}; isi(2026, 10, 1, 30, 500000, 200000); isi(2026, 11, 1, 24, 550000, 200000); save() });
  let t = await tanya('A_untung'); ok(/1–24 November Rp7\.200\.000, jadi naik 17%/.test(t), 'untung bulan ini: ' + t);
  t = await tanya('A_banding'); ok(/^Dibanding 1–24 November: omset naik 10%, pengeluaran naik 0%, laba naik 17%\./.test(t) && !/belum selesai/.test(t), 'banding: ' + t);
  await p.evaluate(() => { isi(2026, 11, 1, 24, 550000, 260000); save() });
  t = await tanya('A_keluar'); ok(/naik 30% dari 1–24 November/.test(t), 'pengeluaran: ' + t);
  t = await p.evaluate(() => { mm = 10; yy = 2026; isi(2026, 9, 1, 31, 500000, 200000); save(); return A_banding() });
  ok(/^Dibanding Oktober:/.test(t), 'bulan yang sudah lewat tetap dibanding sebulan penuh');

  console.log('— bahasa');
  t = await p.evaluate(() => [trT('▲ 16,7% dari 1–24 November', 'en'), trT('▼ 3,0% dari 1–24 November', 'ms'), trT('Belum ada pembanding 1–24 November', 'en'), trT('▲ 5 poin dari 1–24 November', 'en'), trT('▲ 5,0% dari 1 November', 'en')]);
  ok(t[0] === '▲ 16,7% vs 1–24 November' && /^▼ 3,0% berbanding 1–24 November$/.test(t[1]) && t[2] === 'No comparison with 1–24 November yet' && t[3] === '▲ 5 pts vs 1–24 November' && t[4] === '▲ 5,0% vs 1 November', 'Inggris dan Melayu: ' + t.join(' | '));
  await p.close();

  console.log('— tanggal ujung bulan');
  for (const [iso, lm, lab, n] of [['2026-12-01T12:00:00', 10, '1 November', 1], ['2026-12-31T12:00:00', 10, 'November', 30], ['2027-01-10T12:00:00', 11, '1–10 Desember', 10], ['2027-03-30T12:00:00', 1, 'Februari', 28], ['2027-02-28T12:00:00', 0, '1–28 Januari', 28]]) {
    p = await buka(iso);
    r = await p.evaluate(m => { const n = new Date(), y = n.getFullYear() - (m > n.getMonth() ? 1 : 0); isi(y, m, 1, new Date(y, m + 1, 0).getDate(), 100000, 0); isi(n.getFullYear(), n.getMonth(), 1, n.getDate(), 100000, 0); return lihat() }, lm);
    ok(r.plab === lab && r.prv.inc === n * 100000, iso.slice(0, 10) + ': ' + r.plab + ', ' + n + ' hari');
    await p.close() }

  console.log('— muat di HP kecil');
  p = await buka('2026-09-24T12:00:00', 320);
  r = await p.evaluate(() => { isi(2026, 7, 1, 31, 500000, 200000); isi(2026, 8, 1, 24, 100000, 90000); db.hm = 'mg'; lihat(); const e = document.querySelector('#dhero .chg'), h = parseFloat(getComputedStyle(e).fontSize); return { t: e.textContent, baris: Math.round(e.getBoundingClientRect().height / h), lebih: e.scrollWidth > e.clientWidth + 1 } });
  ok(r.baris <= 2 && !r.lebih, 'layar 320: ' + r.t);
  ok(errors.length === 0, 'tanpa error halaman' + (errors.length ? ': ' + errors[0] : ''));
  await b.close(); console.log('SEMUA TES BANDING BULAN LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
