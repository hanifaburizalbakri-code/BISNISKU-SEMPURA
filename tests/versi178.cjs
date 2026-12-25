// Tes versi 178: layar buka berlogo, aplikasi tidak digambar dua kali saat dibuka di Android, ganti akun langsung ditutup layar
// "Menyiapkan akun", robot asisten tidak tampil di layar kosong, pindah tab tanpa animasi bertumpuk, ketuk tab yang sama tidak menggambar ulang.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); route.fulfill({ status: 200, contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.png') ? 'image/png' : f.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream', body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) }
const WV_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36';
const fakeNative = () => {
  // jembatan Android tiruan: baru "terpasang" mulai muatan kedua, seperti addJavascriptInterface sesudah halaman pertama dimuat
  const n = +(sessionStorage.getItem('__loads') || 0) + 1; sessionStorage.setItem('__loads', String(n));
  if (n < 2) return;
  const b64e = s => btoa(unescape(encodeURIComponent(s))), b64d = s => decodeURIComponent(escape(atob(s)));
  window.BisnisAndroid = { enc: s => 'K' + b64e(s), dec: s => { try { return b64d(s.slice(1)) } catch (e) { return '' } }, installTime: () => Date.now(), setBars: () => { }, bioAvailable: () => false,
    splashSet: v => { window.__splSet = v }, splashDone: () => { window.__splDone = (window.__splDone || 0) + 1 } };
};
async function open(b, opt) {
  opt = opt || {};
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: opt.scheme || 'light', userAgent: opt.ua || undefined });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(() => { if (!sessionStorage.getItem('t')) { localStorage.clear(); sessionStorage.setItem('t', '1'); localStorage.setItem('bisnisku-r1', '1') } });
  if (opt.native) await p.addInitScript(fakeNative);
  // catat keadaan layar buka sedini mungkin
  await p.addInitScript(() => { window.__seen = []; const t = setInterval(() => { const sp = document.getElementById('spl'), r = document.documentElement; if (!sp) return; const cs = getComputedStyle(sp); window.__seen.push({ t: Math.round(performance.now()), on: r.classList.contains('spon'), op: +cs.opacity, vis: cs.visibility, bot: (() => { const x = document.getElementById('botb'); if (!x) return 0; const c = getComputedStyle(x); return c.display !== 'none' && +c.opacity > .05 && r.classList.contains('pre') ? 1 : 0 })() }); if (window.__seen.length > 160) clearInterval(t) }, 25) });
  await p.goto(APP);
  return p;
}
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    /* 1. dibuka: logo BISNISKU tampil sampai animasinya selesai (±1,3 dtk), lalu hilang sendiri begitu siap */
    let p = await open(b, { scheme });
    await p.waitForTimeout(3400);
    let s = await p.evaluate(() => ({ seen: window.__seen, spx: document.documentElement.classList.contains('spx'), op: (() => { const sp = document.getElementById('spl'); return sp ? +getComputedStyle(sp).opacity : 0 })(), src: (() => { const i = document.getElementById('spi'); return i && i.querySelector('svg path') && !i.querySelector('.spdot') ? 'svg+dot' : '' })(), bg: (() => { const sp = document.getElementById('spl'); return sp ? getComputedStyle(sp).backgroundColor : '' })() }));
    ok(s.seen.length && s.seen[0].on && s.seen[0].op > .9, scheme + ': layar buka dengan logo tampil sejak gambar pertama');
    ok(s.src === 'svg+dot', scheme + ': logo = ikon B biru (logo A, tanpa titik) (' + s.src + ')');
    ok(s.spx && s.op < .05, scheme + ': layar buka hilang sendiri setelah aplikasi siap');
    ok(!s.seen.some(x => x.bot), scheme + ': robot asisten tidak tampil di layar kosong sebelum dasbor');
    const shown = s.seen.filter(x => x.op > .9).map(x => x.t);
    ok(shown.length && Math.max(...shown) >= 1200 && Math.max(...shown) < 2600, scheme + ': layar buka tampil sampai animasi logo selesai (±1,3 dtk) lalu hilang (' + Math.max(...shown) + 'ms)');
    ok(await p.evaluate(() => { const d = document.querySelectorAll('#spl .sbd i'); return d.length === 1 && /BISNISKU/.test(($('spl').querySelector('.spn') || {}).textContent || '') }), scheme + ': layar buka berisi logo, nama aplikasi, dan garis jalan');
    const spl = await p.evaluate(() => JSON.parse(localStorage.getItem('bisnisku-spl') || 'null'));
    ok(spl && /^#[0-9a-f]{6}$/i.test(spl.bg) && spl.ic === 'pro' && spl.d === (scheme === 'dark'), scheme + ': warna latar & ikon layar buka berikutnya disimpan (' + JSON.stringify(spl) + ')');
    ok(await p.evaluate(() => { const x = $('botb'); return getComputedStyle(x).display !== 'none' && +getComputedStyle(x).opacity > .9 }), scheme + ': robot asisten tampil di dasbor');

    /* 2. muat ulang: layar buka selalu tampil dulu (tidak pernah layar putih kosong) */
    await p.reload(); await p.waitForTimeout(400);
    s = await p.evaluate(() => window.__seen);
    ok(s.length && s[0].on && s[0].op > .9, scheme + ': muat ulang juga menampilkan layar logo, bukan layar kosong');
    await p.waitForTimeout(2900);

    /* 3. pindah tab: satu animasi halaman singkat, kartu tidak dianimasikan satu per satu */
    await p.evaluate(() => document.querySelector('#nav [data-t="4"]').click()); await p.waitForTimeout(80);
    let a = await p.evaluate(() => ({ sec: getComputedStyle($('p4')).animationName, rz: document.querySelectorAll('#p4 .rz').length }));
    ok(a.rz === 0, scheme + ': pindah tab tidak memakai kelas animasi lama per kartu (' + a.sec + ', ' + a.rz + ')');
    a = await p.evaluate(() => { const an = document.getAnimations().filter(x => x.effect && x.effect.target && $('p4').contains(x.effect.target)); return { n: an.length, d: an.map(x => x.effect.getTiming().delay), rm: matchMedia('(prefers-reduced-motion: reduce)').matches } });
    ok(a.rm || (a.n >= 2 && a.d.every((v, i, arr) => i === 0 || v > arr[i - 1])) || a.n === 1, scheme + ': kartu di tab baru masuk berurutan (stagger ' + JSON.stringify(a) + ')');
    await p.evaluate(() => document.querySelector('#nav [data-t="0"]').click()); await p.waitForTimeout(500);
    await p.evaluate(() => { const c = document.querySelector('#dash>*'); if (c) c.setAttribute('data-uji', '1'); window.__rd = 0; const o = renDash; renDash = function () { window.__rd++; return o.apply(this, arguments) } });
    await p.evaluate(() => document.querySelector('#nav [data-t="0"]').click()); await p.waitForTimeout(300);
    a = await p.evaluate(() => ({ rd: window.__rd, keep: !!document.querySelector('#dash [data-uji="1"]') }));
    ok(a.rd === 0 && a.keep, scheme + ': ketuk Dasbor saat sudah di Dasbor tidak menggambar ulang (tidak berkedip)');

    /* 4. ganti usaha / muat ulang dari aplikasi: layar logo langsung menutup, lalu tampil lagi sesudah dimuat ulang */
    await p.evaluate(() => { rlSoft('Membuka usaha…', 1500) });
    await p.waitForFunction(() => +getComputedStyle($('spl')).opacity > .3, null, { timeout: 1400 }).catch(() => { });
    a = await p.evaluate(() => ({ on: document.documentElement.classList.contains('spon'), op: +getComputedStyle($('spl')).opacity, m: $('spm').textContent }));
    ok(a.on && a.op > .3 && a.m === 'Membuka usaha…', scheme + ': sebelum dimuat ulang, layar logo langsung menutup tampilan lama');
    await p.waitForTimeout(1900);
    s = await p.evaluate(() => ({ seen: window.__seen, m: ($('spm') || {}).textContent }));
    ok(s.seen.length && s.seen[0].on && s.seen[0].op > .9 && s.m === 'Membuka usaha…', scheme + ': sesudah dimuat ulang, layar logo masih menutup sampai aplikasi siap');
    await p.waitForTimeout(2900);
    ok(await p.evaluate(() => { const sp = $('spl'); return !sp || +getComputedStyle(sp).opacity < .05 }), scheme + ': lalu hilang sendiri');
    await p.context().close();
  }

  /* 5. Android: halaman pertama (jembatan belum ada) tidak menggambar aplikasi, langsung muat ulang sekali */
  let p = await open(b, { ua: WV_UA, native: true });
  await p.waitForTimeout(3800);
  let r = await p.evaluate(() => ({ loads: +sessionStorage.getItem('__loads'), br: !!window.BisnisAndroid, db: typeof db === 'object' && !!db, wv0: JSON.parse(sessionStorage.getItem('bisnisku-wv0') || 'null'), done: window.__splDone || 0, set: window.__splSet || '' }));
  ok(r.loads === 2 && r.br && r.db, 'Android: dimuat tepat dua kali, aplikasi hanya jalan di muatan kedua (jembatan ada)');
  ok(r.wv0 && r.wv0.n === 1, 'Android: halaman pertama berhenti & memuat ulang sekali');
  ok(r.done >= 1, 'Android: logo di latar jendela dilepas setelah layar buka selesai');
  ok(/^#[0-9a-f]{6}\|(auto|dark|light)\|[01]$/i.test(r.set), 'Android: warna layar buka dikirim ke Android (' + r.set + ')');
  await p.context().close();

  /* 6. ganti akun: begitu akun baru dipilih, layar "Menyiapkan akun" langsung menutup penuh (tidak terlihat dasbor akun lama) */
  p = await open(b, {});
  await p.waitForTimeout(3200);
  await p.evaluate(() => cvNow('Menyiapkan akun', 'b@contoh.id'));
  await p.waitForTimeout(50);
  r = await p.evaluate(() => ({ cv: document.documentElement.classList.contains('cv'), spon: document.documentElement.classList.contains('spon'), op: +getComputedStyle($('spl')).opacity, m: $('spm').textContent, card: getComputedStyle($('dlp')).display, flag: !!localStorage.getItem('bisnisku-cover'), bot: +getComputedStyle($('botb')).opacity }));
  ok(r.cv && r.spon && r.op > .9 && !/@/.test(r.m) && r.card === 'none' && r.flag, 'ganti akun: langsung ditutup layar logo yang sama, tanpa email di bawah logo (' + JSON.stringify(r) + ')');
  ok(r.bot < .05, 'ganti akun: robot asisten ikut tertutup');
  await p.evaluate(() => cvOff());
  r = await p.evaluate(() => ({ cv: document.documentElement.classList.contains('cv'), spon: document.documentElement.classList.contains('spon'), flag: !!localStorage.getItem('bisnisku-cover') }));
  ok(!r.cv && !r.spon && !r.flag, 'ganti akun gagal/batal: layar logo dilepas lagi');
  await p.context().close();

  await b.close();
  if (errors.length) throw new Error('error halaman: ' + errors.join('; '));
  console.log('SEMUA OK');
})().catch(e => { console.error(e.message); process.exit(1) });
