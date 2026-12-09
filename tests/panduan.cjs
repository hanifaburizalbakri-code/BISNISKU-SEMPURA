// Tes panduan per menu (04-12 o):
// panduan muncul sekali tiap menu untuk pengguna baru, "Lewati" menghentikan semua, mode contoh tidak menyimpan data,
// bisa diputar ulang dari Pengaturan, semua teks panduan punya terjemahan, animasi produk tetap terbang ke keranjang.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript', '.wav': 'audio/wav' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ path: f, contentType: ty }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
const PROD = [{ id: 'a', name: 'Molen', price: 2000, cost: 800 }, { id: 'b', name: 'Piscok', price: 2500, cost: 900 }];
async function open(b, vp, init) {
  const p = await b.newPage({ viewport: vp });
  p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialog bawaan: ' + d.message()); d.dismiss() });
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(init || (() => { localStorage.setItem('bisnisku-r1', '1') }));
  await p.goto(APP); await p.waitForTimeout(2500);
  return p;
}
const vis = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return !!(e && e.getClientRects().length && !e.closest('[hidden]')) }, s);
async function stepAll(p, max) { let n = 0; for (; n < max; n++) { await p.waitForTimeout(n ? 1400 : 1600); const g = await p.$('#coach .cog'); if (!g) break; await g.click() } return n }

