// Penjelajah otomatis: buka semua layar & ketuk SEMUA tombol yang terlihat (data contoh kafe), di 2 tema x terang/gelap,
// paket penuh & paket Free. Gagal kalau ada error JavaScript, dialog bawaan HP, atau layar macet.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const findLib = rel => { for (const base of [process.env.LIBNM, path.join(ROOT, 'node_modules')].filter(Boolean)) { const f = path.join(base, rel); if (fs.existsSync(f)) return f } return null };
const LIB = { '/lib/jsQR.js': findLib('jsqr/dist/jsQR.js'), '/lib/qrcode.js': findLib('qrcode-generator/qrcode.js') };
const serve = route => { const u = new URL(route.request().url()); if (LIB[u.pathname]) return route.fulfill({ path: LIB[u.pathname] }); const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); return route.fulfill({ path: f }) };
const SKIP = /Keluar|Hapus semua|Hapus data|Hapus usaha|Pulihkan|Gabungkan|Kembalikan|Simpan cadangan ke file|Bagikan|Unduh|Cetak|Kirim lewat|WhatsApp|Email|Play Store|Buka Telegram|Ganti akun|Pilih file|Pilih dari musik/i;
(async () => {
  const b = await chromium.launch(); const bad = []; let clicks = 0;
  for (const [st, th, free] of [['modern', 'light', 0], ['modern', 'dark', 0], ['warna', 'light', 0], ['warna', 'dark', 0], ['modern', 'light', 1]]) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const tag = st + '-' + th + (free ? '-free' : '');
    p.on('pageerror', e => bad.push(tag + ' [' + p.__where + ']: ' + e.message)); p.on('crash', () => console.log('CRASH di ' + tag + ' [' + p.__where + ']'));
    p.on('dialog', d => { bad.push(tag + ' [' + p.__where + ']: dialog bawaan ' + d.type() + ' ' + d.message().slice(0, 60)); d.dismiss() });
    await p.route('https://bisnisku.test/**', serve);
    await p.route(/^https:\/\/(?!bisnisku\.test)/, r => r.abort());
    await p.addInitScript(([st, th]) => {
      localStorage.setItem('bisnisku-r1', '1'); localStorage.setItem('bisnisku-look', st + '|' + th);
      window.open = () => ({}); window.print = () => { };
      window.BisnisAndroid = { alarmSet: () => true, alarmExactOk: () => true, alarmBatteryOk: () => true, alarmMark: () => { }, alarmTest: () => { }, sndPick: () => { }, sndPlay: () => { }, tgSet: () => true, tgMsg: () => { }, setBars: () => { }, bioAvailable: () => false, installTime: () => Date.now() };
    }, [st, th]);
    await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2500);
    await p.evaluate(([free]) => {
      try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); db.prof = { name: 'Kopi Senja' };
      db.prod = [{ id: 'p1', name: 'Es kopi susu', price: 18000, cost: 7000 }, { id: 'p2', name: 'Croissant', price: 22000, cost: 9000 }, { id: 'p3', name: 'Teh', price: 8000, cost: 2000 }];
      db.bahan = [{ id: 'b1', name: 'Susu', unit: 'liter', stock: 5, use: 1, min: 1, track: true, sd: todayK(), price: 18000 }, { id: 'b2', name: 'Kopi', unit: 'kg', price: 210000 }];
      db.debts = [{ id: 'd1', name: 'Budi', amt: 50000, date: todayK() }];
      const n = new Date(); for (let i = 1; i <= 28; i++) { const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - i); db.days[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = { omset: 900000 + i * 7000, modal: 400000 } }
      db.sales = {}; db.sales[todayK()] = { p1: 5, p2: 2 }; db.kords = {}; db.kords[todayK()] = [{ no: 1, tot: 134000, m: 'tunai', L: [] }];
      save(); if (free) { PAY_ENFORCE = true; db.trialA = 1; lss('bisnisku-trialA', '1'); lss('bisnisku-freeinfo', '1'); planUI() }
    }, [free]);
    const reset = () => p.evaluate(() => { try { dlgEnd(0) } catch (e) { } try { gsClose() } catch (e) { } try { pwClose() } catch (e) { } try { while (closeSub()); } catch (e) { } try { busyOff() } catch (e) { } try { botClose() } catch (e) { } ['calc', 'qe', 'sh', 'acc', 'cus'].forEach(i => { const e = document.getElementById(i); if (e) e.hidden = true }); try { OWN.g = null; lockHide() } catch (e) { } });
    const screens = [['dasbor', 'tab(0)'], ['harian', 'tab(1)'], ['bulanan', 'tab(2)'], ['kasir', 'tab(5)'], ['stok', 'tab(3)'], ['setelan', 'tab(4)']];
    const subs = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-sp]')].map(b => b.dataset.sp))].filter(x => !/^(gacc|acc|plan)$/.test(x)));
    subs.forEach(s => screens.push(['sub-' + s, "tab(4);openSub('" + s + "')"]));
    for (const [nm, js] of screens) {
      p.__where = nm;
      await reset(); await p.evaluate(js).catch(e => bad.push(tag + ' [' + nm + '] buka: ' + e.message)); await p.waitForTimeout(350);
      const root = nm.startsWith('sub-') ? '#sp-' + nm.slice(4) : '#p' + ({ dasbor: 0, harian: 1, bulanan: 2, kasir: 5, stok: 3, setelan: 4 })[nm];
      const n = await p.evaluate(r => document.querySelectorAll(r + ' button').length, root);
      for (let i = 0; i < Math.min(n, 60); i++) {
        const info = await p.evaluate(([r, i, SK]) => { const bt = document.querySelectorAll(r + ' button')[i]; if (!bt) return null; const t = (bt.innerText || bt.getAttribute('aria-label') || '').trim(); let x = bt; while (x && x !== document.body) { if (x.hidden || getComputedStyle(x).display === 'none') return null; x = x.parentElement } if (new RegExp(SK, 'i').test(t) || bt.disabled || bt.dataset.back) return null; return t.slice(0, 30) }, [root, i, SKIP.source]);
        if (info == null) continue;
        p.__where = nm + ' › ' + info;
        await p.evaluate(([r, i]) => { const bt = document.querySelectorAll(r + ' button')[i]; bt && bt.click() }, [root, i]).catch(e => bad.push(tag + ' [' + p.__where + ']: ' + e.message));
        clicks++; await p.waitForTimeout(120);
        const stuck = await p.evaluate(() => { const bz = document.getElementById('busy'); return !!(bz && !bz.hidden) });
        if (stuck) { await p.waitForTimeout(3000); if (await p.evaluate(() => { const bz = document.getElementById('busy'); return !!(bz && !bz.hidden) })) bad.push(tag + ' [' + p.__where + ']: layar memuat macet'); }
        await reset(); await p.evaluate(js).catch(() => { }); await p.waitForTimeout(60);
      }
    }
    await p.close();
  }
  console.log('  tombol diketuk: ' + clicks);
  if (bad.length) { console.error('GAGAL:\n' + [...new Set(bad)].slice(0, 40).join('\n')); process.exit(1) }
  console.log('  ok  semua layar & tombol jalan tanpa error di 5 kombinasi tema/paket');
  console.log('SEMUA TES JELAJAH LULUS'); await b.close();
})().catch(e => { console.error(e.message); process.exit(1) });
