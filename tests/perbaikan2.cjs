// Tes perbaikan 18 Des: headset setelah splash, semua centang jadi saklar, teks bawaan tidak bisa dipilih, header hanya logo+nama yang bisa diketuk.
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const errors = []; let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
async function ev(p, f, a) { for (let i = 0; i < 40; i++) { try { return await p.evaluate(f, a) } catch (e) { await p.waitForTimeout(250) } } throw new Error('halaman tidak siap') }
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    p.on('pageerror', e => errors.push(step + ': ' + e.message));
    await p.goto(APP); await p.waitForTimeout(3200);
    step = 'headset ' + scheme;
    await ev(p, () => { let s = document.getElementById('spl'); if (!s) { s = document.createElement('div'); s.id = 'spl'; document.body.appendChild(s) } s.style.cssText = 'position:fixed;inset:0;z-index:100;opacity:1;background:#08f;animation:none;visibility:visible'; lockShow('unlock') });
    await p.waitForTimeout(700);
    ok(await ev(p, () => !$('hsb').classList.contains('on')), scheme + ': headset belum muncul selama logo/loading masih tampil');
    await ev(p, () => { $('spl').style.opacity = '0' }); await p.waitForTimeout(700);
    ok(await ev(p, () => $('hsb').classList.contains('on')), scheme + ': headset muncul begitu layar kunci terbuka setelah loading');
    await ev(p, () => { $('lock').hidden = true; $('spl').remove() }); await p.waitForTimeout(600);

    step = 'saklar ' + scheme;
    await ev(p, () => openSub('gd')); await p.waitForTimeout(500);
    const g = await ev(p, () => { const i = $('gda'), c = getComputedStyle(i), l = getComputedStyle($('gdal')); return { w: c.width, h: c.height, dir: l.flexDirection, ap: c.appearance || c.webkitAppearance } });
    ok(g.w === '46px' && g.h === '28px' && g.dir === 'row-reverse' && g.ap === 'none', scheme + ': kotak centang Backup otomatis sudah berbentuk saklar, teks di kiri');
    const bx = await p.locator('#gda').boundingBox(); const lb = await p.locator('#gdal').boundingBox();
    ok(bx.x > lb.x + lb.width / 2, scheme + ': saklar ada di sisi kanan');
    await p.locator('#gda').click(); await p.waitForTimeout(300);
    ok(await ev(p, () => $('gda').checked), scheme + ': saklar bisa dinyalakan');
    await p.locator('#gdal').click({ position: { x: 20, y: 10 } }); await p.waitForTimeout(300);
    ok(await ev(p, () => !$('gda').checked), scheme + ': ketuk teksnya juga menggeser saklar');
    // tekan lama: baris tidak mengecil, saklar sendiri tidak berubah ukuran (hanya bulatnya melebar)
    await p.mouse.move(lb.x + 30, lb.y + lb.height / 2); await p.mouse.down(); await p.waitForTimeout(300);
    const pr = await ev(p, () => ({ row: getComputedStyle($('gdal')).scale, sw: getComputedStyle($('gda')).scale, tf: getComputedStyle($('gda')).transform }));
    await p.mouse.up();
    ok((pr.row === 'none' || pr.row === '1') && (pr.sw === 'none' || pr.sw === '1'), scheme + ': saat ditekan, baris dan saklar tidak berubah ukuran');
    await ev(p, () => { while (closeSub()); });

    step = 'seleksi ' + scheme;
    const us = await ev(p, () => ({ b: getComputedStyle(document.body).userSelect, h: getComputedStyle(document.querySelector('#nm')).userSelect, ta: getComputedStyle($('sct')).userSelect, inp: getComputedStyle($('bln')).userSelect }));
    ok(us.b === 'none' && us.h === 'none', scheme + ': teks bawaan aplikasi tidak bisa dipilih/disalin');
    ok(us.ta === 'text' && us.inp === 'text', scheme + ': kolom isian tetap bisa dipilih dan disalin');
    ok(await ev(p, () => { const q = document.createElement('div'); q.className = 'scm'; q.innerHTML = '<p>halo</p>'; document.body.appendChild(q); const v = getComputedStyle(q.firstChild).userSelect; q.remove(); return v }) === 'text', scheme + ': pesan chat support bisa disalin');

    step = 'header ' + scheme;
    const hd = await ev(p, () => { const n = $('nm').getBoundingClientRect(), h = $('hd').getBoundingClientRect(); const wrap = $('nm').parentElement.getBoundingClientRect(); return { nr: n.right, nw: n.width, wr: wrap.right, wl: wrap.left, y: n.top + n.height / 2, hr: h.right } });
    ok(hd.nr < hd.wr - 20 || hd.nw < 250, scheme + ': area nama usaha hanya selebar tulisannya, bukan sampai ke tombol Pemilik');
    await ev(p, () => { $('acc') && ($('acc').hidden = true) });
    await p.mouse.click(Math.min(hd.wr - 6, 380), hd.y); await p.waitForTimeout(400);
    ok(await ev(p, () => !$('acc') || $('acc').hidden), scheme + ': ketuk ruang kosong di header tidak membuka ganti nama usaha');
    await p.locator('#nm').click(); await p.waitForTimeout(500);
    ok(await ev(p, () => $('acc') && !$('acc').hidden), scheme + ': ketuk nama usaha membuka pengaturan usaha');
    await p.close();
  }
  ok(errors.length === 0, 'tidak ada error halaman: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES PERBAIKAN 2 LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
