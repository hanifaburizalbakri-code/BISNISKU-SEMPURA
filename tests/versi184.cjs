// Tes versi 184: urutan ganti akun (logo dulu, dasbor sekali, tanpa kedip), tombol bawah aktif sekali ketuk,
// angka uang terbaca benar di bahasa Inggris/Melayu, mata uang ikut bahasa, centang ikut warna tema, cadangan teks tanpa PIN pemilik.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); route.fulfill({ status: 200, contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.png') ? 'image/png' : f.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream', body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) }
async function open(b, opt) {
  opt = opt || {};
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: opt.scheme || 'light', hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', serve);
  await p.route('https://**', r => r.request().url().startsWith('https://bisnisku.test/') ? r.fallback() : r.abort());
  await p.addInitScript(() => { if (!sessionStorage.getItem('t')) { localStorage.clear(); sessionStorage.setItem('t', '1'); localStorage.setItem('bisnisku-r1', '1') } });
  await p.addInitScript(() => { window.__intro = 0; window.__seen = []; const t = setInterval(() => { const r = document.documentElement, sp = document.getElementById('spl'); if (!sp) return; window.__seen.push({ t: Math.round(performance.now()), sp: r.classList.contains('spon') && !r.classList.contains('spx'), op: +getComputedStyle(sp).opacity, pre: r.classList.contains('pre') }); if (window.__seen.length > 200) clearInterval(t) }, 25) });
  await p.goto(APP);
  return p;
}
(async () => {
  const b = await chromium.launch();

  /* 1. sesudah ganti akun (tanda "bisnisku-cover"): layar logo dulu, baru dasbor, tanpa kedip */
  let p = await open(b, {});
  await p.waitForTimeout(3300);
  await p.evaluate(() => { localStorage.setItem('bisnisku-cover', String(Date.now())) });
  await p.reload();
  await p.waitForTimeout(150);
  let r = await p.evaluate(() => ({ seen: window.__seen, cls: document.documentElement.className }));
  ok(r.seen.length && r.seen[0].sp && r.seen[0].op > .9 && /spcv/.test(r.cls), 'ganti akun: begitu dimuat, layar logo menutup dari gambar pertama');
  await p.waitForFunction(() => document.documentElement.classList.contains('spgo'), null, { timeout: 4000 }).catch(() => { });
  r.cls = await p.evaluate(() => document.documentElement.className);
  { const q = await p.evaluate(() => { const d = document.querySelector('#spl .spdot'), t = document.querySelector('#spl .spt'), i = $('spi'), ci = getComputedStyle(i); return { an: ci.animationName, ps: ci.animationPlayState, dot: d ? getComputedStyle(d).animationName : null, below: t ? t.getBoundingClientRect().top - i.getBoundingClientRect().bottom : null, cls: document.documentElement.className, rm: matchMedia('(prefers-reduced-motion: reduce)').matches } });
    ok(/spgo/.test(q.cls) && /spon/.test(q.cls) && q.an === 'spPop' && q.ps === 'running' && q.dot && q.dot !== 'none' && q.below >= -10, 'ganti akun: sesudah dimuat ulang animasi logo diputar lengkap (titik, tulisan, kilau) (' + JSON.stringify(q) + ')') }
  await p.waitForTimeout(3300);
  r = await p.evaluate(() => ({ seen: window.__seen, flag: localStorage.getItem('bisnisku-cover'), cls: document.documentElement.className, op: +getComputedStyle($('spl')).opacity }));
  const firstOff = r.seen.findIndex(x => !x.sp);
  ok(firstOff > 0 && r.seen[firstOff].t >= 1200, 'ganti akun: logo tampil sampai animasi selesai (' + (firstOff > 0 ? r.seen[firstOff].t : '-') + 'ms)');
  ok(!r.seen.slice(firstOff).some(x => x.sp), 'ganti akun: layar logo tidak muncul lagi sesudah hilang (tidak berkedip)');
  ok(!r.flag && !/spcv|\bcv\b/.test(r.cls) && r.op < .05, 'ganti akun: tanda dihapus & layar logo dilepas');

  /* 2. tombol bawah: satu ketukan langsung pindah tab */
  for (const t of ['1', '4', '0']) {
    const box = await p.locator('#nav [data-t="' + t + '"]').boundingBox();
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await p.waitForTimeout(250);
    r = await p.evaluate(t => document.documentElement.getAttribute('data-tab') === t && !$('p' + t).hidden, t);
    ok(r, 'tombol bawah ' + t + ': satu ketukan langsung aktif');
  }
  /* posisi tombol bawah tetap saat pindah ke Kasir */
  const y0 = (await p.locator('#nav').boundingBox()).y;
  await p.evaluate(() => { const k = document.querySelector('#nav [data-t="1"]'); k && k.click() }); await p.waitForTimeout(400);
  const y1 = (await p.locator('#nav').boundingBox()).y;
  ok(Math.abs(y0 - y1) < 2, 'tombol bawah tidak bergeser saat pindah tab (' + y0 + ' → ' + y1 + ')');

  /* 3. angka uang di bahasa Inggris / Melayu */
  r = await p.evaluate(() => { const old = LANG; const out = {}; LANG = 'en'; out.en = [n('1,500'), n('25,000.50'), n('1.500')]; LANG = 'ms'; out.ms = [n('1,500'), n('2,000.75')]; LANG = 'id'; out.id = [n('1.500'), n('25.000,50')]; LANG = old; return out });
  ok(r.en[0] === 1500 && r.en[1] === 25000, 'bahasa Inggris: pemisah ribuan koma terbaca benar');
  ok(r.ms[0] === 1500 && r.ms[1] === 2000, 'bahasa Melayu: pemisah ribuan koma terbaca benar (' + JSON.stringify(r.ms) + ')');
  ok(r.id[0] === 1500 && r.id[1] === 25000, 'bahasa Indonesia tetap seperti biasa (' + JSON.stringify(r.id) + ')');

  /* 4. mata uang ikut bahasa */
  r = await p.evaluate(() => { const out = {}; curByLang('ms'); out.ms = [CUR.b, CUR.v]; curByLang('en'); out.en = [CUR.b, CUR.v]; curByLang('id'); out.id = [CUR.b, CUR.v]; return out });
  ok(r.ms[1] === 'MYR' && r.en[1] === 'USD' && r.id[1] === 'IDR', 'ganti bahasa: mata uang ikut berganti (' + JSON.stringify(r) + ')');

  /* 5. centang berhasil ikut warna tema */
  r = await p.evaluate(() => { const svg = document.querySelector('.dlck circle'); if (!svg) return { none: true }; const c = getComputedStyle(svg).fill; return { c } });
  ok(r.none || !/rgb\(0, 0, 0\)|#000/.test(r.c), 'centang berhasil memakai warna tema, bukan hitam (' + JSON.stringify(r) + ')');

  /* 6. cadangan teks tidak membawa PIN pemilik */
  r = await p.evaluate(() => { db.own = { h: 'x', s: 'y' }; const t = bkText(); delete db.own; return t.indexOf('"own"') < 0 });
  ok(r, 'cadangan teks tidak membawa hash PIN pemilik');

  /* 6b. logo bulat, animasi masuk sekali, tidak berdenyut; layar tidak bisa ditarik-melar; dasbor tidak digambar ulang kalau isinya sama */
  r = await p.evaluate(() => { const i = $('spi'), c = getComputedStyle(i); return { an: c.animationName, it: c.animationIterationCount, os: getComputedStyle(document.documentElement).overscrollBehaviorY } });
  ok(r.it !== 'infinite' && /spPop|none/.test(r.an), 'logo pembuka: animasi masuk sekali, tidak berdenyut (' + JSON.stringify(r) + ')');
  ok(r.os === 'none', 'layar tidak bisa ditarik-melar (tombol bawah tidak ikut turun)');
  r = await p.evaluate(() => { const c = document.querySelector('#dash>*'); if (c) c.setAttribute('data-uji2', '1'); renDash(); return !!document.querySelector('#dash [data-uji2="1"]') });
  ok(r, 'dasbor tidak digambar ulang (dan tidak beranimasi ulang) kalau isinya sama');

  /* 7. teks paket cocok dengan fitur asli, dan ikut bahasa */
  r = await p.evaluate(() => ({ max: PLANS.max.f.join('|'), pro: PLANS.pro.f.join('|') }));
  ok(/Telegram/.test(r.max) && !/WhatsApp otomatis/.test(r.max) && /prediksi/.test(r.max) && /Rentang grafik/.test(r.max), 'teks paket Max: Telegram, analisis lengkap, rentang grafik (' + r.max + ')');
  for (const [lang, want] of [['en', ['Automatic Telegram reports (3 recipients)', 'Custom chart range', 'All Pro features']], ['ms', ['Laporan Telegram automatik (3 penerima)', 'Semua ciri Pro']]]) {
    await p.evaluate(l => localStorage.setItem('bisnisku-lang', l), lang);
    await p.reload(); await p.waitForTimeout(3300);
    await p.evaluate(() => { PW_SEL = 'max'; pwOpen('', 'max') }); await p.waitForTimeout(600);
    const txt = await p.evaluate(() => document.body.innerText);
    ok(want.every(w => txt.includes(w)) && !/WhatsApp otomatis|Laporan Telegram otomatis|Semua fitur Pro/.test(txt), lang + ': daftar paket Max tampil dalam bahasa ' + lang + ' (' + want.filter(w => !txt.includes(w)).join(', ') + ')');
  }
  await p.context().close();

  await b.close();
  if (errors.length) throw new Error('error halaman: ' + errors.join('; '));
  console.log('semua lulus');
})().catch(e => { console.error(e.message || e); process.exit(1) });
