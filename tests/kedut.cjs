// Tes kedutan tombol pilihan: mengetuk satu kelompok tombol hanya menganimasikan kelompok itu, bukan tombol terpilih di kartu lain.
require('./_tema_kunci.cjs');
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); route.fulfill({ status: 200, contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'application/octet-stream', body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const p = await b.newPage({ viewport: { width: 360, height: 780 }, colorScheme: scheme });
    p.on('pageerror', e => errors.push(e.message));
    p.on('dialog', d => d.accept());
    await p.route('https://bisnisku.test/**', serve);
    await p.addInitScript(() => { if (!sessionStorage.getItem('t')) { localStorage.clear(); sessionStorage.setItem('t', '1') } });
    await p.goto(APP); await p.waitForTimeout(2800);
    // animasi yang sedang berjalan pada tombol terpilih, per kelompok
    const anim = () => p.evaluate(() => { const o = {}; ['.dper', '.dpm', '.drg'].forEach(g => { const el = document.querySelector(g + ' button[aria-pressed="true"]'); o[g] = el ? getComputedStyle(el).animationName : 'tidak-ada' }); return o });
    ok(await p.evaluate(() => !!document.querySelector('.dper button') && !!document.querySelector('.dpm button')), scheme + ': tombol periode dan tombol "Dari omset" ada di dasbor');
    const before = await anim();
    ok(before['.dper'] === 'none' && before['.dpm'] === 'none', scheme + ': sebelum diketuk tidak ada tombol yang beranimasi');
    // ketuk tombol periode di kartu atas
    await p.evaluate(() => { const t = [...document.querySelectorAll('.dper button')].find(x => x.getAttribute('aria-pressed') !== 'true'); t.click() });
    await p.waitForTimeout(60);
    let a = await anim();
    ok(a['.dper'] === 'segon', scheme + ': kelompok periode yang diketuk beranimasi');
    ok(a['.dpm'] === 'none', scheme + ': "Dari omset / Pengeluaran" TIDAK ikut berkedut saat periode diketuk');
    await p.waitForTimeout(900);
    ok((await anim())['.dper'] === 'none', scheme + ': animasi berhenti sendiri');
    // ketuk tombol di kartu "Ke mana uang pergi"
    await p.evaluate(() => { const t = [...document.querySelectorAll('.dpm button')].find(x => x.getAttribute('aria-pressed') !== 'true'); t.click() });
    await p.waitForTimeout(60);
    a = await anim();
    ok(a['.dpm'] === 'segon', scheme + ': kelompok "Dari omset" yang diketuk beranimasi');
    ok(a['.dper'] === 'none', scheme + ': periode di kartu atas TIDAK ikut berkedut saat "Dari omset" diketuk');
    await p.waitForTimeout(900);
    // fungsi tetap jalan: periode berganti dan kartu ikut
    const per = await p.evaluate(() => DPER); await p.evaluate(() => { [...document.querySelectorAll('.dper button')].find(x => x.dataset.p !== DPER).click() }); await p.waitForTimeout(500);
    ok(await p.evaluate(p0 => DPER !== p0, per), scheme + ': mengetuk periode tetap mengganti periode dasbor');
    await p.close();
  }
  await b.close();
  if (errors.length) { console.log(errors); process.exit(1) }
  console.log('SEMUA TES KEDUT LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
