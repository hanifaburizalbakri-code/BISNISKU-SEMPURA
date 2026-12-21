// MOCKUP 21 Des (poin 3, 11, 12 dari tes 1.0.187): ambil gambar layar ASLI Bisnisku (isi, ukuran, teks asli) dengan gaya kaca lembut (mockup/glossy.css), terang & gelap.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, "shots12"); fs.mkdirSync(OUT, { recursive: true });
const findLib = rel => { for (const base of [process.env.LIBNM, path.join(ROOT, 'node_modules')].filter(Boolean)) { const f = path.join(base, rel); if (fs.existsSync(f)) return f } return null };
const LIB = { '/lib/jsQR.js': findLib('jsqr/dist/jsQR.js'), '/lib/qrcode.js': findLib('qrcode-generator/qrcode.js') };
const serve = route => { const u = new URL(route.request().url()); if (LIB[u.pathname]) return route.fulfill({ path: LIB[u.pathname] }); const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); return route.fulfill({ path: f }) };
const VARIANT = process.env.VARIANT || 'baru';
const ISET = process.env.ISET || '';
(async () => {
  const b = await chromium.launch(); const errors = []; setTimeout(() => { console.log('waktu habis'); process.exit(1) }, 600000).unref();
  for (const th of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: th, reducedMotion: 'reduce' });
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
/* 12: ikon PIN tanpa bingkai */
#lklg{box-shadow:0 12px 26px -12px rgba(24,74,204,.55)!important;outline:0!important;border:0!important}
#lock.lkown #lklg{box-shadow:0 12px 26px -12px rgba(24,74,204,.55)!important}
/* 11: popup dengan tombol tutup di pojok kanan atas */
.dlc{position:relative}
.dlc .dlxx{position:absolute;top:14px;right:14px;width:34px;height:34px;border-radius:50%;border:0;background:var(--soft);color:var(--hd);display:grid;place-items:center;padding:0;margin:0!important;min-height:0!important}
.dlc .dlxx svg{width:16px;height:16px}
.dlc h3{padding-right:40px}`;
    const reset = () => p.evaluate(() => { try { dlgEnd(0) } catch (e) { } try { lockHide() } catch (e) { } try { while (closeSub()); } catch (e) { } try { busyOff() } catch (e) { } ['calc', 'qe', 'sh', 'acc', 'cus', 'gacc', 'dlay'].forEach(i => { const e = document.getElementById(i); if (e) e.hidden = true }); window.scrollTo(0, 0) });
    const snap = async (nm, clip) => { await p.screenshot({ path: path.join(OUT, th + '-' + nm + '.jpg'), type: 'jpeg', quality: 84, clip }); console.log('  ok  ' + th + ' ' + nm) };
    const run = async (js, wait) => { await reset(); await p.waitForTimeout(250); await p.evaluate(js => { (0, eval)(js) }, js).catch(e => errors.push(e.message)); await p.waitForTimeout(wait || 800) };
    // 3: tombol bawah, tiap tab aktif (potongan bawah layar)
    for (const t of [0, 1, 5, 3, 4]) { await run('tab(' + t + ')', 900); await snap('nav-' + t, { x: 0, y: 844 - 112, width: 390, height: 112 }) }
    // 11 & 12: sekarang
    await run("tab(0);ask('Hapus catatan ini?','Catatan tanggal 18 Des akan dihapus dan tidak bisa dikembalikan.','Hapus catatan','del',function(){})", 900); await snap('popup-lama');
    await run("(async()=>{const h=await pinMake('1234');pinPut(h);lss('bisnisku-pinlen','4');lockShow('unlock');const L=document.getElementById('lock');L.classList.add('lkown');const t=L.querySelector('h2,h3,#lkt');if(t)t.textContent='Masukkan PIN pemilik';const s=document.getElementById('lkm');if(s){s.hidden=false;s.textContent='Ganti akun Google'}})()", 1000); await snap('pin-lama');
    // 12 di Hitam Putih (bingkai paling kelihatan di sini)
    await p.evaluate(() => { db.style = 'warna'; save(); applyStyle(); applyTheme() }); await p.waitForTimeout(400);
    await run("(async()=>{const h=await pinMake('1234');pinPut(h);lss('bisnisku-pinlen','4');lockShow('unlock');const L=document.getElementById('lock');L.classList.add('lkown');const t=L.querySelector('h2,h3,#lkt');if(t)t.textContent='Masukkan PIN pemilik';const s=document.getElementById('lkm');if(s){s.hidden=false;s.textContent='Ganti akun Google'}})()", 1000); await snap('pin-hp-lama');
    await p.addStyleTag({ content: M });
    await run("(async()=>{const h=await pinMake('1234');pinPut(h);lss('bisnisku-pinlen','4');lockShow('unlock');const L=document.getElementById('lock');L.classList.add('lkown');const t=L.querySelector('h2,h3,#lkt');if(t)t.textContent='Masukkan PIN pemilik';const s=document.getElementById('lkm');if(s){s.hidden=false;s.textContent='Ganti akun Google'}})()", 1000); await snap('pin-hp-baru');
    await p.evaluate(() => { db.style = 'modern'; save(); applyStyle(); applyTheme() }); await p.waitForTimeout(400);
    // 11 & 12: usulan
    await run("tab(0);ask('Hapus catatan ini?','Catatan tanggal 18 Des akan dihapus dan tidak bisa dikembalikan.','Hapus catatan','del',function(){});setTimeout(function(){var c=document.querySelector('.dlc');if(c&&!c.querySelector('.dlxx')){var x=document.createElement('button');x.className='dlxx';x.setAttribute('aria-label','Tutup');x.innerHTML='<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"><path d=\"M6 6l12 12M18 6 6 18\"/></svg>';c.appendChild(x)}},50)", 900); await snap('popup-baru');
    await run("(async()=>{const h=await pinMake('1234');pinPut(h);lss('bisnisku-pinlen','4');lockShow('unlock');const L=document.getElementById('lock');L.classList.add('lkown');const t=L.querySelector('h2,h3,#lkt');if(t)t.textContent='Masukkan PIN pemilik';const s=document.getElementById('lkm');if(s){s.hidden=false;s.textContent='Ganti akun Google'}})()", 1000); await snap('pin-baru');
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? 'error halaman:\n' + errors.join('\n') : 'tanpa error halaman'); process.exit(0);
})();
