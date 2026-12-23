// Tes tema: Clean (bawaan), Simple, Profesional, Foto profil; mode gelap hitam; kunci tema per paket; atur widget dasbor; animasi masuk.
const { chromium } = require('playwright');
const path = require('path');
// disajikan lewat https (bukan file://) supaya localStorage antar-muat-ulang konsisten seperti di HP
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (u.pathname === '/index.html') return require('./_tema_buka.cjs')(route, ROOT); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wav': 'audio/wav' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ty, body: fs.readFileSync(f) }) };
// status langganan bertanda tangan (seperti dari server Bisnisku), kunci tes
const crypto = require('crypto');
const KP = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), KJ = KP.publicKey.export({ format: 'jwk' });
const TPUB = '04' + Buffer.from(KJ.x, 'base64url').toString('hex') + Buffer.from(KJ.y, 'base64url').toString('hex');
const signedEnt = (pk, acct) => { const ent = JSON.stringify({ v: 1, a: acct, p: pk, e: Date.now() + 20 * 864e5, t: Date.now(), s: 'ACTIVE', r: true }); return JSON.stringify({ p: pk, t: Date.now(), e: Date.now() + 20 * 864e5, tok: 'x', auto: true, ent, sig: crypto.sign('sha256', Buffer.from(ent), { key: KP.privateKey, dsaEncoding: 'ieee-p1363' }).toString('hex') }) };
const errors = [];
let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
const day = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
async function open(b, init, scheme) {
  const p = await b.newPage({ viewport: { width: 360, height: 780 }, colorScheme: scheme || 'light' });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept()); await require('./_dlg.cjs').autoYes(p);
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(init);
  await p.goto(APP); await p.waitForTimeout(2800);
  return p;
}
(async () => {
  const b = await chromium.launch();

  step = 'baru';
  let p = await open(b, () => { if (!sessionStorage.getItem('t')) { localStorage.clear(); sessionStorage.setItem('t', '1') } });
  ok(await p.evaluate(() => document.documentElement.getAttribute('data-style') === 'modern' && db.style === 'modern'), 'pengguna baru: tema Profesional jadi bawaan');
  ok(await p.evaluate(() => db.theme === 'auto'), 'pengguna baru: mode gelap ikut pengaturan HP');
  await p.waitForTimeout(1500);
  ok(await p.evaluate(() => !document.documentElement.classList.contains('pre') && getComputedStyle(document.querySelector('#dash .dhero')).opacity === '1'), 'dasbor tampil setelah animasi masuk (tidak tersembunyi terus)');
  await p.evaluate(() => { db.style = 'tinta'; save(); applyTheme(); renDash() }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => db.style === 'modern' && document.documentElement.getAttribute('data-style') === 'modern'), 'tema Clean sudah dihapus: pengguna lama dipindah ke Profesional');
  await p.evaluate(() => { db.style = 'simple'; save(); applyTheme() });
  ok(await p.evaluate(() => db.style === 'modern'), 'tema Simple sudah dihapus: pengguna lama dipindah ke Profesional');
  ok(await p.evaluate(() => [...document.querySelectorAll('#tsel button')].map(x => x.dataset.v).join() === 'modern,foto'), '2 tema: Profesional dan Hitam Putih');
  ok(await p.evaluate(() => !/data-style="(tinta|simple)"/.test([...document.querySelectorAll('style')].map(s => s.textContent).join(''))), 'gaya tema lama tidak ikut dimuat (aplikasi lebih ringan)');
  ok(await p.evaluate(async () => { await Promise.all([document.fonts.load('600 16px Inter'), document.fonts.load('italic 500 16px Lora')]); return document.fonts.check('600 16px Inter') && document.fonts.check('italic 500 16px Lora') }), 'huruf Inter & Lora tersedia (lokal, tanpa internet)');
  await p.close();

  step = 'data';
  p = await open(b, d => { if (!sessionStorage.getItem('t')) { localStorage.clear(); const k = d, o = { days: {}, sa: {}, man: {}, prof: { name: 'Dapur Molen' }, style: 'warna', theme: 'light', sv: 2 }; for (let i = 0; i < 10; i++) { const x = new Date(Date.now() - i * 864e5), kk = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); o.days[kk] = { omset: 100000 + i * 1000, modal: 40000 } } localStorage.setItem('laporan-lapak-v2', JSON.stringify(o)); sessionStorage.setItem('t', '1') } });
  ok(await p.evaluate(() => db.style === 'modern' && localStorage.getItem('bisnisku-r1') === '1'), 'pengguna lama tema bawaan "Penuh warna": dipindah sekali ke Profesional');
  await p.evaluate(() => { db.style = 'modern'; save(); applyTheme(); prof(); renDash() }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('nm').textContent === 'Dapur Molen'), 'nama usaha tampil di kepala');
  ok(await p.evaluate(() => { const r = document.getElementById('drec'); return getComputedStyle(r).display === 'block' && r.querySelectorAll('.drx').length === 4 }), 'catatan terakhir tampil (4 baris)');
  ok(await p.evaluate(() => /\+Rp100\.000/.test(document.getElementById('drec').textContent)), 'catatan terakhir berisi omset hari ini');
  ok(await p.evaluate(() => !!document.querySelector('#dbub') && !!document.querySelector('.dqa [data-q="bk"]') && !!document.querySelector('.dqa [data-q="cal"]') && !!document.querySelector('.dqa [data-q="nota"]') && !!document.querySelector('#drec')), 'kartu lama tetap ada + tombol Kalkulator & Nota');

  step = 'pilih lama';
  await p.evaluate(() => { db.style = 'warna'; save(); applyTheme() });
  ok(await p.evaluate(() => /^Dapur Molen$/.test(document.getElementById('nm').textContent)), 'pilih tema lama: tampilan kepala kembali seperti dulu');
  await p.reload(); await p.waitForTimeout(2800);
  ok(await p.evaluate(() => db.style === 'warna' && document.documentElement.getAttribute('data-style') === 'warna'), 'tema lama yang dipilih sendiri tidak diganti lagi');
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('drec')).display === 'block'), 'catatan terakhir sekarang ada di semua tema');
  await p.close();

  step = 'gelap';
  p = await open(b, () => { if (!sessionStorage.getItem('t')) { localStorage.clear(); sessionStorage.setItem('t', '1') } }, 'dark');
  ok(await p.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark' && getComputedStyle(document.body).backgroundColor === 'rgb(15, 20, 28)'), 'HP mode gelap: Profesional latar slate #0F141C (beda dari Hitam Putih)');
  await p.reload(); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark'), 'saat dibuka ulang langsung gelap (tanpa kedip terang)');
  await p.close();

  step = 'gelap lain';
  p = await open(b, () => { if (!sessionStorage.getItem('t')) { localStorage.clear(); localStorage.setItem('laporan-lapak-v2', JSON.stringify({ days: {}, sa: {}, man: {}, style: 'modern', theme: 'dark', sv: 2 })); localStorage.setItem('bisnisku-r1', '1'); sessionStorage.setItem('t', '1') } });
  ok(await p.evaluate(() => { const c = getComputedStyle(document.documentElement); return getComputedStyle(document.body).backgroundColor === 'rgb(15, 20, 28)' && c.getPropertyValue('--surf').trim().toUpperCase() === '#171D28' && c.getPropertyValue('--p1').trim().toUpperCase() === '#4D7CFF' && c.getPropertyValue('--acc').trim().toUpperCase() === '#F29A49' }), 'Profesional gelap: slate #0F141C, kartu #171D28, biru #4D7CFF, oranye tetap aktif');
  await p.evaluate(() => { db.style = 'foto'; applyTheme() });
  ok(await p.evaluate(() => getComputedStyle(document.body).backgroundColor === 'rgb(0, 0, 0)' && getComputedStyle(document.documentElement).getPropertyValue('--p1').trim().toUpperCase() === '#FFFFFF'), 'Hitam Putih gelap: latar hitam pekat, aksen putih');
  await p.evaluate(() => { db.style = 'foto'; db.theme = 'light'; save(); applyTheme() });

  step = 'kunci paket';
  const TACC = await p.evaluate(pub => { ENT_PUB = pub; lsWrite('bisnisku-gacc', 'tes@gmail.com'); return acctId() }, TPUB);
  await p.evaluate(v => { PAY_ENFORCE = true; TEST_UNTIL = ''; lsWrite('bisnisku-ent', v); planSync() }, signedEnt('pro', TACC));
  // tanda tangan dicek secara async (WebCrypto): tunggu sampai selesai, maks 5 detik
  await p.waitForFunction(() => plan() === 'pro', null, { timeout: 5000 }).catch(() => { });
  ok(await p.evaluate(() => plan() === 'pro' && effStyle() === 'modern' && document.documentElement.getAttribute('data-style') === 'modern'), 'paket Pro: hanya tema Profesional');
  ok(await p.evaluate(() => db.style === 'foto'), 'pilihan tema tetap disimpan (balik lagi kalau naik ke Max)');
  ok(await p.evaluate(() => [...document.querySelectorAll('#tsel button.lk')].map(x => x.dataset.v).join() === 'foto'), 'tema Hitam Putih ditandai "Max"');
  await p.evaluate(v => { lsWrite('bisnisku-ent', v); planSync() }, signedEnt('max', TACC));
  await p.waitForFunction(() => plan() === 'max' && document.documentElement.getAttribute('data-style') === 'warna', null, { timeout: 5000 }).catch(() => { });
  ok(await p.evaluate(() => effStyle() === 'foto' && document.documentElement.getAttribute('data-style') === 'warna'), 'paket Max: tema pilihan kembali');
  await p.evaluate(() => { localStorage.removeItem('bisnisku-ent'); planSync() });
  ok(await p.evaluate(() => (plan() === 'trial') === (effStyle() === 'foto')), 'masa coba 7 hari: semua tema bisa');
  await p.close();

  step = 'widget';
  p = await open(b, () => { if (!sessionStorage.getItem('t')) { localStorage.clear(); sessionStorage.setItem('t', '1') } });
  await p.evaluate(() => dlayOpen()); await p.click('[data-dn="dqa"]'); await p.click('[data-vz="dbub"]'); await p.click('#dlayok'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const ids = [...document.querySelectorAll('#dash > .dsec, #dash > .dqa, #dash > .dhero')].map(e => e.id || 'dqa'); return ids.indexOf('dtgt') < ids.indexOf('dqa') && !document.getElementById('dbub') }), 'widget bisa dipindah dan disembunyikan');
  await p.reload(); await p.waitForTimeout(2800);
  ok(await p.evaluate(() => !document.getElementById('dbub') && db.dlay.h.indexOf('dbub') >= 0), 'susunan widget tersimpan setelah dibuka ulang');
  await p.evaluate(() => { dlayOpen(); document.getElementById('dlayr').click(); dlayClose() });
  ok(await p.evaluate(() => !!document.getElementById('dbub') && !db.dlay), 'kembalikan susunan awal');
  ok(await p.evaluate(() => { introDash(); return document.documentElement.classList.contains('intro') }), 'animasi masuk dasbor berjalan');
  await p.close();

  step = 'bahasa';
  p = await open(b, () => { if (!sessionStorage.getItem('t')) { localStorage.clear(); localStorage.setItem('bisnisku-lang', 'en'); sessionStorage.setItem('t', '1') } });
  ok(await p.evaluate(() => /Recent records/.test(document.getElementById('drec').textContent) && /Record/.test(document.querySelector('.dqa').textContent)), 'teks baru ikut diterjemahkan (Inggris)');
  await p.close();

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES TEMA LULUS');
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
