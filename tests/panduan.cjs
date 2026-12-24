// Pengguna baru: nama toko & foto, lalu panduan praktek Catat (tamu & akun Google), semua tema.
const { chromium } = require('playwright');
const path = require('path');
// disajikan lewat https (bukan file://) supaya localStorage antar-muat-ulang konsisten seperti di HP
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wav': 'audio/wav' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ty, body: fs.readFileSync(f) }) };
const errors = [];
let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }


// ---- Google Drive palsu, terpisah per akun (dibedakan dari token) ----
const store = {}; let seq = 0, offline = false;
const filesOf = req => { const a = (req.headers()['authorization'] || '').replace('Bearer tok-', ''); return store[a] = store[a] || [] };
function multipart(body) { const parts = body.split(/--bkb\d+/); const meta = JSON.parse(parts[1].split('\r\n\r\n')[1]); const content = parts[2].split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, ''); return { meta, content } }
async function drive(route) {
  const req = route.request(), u = new URL(req.url()), m = req.method();
  if (offline) return route.abort('internetdisconnected');
  const files = filesOf(req);
  if (u.pathname === '/upload/drive/v3/files' && m === 'POST') { const { meta, content } = multipart(req.postData()); seq++; const f = { id: 'f' + seq, name: meta.name, appProperties: meta.appProperties, modifiedTime: new Date(Date.now() + seq * 1000).toISOString(), content }; files.push(f); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: f.id, size: String(Buffer.byteLength(content)) }) }) }
  const mm = u.pathname.match(/^\/drive\/v3\/files\/([^/]+)$/);
  if (mm && m === 'DELETE') { const i = files.findIndex(f => f.id === mm[1]); if (i >= 0) files.splice(i, 1); return route.fulfill({ status: 204, body: '' }) }
  if (mm && u.searchParams.get('alt') === 'media') { const f = files.find(x => x.id === mm[1]); return f ? route.fulfill({ status: 200, body: f.content }) : route.fulfill({ status: 404, body: '' }) }
  if (u.pathname === '/drive/v3/files' && m === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ files: files.map(f => ({ id: f.id, name: f.name, modifiedTime: f.modifiedTime, size: String(Buffer.byteLength(f.content)), appProperties: f.appProperties })) }) });
  return route.fulfill({ status: 400, body: '' });
}
const fakeNative = () => {
  const b64e = s => btoa(unescape(encodeURIComponent(s))), b64d = s => decodeURIComponent(escape(atob(s)));
  const P = k => localStorage.getItem('__native_' + k) || '';
  window.BisnisAndroid = { enc: s => 'K' + b64e(s), dec: s => { try { return b64d(s.slice(1)) } catch (e) { return '' } }, installTime: () => Date.now(), setBars: () => { }, bioAvailable: () => false,
    gdLogin: () => setTimeout(() => { const a = window.__pick; if (!a) return window.onAcc(null, 'batal'); localStorage.setItem('__native_akun', a); window.onAcc(a) }, 10),
    gdToken: () => setTimeout(() => window.onGd('tok-' + P('akun')), 10), gdAccount: () => P('akun'), gdSetAccount: a => localStorage.setItem('__native_akun', a || ''), gdLogout: () => localStorage.removeItem('__native_akun') };
};
const day = i => { const d = new Date(Date.now() - i * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8z8Dwn4GBgYGJAQoAHxcCAk+Lm2cAAAAASUVORK5CYII=', 'base64');
(async () => {
  const b = await chromium.launch();
  const buka = async (opt = {}) => {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 } });
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(step + ': ' + e.message));
    await p.route('https://www.googleapis.com/**', drive); await p.route('https://bisnisku.test/**', serve);
    await p.addInitScript(fakeNative);
    await p.goto(APP); await p.waitForSelector('#glog'); await p.waitForTimeout(1500);
    return { ctx, p };
  };
  const tunggu = (p, teks) => p.waitForFunction(t => { const c = document.querySelector('#pndc'); return c && !c.classList.contains('out') && c.textContent.includes(t) }, teks, { timeout: 25000 }).then(() => p.waitForTimeout(800));
  const klik = async (p, sel) => { const r = await p.locator(sel).first().boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2) };
  const omset = p => p.evaluate(() => (db.days[todayK()] || {}).omset || 0);
  const sampaiSimpan = async p => {
    await tunggu(p, 'Coba catat'); await klik(p, '.dqa [data-q="add"]');
    await tunggu(p, 'Isi omset'); ok(await p.locator('#pndl').isDisabled(), 'Lanjut mati sebelum diisi');
    await p.locator('#qe_omset').pressSequentially('150000'); await p.waitForTimeout(300); await klik(p, '#pndl');
    await tunggu(p, 'ketuk Simpan'); await klik(p, '#qes');
  };
  const sampaiAkhir = async p => {
    for (const t of ['laba hari ini', 'Grafik omset', 'Tersimpan di catatan']) { await tunggu(p, t); await klik(p, '#pndl') }
    await tunggu(p, 'tabel juga'); await klik(p, '#nav [data-t="1"], [data-t="1"]');
    await tunggu(p, 'Tabel terisi');
    const g = await p.evaluate(() => { const h = document.getElementById('pndh').getBoundingClientRect(), i = document.querySelector('#tb tr[data-k="' + todayK() + '"] input[data-f="omset"]').getBoundingClientRect(); return { dalam: i.left >= h.left && i.right <= h.right && i.top >= h.top && i.bottom <= h.bottom && i.right <= innerWidth, v: document.querySelector('#tb tr[data-k="' + todayK() + '"] input[data-f="omset"]').value } });
    ok(g.dalam && /150/.test(g.v), 'baris hari ini tersorot, angka omset terlihat utuh');
    await klik(p, '#pndl'); await tambahan(p); await tunggu(p, 'Beres');
  };
  const tambahan = async p => {
    await tunggu(p, 'kalkulator juga'); await klik(p, '#pndl');
    await tunggu(p, 'bisa dicatat'); const sebelum = await omset(p);
    ok(await p.evaluate(() => !document.getElementById('calc').hidden), 'kalkulator terbuka');
    await klik(p, '#calto .calgo'); await p.waitForTimeout(300); ok(await omset(p) === sebelum, 'tombol Tambah di sorotan tidak ikut tercatat');
    await klik(p, '#pndl'); await tunggu(p, 'asisten Bisnisku');
    ok(await p.evaluate(() => document.getElementById('calc').hidden && document.getElementById('botb').offsetHeight > 0), 'kalkulator tertutup, robot kelihatan');
    await klik(p, '#pndl'); await tunggu(p, 'lewat chat'); ok(await p.evaluate(() => !document.getElementById('ais').hidden), 'chat terbuka');
    await klik(p, '#pndl'); await tunggu(p, 'Beres'); ok(await p.evaluate(() => document.getElementById('ais').hidden && document.getElementById('pw').hidden), 'chat tertutup, tanpa popup paket');
  };

  for (const [gaya, mode] of [['foto', 'light'], ['foto', 'dark'], ['modern', 'light'], ['modern', 'dark']]) {
    step = 'tamu ' + gaya + ' ' + mode; console.log(step);
    const { ctx, p } = await buka();
    await p.evaluate(([g, m]) => { window.PRO_TUTUP = false; db.style = g; db.theme = m; applyTheme() }, [gaya, mode]);
    await p.click('#gltm'); await p.waitForSelector('#knl', { timeout: 15000 }); await p.waitForTimeout(900);
    ok(await p.evaluate(() => !document.getElementById('glog') && !document.getElementById('pnd')), 'login -> layar nama toko, sebelum dasbor');
    await p.setInputFiles('#knlf', { name: 'a.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(400);
    await p.fill('#knln', 'Warung Bu Sari'); await p.click('#knlok');
    await tunggu(p, 'Coba catat');
    ok(await p.evaluate(() => db.prof.name === 'Warung Bu Sari' && /^data:image\/jpeg/.test(db.prof.photo)), 'nama dan foto tersimpan');
    await klik(p, '#nav [data-t="4"], [data-t="4"]'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !document.getElementById('p0').hidden), 'ketukan di luar sorotan tidak tembus');
    await sampaiSimpan(p); await sampaiAkhir(p);
    if (mode === 'light') { await klik(p, '#pndh0'); await p.waitForTimeout(600); ok(await p.evaluate(() => !db.days[todayK()]), 'Hapus: angka latihan hilang') }
    else { await klik(p, '#pndp'); await p.waitForTimeout(600); ok(await omset(p) === 150000, 'Pakai: angka tetap ada') }
    ok(await p.evaluate(() => !document.getElementById('pnd') && !window.KNL_TAHAN && !document.documentElement.classList.contains('knlon') && !document.getElementById('p0').hidden), 'panduan tertutup bersih, kembali ke dasbor');
    await p.reload(); await p.waitForTimeout(4500);
    ok(await p.evaluate(() => !document.getElementById('knl') && !document.getElementById('pnd')), 'tidak muncul lagi setelah dibuka ulang');
    await ctx.close();
  }

  step = 'lewati'; console.log(step);
  let { ctx, p } = await buka();
  await p.click('#gltm'); await p.waitForSelector('#knl'); await p.waitForTimeout(900); await p.click('#knlsk');
  await tunggu(p, 'Coba catat'); await p.click('#pnds'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !document.getElementById('pnd') && !(db.prof && db.prof.name) && !db.days[todayK()]), 'Lewati menutup panduan tanpa mengisi apa pun');
  await ctx.close();

  step = 'lewati setelah simpan'; console.log(step);
  ({ ctx, p } = await buka());
  await p.click('#gltm'); await p.waitForSelector('#knl'); await p.waitForTimeout(900);
  ok(await p.evaluate(() => onBackKey() === true), 'tombol kembali di layar nama = lewati');
  await sampaiSimpan(p); await tunggu(p, 'laba hari ini'); await p.click('#pnds'); await tunggu(p, 'Beres');
  ok(true, 'Lewati setelah Simpan tetap ditanya: hapus atau pakai'); await klik(p, '#pndh0'); await ctx.close();

  step = 'tutup aplikasi di layar nama'; console.log(step);
  ({ ctx, p } = await buka());
  await p.click('#gltm'); await p.waitForSelector('#knl'); await p.reload();
  await p.waitForSelector('#knl', { timeout: 8000 }); ok(true, 'layar nama muncul lagi'); await ctx.close();

  step = 'akun Google baru'; console.log(step);
  ({ ctx, p } = await buka());
  await p.evaluate(() => window.__pick = 'baru@contoh.id'); await p.click('#glbtn');
  await p.waitForSelector('#knl', { timeout: 15000 }); await p.waitForTimeout(900); await p.fill('#knln', 'Kopi Senja'); await p.click('#knlok');
  await sampaiSimpan(p); await tunggu(p, 'laba hari ini'); await p.waitForTimeout(3500);
  const adaLatihan = () => (store['baru@contoh.id'] || []).some(f => /150000/.test(f.content));
  ok(!adaLatihan(), 'angka latihan belum dikirim ke Drive sebelum diputuskan');
  for (const t of ['laba hari ini', 'Grafik omset', 'Tersimpan di catatan']) { await tunggu(p, t); await klik(p, '#pndl') }
  await tunggu(p, 'tabel juga'); await klik(p, '[data-t="1"]'); await tunggu(p, 'Tabel terisi'); await klik(p, '#pndl'); await tambahan(p); await klik(p, '#pndp');
  await p.waitForTimeout(6000); ok(adaLatihan(), 'Pakai angka ini: tersimpan ke Drive'); await ctx.close();

  step = 'akun lama di HP baru'; console.log(step);
  ({ ctx, p } = await buka());
  await p.evaluate(() => window.__pick = 'baru@contoh.id'); await p.click('#glbtn'); await p.waitForTimeout(8000);
  ok(await p.evaluate(() => !document.getElementById('knl') && !document.getElementById('pnd') && db.prof.name === 'Kopi Senja'), 'data dipulihkan, tidak ditanya nama lagi');
  await ctx.close();

  step = 'tamu yang sudah punya data'; console.log(step);
  ({ ctx, p } = await buka());
  await p.evaluate(() => { db.days['2026-01-05'] = { omset: 1000 }; save() });
  await p.click('#gltm'); await p.waitForTimeout(5000);
  ok(await p.evaluate(() => !document.getElementById('knl') && !document.getElementById('pnd')), 'pengguna lama tidak diganggu');
  await ctx.close();

  if (errors.length) throw new Error('error halaman: ' + errors.join(' | '));
  await b.close(); console.log('LULUS panduan');
})().catch(e => { console.error(step + ' -> ' + e.message); process.exit(1) });
