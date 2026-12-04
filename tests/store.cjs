// Tes lapisan data Store (Tahap 3): revisi, tulis tanpa perubahan, gagal tulis, ekspor semua usaha, event, usaha baru.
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
const fakeNative = () => {
  const b64e = s => btoa(unescape(encodeURIComponent(s))), b64d = s => decodeURIComponent(escape(atob(s)));
  window.BisnisAndroid = { enc: s => window.__encFail ? null : 'K' + b64e(s), dec: s => { try { return b64d(s.slice(1)) } catch (e) { return '' } }, installTime: () => Date.now(), setBars: () => { }, bioAvailable: () => false };
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  p.on('dialog', d => d.accept()); await require('./_dlg.cjs').autoYes(p);
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(fakeNative);
  await p.addInitScript(d => { if (!sessionStorage.getItem('t')) { localStorage.setItem('laporan-lapak-v2', d); localStorage.setItem('laporan-lapak-v2::cb', JSON.stringify({ days: { '2026-10-02': { omset: 5 } }, sa: {}, man: {}, sv: 2 })); localStorage.setItem('bisnisku-akun', JSON.stringify([{ id: 'utama', name: 'Utama' }, { id: 'cb', name: 'Cabang' }])); sessionStorage.setItem('t', '1') } }, JSON.stringify({ days: { '2026-10-01': { omset: 100 } }, sa: {}, man: {} }));
  await p.goto(APP); await p.waitForTimeout(2600);

  step = 'revisi';
  const r0 = await p.evaluate(() => db._m.rev);
  ok(r0 >= 1, 'data punya nomor revisi (_m.rev)');
  ok(await p.evaluate(() => /^d[0-9a-f]{16}$/.test(Store.device()) && Store.device() === localStorage.getItem('bisnisku-dev')), 'ID perangkat acak dan tetap');
  ok(await p.evaluate(() => { const r = db._m.rev; save(); save(); return db._m.rev === r }), 'simpan tanpa perubahan tidak menulis ulang (revisi tetap)');
  ok(await p.evaluate(() => { const r = db._m.rev; db.days['2026-10-03'] = { omset: 7 }; save(); return db._m.rev === r + 1 && Store.read('utama')._m.rev === r + 1 }), 'perubahan menaikkan revisi dan tersimpan');

  step = 'gagal';
  ok(await p.evaluate(() => { const r = db._m.rev; window.__encFail = true; db.days['2026-10-04'] = { omset: 9 }; const x = save(); window.__encFail = false; return x === false && db._m.rev === r }), 'gagal tulis: revisi tidak naik');
  ok(await p.evaluate(() => save() && Store.read('utama').days['2026-10-04'].omset === 9), 'tulis ulang berhasil setelah normal');

  step = 'event';
  ok(await p.evaluate(() => { const ev = []; Store.on(e => ev.push(e)); db.days['2026-10-05'] = { omset: 1 }; save(); return ev.length === 1 && ev[0].type === 'write' && ev[0].id === 'utama' }), 'Store memberi tahu setiap perubahan (siap untuk sinkron)');

  step = 'ekspor';
  ok(await p.evaluate(() => { const o = Store.exportAll(db); return Object.keys(o.data).sort().join() === 'cb,utama' && JSON.parse(o.data.cb).days['2026-10-02'].omset === 5 && o.aktif === 'utama' }), 'ekspor berisi semua usaha');

  step = 'usaha baru';
  await p.evaluate(() => { openAcc(); window.__mk = 1 }); await p.fill('#accn', 'Toko Baru'); await p.click('#acca'); await p.waitForFunction(() => !window.__mk && typeof db === 'object' && !!db && !!db.prof, null, { timeout: 30000 }); await p.waitForTimeout(800);
  ok(await p.evaluate(() => Store.list().length === 3 && db.prof.name === 'Toko Baru' && localStorage.getItem(Store.key(Store.active())).startsWith('enc1:')), 'usaha baru dibuat lewat Store dan terenkripsi');
  ok(await p.evaluate(() => Store.read('utama').days['2026-10-05'].omset === 1), 'data usaha lama tidak tersentuh');

  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES STORE LULUS');
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
