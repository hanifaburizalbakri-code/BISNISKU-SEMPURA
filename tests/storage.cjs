// Tes penyimpanan (Tahap 1): enkripsi wajib di Android, tulis aman, memori penuh, migrasi, PIN, kunci hilang.
// Kode native Android ditiru dengan objek BisnisAndroid palsu supaya jalur Android ikut teruji di browser.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const errors = [];
let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }

const days = {};
for (let d = 1; d <= 28; d++) { const k = '2026-10-' + String(d).padStart(2, '0'); days[k] = { modal: 300000 + d * 1000, omset: 1000000 + d * 5000, pribadi: 20000, ops: 30000 }; }
const legacy = { days, sa: {}, man: {}, prof: { name: 'Toko Lama' } };            // data versi lama: tanpa nomor versi, teks biasa
const cabang = { days: { '2026-10-05': { omset: 777000 } }, sa: {}, man: {}, prof: { name: 'Cabang' } };
const sumOmset = d => Object.values(d.days).reduce((a, x) => a + (x.omset || 0), 0);

// BisnisAndroid palsu: enc/dec memakai base64 + penanda, bisa dibuat gagal lewat window.__encFail / __decBad
const fakeNative = () => {
  const b64e = s => btoa(unescape(encodeURIComponent(s)));
  const b64d = s => decodeURIComponent(escape(atob(s)));
  window.BisnisAndroid = {
    enc: s => window.__encFail ? null : (window.__encBad ? 'rusak' : 'K' + b64e(s)),
    dec: s => { if (s[0] !== 'K') return ''; try { return b64d(s.slice(1)) } catch (e) { return '' } },
    installTime: () => Date.now() - 86400000, setBars: () => { }, bioAvailable: () => false,
  };
};

async function page(b, init) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept()); await require('./_dlg.cjs').autoYes(p);
  await p.addInitScript(fakeNative);
  await p.addInitScript(init.fn, init.arg);
  await p.goto(URL); await p.waitForTimeout(2600);
  return p;
}