(async () => {
  const b = await chromium.launch();

  // ===== HP: pengguna baru =====
  let p = await open(b, { width: 390, height: 844 });
  await p.evaluate(P => { try { bkSkip = true } catch (e) { } db.onb = 1; delete db.coach; db.prod = []; db.days = {}; ok0 = coSt(); db.prod = P; save() }, PROD);
  ok(await p.evaluate(() => JSON.stringify(db.coach) === '{}'), 'pengguna baru (belum ada data): panduan aktif');
  ok(await p.evaluate(() => { const s = JSON.stringify(db.coach); delete db.coach; db.days = { '2026-01-01': { omset: 1 } }; const st = coSt(); const r = st.off === 1; db.days = {}; db.coach = JSON.parse(s); return r }), 'pengguna lama yang sudah punya catatan: panduan tidak muncul');
  ok(await p.evaluate(() => { tab(0); return !document.getElementById('coach') }), 'di tes otomatis panduan tidak muncul sendiri (tidak mengganggu tes lain)');

  const before = await p.evaluate(() => JSON.stringify({ d: db.days, s: db.sales, k: db.kord }));
  await p.evaluate(() => { tab(0); coRun(0) }); await p.waitForTimeout(1500);
  ok(await vis(p, '#coach .coh') && await vis(p, '#coach .cob') && /Laba bersih usahamu/.test(await p.evaluate(() => document.querySelector('#coach .cob').innerText)), 'Dasbor: tombol disorot, ada keterangan');
  const n0 = await stepAll(p, 30);
  ok(n0 >= 12, 'Dasbor: semua langkah bisa dilalui (' + n0 + ' langkah)');
  ok(await p.evaluate(() => !document.getElementById('coach') && document.getElementById('qe').hidden && document.getElementById('calc').hidden), 'selesai: panduan tertutup, Catat & Kalkulator tertutup lagi');
  ok(await p.evaluate(b => JSON.stringify({ d: db.days, s: db.sales, k: db.kord }) === b, before), 'mode contoh: tidak ada angka yang tersimpan');
  ok(await p.evaluate(() => db.coach.p0 === 1 && !db.coach.off), 'Dasbor ditandai sudah dilihat');

  await p.evaluate(() => { tab(5); coRun(5) }); await p.waitForTimeout(1500);
  ok(/KASIR/.test(await p.evaluate(() => document.querySelector('#coach .cob small').textContent)), 'Kasir punya panduan sendiri');
  await p.waitForTimeout(1500);
  ok(await p.evaluate(() => JSON.stringify(db.sales || {}) === '{}' || !Object.values(db.sales).some(o => Object.values(o).some(v => v))), 'contoh ketukan produk tidak menambah penjualan');
  await p.click('#coach .cox'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !document.getElementById('coach') && db.coach.off === 1), 'Lewati: panduan berhenti dan tidak dilanjutkan');

  // auto: muncul sekali saat menu pertama dibuka
  await p.close();
  p = await open(b, { width: 390, height: 844 }, () => { localStorage.setItem('bisnisku-r1', '1'); Object.defineProperty(navigator, 'webdriver', { get: () => false }) });
  await p.evaluate(P => { try { bkSkip = true } catch (e) { } db.onb = 1; db.coach = {}; db.prod = P; save(); tab(3) }, PROD); await p.waitForTimeout(2600);
  ok(await vis(p, '#coach') && /STOK/.test(await p.evaluate(() => document.querySelector('#coach .cob small').textContent)), 'buka Stok pertama kali: panduan Stok muncul sendiri');
  await stepAll(p, 10);
  await p.evaluate(() => { tab(0); tab(3) }); await p.waitForTimeout(2600);
  ok(!(await vis(p, '#coach')), 'buka Stok lagi: panduan tidak muncul lagi');
  await p.evaluate(() => { db.coach.off = 1; tab(4) }); await p.waitForTimeout(2600);
  ok(!(await vis(p, '#coach')), 'sudah pernah Lewati: menu lain juga tidak memunculkan panduan');
  await p.evaluate(() => { tab(4); document.getElementById('tourb').click() }); await p.waitForTimeout(1800);
  ok(await vis(p, '#coach') && await p.evaluate(() => !db.coach.off && document.documentElement.getAttribute('data-tab') === '0'), 'Pengaturan → Panduan aplikasi: diputar ulang dari Dasbor');
  await p.click('#coach .cox'); await p.waitForTimeout(500);
  await p.close();

  // terjemahan semua teks panduan
  p = await open(b, { width: 390, height: 844 }, () => { localStorage.setItem('bisnisku-r1', '1'); localStorage.setItem('bisnisku-lang', 'en') });
  const miss = await p.evaluate(() => { const m = []; Object.keys(COP).forEach(k => COP[k].forEach(s => { [s.t, s.x].forEach(t => { if (trT(t) === t) m.push(t) }) })); Object.values(COTAG).forEach(t => { if (trT(t) === t) m.push(t) }); ['Putar ulang panduan tiap menu'].forEach(t => { if (trT(t) === t) m.push(t) }); return m });
  ok(!miss.length, 'semua teks panduan punya terjemahan' + (miss.length ? ': ' + miss.join(' | ') : ''));
  await p.close();

  // HP: animasi tetap ke bawah
  p = await open(b, { width: 390, height: 844 });
  await p.evaluate(P => { try { bkSkip = true } catch (e) { } db.onb = 1; db.coach = { off: 1 }; db.prod = P; save(); tab(5) }, PROD); await p.waitForTimeout(600);
  await p.evaluate(() => { window.__fl = []; const o = new MutationObserver(L => L.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('kfly')) { const r0 = n.getBoundingClientRect(); setTimeout(() => { const r1 = n.getBoundingClientRect(); window.__fl.push({ y0: r0.top, y1: r1.top }) }, 700) } }))); o.observe(document.body, { childList: true }) });
  await p.click('#kas2 .kt[data-k="a"]'); await p.waitForTimeout(1100);
  const f2 = await p.evaluate(() => window.__fl[0]);
  ok(f2 && f2.y1 > f2.y0 + 100, 'HP: animasi produk tetap terbang ke bawah, ke keranjang bawah');
  ok(await p.evaluate(() => document.getElementById('nav').getBoundingClientRect().width > 300), 'HP: menu tetap di bawah');
  await p.close();

  ok(!errors.length, 'tanpa error halaman' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('SEMUA TES PANDUAN LULUS'); await b.close();
})().catch(e => { console.error(e.message); process.exit(1) });
