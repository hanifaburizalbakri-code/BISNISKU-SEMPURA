// Tes tema biru (Profesional baru): Dasbor. Angka harus sama dengan tema Hitam Putih, semua fungsi lama masih bisa dicapai, tombol kembali aman.
require('./_tema_kunci.cjs');
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const serve = route => { const u = new URL(route.request().url()); if (u.pathname === '/index.html') return require('./_tema_buka.cjs')(route, ROOT); const f = path.join(ROOT, decodeURIComponent(u.pathname)); return fs.existsSync(f) ? route.fulfill({ path: f }) : route.fulfill({ status: 404, body: '' }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  const buka = async (w, gelap, kunci) => {
    const p = await b.newPage({ viewport: { width: w, height: 800 } }); p.on('pageerror', e => errors.push(e.message));
    await p.route('https://bisnisku.test/**', kunci ? require('./_tema_kunci.cjs')(r => { const f = path.join(ROOT, new URL(r.request().url()).pathname); return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' }) }, ROOT) : serve);
    await p.clock.setFixedTime(new Date('2026-12-24T10:00:00'));
    await p.addInitScript(g => { localStorage.setItem('bisnisku-r1', '1'); if (sessionStorage.getItem('t')) return; sessionStorage.setItem('t', '1'); const o = { days: {}, sa: {}, man: {}, prof: { name: 'Warung Berkah' }, style: 'modern', theme: g ? 'dark' : 'light', sv: 2, onb: 1, feat: { target: 1 }, tgm: { '2026-12': { d: 0, m: 15000000 } } }; for (let i = 0; i < 400; i++) { const d = new Date(2026, 11, 24 - i); o.days[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = { omset: (420 + (i * 7 + 3) % 9 * 28) * 1000, modal: (138 + (i * 5 + 2) % 7 * 12) * 1000, ops: 40000, gaji: 50000 } } localStorage.setItem('laporan-lapak-v2', JSON.stringify(o)) }, gelap);
    await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2600); await p.evaluate(() => { bkSkip = true; coAuto = function () { } }); return p };
  const W = (p, t) => p.waitForTimeout(t || 350);

  console.log('— masih dikunci');
  let p = await buka(390, 0, 1);
  ok(await p.evaluate(() => PRO_TUTUP === true && effStyle() === 'foto' && document.documentElement.dataset.style === 'warna' && !document.querySelector('.zb-kd') && !!document.querySelector('.dper')), 'pengguna tetap melihat Hitam Putih');
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('zb-bl')).display === 'none' && ![...document.fonts].some(f => /Instrument/.test(f.family) && f.status !== 'unloaded')), 'lonceng dan huruf biru tidak ikut dimuat');
  const hp = await p.evaluate(() => { const r = {}; ['d', 'w', 'm', 'y'].forEach(k => { DPER = k; const P = perData(k); r[k] = [P.cur.inc, P.cur.out, P.prv.inc, P.prv.out] }); return r });
  await p.close();

  console.log('— karyawan di Hitam Putih');
  p = await buka(390, 0, 1); await p.evaluate(() => { labaHid = () => true; DASH_H = ''; renDash() }); await W(p, 900);
  ok(await p.evaluate(() => !document.getElementById('dbub') && !/Net profit/.test(document.getElementById('dash').textContent)), 'kartu laba tiap bulan tidak tampil');
  for (const sel of ['#dash .dbars']) { const el = await p.$(sel); ok(!!el, sel + ' ada'); await el.scrollIntoViewIfNeeded(); await W(p, 600); const r = await el.boundingBox(); await p.mouse.move(r.x + r.width * .6, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x + r.width * .7, r.y + r.height / 2, { steps: 4 }); await W(p, 200);
    const tip = await p.evaluate(() => [...document.querySelectorAll('.dtip.on')].map(e => e.textContent).join(' ')); ok(/Omset/.test(tip) && !/Laba/.test(tip), sel + ' digeser: omset tampil, laba tidak'); await p.mouse.up(); await W(p, 1800) }
  await p.close();

  console.log('— angka sama');
  p = await buka(390, 0);
  ok(await p.evaluate(() => effStyle() === 'modern' && !!document.querySelector('.zb-kd') && !document.querySelector('.dper')), 'tema biru terbuka di tes');
  const angka = () => p.evaluate(() => +document.querySelector('#dhero .zb-bg').dataset.v);
  for (const [k, v] of [['d', 'Hari ini'], ['w', 'Minggu ini'], ['y', 'Tahun ini'], ['m', 'Bulan ini']]) {
    await p.click('[data-bq="per"]'); await W(p); ok(await p.evaluate(() => document.querySelectorAll('#zb-mn [role=menuitemradio]').length === 4), 'menu periode terbuka'); await p.click('#zb-mn [data-v="' + k + '"]'); await W(p, 500);
    const H = []; for (let i = 0; i < 3; i++) { H.push([await p.evaluate(() => document.querySelector('.zb-nb small').textContent), await angka()]); await p.click('[data-bq="met"]'); await W(p, 120) }
    const m = Object.fromEntries(H), c = hp[k]; ok(m['Laba bersih'] === c[0] - c[1] && m.Omset === c[0] && m.Pengeluaran === c[1], v + ': laba, omset, pengeluaran sama dengan Hitam Putih') }
  await W(p, 1300); ok(await p.evaluate(() => { const t = document.querySelector('.zb-bg'); return (t.querySelector('.zb-rl') ? t.querySelector('.zb-rl').getAttribute('aria-label') : t.textContent) === rpf(+t.dataset.v) }), 'angka bergulir berhenti di angka yang benar');
  ok(await p.evaluate(() => { const L = outComp(), G = brPieG(); return G.A.length === L.length && G.A.every((q, i) => q.v === L[i].v) && Math.abs(G.A.reduce((a, q) => a + q.d, 0)) < G.K }), 'donat memakai angka yang sama');
  await W(p, 6000); await p.evaluate(() => { DASH_H = ''; renDash(); document.querySelector('#dpie').scrollIntoView({ block: 'center' }); window.__c = document.querySelector('.zb-su .c') }); await p.click('[data-pm="inc"]'); await W(p, 800);
  ok(await p.evaluate(() => window.__c === document.querySelector('.zb-su .c') && /Laba/.test(document.querySelector('.zb-lg').textContent) && /Omset/.test(document.querySelector('.zb-md').textContent)), 'ganti Dari omset: bagiannya bergeser, tidak digambar ulang');
  await p.click('.zb-lg button'); await W(p, 900); ok(await p.evaluate(() => /Laba/.test(document.querySelector('.zb-md').textContent) && /dari omset/.test(document.querySelector('.zb-md').textContent)), 'ketuk bagian: angkanya tampil di tengah');

  console.log('— kartu omset');
  ok(await p.evaluate(() => /85% dari target/.test(document.querySelector('#dch').textContent) && !!document.querySelector('.zb-gs')), 'bulan ini: garis terkumpul dan target');
  await p.evaluate(() => document.querySelector('#dch').scrollIntoView({ block: 'center' })); await p.click('[data-bq="rg"]'); await W(p); await p.click('#zb-mn [data-v="7"]'); await W(p, 500); ok(await p.evaluate(() => DRG === 7 && !!document.querySelector('#dch .gsw .zb-gs') && JSON.parse(document.querySelector('#dch .gsw').dataset.g).length === 7), '7 hari: garis');
  await p.click('[data-bq="rg"]'); await W(p); await p.click('#zb-mn [data-v="dt"]'); await W(p, 500); ok(await p.evaluate(() => document.querySelectorAll('#dch .dxr').length === 7), 'rincian per hari');
  await p.click('[data-bq="rg"]'); await W(p); await p.click('#zb-mn [data-v="c"]'); await W(p, 700); ok(await p.evaluate(() => !document.getElementById('rgp').hidden), 'pilih tanggal sendiri tetap terbuka (tidak ikut tertutup)'); await p.evaluate(() => history.back()); await W(p, 500); ok(await p.evaluate(() => document.getElementById('rgp').hidden && !document.getElementById('p0').hidden), 'tombol kembali HP menutupnya');
  await p.click('[data-bq="rg"]'); await W(p); await p.click('#zb-mn [data-v="tg"]'); await W(p, 700); await p.fill('#dtv', '20000000'); await p.click('#zb-rs [data-q="tgs"]'); await W(p, 700);
  ok(await p.evaluate(() => db.tgm['2026-12'].m === 20000000 && document.getElementById('zb-rs').hidden), 'ubah target tersimpan');
  await p.click('[data-bq="rg"]'); await W(p); await p.evaluate(() => history.back()); await W(p, 500); ok(await p.evaluate(() => !document.getElementById('zb-mb') && !document.getElementById('p0').hidden), 'tombol kembali HP menutup menu');

  console.log('— fungsi lama tetap ada');
  await p.evaluate(() => scrollTo(0, 0)); await p.click('[data-bq="per"]'); await W(p); await p.click('#zb-mn [data-v="rc"]'); await W(p, 600); ok(await p.evaluate(() => !document.getElementById('zb-rs').hidden && document.querySelectorAll('#zb-rs .dxr').length === 24), 'rincian per hari sebulan'); await p.click('#zb-rs [data-brk="out"]'); await W(p); ok(await p.evaluate(() => /Terbesar/.test(document.querySelector('#zb-rs').textContent)), 'rincian pengeluaran'); await p.evaluate(() => history.back()); await W(p, 500);
  await p.click('[data-bq="per"]'); await W(p); await p.click('#zb-mn [data-v="cu"]'); await W(p, 600); ok(await p.evaluate(() => !document.getElementById('cus').hidden), 'mata uang'); await p.evaluate(() => { document.getElementById('cus').hidden = true });
  for (const [q, id] of [['add', 'qe'], ['cal', 'calc'], ['nota', 'gs']]) { await p.click('.dqa [data-q="' + q + '"]'); await W(p, 600); ok(await p.evaluate(id => !document.getElementById(id).hidden, id), 'tombol ' + q); await p.evaluate(id => { if (id === 'calc') document.getElementById(id).hidden = true; else history.back() }, id); await W(p, 600) }
  await p.evaluate(() => { document.querySelector('[data-q="buku"]').click() }); await W(p); ok(await p.evaluate(() => !document.getElementById('drall').hidden), 'lihat semua catatan'); await p.evaluate(() => { document.getElementById('drall').hidden = true });
  await p.click('#nm'); await W(p); ok(await p.evaluate(() => !document.getElementById('acc').hidden), 'ganti usaha'); await p.evaluate(() => { document.getElementById('acc').hidden = true });
  await p.evaluate(() => { dlayOpen() }); await p.click('[data-vz="dbub"]'); await p.click('#dlayok'); await W(p); ok(await p.evaluate(() => !document.getElementById('dbub') && document.querySelector('#dash').firstElementChild.id === 'dhero'), 'Atur Dasbor berlaku, kartu laba tetap di atas'); await p.evaluate(() => { delete db.dlay; save(); renDash() });
  await p.click('#zb-bl'); await W(p, 700); ok(await p.evaluate(() => !document.getElementById('sp-rem').hidden), 'lonceng membuka Pengingat'); await p.evaluate(() => { closeSub(); tab(0) }); await W(p, 400);

  console.log('— karyawan dan paket');
  await p.evaluate(() => { window._lh = labaHid; labaHid = () => true; DASH_H = ''; renDash() });
  let t = ''; for (let i = 0; i < 4; i++) { t += await p.evaluate(() => document.querySelector('.zb-kd').textContent + '|' + document.querySelector('#dpie').textContent) + '|'; await p.click('[data-bq="met"]'); await W(p, 100) }
  ok(await p.evaluate(() => !document.getElementById('dbub')), 'karyawan: gelembung laba bulanan hilang');
  const laba = hp.m[0] - hp.m[1]; ok(!t.includes(laba.toLocaleString('id-ID')) && !/Margin \d/.test(t) && !/Laba\s*Rp/.test(t) && /Khusus pemilik/.test(t), 'karyawan: laba dan margin tidak kelihatan');
  await p.evaluate(() => { DPM = 'inc'; const e = document.getElementById('dpie'); e.innerHTML = dPie(); brRinci() }); await W(p); ok(await p.evaluate(() => !document.querySelector('#zb-rs [data-brk="mg"]') && !/Laba/.test(document.getElementById('dpie').textContent)), 'karyawan: rincian laba dan bagian laba di donat hilang');
  await p.evaluate(() => { brTutup(); labaHid = window._lh; DPM = 'out'; DASH_H = ''; renDash() }); await W(p, 500);
  await p.evaluate(() => { document.documentElement.classList.add('pfree') }); ok(await p.evaluate(() => ['dch', 'dpie', 'dbub'].every(i => getComputedStyle(document.getElementById(i)).display === 'none') && getComputedStyle(document.getElementById('dhero')).display !== 'none'), 'paket Free: kartu berbayar tetap tersembunyi'); await p.evaluate(() => { document.documentElement.classList.remove('pfree') });
  ok(await p.evaluate(() => barGelap(false) === true && (tab(1), barGelap(false) === true) && (tab(0), true)), 'jam dan baterai: putih di atas kepala biru di semua halaman');

  console.log('— Catat, Atur kartu, dan batang bulan');
  await p.evaluate(() => { document.documentElement.classList.remove('pfree'); tab(0); DASH_H = ''; renDash() }); await W(p, 500);
  await p.click('.dqa [data-q="add"]'); await W(p, 600);
  ok(await p.evaluate(() => { const i = document.querySelectorAll('#qef .zfi'); return document.getElementById('qe').classList.contains('zb-s') && i.length === dcols().length && !!document.querySelector('#qef .zb-qin .zfi') && getComputedStyle(document.getElementById('qex')).display === 'none' }), 'Catat: semua kolom ada, uang masuk di atas');
  await p.fill('#qef .zb-qin .zfi', '777000'); await p.click('#qes'); await W(p, 700);
  ok(await p.evaluate(() => db.days['2026-12-24'].omset === 777000 && document.getElementById('qe').hidden), 'Catat: angka tersimpan dan lembar tertutup');
  await p.click('.dqa [data-q="add"]'); await W(p, 600); await p.click('#qe .zb-x'); await W(p, 500); ok(await p.evaluate(() => document.getElementById('qe').hidden), 'Catat: tombol silang menutup');
  await p.evaluate(() => dlayOpen()); await W(p, 500);
  const urut = () => p.evaluate(() => dLay().o.join()); const u0 = await urut();
  await p.click('#dlay [data-dn="dqa"]'); await W(p); ok(u0 !== await urut(), 'Atur kartu: panah memindahkan kartu');
  await p.click('#dlayr'); await W(p); ok(u0 === await urut(), 'Atur kartu: kembalikan susunan awal');
  await p.click('#dlay [data-vz="drec"]'); await W(p); ok(await p.evaluate(() => dLay().h.includes('drec')), 'Atur kartu: sakelar menyembunyikan'); await p.click('#dlay [data-vz="drec"]'); await W(p);
  await p.click('#dlay .zb-x'); await W(p, 500); ok(await p.evaluate(() => document.getElementById('dlay').hidden && !dLay().h.length), 'Atur kartu: tombol silang menutup');
  await p.evaluate(() => { pFree = () => true; dlayOpen() }); await W(p, 400); ok(await p.evaluate(() => document.querySelectorAll('#dlay .zb-kc').length > 0 && !document.querySelector('#dlay [data-vz="dbub"]')), 'paket gratis: kartu Pro terkunci'); await p.evaluate(() => { pFree = () => false; dlayClose() }); await W(p, 500);
  await p.evaluate(() => document.getElementById('dbub').scrollIntoView({ block: 'center' })); await W(p, 400); await p.click('#dbub [data-m="10"]'); await W(p);
  ok(await p.evaluate(() => { const q = stat(pre(2026, 10)); return document.querySelector('.zb-pb').textContent.includes(rpf(Math.abs(q.net))) && document.querySelector('#dbub [data-m="10"]').getAttribute('aria-pressed') === 'true' }), 'batang November: angkanya muncul');
  await p.evaluate(() => { db.style = 'foto'; applyTheme(); renDash(); qeOpen() }); await W(p, 500);
  ok(await p.evaluate(() => !document.getElementById('qe').classList.contains('zb-s') && !document.querySelector('#qe .zb-hd') && !document.querySelector('#qef .zb-qc')), 'Catat di Hitam Putih tetap seperti dulu');
  await p.evaluate(() => { qeClose(); dlayOpen() }); await W(p, 500);
  ok(await p.evaluate(() => !document.getElementById('dlay').classList.contains('zb-s') && !!document.querySelector('#dlayv .dlr') && !document.querySelector('#dlay .zb-hd')), 'Atur dasbor di Hitam Putih tetap seperti dulu');
  await p.evaluate(() => { dlayClose(); db.style = 'modern'; applyTheme(); renDash() }); await W(p, 500);

  console.log('— ganti tema bolak-balik');
  ok(await p.evaluate(() => { db.style = 'foto'; applyTheme(); renDash(); const a = !!document.querySelector('.dper') && !document.querySelector('.zb-kd'); db.style = 'modern'; applyTheme(); renDash(); return a && !!document.querySelector('.zb-kd') && !document.querySelector('.dper') }), 'Dasbor ikut berganti tanpa sisa tampilan');
  await p.close();

  console.log('— angka panjang, kosong, dan HP kecil');
  for (const [w, g] of [[320, 0], [320, 1], [412, 0]]) { p = await buka(w, g); await p.evaluate(() => { for (const k in db.days) db.days[k].omset *= 9000; save(); DASH_H = ''; renDash() }); await W(p, 500);
    const r = await p.evaluate(() => { const B = document.querySelector('.zb-kd').getBoundingClientRect(), o = []; for (const e of document.querySelectorAll('.zb-bg,.zb-ch,.zb-tg')) { const x = document.createRange(); x.selectNodeContents(e); const q = x.getBoundingClientRect(); if (q.left < B.left || q.right > B.right) o.push(e.className) } return [document.documentElement.scrollWidth <= innerWidth, o.join()] }); ok(r[0] && !r[1], w + (g ? ' gelap' : '') + ': miliaran rupiah tidak keluar kartu ' + r[1]); await p.close() }
  p = await buka(390, 0); await p.evaluate(() => { db.days = {}; db.mv = {}; db.tgm = {}; save(); DASH_H = ''; renDash() }); await W(p, 400); ok(await p.evaluate(() => /Rp0/.test(document.querySelector('.zb-bg').textContent) && /Belum ada catatan/.test(document.getElementById('drec').textContent) && !/NaN|undefined|Infinity/.test(document.getElementById('dash').innerHTML)), 'usaha baru: kosong tanpa angka aneh'); await p.close();
  ok(errors.length === 0, 'tanpa error halaman' + (errors.length ? ': ' + errors[0] : ''));
  await b.close(); console.log('SEMUA TES TEMA BIRU LULUS');
})().catch(e => { console.error(e.message, errors.slice(0, 2)); process.exit(1) });
