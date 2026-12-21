// MOCKUP 21 Des: ambil gambar layar ASLI Bisnisku (isi, ukuran, teks asli) dengan gaya kaca lembut (mockup/glossy.css), terang & gelap.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const findLib = rel => { for (const base of [process.env.LIBNM, path.join(ROOT, 'node_modules')].filter(Boolean)) { const f = path.join(base, rel); if (fs.existsSync(f)) return f } return null };
const LIB = { '/lib/jsQR.js': findLib('jsqr/dist/jsQR.js'), '/lib/qrcode.js': findLib('qrcode-generator/qrcode.js') };
const serve = route => { const u = new URL(route.request().url()); if (LIB[u.pathname]) return route.fulfill({ path: LIB[u.pathname] }); const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); return route.fulfill({ path: f }) };
const CSS = fs.readFileSync(path.join(ROOT, 'mockup/glossy.css'), 'utf8');
const IKON = fs.readFileSync(path.join(ROOT, 'mockup/ikon-kaca.js'), 'utf8');
const VARIANT = process.env.VARIANT || 'baru';
const ISET = process.env.ISET || '';
const SETS = ISET ? JSON.parse(fs.readFileSync(path.join(ROOT, 'mockup/ikon-set.json'), 'utf8')) : null;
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
    await p.addStyleTag({ content: '#stb{display:none!important}' }); // pesan simpan dari lingkungan uji (penyimpanan Android tiruan), bukan bagian tampilan
    if (VARIANT !== 'lama') {
      await p.addStyleTag({ content: CSS }); await p.addScriptTag({ content: IKON }); if (ISET) await p.evaluate(S => KACA.set(S), SETS[ISET]);
      await p.evaluate(() => { const L = { 0: 'Dasbor', 1: 'Buku', 5: 'Kasir', 3: 'Stok', 4: 'Setelan' }; document.querySelectorAll('#nav [data-t]').forEach(b => { const s = b.querySelector('span'); if (s) s.textContent = L[b.dataset.t] }); try { navMove() } catch (e) { } });
    }
    const reset = () => p.evaluate(() => { try { dlgEnd(0) } catch (e) { } try { lockHide() } catch (e) { } try { dlayClose() } catch (e) { } try { while (closeSub()); } catch (e) { } try { busyOff() } catch (e) { } ['calc', 'qe', 'sh', 'acc', 'cus', 'gacc', 'dlay'].forEach(i => { const e = document.getElementById(i); if (e) e.hidden = true }); window.scrollTo(0, 0) });
    const ONLY = ISET ? ['01-dasbor', '05-kasir', '08-setelan'] : null;
    const shot = async (nm, js, wait, scroll) => {
      if (ONLY && ONLY.indexOf(nm) < 0) return;
      await reset(); await p.waitForTimeout(250);
      await p.evaluate(js => { (0, eval)(js) }, js).catch(e => errors.push(nm + ': ' + e.message)); // tanpa menunggu janji (dialog menunggu ketukan)
      await p.waitForTimeout(wait || 700);
      if (scroll) { await p.evaluate(s => { const e = document.querySelector(s); if (e) window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 90) }, scroll); await p.waitForTimeout(400) }
      await p.evaluate(() => { try { window.KACA && KACA.run() } catch (e) { } try { navMove() } catch (e) { } }); await p.waitForTimeout(450);
      await p.screenshot({ path: path.join(OUT, VARIANT + (ISET ? '-' + ISET : '') + '-' + th + '-' + nm + '.jpg'), type: 'jpeg', quality: 82 });
      console.log('  ok  ' + th + ' ' + nm);
    };
    await shot('01-dasbor', 'tab(0)');
    await shot('02-dasbor-bawah', 'tab(0)', 700, '#dch');
    await shot('03-buku-harian', 'tab(1)');
    await shot('04-buku-bulanan', 'tab(2)');
    await shot('05-kasir', "tab(5)", 700);
    await p.evaluate(() => { ['p1', 'p1', 'p2', 'p5'].forEach(id => { const b = document.querySelector('#kas2 .kt[data-k="' + id + '"]'); if (b) b.click() }) }).catch(() => { });
    await p.waitForTimeout(500);
    await p.evaluate(() => { try { window.KACA && KACA.run() } catch (e) { } try { navMove() } catch (e) { } }); await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(OUT, VARIANT + (ISET ? '-' + ISET : '') + '-' + th + '-06-kasir-keranjang.jpg'), type: 'jpeg', quality: 82 }); console.log('  ok  ' + th + ' 06-kasir-keranjang');
    await shot('07-stok', 'tab(3)');
    await shot('08-setelan', 'tab(4)');
    await shot('09-tema', "tab(4);openSub('tema')");
    await shot('10-kalkulator', 'tab(0);calOpen()');
    await shot('11-akun-google', "tab(4);accCan=function(){return true};accEmail=function(){return 'kopisenja@gmail.com'};gaccOpen()");
    await shot('11b-pilih-usaha', 'tab(4);openAcc()');
    await shot('12-popup', "tab(0);ask('Hapus catatan ini?','Catatan tanggal 18 Des akan dihapus dan tidak bisa dikembalikan.','Hapus','del',function(){})");
    await shot('13-pin', "(async()=>{const h=await pinMake('1234');pinPut(h);lss('bisnisku-pinlen','4');lockShow('unlock')})()", 900);
    await reset(); await p.evaluate(() => { try { lockHide() } catch (e) { } });
    await shot('14-atur-dasbor', "PAY_ENFORCE=true;db.trialA=1;lss('bisnisku-trialA','1');lss('bisnisku-freeinfo',null);lss('bisnisku-ent',null);save();planUI();try{renGate()}catch(e){};tab(0);renDash();setTimeout(function(){try{dlgEnd(0)}catch(e){}dlayOpen()},500)", 1400);
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? 'error halaman:\n' + errors.join('\n') : 'tanpa error halaman'); process.exit(0);
})();
