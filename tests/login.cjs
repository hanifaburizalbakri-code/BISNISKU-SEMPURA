// Layar masuk: selalu biru, 5 keutamaan bergantian, bisa digeser, berhenti saat menghubungkan, muat di layar kecil. Plus fade data berubah.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ct = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ct, body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
const buka = async (b, w, h, o) => { const p = await b.newPage(Object.assign({ viewport: { width: w, height: h } }, o)); p.on('pageerror', e => errors.push(e.message)); await p.route('https://bisnisku.test/**', serve); await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1') }); await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2200); await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; db.coach = { off: 1 }; save() }); return p };
const slide = p => p.evaluate(() => [...document.querySelectorAll('#glog .gl-s')].findIndex(x => x.classList.contains('on')));
(async () => {
  const b = await chromium.launch(); let p = await buka(b, 390, 844);
  for (const s of ['modern', 'warna']) for (const t of ['light', 'dark']) {
    await p.evaluate(x => { db.style = x[0]; db.theme = x[1]; applyTheme(); glogShow() }, [s, t]); await p.waitForTimeout(600);
    ok(await p.evaluate(() => document.querySelectorAll('#glog .gl-s').length === 5 && /11, 14, 58/.test(getComputedStyle(document.querySelector('.gl-pg')).backgroundImage) && getComputedStyle($('gltm')).backgroundColor === 'rgb(42, 59, 234)' && /Instrument/.test(getComputedStyle($('glog')).fontFamily) && barGelap(false)), `tema ${s} ${t}: layar masuk tetap biru, jam HP putih`);
    await p.evaluate(() => $('glog').remove());
  }
  await p.evaluate(() => glogShow()); await p.waitForTimeout(900);
  const J = await p.evaluate(() => [...document.querySelectorAll('#glog h1')].map(e => e.textContent));
  ok(/untung/.test(J[0]) && /robot/.test(J[1]) && /omset/.test(J[2]) && /Telegram/.test(J[3]) && /aman/.test(J[4]), 'urutan: untung, robot, kasir, Telegram, data aman');
  ok(await p.evaluate(() => [...document.querySelectorAll('.gl-tx')].map(e => !!e.querySelector('.gl-px')).join() === 'false,true,false,true,false'), 'fitur khusus Max diberi tanda Paket Max');
  await p.waitForTimeout(2700); ok(await slide(p) === 1, 'pindah sendiri sekitar 3 detik');
  ok(await p.evaluate(() => $('glhit').textContent === 'Rp680.000'), 'hitungan untung berhenti di angka penuh');
  await p.waitForTimeout(700); const G = await p.evaluate(async () => { const f = () => getComputedStyle(document.querySelector('.gl-mt')).transform + getComputedStyle(document.querySelector('.gl-kp')).transform + getComputedStyle(document.querySelector('.gl-tk')).transform, s = new Set(); for (let i = 0; i < 10; i++) { s.add(f()); await new Promise(r => setTimeout(r, 90)) } return s.size }); ok(G > 5, 'robot bergerak: mata, kepala, tangan');
  const g = async (a, z) => { await p.mouse.move(a, 300); await p.mouse.down(); await p.mouse.move((a + z) / 2, 300); await p.mouse.move(z, 300); await p.mouse.up(); await p.waitForTimeout(800) };
  let c = await slide(p); await g(300, 120); ok(await slide(p) === (c + 1) % 5, 'geser kiri: slide berikutnya'); await g(120, 300); ok(await slide(p) === c, 'geser kanan: slide sebelumnya');
  await g(200, 215); ok(await slide(p) === c && await p.evaluate(() => getComputedStyle(document.querySelector('.gl-s.on')).transform.replace(/ /g, '') === 'matrix(1,0,0,1,0,0)'), 'geser sedikit: kembali ke tempat');
  ok(await p.evaluate(() => document.querySelectorAll('.gl-s').length - [...document.querySelectorAll('.gl-s')].filter(x => getComputedStyle(x).visibility === 'hidden').length === 1 && !document.getAnimations().some(a => { const s = a.effect.target.closest && a.effect.target.closest('.gl-s'); return s && !s.classList.contains('on') && a.playState === 'running' })), 'slide yang tidak tampil berhenti total (hemat baterai)');
  await p.evaluate(() => { document.querySelectorAll('#gldots i')[0].click(); glogMsg('Menghubungkan ke Google…', true) }); await p.waitForTimeout(3600);
  ok(await slide(p) === 0 && await p.evaluate(() => $('glbtn').disabled && /Menghubungkan/.test($('glst').innerText)), 'sedang menghubungkan: slide diam, tulisan status terlihat');
  await p.evaluate(() => { glogMsg('', false); glogDone() }); await p.waitForTimeout(700); ok(await p.evaluate(() => !$('glog')), 'selesai: layar masuk tertutup');
  await p.waitForTimeout(3000); ok(!errors.length, 'tidak ada pengatur waktu yang tertinggal'); await p.close();
  for (const [w, h] of [[320, 568], [360, 640], [412, 915]]) {
    p = await buka(b, w, h); await p.evaluate(() => glogShow()); await p.waitForTimeout(700);
    const r = await p.evaluate(async () => { const o = []; for (let i = 0; i < 5; i++) { $('gldots').children[i].click(); await new Promise(r => setTimeout(r, 1000)); const x = document.querySelectorAll('.gl-tx')[i].getBoundingClientRect(), d = $('gldots').getBoundingClientRect(), a = document.querySelectorAll('.gl-s')[i].querySelector('.gl-a').getBoundingClientRect(), bw = document.querySelector('.gl-bw').getBoundingClientRect(), gg = document.querySelectorAll('.gl-s')[i].querySelector('.gl-g').getBoundingClientRect(); if (x.bottom > d.top + 1) o.push('teks ' + i + ' menabrak titik'); if (a.bottom > bw.top + 1) o.push('angka ' + i + ' tertutup'); if (gg.height < 70) o.push('gambar ' + i + ' terlalu kecil') } const l = document.querySelector('.gl-legal').getBoundingClientRect(); if (l.bottom > innerHeight) o.push('bawah terpotong'); if (document.documentElement.scrollWidth > innerWidth) o.push('melebar'); return o });
    ok(!r.length, `layar ${w}x${h}: semua muat ` + r.join(', ')); await p.close();
  }
  p = await buka(b, 390, 844, { reducedMotion: 'reduce' }); await p.evaluate(() => glogShow()); await p.waitForTimeout(3600);
  ok(await slide(p) === 0 && await p.evaluate(() => !document.getAnimations().some(a => a.effect.target.closest('#glog') && a.effect.getComputedTiming().iterations === Infinity)), 'kurangi animasi: diam, tidak pindah sendiri'); await p.close();

  console.log('— Data berubah: memudar halus');
  p = await buka(b, 390, 844); const lihat = (s, f) => p.evaluate(async ([s, f]) => { (0, eval)('(' + f + ')')(); await new Promise(r => requestAnimationFrame(r)); return document.getAnimations().some(a => { const e = a.effect.target; return e && e.matches && (e.matches(s) || (s === '#waper1' && e.contains(document.querySelector(s)))) && a.playState === 'running' }) }, [s, f.toString()]);
  await p.evaluate(() => { db.prod = [{ id: 'a', name: 'Molen', price: 2000 }, { id: 'c', name: 'Piscok', price: 3000 }]; const k = todayK().slice(0, 7); db.days[k + '-01'] = { omset: 9000, modal: 4000 }; db.days[k + '-02'] = { omset: 9000 }; save(); tab(5) }); await p.waitForTimeout(1200);
  ok(await lihat('[data-nm]', () => { db.prod.push({ id: 'z', name: 'Teh', price: 4000 }); renK() }), 'Kasir: produk baru memudar masuk'); await p.waitForTimeout(400);
  ok(await lihat('.kgrid,.klist', () => { db.prod.pop(); renK() }), 'Kasir: produk dihapus, daftar memudar'); await p.waitForTimeout(400);
  ok(!await lihat('.kgrid,.klist,[data-nm]', () => { renK() }), 'Kasir: tanpa perubahan produk tidak berkedip');
  await p.evaluate(() => tab(1)); await p.waitForTimeout(1200);
  ok(await lihat('#tb', () => { delete db.days[todayK().slice(0, 7) + '-02']; build() }), 'Buku: data dihapus, tabel memudar'); await p.waitForTimeout(400);
  ok(!await lihat('#tb', () => { db.days[todayK().slice(0, 7) + '-03'] = { omset: 1 }; build() }), 'Buku: mengetik angka baru tidak berkedip');
  await p.evaluate(() => { tab(4); openSub('wa') }); await p.waitForTimeout(1000);
  ok(await lihat('#waper1', () => { document.querySelector('#wajs [data-lj="b"]').click() }), 'Laporan WhatsApp: pindah periode memudar halus');
  while (await p.evaluate(() => !!SPS.length)) { await p.evaluate(() => { closeSub() }); await p.waitForTimeout(300) }
  const W = await p.evaluate(() => { const r = {}; tab(0); scrollTo(0, 0); db.style = 'modern'; db.theme = 'light'; applyTheme(); r.biasa = barGelap(false); window.BisnisAndroid = {}; const h = screen.height; const set = v => { Object.defineProperty(screen, 'height', { value: v, configurable: true }); barPisah.h = 0 }; set(innerHeight); r.penuh = barGelap(false); set(innerHeight + 24); r.pisah = barGelap(false); r.pisahGelap = barGelap(true); document.documentElement.style.setProperty('--safe-area-inset-top', '24px'); r.aman = barGelap(false); document.documentElement.style.removeProperty('--safe-area-inset-top'); set(h); delete window.BisnisAndroid; return r });
  ok(W.biasa && W.penuh && W.aman && !W.pisah && W.pisahGelap, 'ikon jam: putih di atas navy, hitam kalau jalur jam HP lama berwarna terang ' + JSON.stringify(W));
  await p.close(); console.log('— Layar kecil');
  p = await buka(b, 320, 568);
  await p.evaluate(() => { db.prod = [{ id: 'a', name: 'Molen keju susu coklat pisang jumbo spesial', price: 125000 }]; save(); tab(5) }); await p.waitForTimeout(700);
  await p.evaluate(() => { if (kv() !== 'l') document.querySelector('#p5 .kvs').click() }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !!document.querySelector('.klist') && document.documentElement.scrollWidth <= innerWidth && document.querySelector('.klist .kp').getBoundingClientRect().right <= innerWidth), 'Kasir daftar: nama panjang dipotong, tombol tambah tetap di layar');
  for (const st of ['modern', 'warna']) { await p.evaluate(x => { db.style = x; applyTheme(); tab(4); openSub('rem') }, st); await p.waitForTimeout(600); const g = await p.evaluate(async () => { const b = $('remtc'); if (b && b.offsetParent) b.click(); await new Promise(r => setTimeout(r, 500)); return [...document.querySelectorAll('#sp-rem .remtr button')].filter(e => e.offsetParent).every(e => e.getBoundingClientRect().right <= innerWidth) }); ok(g, 'Pengingat (' + st + '): tombol Simpan jam tetap di layar'); await p.evaluate(() => { while (closeSub()); }); await p.waitForTimeout(400) }
  ok(!errors.length, 'tanpa error halaman ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES LOGIN LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
