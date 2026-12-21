// MOCKUP 21 Des (asap bergerak + teks putih malam, Profesional): ambil gambar layar ASLI Bisnisku (isi, ukuran, teks asli) dengan gaya kaca lembut (mockup/glossy.css), terang & gelap.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, "shotsasap"); fs.mkdirSync(OUT, { recursive: true });
const findLib = rel => { for (const base of [process.env.LIBNM, path.join(ROOT, 'node_modules')].filter(Boolean)) { const f = path.join(base, rel); if (fs.existsSync(f)) return f } return null };
const LIB = { '/lib/jsQR.js': findLib('jsqr/dist/jsQR.js'), '/lib/qrcode.js': findLib('qrcode-generator/qrcode.js') };
const serve = route => { const u = new URL(route.request().url()); if (LIB[u.pathname]) return route.fulfill({ path: LIB[u.pathname] }); const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); return route.fulfill({ path: f }) };
const VARIANT = process.env.VARIANT || 'baru';
const ISET = process.env.ISET || '';
(async () => {
  const b = await chromium.launch(); const errors = []; setTimeout(() => { console.log('waktu habis'); process.exit(1) }, 600000).unref();
  for (const th of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: th, reducedMotion: 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(th + ': ' + e.message));
    p.on('dialog', d => d.dismiss());
    await p.route('https://bisnisku.test/**', serve);
    await p.route(/^https:\/\/(?!bisnisku\.test)/, r => r.abort());
    await p.addInitScript(([th]) => {
      localStorage.setItem('bisnisku-r1', '1'); localStorage.setItem('bisnisku-look', 'modern|' + th);
      window.open = () => ({}); window.print = () => { };
      window.BisnisAndroid = { alarmSet: () => true, alarmExactOk: () => true, alarmBatteryOk: () => true, alarmMark: () => { }, alarmTest: () => { }, sndPick: () => { }, sndPlay: () => { }, tgSet: () => true, tgMsg: () => { }, setBars: () => { }, bioAvailable: () => false, installTime: () => Date.now() };
    }, [th]);
    await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2600);
    await p.evaluate(([th]) => {
      try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); db.prof = { name: 'Kopi Senja' };
      db.style = 'modern'; db.theme = th;
      db.prod = [{ id: 'p1', name: 'Es kopi susu', price: 18000, cost: 7000 }, { id: 'p2', name: 'Croissant', price: 22000, cost: 9000 }, { id: 'p3', name: 'Americano', price: 15000, cost: 5000 }, { id: 'p4', name: 'Roti bakar', price: 16000, cost: 6000 }, { id: 'p5', name: 'Matcha latte', price: 24000, cost: 9000 }, { id: 'p6', name: 'Air mineral', price: 5000, cost: 2500 }];
      db.bahan = [{ id: 'b1', name: 'Susu', unit: 'liter', stock: 5, use: 1, min: 1, track: true, sd: todayK(), price: 18000 }, { id: 'b2', name: 'Biji kopi', unit: 'kg', stock: 1.5, use: .2, min: .5, track: true, sd: todayK(), price: 140000 }, { id: 'b3', name: 'Gula aren', unit: 'kg', stock: .4, use: .1, min: .5, track: true, sd: todayK(), price: 30000 }, { id: 'b4', name: 'Gelas plastik', unit: 'pcs', stock: 120, use: 40, min: 50, track: true, sd: todayK(), price: 400 }];
      const n = new Date();
      for (let i = 0; i <= 40; i++) { const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - i); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); const w = (i * 37) % 9; db.days[k] = { omset: 820000 + w * 61000 + (i % 7 === 5 ? 260000 : 0), modal: 360000 + w * 14000, gaji: i % 7 === 0 ? 350000 : 0, ops: 45000 + (w % 3) * 15000, sewa: i === 3 ? 1500000 : 0, pribadi: i % 5 === 0 ? 100000 : 0 } }
      save(); applyTheme(); try { renDash() } catch (e) { }
    }, [th]);
    await p.waitForTimeout(500);
    await p.addStyleTag({ content: '#stb{display:none!important}' });
    const M = `
/* 1: latar asap/cahaya bergerak pelan: satu lapisan di paling belakang, hanya digeser (transform), tanpa blur */
html[data-style="modern"],:root.nt[data-style="modern"][data-theme="dark"]{background:var(--bg)!important}
html[data-style="modern"] body,:root.nt[data-style="modern"][data-theme="dark"] body{background:transparent!important}
:root.nt[data-style="modern"] body::after,:root.nt[data-style="modern"][data-theme] body::after{content:"";display:block!important;position:fixed;left:-25%;top:-20%;width:150%;height:150%;z-index:-1;pointer-events:none;
 background:radial-gradient(38% 26% at 18% 16%,var(--b1),transparent 70%),radial-gradient(34% 24% at 86% 22%,var(--b2),transparent 70%),radial-gradient(44% 30% at 55% 62%,var(--b4),transparent 72%),radial-gradient(30% 22% at 20% 80%,var(--b2),transparent 70%);
 animation:asap 40s ease-in-out infinite alternate;will-change:transform;transform:translate3d(0,0,0)}
@keyframes asap{0%{transform:translate3d(0,0,0) rotate(0deg) scale(1)}35%{transform:translate3d(5%,3%,0) rotate(6deg) scale(1.04)}70%{transform:translate3d(-4%,6%,0) rotate(-5deg) scale(1.02)}100%{transform:translate3d(3%,-3%,0) rotate(3deg) scale(1.05)}}
@media (prefers-reduced-motion:reduce){:root.nt[data-style="modern"] body::after{animation:none!important}}
/* 2: mode malam Profesional: teks utama putih bersih, teks kedua & garis tepi putih netral tipis */
html[data-style="modern"][data-theme="dark"]{--hd:#FFFFFF;--ink:#FFFFFF;--mut:#A6A8AD;--bd:rgba(255,255,255,.12);--line:rgba(255,255,255,.08);--glbd:rgba(255,255,255,.12);--glln:rgba(255,255,255,.06)}`;
    const reset = () => p.evaluate(() => { try { dlgEnd(0) } catch (e) { } try { lockHide() } catch (e) { } try { while (closeSub()); } catch (e) { } try { busyOff() } catch (e) { } ['calc', 'qe', 'sh', 'acc', 'cus', 'gacc', 'dlay'].forEach(i => { const e = document.getElementById(i); if (e) e.hidden = true }); window.scrollTo(0, 0) });
    const snap = async (nm) => { await p.screenshot({ path: path.join(OUT, th + '-' + nm + '.jpg'), type: 'jpeg', quality: 84 }); console.log('  ok  ' + th + ' ' + nm) };
    const run = async (js, wait) => { await reset(); await p.waitForTimeout(250); await p.evaluate(js => { (0, eval)(js) }, js).catch(e => errors.push(e.message)); await p.waitForTimeout(wait || 800) };
    for (const [nm, js] of [['dasbor', 'tab(0)'], ['setelan', 'tab(4)'], ['kasir', 'tab(5)']]) { await run(js, 1500); await snap('lama-' + nm) }
    await p.addStyleTag({ content: M });
    for (const [nm, js] of [['dasbor', 'tab(0)'], ['setelan', 'tab(4)'], ['kasir', 'tab(5)']]) { await run(js, 1500); await snap('baru-' + nm) }
    // gerak asap: 8 posisi dalam satu putaran 40 detik (untuk gambar bergerak)
    await run('tab(0)');
    for (let i = 0; i < 8; i++) { await p.addStyleTag({ content: ':root.nt[data-style="modern"] body::after{animation-delay:-' + (i * 5) + 's!important;animation-play-state:paused!important}' }); await p.waitForTimeout(250); await snap('gerak-' + i) }
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? 'error halaman:\n' + errors.join('\n') : 'tanpa error halaman'); process.exit(0);
})();
