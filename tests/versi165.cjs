// Tes 19 Des: anti bolong di Pembukuan: tepi tabel tanpa topeng pudar, animasi masuk tidak menahan lapisan setelah selesai (tampilan akhir sama), tabel tetap utuh. Dicek juga setelah pindah tab dan kembali.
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
      const sec = document.getElementById('p1'), held = () => sec.getAnimations({ subtree: true }).filter(a => a.playState === 'finished' && /both|forwards/.test(a.effect.getTiming().fill)).length;
      o.maskTb = getComputedStyle(wr).maskImage; o.maskDs = getComputedStyle(document.querySelector('#ds').parentElement).maskImage; wr.scrollLeft = 80; await new Promise(r => setTimeout(r, 150)); o.maskTbGeser = getComputedStyle(wr).maskImage; wr.scrollLeft = 0;
      await new Promise(r => setTimeout(r, 1500)); o.held1 = held(); o.op = getComputedStyle(sec).opacity; o.tfSec = getComputedStyle(sec).transform;
      document.querySelectorAll('.nav button')[0].click(); await new Promise(r => setTimeout(r, 700)); document.querySelectorAll('.nav button')[1].click(); await new Promise(r => setTimeout(r, 2200)); o.held2 = held(); o.op2 = getComputedStyle(sec).opacity;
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
    if (!process.env.APPFILE) {
      ok(!/\bwl\b/.test(r.cls), scheme + ' ' + w + ': lapisan tambahan lama sudah dicabut');
      ok(r.maskTb === 'none' && r.maskDs === 'none' && r.maskTbGeser === 'none', scheme + ' ' + w + ': tepi tabel tanpa topeng pudar (' + r.maskTb + '/' + r.maskDs + '/' + r.maskTbGeser + ')');
      ok(r.held1 === 0 && r.held2 === 0, scheme + ' ' + w + ': tidak ada animasi yang menahan lapisan di Pembukuan (' + r.held1 + '/' + r.held2 + ')');
      ok(r.op === '1' && r.op2 === '1' && (r.tfSec === 'none' || r.tfSec === 'matrix(1, 0, 0, 1, 0, 0)'), scheme + ' ' + w + ': tampilan akhir halaman tetap sama (terlihat penuh, tidak bergeser)');
    }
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
