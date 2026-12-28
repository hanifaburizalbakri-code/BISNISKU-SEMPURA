// Tes akun Google: wajib masuk, simpan otomatis, HP baru, pilih data, ganti akun, keluar. Google Drive tiruan per akun.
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
// tanggal acuan dikunci saat tes mulai: tes yang berjalan melewati tengah malam tidak boleh berganti "hari ini" di tengah jalan
const T0 = Date.now();
const day = i => { const d = new Date(T0 - i * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept()); await require('./_dlg.cjs').autoYes(p);
  await p.route('https://www.googleapis.com/**', drive);
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(fakeNative);
  const go = async () => { await p.goto(APP); await p.waitForTimeout(3200) };
  const reloaded = async () => { await p.waitForFunction(() => !window.__mk && typeof db === 'object' && !!db, null, { timeout: 30000 }); await p.waitForTimeout(2500) };

  step = 'pertama';
  await go();
  ok(await p.evaluate(() => !!document.getElementById('glog') && needLogin()), 'aplikasi baru: wajib masuk Google dulu');
  await p.evaluate(() => { window.__pick = null }); await p.click('#glbtn'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!document.getElementById('glog') && /Dibatalkan/.test(document.getElementById('glst').textContent)), 'batal pilih akun: tetap di layar masuk');
  await p.evaluate(() => { window.__pick = 'andi@gmail.com' }); await p.click('#glbtn'); await p.waitForTimeout(2600);
  ok(await p.evaluate(() => !document.getElementById('glog') && accEmail() === 'andi@gmail.com'), 'masuk berhasil, layar masuk hilang');
  ok(await p.evaluate(() => localStorage.getItem('bisnisku-gacc').startsWith('enc1:')), 'email akun disimpan terenkripsi');
  await p.waitForTimeout(1500);
  ok((store['andi@gmail.com'] || []).length === 0, 'HP baru tanpa catatan: tidak mengunggah cadangan kosong');

  step = 'otomatis';
  await p.evaluate(d => { db.days[d] = { omset: 750000, modal: 200000 }; save() }, day(0));
  ok(await p.evaluate(() => ACC.dirty && /Menunggu|Menyimpan/.test(accStatus())), 'setelah mencatat: menunggu disimpan otomatis');
  const n1 = store['andi@gmail.com'].length;
  await p.evaluate(() => syncNow()); await p.waitForTimeout(400);
  ok(store['andi@gmail.com'].length === n1 + 1 && store['andi@gmail.com'].at(-1).content.includes('750000'), 'tersimpan otomatis ke Drive');
  ok(await p.evaluate(() => /Tersimpan otomatis/.test(accStatus())), 'status: tersimpan otomatis');
  offline = true;
  await p.evaluate(d => { db.days[d] = { omset: 10, modal: 1 }; save() }, day(1)); await p.evaluate(() => syncNow()); await p.waitForTimeout(400);
  ok(await p.evaluate(() => ACC.dirty), 'tanpa internet: perubahan ditandai belum tersimpan');
  offline = false; await p.evaluate(() => syncNow()); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !ACC.dirty) && /omset\\\\?":10[,}]/.test(store['andi@gmail.com'].at(-1).content), 'internet kembali: langsung tersimpan');
  await p.evaluate(() => { openSub('gacc') }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('gacc').hidden && document.getElementById('gaem').textContent === 'andi@gmail.com'), 'Pengaturan > Akun menampilkan email');
  await p.evaluate(() => { document.getElementById('gacc').hidden = true });

  step = 'mencatat terus';
  // mencatat terus-menerus (tiap 1 dtk selama 20 dtk): tetap terkirim paling lambat ~12 dtk, tidak menunggu berhenti mencatat
  const nA = store['andi@gmail.com'].length;
  for (let i = 0; i < 20; i++) { await p.evaluate(([d, v]) => { db.days[d] = { omset: v, modal: 1 }; save() }, [day(3), 700000 + i]); await p.waitForTimeout(1000) }
  ok(store['andi@gmail.com'].length > nA && /omset\\\\?":7000(0[0-9]|1[0-9])[,}]/.test(store['andi@gmail.com'].at(-1).content), 'mencatat terus: tetap tersimpan berkala (maks 12 dtk)');
  await p.waitForTimeout(4000);
  ok(/omset\\\\?":700019[,}]/.test(store['andi@gmail.com'].at(-1).content), 'catatan terakhir ikut tersimpan beberapa detik setelah berhenti');
  ok(await p.evaluate(() => document.getElementById('syn').classList.contains('ok') && !document.getElementById('syn').hidden), 'penanda awan di atas: tersimpan (centang)');
  // aplikasi ditutup paksa sebelum sempat menyimpan -> dibuka lagi -> lanjut menyimpan sendiri
  await p.evaluate(d => { ACC.t && clearTimeout(ACC.t); db.days[d] = { omset: 123457, modal: 1 }; save(); clearTimeout(ACC.t) }, day(4));
  await go();
  await p.waitForTimeout(4000);
  ok(/omset\\\\?":123457[,}]/.test(store['andi@gmail.com'].at(-1).content), 'aplikasi ditutup paksa sebelum tersimpan: saat dibuka lagi langsung dilanjutkan');
  step = 'cadangan besar lama';
  // kasus nyata: impor dari cadangan lama berukuran besar (foto belum dikecilkan) -> simpan otomatis tetap jalan
  store['andi@gmail.com'].push({ id: 'besar', name: 'bisnisku-cadangan-lama.json', appProperties: { bk: '1', v: '2' }, modifiedTime: new Date(Date.now() + 5e8).toISOString(), content: JSON.stringify({ app: 'bisnisku', v: 2, akun: [{ id: 'utama', name: 'U' }], aktif: 'utama', data: { utama: JSON.stringify({ days: { '2026-01-01': { omset: 5 } }, foto: 'x'.repeat(400000) }) } }) });
  const nB = store['andi@gmail.com'].length;
  await p.evaluate(d => { db.days[d] = { omset: 424242, modal: 1 }; save() }, day(5)); await p.waitForTimeout(5000);
  ok(nB > 0 && /omset\\\\?":424242[,}]/.test(store['andi@gmail.com'].at(-1).content), 'cadangan lama berukuran besar tidak menahan simpan otomatis');
  ok(await p.evaluate(() => lsg('bisnisku-gd-shrink') !== '1'), 'tidak ada status "ditahan"');
  store['andi@gmail.com'] = store['andi@gmail.com'].filter(f => f.id !== 'besar');
  step = 'alur nyata';
  // persis seperti pengguna: catat -> diam (tanpa pencet apa pun) -> uninstall -> instal -> masuk -> data langsung di dasbor
  ok(await p.evaluate(() => document.documentElement.classList.contains('accon') && getComputedStyle(document.querySelector('.mrow[data-sp="gd"]')).display === 'none'), 'sudah masuk: menu backup manual tidak tampil');
  await p.evaluate(d => { db.days[d] = { omset: 919191, modal: 1000 }; save() }, day(2));
  await p.waitForTimeout(11500);
  ok(/omset\\\\?":919191[,}]/.test(store['andi@gmail.com'].at(-1).content), 'tanpa pencet apa pun: tersimpan ke Drive dalam 10 detik');
  await p.evaluate(() => { localStorage.clear() }); await go();
  await p.evaluate(() => { window.__pick = 'andi@gmail.com'; window.__mk = 1 }); await p.click('#glbtn'); await reloaded();
  ok(await p.evaluate(d => !document.getElementById('glog') && db.days[d] && db.days[d].omset === 919191 && /Rp\d/.test(document.querySelector('#dash .dhero').textContent), day(2)), 'instal ulang + masuk: data langsung ada di dasbor');
  step = 'hp baru';
  await p.evaluate(() => { localStorage.clear() }); await go();
  ok(await p.evaluate(() => !!document.getElementById('glog')), 'HP baru / instal ulang: diminta masuk');
  await p.evaluate(() => { window.__pick = 'andi@gmail.com'; window.__mk = 1 }); await p.click('#glbtn'); await reloaded();
  ok(await p.evaluate(d => accEmail() === 'andi@gmail.com' && db.days[d] && db.days[d].omset === 750000, day(0)), 'data kembali otomatis dari Drive');
  ok(await p.evaluate(() => !document.getElementById('glog')), 'langsung masuk ke dasbor');

  step = 'pilih data';
  await p.evaluate(() => { const k = Object.keys(localStorage).filter(x => x !== 'laporan-lapak-v2' && !/akun/.test(x)); localStorage.removeItem('bisnisku-gacc'); localStorage.removeItem('__native_akun') }); await go();
  ok(await p.evaluate(() => !!document.getElementById('glog') && localCount() > 0), 'HP masih punya data, belum masuk');
  const id0 = store['andi@gmail.com'].at(-1).id;
  await p.evaluate(() => { window.__pick = 'andi@gmail.com' }); await p.click('#glbtn'); await p.waitForTimeout(800);
  await p.waitForTimeout(3200);
  ok(await p.evaluate(() => !document.getElementById('gch')), 'HP dan Drive sama-sama punya data: tidak ada pilihan, digabung otomatis');
  ok(await p.evaluate(() => accEmail() === 'andi@gmail.com' && !document.getElementById('glog')), 'masuk otomatis dengan data gabungan');
  // unggahan sesudah digabung bisa baru tiba beberapa detik kemudian: ditunggu, maksimal 20 detik
  for (let i = 0; i < 40 && store['andi@gmail.com'].at(-1).id === id0; i++) await p.waitForTimeout(500);
  ok(store['andi@gmail.com'].at(-1).id !== id0 && store['andi@gmail.com'].length >= 2, 'data gabungan disimpan sebagai versi terbaru, versi lama tetap ada');

  step = 'ganti akun';
  await p.evaluate(() => { window.__pick = 'budi@gmail.com' });
  await p.evaluate(() => loginStart('switch')); await p.waitForTimeout(400); await reloaded();
  ok(await p.evaluate(() => accEmail() === 'budi@gmail.com' && localCount() === 0), 'ganti ke akun baru tanpa data: mulai kosong');
  ok(store['andi@gmail.com'].at(-1).content.includes('750000'), 'data akun lama tetap aman di Drive akun lama');
  await p.evaluate(d => { db.days[d] = { omset: 333, modal: 1 }; save() }, day(0)); await p.evaluate(() => syncNow(true)); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__pick = 'andi@gmail.com'; window.__mk = 1; loginStart('switch') }); await reloaded();
  ok(await p.evaluate(d => accEmail() === 'andi@gmail.com' && db.days[d].omset === 750000, day(0)), 'kembali ke akun lama: data akun lama yang tampil');
  ok(/omset\\\\?":333[,}]/.test(store['budi@gmail.com'].at(-1).content), 'data akun kedua tersimpan di Drive-nya sendiri');

  step = 'pengaman';
  // regresi: cadangan kosong terbaru tidak boleh dipakai saat masuk, dan simpan otomatis tidak boleh mengunggah data kosong
  const A = store['andi@gmail.com'];
  A.push({ id: 'kosong1', name: 'bisnisku-cadangan-x.json', appProperties: { bk: '1', v: '2' }, modifiedTime: new Date(Date.now() + 9e6).toISOString(), content: JSON.stringify({ app: 'bisnisku', v: 1, at: new Date().toISOString(), akun: [{ id: 'utama', name: 'Usaha utama' }], aktif: 'utama', data: { utama: JSON.stringify({ days: {}, sa: {}, man: {} }) } }) });
  await p.evaluate(() => { localStorage.clear() }); await go();
  ok(await p.evaluate(() => { localStorage.setItem('bisnisku-gd-auto', '1'); gdAuto(); return true }), 'backup harian lama dipanggil saat belum masuk');
  await p.waitForTimeout(500);
  ok(!A.some(f => f.id !== 'kosong1' && Date.parse(f.modifiedTime) > Date.now() + 9e6), 'data kosong di HP baru tidak diunggah sebelum masuk');
  await p.evaluate(() => { window.__pick = 'andi@gmail.com'; window.__mk = 1 }); await p.click('#glbtn'); await reloaded();
  ok(await p.evaluate(d => Object.keys(db.days).length > 0 && db.days[d] && db.days[d].omset === 750000, day(0)), 'cadangan terbaru kosong dilewati: data berisi yang dikembalikan');
  await p.evaluate(() => { const L = Store.list(); L.forEach(x => { const o = Store.read(x.id); o.days = {}; o.prod = []; Store.write(x.id, o) }); db = Store.read(Store.active()) });
  const nBefore = store['andi@gmail.com'].length;
  await p.evaluate(() => gdBackup(true)); await p.waitForTimeout(300);
  ok(store['andi@gmail.com'].length === nBefore, 'simpan otomatis menolak mengunggah data kosong');
  step = 'keluar';
  await p.evaluate(() => { window.__mk = 1; accLogout() }); await reloaded();
  ok(await p.evaluate(() => !accEmail() && !!document.getElementById('glog') && localCount() === 0), 'keluar: data dihapus dari HP setelah tersimpan, kembali ke layar masuk');
  offline = true;
  await p.evaluate(() => { window.__pick = 'andi@gmail.com' }); await p.click('#glbtn'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !!document.getElementById('glog') && /internet/i.test(document.getElementById('glst').textContent)), 'tanpa internet: pesan jelas, tetap di layar masuk');
  offline = false;

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES AKUN LULUS');
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
