// Tes pengiriman Telegram dari aplikasi: pembaruan tetap dikirim walau HP (native) sudah mengirim hari ini,
// tidak menggambar ulang kalau tidak ada data baru, dan teks cadangan server diganti gambar struk saat aplikasi dibuka.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ct = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ct, body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
async function open(b, native) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1') });
  await p.goto(APP); await p.waitForTimeout(2000);
  await p.evaluate(nat => {
    try { bkSkip = true } catch (e) { } db.onb = 1; db.coach = { off: 1 };
    db.tgr = { on: true, t: '00:00', fmt: 'img', chats: [{ c: '1', n: 'Hanif', at: Date.now() }] }; save();
    tgJit = function () { return 0 };
    window.__calls = []; window.__state = { ok: true, chats: [], last: '', fmt: 'txt' };
    window.fetch = function (u, o) { const p = String(u).split('/').pop(); window.__calls.push(p); const j = p === 'state' ? window.__state : p === 'send' ? { ok: true, sent: 1 } : { ok: true }; return Promise.resolve({ json: () => Promise.resolve(j) }) };
    if (nat) window.BisnisAndroid = { tgDone: () => todayK(), tgBusy: () => false, tgSet() { }, tgMsg2() { }, tgMsg() { }, tgEmpty() { }, itgToken: () => '', alarmExactOk: () => true };
  }, !!native);
  return p;
}
const sends = p => p.evaluate(() => window.__calls.filter(c => c === 'send').length);
(async () => {
  const b = await chromium.launch();
  // 1. laporan hari ini sudah terkirim (HP/alarm asli sudah kirim): aplikasi tidak mengirim apa pun, sekalipun data berubah
  let p = await open(b, true);
  await p.evaluate(() => { TGS.lt = 0; tgCatch() }); await p.waitForTimeout(600);
  ok(await sends(p) === 0, 'sudah terkirim hari ini: aplikasi tidak mengirim lagi');
  await p.evaluate(() => { const k = todayK(), c = dcols().find(x => x.type === 'in'); (db.days[k] = db.days[k] || {})[c.id] = 12345; db._m = db._m || {}; db._m.at = Date.now() + 9; TGS.lt = 0; localStorage.removeItem('bisnisku-tgsend'); tgCatch() }); await p.waitForTimeout(600);
  ok(await sends(p) === 0, 'angka berubah setelah terkirim: tidak ada kiriman baru');
  // 2. tgGanti: Telegram masih teks cadangan dari server padahal pilihan gambar struk
  await p.evaluate(() => { window.__calls.length = 0; window.__state = { ok: true, chats: [], last: todayK(), fmt: 'txt' }; TGS.gt = 0; TGS.sending = 0; tgGanti() }); await p.waitForTimeout(900);
  ok(await sends(p) === 1, 'teks cadangan di Telegram: aplikasi mengirim gambar struk');
  await p.evaluate(() => { window.__calls.length = 0; window.__state = { ok: true, chats: [], last: todayK(), fmt: 'img' }; TGS.gt = 0; tgGanti() }); await p.waitForTimeout(600);
  ok(await sends(p) === 0, 'sudah gambar: tidak mengirim lagi');
  await p.close();
  // 3. mode teks: tgGanti tidak melakukan apa-apa
  p = await open(b, false);
  await p.evaluate(() => { db.tgr.fmt = 'txt'; window.__calls.length = 0; TGS.gt = 0; tgGanti() }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => window.__calls.length) === 0, 'mode teks biasa: tidak ada pengecekan ganti gambar');
  await p.close();
  // 4. belum ada catatan hari ini: laporan kosong tidak dikirim (jatah sehari tidak terpakai); begitu ada catatan, terkirim
  p = await open(b, false);
  await p.evaluate(() => { const k = todayK(); db.days[k] = {}; db.tgr.last = ''; db._m = db._m || {}; db._m.at = Date.now() + 5; TGS.lt = 0; localStorage.removeItem('bisnisku-tgsend'); window.__calls.length = 0; tgCatch() }); await p.waitForTimeout(700);
  ok(await sends(p) === 0, 'belum ada catatan: laporan kosong tidak dikirim');
  ok(await p.evaluate(() => db.tgr.last !== todayK()), 'belum ada catatan: hari ini tidak dianggap sudah terkirim');
  await p.evaluate(() => { const k = todayK(), c = dcols().find(x => x.type === 'in'); db.days[k][c.id] = 50000; db._m.at = Date.now() + 9; TGS.lt = 0; localStorage.removeItem('bisnisku-tgsend'); tgCatch() }); await p.waitForTimeout(800);
  ok(await sends(p) === 1, 'catatan masuk setelah jam kirim: laporan terkirim');
  ok(await p.evaluate(() => { const x = tgNatEx(todayK()); return x.text.length > 0 }), 'ada catatan: isi laporan untuk HP terisi');
  ok(await p.evaluate(() => { db.days[todayK()] = {}; const x = tgNatEx(todayK()); return x.text === '' && !x.o1 }), 'belum ada catatan: HP tidak punya isi laporan untuk dikirim');
  ok(await p.evaluate(() => Object.keys(tgNatEmpty()).length === 0), 'HP tidak lagi menyimpan laporan kosong hari-hari ke depan');
  ok(errors.length === 0, 'tanpa error halaman ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES TELEGRAM LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