(async () => {
  const b = await chromium.launch();

  // 1) data lama teks biasa -> terenkripsi, versi format naik, isi tidak berubah
  step = 'migrasi';
  let p = await page(b, { fn: ([a, c]) => { if (!sessionStorage.getItem('t')) { localStorage.setItem('laporan-lapak-v2', a); localStorage.setItem('laporan-lapak-v2::cb', c); localStorage.setItem('bisnisku-akun', JSON.stringify([{ id: 'utama', name: 'Utama' }, { id: 'cb', name: 'Cabang' }])); sessionStorage.setItem('t', '1') } }, arg: [JSON.stringify(legacy), JSON.stringify(cabang)] });
  let r = await p.evaluate(() => ({ raw: localStorage.getItem('laporan-lapak-v2'), cb: localStorage.getItem('laporan-lapak-v2::cb'), snap: localStorage.getItem('bisnisku-snap'), sv: db.sv, days: Object.keys(db.days).length }));
  ok(r.raw.startsWith('enc1:'), 'data utama lama dienkripsi otomatis');
  ok(r.cb.startsWith('enc1:'), 'data cabang lama ikut dienkripsi');
  ok(r.snap && r.snap.startsWith('enc1:'), 'salinan sebelum migrasi dibuat dan terenkripsi');
  ok(r.sv === 2, 'versi format data = 2');
  const back = await p.evaluate(() => JSON.parse(lsRead('laporan-lapak-v2')));
  ok(Object.keys(back.days).length === 28 && sumOmset(back) === sumOmset(legacy), 'isi data sama persis setelah dienkripsi (28 hari, total omset sama)');
  const cbBack = await p.evaluate(() => JSON.parse(lsRead('laporan-lapak-v2::cb')));
  ok(sumOmset(cbBack) === 777000, 'isi data cabang utuh');

  // 2) enkripsi gagal -> tidak pernah ditulis teks biasa, data lama utuh, ada peringatan
  step = 'enkripsi gagal';
  const before = await p.evaluate(() => localStorage.getItem('laporan-lapak-v2'));
  r = await p.evaluate(() => { window.__encFail = true; db.days['2026-10-29'] = { omset: 999 }; return save() });
  ok(r === false, 'save() melapor gagal');
  ok(await p.evaluate(() => localStorage.getItem('laporan-lapak-v2')) === before, 'isi tersimpan tidak berubah (tidak ditulis tanpa enkripsi)');
  ok(await p.evaluate(() => { const v = localStorage.getItem('laporan-lapak-v2'); return v.startsWith('enc1:') && !v.includes('"omset"') }), 'tidak ada teks biasa di penyimpanan');
  ok(await p.evaluate(() => !!document.getElementById('stb')), 'peringatan gagal simpan tampil');
  await p.evaluate(() => { window.__encFail = false }); await p.click('[data-stb="retry"]');
  ok(await p.evaluate(() => JSON.parse(lsRead('laporan-lapak-v2')).days['2026-10-29'].omset) === 999, 'Coba simpan lagi berhasil setelah enkripsi normal');
  ok(await p.evaluate(() => !document.getElementById('stb')), 'peringatan hilang setelah tersimpan');

  // 3) hasil enkripsi rusak -> dicek ulang, isi lama dikembalikan
  step = 'verifikasi';
  const before2 = await p.evaluate(() => localStorage.getItem('laporan-lapak-v2'));
  r = await p.evaluate(() => { window.__encBad = true; STORE.n = 0; db.days['2026-10-30'] = { omset: 1 }; const x = save(); window.__encBad = false; return x });
  ok(r === false, 'hasil enkripsi rusak ditolak');
  ok(await p.evaluate(() => localStorage.getItem('laporan-lapak-v2')) === before2, 'isi lama dikembalikan setelah gagal cek ulang');

  // 4) memori penuh
  step = 'memori penuh';
  r = await p.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'laporan-lapak-v2') { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e } return o.call(this, k, v) }; db.days['2026-10-31'] = { omset: 5 }; const x = save(); window.__restore = () => { Storage.prototype.setItem = o }; return x });
  ok(r === false, 'memori penuh terdeteksi');
  ok(await p.evaluate(() => /Memori aplikasi penuh/.test(document.getElementById('stb').innerText) && !!document.querySelector('[data-stb="shrink"]')), 'peringatan memori penuh + tombol Kecilkan foto');
  ok(await p.evaluate(() => JSON.parse(lsRead('laporan-lapak-v2')).days['2026-10-29'].omset === 999), 'data sebelumnya tetap utuh');
  await p.evaluate(() => { window.__restore(); save() });
  ok(await p.evaluate(() => !document.getElementById('stb')), 'normal lagi setelah memori tersedia');
  ok(await p.evaluate(() => /Memori terpakai/.test((openSub('bk'), document.getElementById('stu') || {}).innerText || '')), 'info memori terpakai tampil di halaman cadangan');
  await p.evaluate(() => closeSub());

  // 5) PIN lama (SHA-256) tetap bisa dipakai lalu ditingkatkan; salah 5x dikunci sementara
  step = 'pin';
  await p.evaluate(async () => { const h = await pinHash('1357'); localStorage.setItem('bisnisku-pin', h); lockShow('unlock') });
  for (const d of '1357') await p.click(`#lock [data-d="${d}"]`); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => document.getElementById('lock').hidden), 'PIN lama tetap bisa membuka');
  r = await p.evaluate(() => ({ raw: localStorage.getItem('bisnisku-pin'), v: lsRead('bisnisku-pin') }));
  ok(r.raw.startsWith('enc1:') && r.v.startsWith('p2$'), 'PIN otomatis ditingkatkan (PBKDF2 + garam) dan disimpan terenkripsi');
  await p.evaluate(() => lockShow('unlock'));
  for (let i = 0; i < 5; i++) { for (const d of '0000') await p.click(`#lock [data-d="${d}"]`); await p.waitForTimeout(900); }
  ok(await p.evaluate(() => pinLockLeft() > 0), 'salah 5 kali -> dikunci sementara');
  // saat masa tunggu tombol angka sengaja tidak bisa disentuh: ketukan lewat DOM tetap harus diabaikan
  await p.evaluate(() => { for (const d of '1357') document.querySelector('#lock .pad button[data-d="' + d + '"]').click() }); await p.waitForTimeout(900);
  ok(await p.evaluate(() => !document.getElementById('lock').hidden), 'PIN benar pun ditolak selama masa tunggu');
  await p.evaluate(() => { localStorage.removeItem('bisnisku-pinf'); lockShow('unlock') });
  for (const d of '1357') await p.click(`#lock [data-d="${d}"]`); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => document.getElementById('lock').hidden), 'PIN baru (PBKDF2) membuka setelah masa tunggu');
  await p.close();

  // 6) kunci enkripsi hilang -> data tidak disentuh, layar pemulihan tampil
  step = 'kunci hilang';
  p = await page(b, { fn: () => { if (!sessionStorage.getItem('t')) { localStorage.setItem('laporan-lapak-v2', 'enc1:Xtidakbisadibuka'); sessionStorage.setItem('t', '1') } }, arg: null });
  await p.waitForTimeout(600);
  ok(await p.evaluate(() => LOADERR === true), 'data yang tidak bisa dibuka terdeteksi');
  ok(await p.evaluate(() => !!document.getElementById('lerr') && /Pulihkan dari Google Drive/.test(document.getElementById('lerr').innerText)), 'layar pemulihan tampil');
  await p.evaluate(() => { db.days = { '2026-11-01': { omset: 1 } }; save() });
  ok(await p.evaluate(() => localStorage.getItem('laporan-lapak-v2')) === 'enc1:Xtidakbisadibuka', 'data lama tidak ditimpa');
  await p.close();

  // 7) mode browser (pratinjau, tanpa Android) tetap jalan
  step = 'browser';
  const q = await b.newPage(); q.on('pageerror', e => errors.push(step + ': ' + e.message));
  await q.goto(URL); await q.waitForTimeout(2600);
  ok(await q.evaluate(() => { db.days['2026-11-02'] = { omset: 3 }; return save() }), 'tanpa Android tetap bisa menyimpan (pratinjau/tes)');
  await q.close();

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES PENYIMPANAN LULUS');
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
