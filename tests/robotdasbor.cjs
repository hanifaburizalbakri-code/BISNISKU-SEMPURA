// Yang diuji di sini robot biasa di HP (AI dimatikan). Robot dibantu AI diuji di robotai.cjs.
// Tes: angka robot harus sama dengan Dasbor. Biaya yang diisi per bulan (sewa, beli aset) pernah ikut dipotong penuh dari laba satu hari.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ty, body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  // tengah bulan, tanggal 1, tanggal 7, akhir bulan, hari Senin, hari Minggu, awal tahun
  for (const tgl of ['2026-12-24', '2026-12-01', '2026-12-07', '2026-12-31', '2026-12-21', '2026-12-27', '2027-01-02']) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.on('pageerror', e => errors.push(e.message));
    await p.route('https://bisnisku.test/**', serve);
    await p.clock.install({ time: new Date(tgl + 'T18:30:00') });
    await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1'); localStorage.setItem('bisnisku-ai', '{"tamu":0}') });
    await p.goto('https://bisnisku.test/index.html'); await p.clock.runFor(2500);
    await p.evaluate(() => {
      try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); db.days = {}; db.mv = {};
      const n = new Date(); for (let i = 0; i < 400; i++) { const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - i); db.days[dk2(d)] = { omset: 600000 + d.getDate() * 1000, modal: 107000 + d.getDay() * 1000 } }
      const C = vis().filter(c => !c.daily && c.type !== 'in')[0].id; for (let y = 2025; y < 2028; y++) for (let m = 0; m < 12; m++) if (new Date(y, m, 1) <= n) db.mv[pre(y, m)] = { [C]: 234000 };
      save(); botOpen();
    });
    const tanya = async t => { await p.evaluate(t => chatAsk(t), t); await p.clock.runFor(2500); return p.evaluate(() => [...document.querySelectorAll('#chat .msg.b')].pop().innerText.replace(/\s+/g, ' ')) };
    const rp = x => 'Rp' + String(x).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    console.log('— ' + tgl);
    for (const [per, kata] of [['d', 'hari ini'], ['w', 'minggu ini'], ['m', 'bulan ini'], ['y', 'tahun ini']]) {
      const D = await p.evaluate(per => perData(per).cur, per);
      let a = await tanya('laba ' + kata + ' berapa'); ok(a.includes(rp(D.inc - D.out)), 'laba ' + kata + ' = Dasbor ' + rp(D.inc - D.out));
      if (per === 'y') ok(/^Tahun ini kamu untung/.test(a), 'kalimatnya utuh: ' + a.slice(0, 24));
      if (per === 'w') ok(/^Minggu ini \(/.test(a), 'minggu ini: ' + a.slice(0, 40));
      a = await tanya('pengeluaran ' + kata + ' berapa'); ok(a.includes(rp(D.out)), 'pengeluaran ' + kata + ' = Dasbor ' + rp(D.out));
      a = await tanya('omset ' + kata + ' berapa'); ok(a.includes(rp(D.inc)), 'omset ' + kata + ' = Dasbor ' + rp(D.inc));
    }
    const J = (a, z) => p.evaluate(([a, z]) => { const n = new Date(), k = j => dk2(new Date(n.getFullYear(), n.getMonth(), n.getDate() - j)); return sumRange(k(a), k(z)) }, [a, z]);
    let D = await J(1, 1), a = await tanya('laba kemarin berapa'); ok(a.includes(rp(D.inc - D.out)), 'laba kemarin');
    D = await J(6, 0); a = await tanya('laba 7 hari terakhir berapa'); ok(/7 hari terakhir/.test(a) && a.includes(rp(D.inc - D.out)), '7 hari terakhir tetap 7 hari');
    D = await p.evaluate(() => { const s = monday(new Date()); return sumRange(dk2(new Date(s.getFullYear(), s.getMonth(), s.getDate() - 7)), dk2(new Date(s.getFullYear(), s.getMonth(), s.getDate() - 1))) });
    a = await tanya('laba minggu lalu berapa'); ok(a.includes(rp(D.inc - D.out)), 'minggu lalu: Senin sampai Minggu, tidak tumpang tindih dengan minggu ini');
    if (tgl === '2026-12-24') { a = await tanya('sewa hari ini berapa'); ok(/per bulan/.test(a) && /234\.000/.test(a), 'biaya bulanan yang ditanya langsung tetap dijawab: ' + a.slice(0, 80)) }
    if (tgl === '2026-12-24') {
      const D = await p.evaluate(() => perData('y').cur);
      for (const q of ['setahun ini udah untung berapa', 'untung setahun', 'kinerja usaha 2026']) { a = await tanya(q); ok(!/ada yang salah/.test(a), 'tidak ada pesan error: ' + q + ' => ' + a.slice(0, 60)); if (/omset/.test(a)) ok(a.includes(rp(D.inc)), 'omset setahun = Dasbor') }
      console.log('— angka yang disebut pakai kata');
      for (const [s, n] of [['sejuta dua ratus', 1200000], ['sejuta dua ratus ribu', 1200000], ['dua juta tiga ratus', 2300000], ['1 juta 250', 1250000], ['1 jt 50', 1050000], ['sejuta', 1000000], ['sejuta setengah', 1500000], ['sejuta lima ratus rupiah', 1000500], ['1 juta 200 perak', 1000200], ['1.000.200', 1000200], ['1 juta 5 ribu', 1005000], ['seribu lima ratus', 1500], ['dua ratus', 200000], ['850 ribu', 850000], ['tujuh ratus lima puluh ribu', 750000]])
        { const g = await p.evaluate(s => rxAmts(sNorm(s))[0], s); ok(g === n, s + ' = ' + rp(n) + (g === n ? '' : ', malah ' + g)) }
      await p.evaluate(() => { RX = null; for (const k in CX) delete CX[k] });
      a = await tanya('hari ini jualan dapet sejuta dua ratus'); ok(/Rp1\.200\.000/.test(a), 'robot: ' + a.slice(0, 90));
      await p.evaluate(() => { RX = null });
      const cmd = await p.evaluate(() => JSON.stringify(parseCmd('omset sejuta dua ratus'))); ok(/1200000/.test(cmd), 'catat pakai suara ikut benar');
    }
    await p.close();
  }
  ok(errors.length === 0, 'tanpa error halaman' + (errors.length ? ': ' + errors[0] : ''));
  await b.close(); console.log('SEMUA TES ROBOT VS DASBOR LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
