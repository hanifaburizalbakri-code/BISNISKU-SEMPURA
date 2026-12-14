// Tes simpan tahan-mati: data juga ditulis langsung ke file Android, jadi kalau aplikasi dimatikan paksa (misal saat update APK)
// perubahan terakhir tidak hilang; riwayat data bisa dikembalikan; setelah update, data lebih baru di Google Drive ditawarkan.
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
const store = {}; let seq = 0, offline = false, r429 = 0, unduh = 0;
const filesOf = req => { const a = (req.headers()['authorization'] || '').replace('Bearer tok-', ''); return store[a] = store[a] || [] };
function multipart(body) { const parts = body.split(/--bkb\d+/); const meta = JSON.parse(parts[1].split('\r\n\r\n')[1]); const content = parts[2].split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, ''); return { meta, content } }
async function drive(route) {
  const req = route.request(), u = new URL(req.url()), m = req.method();
  if (offline) return route.abort('internetdisconnected');
  if (r429 > 0) { r429--; return route.fulfill({ status: 429, body: '{"error":{"errors":[{"reason":"rateLimitExceeded"}]}}' }) }
  if (new URL(route.request().url()).searchParams.get('alt') === 'media') unduh++;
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
    gdToken: () => setTimeout(() => window.onGd('tok-' + P('akun')), 10), gdAccount: () => P('akun'), gdSetAccount: a => localStorage.setItem('__native_akun', a || ''), gdLogout: () => localStorage.removeItem('__native_akun'),
    dsPut: (k, v) => { const o = JSON.parse(sessionStorage.getItem('__ds') || '{}'); o[k] = v; sessionStorage.setItem('__ds', JSON.stringify(o)); return true },
    dsGet: k => { const o = JSON.parse(sessionStorage.getItem('__ds') || '{}'); return k in o ? o[k] : null },
    dsList: () => JSON.stringify(Object.keys(JSON.parse(sessionStorage.getItem('__ds') || '{}'))),
    dsHistPut: v => { const o = JSON.parse(sessionStorage.getItem('__dh') || '{}'); let t = Date.now(); while (o[t]) t++; o[t] = v; sessionStorage.setItem('__dh', JSON.stringify(o)); return true },
    dsHistList: () => JSON.stringify(Object.keys(JSON.parse(sessionStorage.getItem('__dh') || '{}')).map(Number).sort((a, b) => b - a).map(t => ({ t, n: 1 }))),
    dsHistGet: t => JSON.parse(sessionStorage.getItem('__dh') || '{}')[t] || null,
    dsHistClear: () => sessionStorage.setItem('__dh', '{}') };
  // tiruan data hilang karena aplikasi dimatikan sebelum WebView sempat menulis (dijalankan sebelum skrip aplikasi)
  const lose = sessionStorage.getItem('__lose'); if (lose) { sessionStorage.removeItem('__lose'); localStorage.setItem('laporan-lapak-v2', lose) }
  const nods = sessionStorage.getItem('__nods'); if (nods) { sessionStorage.removeItem('__nods'); sessionStorage.removeItem('__ds') }
};
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept()); await require('./_dlg.cjs').autoYes(p);
  await p.route('https://www.googleapis.com/**', drive);
  await p.route('https://bisnisku.test/**', serve);
  await p.route('https://bisnisku-billing.bisnisku-support.workers.dev/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tester":false}' }));
  await p.addInitScript(fakeNative);
  const reload = async () => { await p.reload(); await p.waitForFunction(() => typeof db === 'object' && !!db, null, { timeout: 30000 }); await p.waitForTimeout(3600) };
  const omset = () => p.evaluate(() => (db.days[todayK()] || {}).omset || 0);
  const setOmset = v => p.evaluate(v => { const k = todayK(); db.days[k] = db.days[k] || {}; db.days[k].omset = v; db.days[k].modal = 100000; save() }, v);

  step = 'masuk';
  await p.goto(APP); await p.waitForTimeout(3200);
  await p.evaluate(() => { window.__pick = 'andi@gmail.com' }); await p.click('#glbtn'); await p.waitForTimeout(2600);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; for (let i = 1; i <= 12; i++) { const d = new Date(Date.now() - i * 864e5), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); db.days[k] = { omset: 500000 + i, modal: 200000 } } save() });
  await setOmset(555000);
  ok(await p.evaluate(() => { const v = localStorage.getItem('laporan-lapak-v2'); return !!v && BisnisAndroid.dsGet('laporan-lapak-v2') === v && v.startsWith('enc1:') }), 'setiap simpan: data juga langsung ditulis ke file Android (tetap terenkripsi)');

  step = 'mati paksa';
  const before = await p.evaluate(() => localStorage.getItem('laporan-lapak-v2'));
  await setOmset(777000);
  await p.evaluate(v => sessionStorage.setItem('__lose', v), before);
  await reload();
  ok(await omset() === 777000, 'aplikasi dimatikan sebelum WebView menyimpan (seperti saat update APK): perubahan terakhir tetap ada');
  ok(await p.evaluate(() => localStorage.getItem('laporan-lapak-v2') === BisnisAndroid.dsGet('laporan-lapak-v2')), 'salinan WebView dibetulkan dari file');
  ok(await p.evaluate(() => { localStorage.removeItem('bisnisku-wa'); localStorage.setItem('bisnisku-wa', '0812'); return BisnisAndroid.dsGet('bisnisku-wa') === '0812' }), 'pengaturan penting (nomor WA, PIN, akun) ikut tersimpan ke file');

  step = 'riwayat';
  await p.evaluate(() => histSnap('tes', true)); await setOmset(888000); await p.evaluate(() => histSnap('tes 2', true));
  await p.evaluate(() => { tab(4); openSub('bk') }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !document.getElementById('hisb').hidden), 'Cadangan data: ada Riwayat data di HP ini');
  await p.click('#hisv'); await p.waitForTimeout(400);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#gsb .hir')].map(x => x.innerText));
  ok(rows.length >= 2 && /Sekarang/.test(rows[0]) && rows.every(r => /Data per .+\n.+ · \d+ hari catatan · omset \w+ Rp/.test(r)), 'riwayat menampilkan waktu, jumlah hari & omset tiap salinan');
  const idx = rows.findIndex(r => /\ntes · /.test(r));
  await p.click(`#gsb .hir >> nth=${idx}`); await p.waitForTimeout(500);
  await p.waitForFunction(() => typeof db === 'object' && !!db && document.readyState === 'complete', null, { timeout: 30000 }); await p.waitForTimeout(3600);
  ok(await omset() === 777000, 'kembalikan dari riwayat: data kembali ke saat itu');
  ok(await p.evaluate(() => JSON.parse(BisnisAndroid.dsHistList()).some(x => /Sebelum dikembalikan/.test(BisnisAndroid.dsHistGet(String(x.t))))), 'data sebelum dikembalikan juga disimpan di riwayat (bisa dibatalkan)');

  step = 'update';
  await setOmset(999000); ok(await p.evaluate(() => syncNow(true)), 'data terbaru tersimpan ke Google Drive');
  const nFiles = store['andi@gmail.com'].length;
  const stale = await p.evaluate(() => { const o = JSON.parse(BisnisAndroid.dec(localStorage.getItem('laporan-lapak-v2').slice(5))); o.days[todayK()].omset = 777000; o._m.at -= 600000; o._m.rev -= 3; return 'enc1:' + BisnisAndroid.enc(JSON.stringify(o)) });
  await p.evaluate(v => { sessionStorage.setItem('__lose', v); sessionStorage.setItem('__nods', '1'); localStorage.setItem('bisnisku-ver', '04-12 l') }, stale);
  await p.reload(); await p.waitForFunction(() => typeof db === 'object' && !!db, null, { timeout: 30000 });
  ok(await omset() === 777000, '(tiruan) versi lama kehilangan perubahan terakhir saat update');
  ok(store['andi@gmail.com'].length === nFiles, 'data lama di HP tidak diunggah menimpa Drive sebelum dicek');
  await p.waitForFunction(() => typeof db === 'object' && !!db && (db.days[todayK()] || {}).omset === 999000, null, { timeout: 30000 }); await p.waitForTimeout(3600);
  ok(await omset() === 999000, 'dibuka lagi: data lebih baru di Google Drive langsung dipakai tanpa ditanya');
  ok(await p.evaluate(() => JSON.parse(BisnisAndroid.dsHistList()).some(x => /Sebelum memakai data Google Drive/.test(BisnisAndroid.dsHistGet(String(x.t))))), 'data HP yang lama tetap disimpan di riwayat');
  ok(/^Tersimpan di Google Drive · /.test(await p.evaluate(() => document.getElementById('sub').textContent)), 'di bawah nama usaha terlihat "Tersimpan di Google Drive · jam"');
  ok(store['andi@gmail.com'].slice(-1)[0].appProperties['m_utama'] > 0, 'cadangan di Drive menyimpan waktu ubah tiap usaha di keterangan file');
  unduh = 0; await p.reload(); await p.waitForTimeout(4500);
  ok(unduh === 0 && await omset() === 999000, 'dibuka lagi tanpa data baru: cukup baca daftar file, tidak mengunduh cadangan (hemat kuota Google)');
  r429 = 2; await setOmset(999500); ok(await p.evaluate(() => syncNow(true)) && r429 === 0, 'Google sedang padat (429): ditunggu lalu dicoba lagi, tetap tersimpan');

  step = 'offline';
  const n2 = seq;
  await p.evaluate(() => { localStorage.setItem('bisnisku-gd-last', String(Date.now())) });
  await p.route('https://www.googleapis.com/**', r => r.abort()); await setOmset(123000);
  ok(/Belum|Menyimpan/.test(await p.evaluate(() => { syncSoon(10); return new Promise(r => setTimeout(() => r(document.getElementById('sub').textContent), 600)) })), 'tanpa internet: status bilang belum terkirim');
  await reload(); await p.waitForTimeout(1500);
  ok(await omset() === 123000, 'perubahan di HP yang belum terkirim tidak ditimpa data Drive yang lebih lama');
  await p.unroute('https://www.googleapis.com/**'); await p.route('https://www.googleapis.com/**', drive);
  await p.evaluate(() => syncNow(true)); await reload(); await p.waitForTimeout(1500);
  ok(await omset() === 123000 && seq > n2, 'internet kembali: perubahan terkirim dan tetap dipakai');

  step = 'keluar';
  await p.evaluate(() => { window.__mk = 1; accLogout2() }); await p.waitForTimeout(3000);
  await p.waitForFunction(() => !window.__mk && typeof db === 'object', null, { timeout: 30000 }); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => { const H = JSON.parse(BisnisAndroid.dsHistList()), d = BisnisAndroid.dsGet('laporan-lapak-v2') || '', txt = d.startsWith('enc1:') ? BisnisAndroid.dec(d.slice(5)) : d; return H.length === 0 && !/999000|777000/.test(txt) }), 'keluar akun: salinan & riwayat di HP ikut dihapus');

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES SIMPAN LULUS');
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
