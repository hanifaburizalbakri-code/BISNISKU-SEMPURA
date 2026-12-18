// Tes 19 Des: tabel Pembukuan digambar di lapisan sendiri (anti bolong saat scroll) tanpa mengubah tampilan/cara kerja tabel.
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.join(path.resolve(__dirname, '..'), process.env.APPFILE || 'index.html');
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
async function ev(p, f, a) { for (let i = 0; i < 40; i++) { try { return await p.evaluate(f, a) } catch (e) { await p.waitForTimeout(250) } } throw new Error('halaman tidak siap') }
(async () => {
  const b = await chromium.launch(); const perf = [];
  for (const scheme of ['light', 'dark']) for (const w of [320, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: 800 }, colorScheme: scheme });
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(APP, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500);
    await ev(p, () => { document.querySelectorAll('.nav button')[1].click() }); await p.waitForTimeout(900);
    const r = await ev(p, async () => {
      const o = {}; const wr = document.querySelector('#tb').parentElement, tb = document.querySelector('#tb');
      o.rows = tb.querySelectorAll('tbody tr').length || tb.querySelectorAll('tr').length;
      o.cls = wr.className; o.tf = getComputedStyle(wr).transform;
      o.noOverflow = document.documentElement.scrollWidth <= innerWidth + 1;
      const k = tb.querySelector('td.k,th.k'); wr.scrollLeft = 120; await new Promise(r => setTimeout(r, 150));
      o.kSticky = Math.abs(k.getBoundingClientRect().left - wr.getBoundingClientRect().left) < 2;
      wr.scrollLeft = 0;
      // kelancaran: rata-rata waktu antar frame saat scroll halaman naik turun
      const d = []; let last = performance.now(); const t0 = last, sc = document.scrollingElement;
      await new Promise(res => { function f(t) { d.push(t - last); last = t; sc.scrollTop = 400 * (1 + Math.sin((t - t0) / 250)); if (t - t0 < 2500) requestAnimationFrame(f); else res() } requestAnimationFrame(f) });
      o.avg = d.reduce((a, c) => a + c, 0) / d.length; o.max = Math.max.apply(null, d); return o;
    });
    perf.push(r.avg.toFixed(1) + '/' + r.max.toFixed(0));
    if (!process.env.APPFILE) { ok(/wl/.test(r.cls) && r.tf !== 'none', scheme + ' ' + w + ': tabel punya lapisan sendiri'); }
    ok(r.rows > 20, scheme + ' ' + w + ': baris tabel utuh (' + r.rows + ')');
    ok(r.noOverflow, scheme + ' ' + w + ': halaman tidak melebar ke samping');
    ok(r.kSticky, scheme + ' ' + w + ': kolom Hari tetap menempel saat digeser ke samping');
    await p.close();
  }
  console.log('  rata-rata/terlama antar frame (ms): ' + perf.join('  '));
  await b.close();
  if (errors.length) throw new Error('error halaman: ' + errors.join('; '));
  console.log('SEMUA OK');
})().catch(e => { console.error(e.message); process.exit(1) });
