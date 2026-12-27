// Pindah cabang tidak boleh menukar data: simpan otomatis di jeda sebelum halaman dimuat ulang harus tetap masuk ke cabang asal.
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
const MODE = ['biasa', 'riwayat otomatis', 'balasan Telegram telat', 'ketik lalu pindah', 'cadangan di jeda'];
(async () => {
  const b = await chromium.launch();
  for (const mode of MODE) for (const arah of [['dua', 'utama'], ['utama', 'dua']]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), [asal, tuju] = arah, N = mode + ' ' + asal + '->' + tuju + ': ';
    p.on('pageerror', e => errors.push(N + e.message));
    await p.addInitScript(() => { window.__DUR = { dsHistPut: () => true, dsHistList: () => '[]', dsHistGet: () => null } });
    await p.goto(APP); await p.waitForTimeout(2500);
    await p.evaluate(asal => {
      const isi = (nm, n, id) => { const o = { days: {}, sa: {}, man: {}, prof: { name: nm }, onb: 1, sv: SV, tgr: { on: false, t: '21:00', id: id.repeat(32), k: id.repeat(64) } }; for (let i = 1; i <= n; i++) o.days['2026-12-' + String(i).padStart(2, '0')] = { omset: n * 1000 + i }; return o };
      accSave([{ id: 'utama', name: 'SATU' }, { id: 'dua', name: 'DUA' }]);
      WIPED = true; Store.write('utama', isi('SATU', 20, 'a')); Store.write('dua', isi('DUA', 3, 'c')); Store.setActive(asal);
    }, asal);
    await p.reload(); await p.waitForTimeout(2500);
    const cad = await p.evaluate(([mode, tuju]) => {
      if (mode === 'riwayat otomatis') { HIST.t = Date.now() - 6 * 60e3; HIST.sig = '' }
      if (mode === 'balasan Telegram telat') setTimeout(() => { tgR().last = '2026-12-28'; save() }, 20);
      if (mode === 'ketik lalu pindah') setTimeout(() => { db.days['2026-12-30'] = { omset: 777 }; saveSoon() }, 10);
      accGo(tuju);
      if (mode !== 'cadangan di jeda') return null;
      const d = Store.exportAll(db).data; return { u: JSON.parse(d.utama).prof.name, d: JSON.parse(d.dua).prof.name };
    }, [mode, tuju]);
    if (cad) ok(cad.u === 'SATU' && cad.d === 'DUA', N + 'isi cadangan Drive tidak tertukar');
    await p.waitForTimeout(3500);
    const h = await p.evaluate(() => { const f = i => { const o = Store.read(i); return { nm: o.prof.name, n: Object.keys(o.days).filter(k => k < '2026-12-25').length, tg: o.tgr.id[0], x: !!o.days['2026-12-30'] } }; return { u: f('utama'), d: f('dua'), a: accActive(), l: db.prof.name } });
    ok(h.u.nm === 'SATU' && h.u.n === 20 && h.u.tg === 'a' && h.d.nm === 'DUA' && h.d.n === 3 && h.d.tg === 'c', N + 'data & sambungan Telegram dua cabang tetap terpisah');
    ok(h.a === tuju && h.l === (tuju === 'utama' ? 'SATU' : 'DUA'), N + 'layar menampilkan cabang tujuan');
    if (mode === 'ketik lalu pindah') { const s = asal === 'utama' ? h.u : h.d, t = asal === 'utama' ? h.d : h.u; ok(s.x && !t.x, N + 'ketikan terakhir masuk ke cabang asal, tidak hilang') }
    await c.close();
  }
  ok(errors.length === 0, 'tidak ada error halaman: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES PINDAH CABANG LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
