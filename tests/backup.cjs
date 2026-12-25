// Tes backup & pemulihan Google Drive (Tahap 2) memakai Google Drive tiruan (permintaan jaringan dicegat).
require('./_tema_kunci.cjs');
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

const mk = (n, base) => { const days = {}; for (let d = 1; d <= n; d++) days['2026-10-' + String(d).padStart(2, '0')] = { omset: base + d, modal: 1000 }; return { days, sa: {}, man: {}, prof: { name: 'X' } } };
const A = mk(20, 500000), C = mk(5, 90000);

// ---- Google Drive palsu ----
let files = [], seq = 0, failUpload = false;
function multipart(body) { const parts = body.split(/--bkb\d+/); const meta = JSON.parse(parts[1].split('\r\n\r\n')[1]); const content = parts[2].split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, ''); return { meta, content } }
async function drive(route) {
  const req = route.request(), u = new URL(req.url()), m = req.method();
  if (u.pathname === '/upload/drive/v3/files' && m === 'POST') {
    if (failUpload) return route.fulfill({ status: 500, body: '{}' });
    const { meta, content } = multipart(req.postData()); seq++;
    const f = { id: 'f' + seq, name: meta.name, appProperties: meta.appProperties, modifiedTime: new Date(Date.UTC(2026, 11, 1, 0, seq)).toISOString(), content };
    files.push(f); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: f.id, size: String(Buffer.byteLength(content)) }) });
  }
  const mm = u.pathname.match(/^\/drive\/v3\/files\/([^/]+)$/);
  if (mm && m === 'DELETE') { files = files.filter(f => f.id !== mm[1]); return route.fulfill({ status: 204, body: '' }) }
  if (mm && u.searchParams.get('alt') === 'media') { const f = files.find(x => x.id === mm[1]); return f ? route.fulfill({ status: 200, body: f.content }) : route.fulfill({ status: 404, body: '' }) }
  if (u.pathname === '/drive/v3/files' && m === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ files: files.map(f => ({ id: f.id, name: f.name, modifiedTime: f.modifiedTime, size: String(Buffer.byteLength(f.content)), appProperties: f.appProperties })) }) });
  return route.fulfill({ status: 400, body: '' });
}
const fakeNative = () => {
  const b64e = s => btoa(unescape(encodeURIComponent(s))), b64d = s => decodeURIComponent(escape(atob(s)));
  window.BisnisAndroid = { enc: s => window.__encFailKey && window.__encFailNow ? null : 'K' + b64e(s), dec: s => { try { return b64d(s.slice(1)) } catch (e) { return '' } }, installTime: () => Date.now(), setBars: () => { }, bioAvailable: () => false, gdToken: () => setTimeout(() => window.onGd('tok-palsu'), 10) };
};

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept()); await require('./_dlg.cjs').autoYes(p);
  await p.route('https://www.googleapis.com/**', drive);
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(fakeNative);
  await p.addInitScript(([a, c]) => { if (!localStorage.getItem('__seed')) { localStorage.setItem('laporan-lapak-v2', a); localStorage.setItem('laporan-lapak-v2::cb', c); localStorage.setItem('bisnisku-akun', JSON.stringify([{ id: 'utama', name: 'Utama' }, { id: 'cb', name: 'Cabang' }])); localStorage.setItem('__seed', '1') } }, [JSON.stringify(A), JSON.stringify(C)]);
  await p.goto(APP); await p.waitForTimeout(2600);
  // tunggu sampai aplikasi selesai dimuat ulang (lebih andal daripada jeda tetap)
  const mark = () => p.evaluate(() => { window.__mk = 1 });
  const reloaded = async () => { await p.waitForFunction(() => !window.__mk && typeof db === 'object' && !!db, null, { timeout: 30000, polling: 200 }); await p.waitForFunction(() => !!document.querySelector('#dash .dhero'), null, { timeout: 30000 }); await p.waitForTimeout(2500) };

  // 1) backup v2 berisi semua usaha + checksum
  step = 'backup';
  ok(await p.evaluate(() => gdBackup(true).then(() => true)), 'backup berjalan');
  ok(files.length === 1, 'satu file cadangan dibuat di Drive');
  let o = JSON.parse(files[0].content);
  ok(o.v === 2 && /^[0-9a-f]{64}$/.test(o.sha) && o.data.utama && o.data.cb, 'format v2: semua usaha + checksum SHA-256');
  ok(o.n.utama.h === 20 && o.n.cb.h === 5, 'jumlah catatan per usaha tercatat (20 dan 5 hari)');
  ok(await p.evaluate(() => /Terakhir berhasil/.test((openSub('gd'), document.getElementById('gdi').innerText))), 'waktu backup terakhir tampil');

  // 2) hanya 5 cadangan terakhir (+1 per hari, +terbesar) yang disimpan, yang lama dihapus setelah yang baru berhasil
  step = 'rotasi';
  files.unshift({ id: 'lama', name: 'bisnisku-cadangan.json', modifiedTime: '2026-11-01T00:00:00Z', content: JSON.stringify({ app: 'bisnisku', v: 1, akun: [{ id: 'utama', name: 'Utama' }], aktif: 'utama', data: { utama: JSON.stringify(mk(3, 1)) } }) });
  for (let i = 0; i < 6; i++) await p.evaluate(() => gdBackup(true));
  ok(files.length === 5, 'tersisa 5 cadangan terbaru (dari 8)');
  ok(!files.find(f => f.id === 'lama'), 'cadangan format lama ikut dirotasi setelah ada 5 yang baru');

  // 3) upload gagal -> cadangan lama tidak disentuh, kegagalan dicatat
  step = 'gagal upload';
  const ids = files.map(f => f.id).join();
  failUpload = true; await p.evaluate(() => gdBackup(true)); failUpload = false;
  ok(files.map(f => f.id).join() === ids, 'upload gagal: tidak ada cadangan yang terhapus');
  ok(await p.evaluate(() => /Gagal terakhir/.test((gdInfo(), document.getElementById('gdi').innerText))), 'pesan gagal terakhir tampil');
  ok(await p.evaluate(() => { gdAuto(); return JSON.parse(lsg('bisnisku-gd-err')).n === 1 }), 'backup otomatis menunggu sebelum mencoba lagi');
  await p.evaluate(() => gdBackup(true));
  ok(await p.evaluate(() => !lsg('bisnisku-gd-err')), 'catatan gagal hilang setelah backup berhasil');

  // 4) cadangan rusak ditolak, data tidak berubah
  step = 'rusak';
  const before = await p.evaluate(() => localStorage.getItem('laporan-lapak-v2'));
  const newest = files[files.length - 1]; const bad = JSON.parse(newest.content); bad.data.utama = bad.data.utama.replace('"omset":500001', '"omset":1'); newest.content = JSON.stringify(bad);
  ok((await p.evaluate(id => gdRestore(id), newest.id)) === false, 'checksum tidak cocok -> pemulihan ditolak');
  ok(await p.evaluate(() => localStorage.getItem('laporan-lapak-v2')) === before, 'data di HP tidak berubah');
  files.pop();

  // 5) gagal tulis di tengah pemulihan -> semua dikembalikan persis
  step = 'rollback';
  await p.evaluate(() => { db.days['2026-10-21'] = { omset: 4242 }; save() });
  const snapRaw = await p.evaluate(() => ({ a: localStorage.getItem('laporan-lapak-v2'), c: localStorage.getItem('laporan-lapak-v2::cb'), k: localStorage.getItem('bisnisku-akun') }));
  const tgt = files[files.length - 1].id;
  await p.evaluate(() => { let n = 0; const o = BisnisAndroid.enc; BisnisAndroid.enc = s => (++n === 2 ? null : o(s)) });
  ok((await p.evaluate(id => gdRestore(id), tgt)) === false, 'gagal di usaha kedua -> pemulihan dibatalkan');
  const after = await p.evaluate(() => ({ a: localStorage.getItem('laporan-lapak-v2'), c: localStorage.getItem('laporan-lapak-v2::cb'), k: localStorage.getItem('bisnisku-akun') }));
  ok(JSON.stringify(after) === JSON.stringify(snapRaw), 'semua usaha kembali persis seperti sebelum pemulihan');
  await mark(); await p.reload(); await reloaded();

  // 6) pemulihan sukses: usaha di cadangan diganti, usaha yang hanya ada di HP tetap ada, bisa dibatalkan
  step = 'pulihkan';
  await p.evaluate(() => { localStorage.setItem('laporan-lapak-v2::baru', BisnisAndroid.enc ? 'enc1:' + BisnisAndroid.enc(JSON.stringify({ days: { '2026-11-01': { omset: 7 } }, sa: {}, man: {} })) : ''); const L = JSON.parse(localStorage.getItem('bisnisku-akun')); L.push({ id: 'baru', name: 'Baru' }); localStorage.setItem('bisnisku-akun', JSON.stringify(L)) });
  const preRestore = await p.evaluate(() => localStorage.getItem('laporan-lapak-v2'));
  await mark(); const r = p.evaluate(id => gdRestore(id), tgt);
  ok(await r === true, 'pemulihan berhasil'); await reloaded();
  const st = await p.evaluate(() => ({ d21: (JSON.parse(lsRead('laporan-lapak-v2')).days['2026-10-21'] || {}).omset, akun: JSON.parse(localStorage.getItem('bisnisku-akun')).map(a => a.id), baru: !!localStorage.getItem('laporan-lapak-v2::baru'), rb: !!localStorage.getItem('bisnisku-rb') }));
  ok(st.d21 !== 4242, 'data usaha diganti isi cadangan');
  ok(st.akun.includes('baru') && st.baru, 'usaha yang tidak ada di cadangan tetap disimpan');
  ok(st.rb, 'salinan pengaman tersedia');
  ok(await p.evaluate(() => (openSub('gd'), !!document.getElementById('gdu'))), 'tombol Kembalikan data sebelum pemulihan tampil');
  await mark(); await p.evaluate(() => rbUndo()); await reloaded();
  ok(await p.evaluate(() => localStorage.getItem('laporan-lapak-v2')) === preRestore, 'Kembalikan: data sebelum pemulihan kembali persis');

  // 7) cadangan format lama (v1) tetap bisa dipulihkan
  step = 'v1';
  files.push({ id: 'v1', name: 'bisnisku-cadangan.json', modifiedTime: '2026-12-02T00:00:00Z', content: JSON.stringify({ app: 'bisnisku', v: 1, akun: [{ id: 'utama', name: 'Utama' }], aktif: 'utama', data: { utama: JSON.stringify(mk(3, 1)) } }) });
  await mark(); ok(await p.evaluate(() => gdRestore('v1')) === true, 'cadangan v1 dipulihkan'); await reloaded();
  ok(await p.evaluate(() => Object.keys(db.days).length) === 3, 'isi v1 terbaca benar (3 hari)');

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES BACKUP LULUS');
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
