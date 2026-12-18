// Tes 19 Des: tab Stok (Belanja dan Stok): jarak 12px dari tepi, indikator stok ikut warna tema, nama panjang satu baris dan kartu sama tinggi.
const { chromium } = require('playwright'); const path = require('path');
const APP = 'file://' + path.join(path.resolve(__dirname, '..'), 'index.html'); const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) }
(async () => {
  const b = await chromium.launch();
  for (const sch of ['light', 'dark']) for (const w of [320, 360, 412]) {
    const p = await b.newPage({ viewport: { width: w, height: 800 }, colorScheme: sch }); p.on('pageerror', e => errors.push(e.message));
    await p.goto(APP, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500);
    const r = await p.evaluate(async (sc) => {
      document.documentElement.setAttribute('data-style', 'modern'); document.documentElement.setAttribute('data-theme', sc);
      const d = [['Tepung terigu protein tinggi merek segitiga biru kemasan besar sekali', 20, 1], ['Mentega', 5, 1], ['gula', 1, 1], ['pewarna', 30, 1]];
      db.bahan = d.map((x, i) => ({ id: 'b' + i, name: x[0], unit: 'kilogram', stock: x[1], use: x[2], min: 1, price: 11000 + i * 3000, ph: [{ d: todayK(), p: 11000 }], track: true }));
      document.querySelectorAll('.nav button')[3].click(); await new Promise(s => setTimeout(s, 600)); const o = {};
      for (const sub of ['6', '7']) {
        document.querySelector('#sg button[data-s="' + sub + '"]').click(); await new Promise(s => setTimeout(s, 900));
        const rows = [...document.querySelectorAll(sub === '6' ? '#pbel .bw' : '#pstk .srw')].filter(e => e.offsetParent);
        o['n' + sub] = rows.length; o['h' + sub] = [...new Set(rows.map(e => Math.round(e.getBoundingClientRect().height)))];
        o['l' + sub] = rows.length ? Math.round(rows[0].getBoundingClientRect().left) : -1; o['r' + sub] = rows.length ? Math.round(innerWidth - rows[0].getBoundingClientRect().right) : -1;
        o['k' + sub] = rows.every(e => { const q = e.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth });
      }
      const bars = [...document.querySelectorAll('#pstk .sbar .pos')]; o.bar = bars.length ? getComputedStyle(bars[0]).backgroundColor : null;
      o.p1 = getComputedStyle(document.documentElement).getPropertyValue('--p1').trim(); o.over = document.documentElement.scrollWidth <= innerWidth + 1;
      return o;
    }, sch);
    ok(r.n6 >= 1 && r.n7 >= 1, sch + ' ' + w + ': kartu Belanja (' + r.n6 + ') dan Stok (' + r.n7 + ') tampil');
    ok(r.l6 === 12 && r.r6 === 12 && r.l7 === 12 && r.r7 === 12, sch + ' ' + w + ': jarak kiri-kanan 12px');
    ok(r.k6 && r.k7 && r.over, sch + ' ' + w + ': tidak ada yang keluar layar atau melebar');
    ok(r.h7.length === 1, sch + ' ' + w + ': semua kartu Stok sama tinggi (' + r.h7 + ')');
    ok(r.h6.length === 1, sch + ' ' + w + ': semua kartu Belanja sama tinggi (' + r.h6 + ')');
    ok(r.bar && r.bar !== 'rgb(22, 163, 74)' && r.bar !== 'rgb(74, 222, 128)', sch + ' ' + w + ': indikator sehat bukan hijau (' + r.bar + ')');
    await p.close();
  }
  await b.close(); if (errors.length) throw new Error('error halaman: ' + errors.join('; ')); console.log('SEMUA OK');
})().catch(e => { console.error(e.message); process.exit(1) });
