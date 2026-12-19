// Tes 19 Des: layar buka (splash) ikut pengaturan tema dari kedipan pertama, tanpa ungu sama sekali.
const { chromium } = require('playwright'); const path = require('path');
const APP = 'file://' + path.join(path.resolve(__dirname, '..'), 'index.html'); const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) }
function rgb(s) { const m = String(s).match(/\d+(\.\d+)?/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0] }
function ungu(c) { const [r, g, b] = rgb(c); return b > g + 30 && r > g + 30 }
const SPY = `(function(){window.__first=null;var o=new MutationObserver(function(){var sm=document.querySelector('.sm'),sp=document.getElementById('spl');if(sm&&sp&&!window.__first){var g=function(e){return getComputedStyle(e)};window.__first={spl:g(sp).backgroundColor,tile:g(sm).backgroundColor+' '+g(sm).backgroundImage,b:g(sp.querySelector('b')).color};o.disconnect()}});o.observe(document,{childList:true,subtree:true})})()`;
(async () => {
  const br = await chromium.launch();
  // 1) Foto tanpa foto profil: monokrom dari kedipan pertama; Modern tidak berubah
  for (const [look, sch] of [['warna|light', 'light'], ['warna|dark', 'dark'], ['modern|light', 'light'], ['modern|dark', 'dark']]) for (const w of [320, 390]) {
    const p = await br.newPage({ viewport: { width: w, height: 780 }, colorScheme: sch }); p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(l => { try { localStorage.setItem('bisnisku-look', l) } catch (e) { } }, look);
    await p.addInitScript(SPY);
    await p.goto(APP, { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__first, null, { timeout: 8000 });
    const f = await p.evaluate(() => window.__first), n = look + ' ' + w;
    ok(![f.spl, f.b].some(ungu) && !ungu(f.tile) && !/124, 58, 237|20, 184, 166/.test(f.tile), n + ': kedipan pertama tidak ada ungu (' + f.spl + ' | ' + f.tile + ')');
    if (look === 'warna|light') ok(f.spl === 'rgb(245, 245, 246)' && /rgb\(17, 17, 17\)/.test(f.tile), n + ': Foto terang: latar abu muda, logo hitam');
    if (look === 'warna|dark') ok(f.spl === 'rgb(0, 0, 0)' && /rgb\(255, 255, 255\)/.test(f.tile), n + ': Foto gelap: latar hitam, logo putih');
    if (look === 'modern|light') ok(f.spl === 'rgb(245, 247, 251)' && /rgb\(37, 99, 235\)/.test(f.tile), n + ': Modern terang tidak berubah');
    if (look === 'modern|dark') ok(f.spl === 'rgb(0, 0, 0)' && /rgb\(255, 255, 255\)/.test(f.tile), n + ': Modern gelap tidak berubah');
    await p.close();
  }
  // 2) Foto dengan warna logo yang sudah tersimpan: layar buka langsung pakai warna itu (tidak putih dulu baru ganti)
  const p = await br.newPage({ viewport: { width: 390, height: 780 } }); p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('bisnisku-look', 'warna|light'); localStorage.setItem('bisnisku-fc-l', JSON.stringify({ '--p1': '#1d4ed8', '--p2': '#0891b2', '--bg': '#f4f7ff', '--grad2': 'linear-gradient(135deg,#1d4ed8,#0891b2)', '--onp': '#fff', '--hd': '#0b1a4a', '--mut': '#5b6b86' })) } catch (e) { } });
  await p.addInitScript(SPY);
  await p.goto(APP, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__first, null, { timeout: 8000 });
  const f = await p.evaluate(() => window.__first);
  ok(f.spl === 'rgb(244, 247, 255)' && /rgb\(29, 78, 216\)/.test(f.tile), 'Foto dengan warna tersimpan: kedipan pertama sudah warna logo (' + f.spl + ' | ' + f.tile + ')');
  await p.close();
  await br.close(); if (errors.length) throw new Error('error halaman: ' + errors.join('; ')); console.log('SEMUA OK');
})().catch(e => { console.error(e.message); process.exit(1) });
