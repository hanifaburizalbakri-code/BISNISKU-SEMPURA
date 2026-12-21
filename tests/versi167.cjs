// Tes 19 Des: layar buka (splash) ikut pengaturan tema dari kedipan pertama, tanpa ungu sama sekali.
// Sejak 1.0.178 logonya = gambar ikon aplikasi (sama dengan latar jendela Android), bukan kotak huruf B.
const { chromium } = require('playwright'); const path = require('path');
const APP = 'file://' + path.join(path.resolve(__dirname, '..'), 'index.html'); const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) }
function rgb(s) { const m = String(s).match(/\d+(\.\d+)?/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0] }
function ungu(c) { const [r, g, b] = rgb(c); return b > g + 30 && r > g + 30 }
const SPY = `(function(){window.__first=null;var o=new MutationObserver(function(){var sm=document.getElementById('spi'),sp=document.getElementById('spl');if(sm&&sp&&!window.__first){var g=function(e){return getComputedStyle(e)};window.__first={spl:g(sp).backgroundColor,op:+g(sp).opacity,src:(sm.parentNode.textContent||'')+(sm.querySelector('svg')?'':'X'),_x:sm.getAttribute('src')};o.disconnect()}});o.observe(document,{childList:true,subtree:true})})()`;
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
    ok(!ungu(f.spl) && f.op > .9, n + ': kedipan pertama tidak ada ungu, layar logo tampil (' + f.spl + ' | ' + f.src + ')');
    if (look === 'warna|light') ok(f.spl === 'rgb(245, 245, 246)', n + ': Foto terang: latar abu muda');
    if (look === 'warna|dark') ok(f.spl === 'rgb(0, 0, 0)', n + ': Foto gelap: latar hitam');
    if (look === 'modern|light') ok(f.spl === 'rgb(244, 246, 250)', n + ': Profesional terang: latar #F4F6FA');
    if (look === 'modern|dark') ok(f.spl === 'rgb(15, 20, 28)', n + ': Profesional gelap: latar slate #0F141C');
    await p.close();
  }
  // 2) Foto dengan warna logo yang sudah tersimpan: layar buka langsung pakai warna itu (tidak putih dulu baru ganti)
  const p = await br.newPage({ viewport: { width: 390, height: 780 } }); p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('bisnisku-look', 'warna|light'); localStorage.setItem('bisnisku-fc-l', JSON.stringify({ '--p1': '#1d4ed8', '--p2': '#0891b2', '--bg': '#f4f7ff', '--grad2': 'linear-gradient(135deg,#1d4ed8,#0891b2)', '--onp': '#fff', '--hd': '#0b1a4a', '--mut': '#5b6b86' })) } catch (e) { } });
  await p.addInitScript(SPY);
  await p.goto(APP, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__first, null, { timeout: 8000 });
  const f = await p.evaluate(() => window.__first);
  ok(f.spl === 'rgb(245, 245, 246)', 'Hitam Putih: sisa warna foto lama diabaikan, tetap monokrom dari kedipan pertama (' + f.spl + ')');
  await p.close();
  await br.close(); if (errors.length) throw new Error('error halaman: ' + errors.join('; ')); console.log('SEMUA OK');
})().catch(e => { console.error(e.message); process.exit(1) });
