// Laporan Telegram cabang yang tidak dibuka: dititipkan ke server sebelum pindah cabang; jaringan putus = tetap di cabang ini + pesan; "Tetap pindah" = disusulkan.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..'), errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-itg', 'access-control-allow-methods': 'POST' };
const ID = i => (i % 16).toString(16) + String(i).padStart(2, '0').repeat(15) + 'a';
const nm = i => 'CABANG ' + i, kode = i => i ? 'c' + i : 'utama';
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage();
  let S = [], mode = 'normal'; p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', r => { const f = path.join(ROOT, new URL(r.request().url()).pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : undefined }) : r.fulfill({ status: 404, body: '' }) });
  await p.route('**/v1/**', async r => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    const u = r.request().url(), j = JSON.parse(r.request().postData() || '{}'); if (!/\/v1\/tg\//.test(u)) return r.fulfill({ headers: H, contentType: 'application/json', body: '{"ok":false}' });
    if (mode === 'putus') return r.abort(); if (mode === 'gantung') return;
    if (mode === 'pelan') await new Promise(z => setTimeout(z, 1500));
    const pt = u.split('/').pop(); if (mode === 'tolak') return r.fulfill({ headers: H, contentType: 'application/json', body: '{"ok":false,"code":"perlu_max"}' });
    S.push({ p: pt, n: j.name, id: j.id, t: j.text || '', emp: j.emp }); return r.fulfill({ headers: H, contentType: 'application/json', body: '{"ok":true}' }).catch(() => { });
  });
  const URL0 = 'https://bisnisku.test/index.html', buka = async () => { await p.waitForFunction(() => !window.__lama && typeof accActive === 'function' && document.readyState === 'complete', null, { timeout: 20000 }); await p.waitForTimeout(700) };
  await p.goto(URL0); await p.waitForTimeout(2500);
  const siap = async (chats = 1) => {
    await p.evaluate(([ch, L]) => { WIPED = true; accSave(L.map(x => ({ id: x[0], name: x[1] }))); lss('bisnisku-lapt', null); lss('bisnisku-tgq', null);
      L.forEach(x => Store.write(x[0], { days: {}, sa: {}, man: {}, prof: { name: x[1] }, onb: 1, sv: SV, tgr: { on: true, t: '23:58', id: x[2], k: 'd'.repeat(64), chats: ch ? [{ c: '77', n: 'Bos', at: 1 }] : [] } })); Store.setActive('utama'); window.__lama = 1; location.reload() }, [chats, [...Array(10)].map((_, i) => [kode(i), nm(i), ID(i)])]);
    await buka(); S = [];
  };
  const isi = v => p.evaluate(v => { db.days[todayK()] = { omset: v }; save() }, v);
  const pindah = async i => { await p.evaluate(id => { window.__lama = 1; accGo(id) }, kode(i)) };
  const aktif = () => p.evaluate(() => accActive() + '|' + db.prof.name);
  const rp = v => new RegExp(v.toLocaleString('id-ID').replace(/\./g, '\\.'));

  console.log('— 10 cabang, tiap cabang diisi lalu langsung pindah');
  await siap();
  for (let i = 0; i < 10; i++) { await isi(100000 + i * 1000); await pindah((i + 1) % 10); await buka(); ok(await aktif() === kode((i + 1) % 10) + '|' + nm((i + 1) % 10), 'pindah ke ' + nm((i + 1) % 10)) }
  for (let i = 0; i < 10; i++) { const x = S.filter(s => s.p === 'simpan' && s.id === ID(i) && !s.emp); ok(x.length > 0 && x.every(s => s.n === nm(i) && rp(100000 + i * 1000).test(s.t)), nm(i) + ': laporannya sampai ke server dengan nama dan angka sendiri') }
  ok([...Array(10)].every((_, i) => S.some(s => s.p === 'cfg' && s.id === ID(i))), 'jam kirim 10 cabang tercatat di server');
  ok(await p.evaluate(() => accList().every((x, i) => Store.read(x.id).days[todayK()].omset === 100000 + i * 1000)), 'data 10 cabang tetap terpisah');

  console.log('— sudah dititipkan: langsung pindah');
  S = []; await p.waitForTimeout(2500); S = []; let t = Date.now(); await pindah(1); ok(await p.evaluate(() => !document.getElementById('busy') || document.getElementById('busy').hidden), 'tanpa layar loading tambahan'); await buka(); ok(!S.some(s => s.p === 'simpan' && s.id === ID(0)), 'tidak dititipkan dua kali');

  console.log('— internet lambat: ada loading, lalu pindah');
  mode = 'pelan'; await isi(222000); await pindah(2); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !document.getElementById('busy').hidden && /Menyimpan catatan terakhir/.test(document.getElementById('bzt').textContent)), 'loading "Menyimpan catatan terakhir" tampil'); ok(await p.evaluate(() => { accGo('c5'); return accActive() }) === 'c1', 'ketukan kedua saat loading diabaikan');
  await buka(); ok(await aktif() === 'c2|' + nm(2) && S.some(s => s.p === 'simpan' && s.id === ID(1) && rp(222000).test(s.t)), 'titipan sampai dulu, baru pindah');

  for (const m of ['putus', 'gantung', 'offline']) {
    console.log('— jaringan ' + m); mode = 'normal'; await siap(); mode = m === 'offline' ? 'putus' : m; if (m === 'offline') await p.evaluate(() => Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }));
    await isi(333000); await pindah(3); await p.waitForFunction(() => { const d = document.getElementById('dlg'); return d && !d.hidden }, null, { timeout: 12000 }); await p.waitForTimeout(300);
    const d = await p.evaluate(() => ({ t: document.querySelector('#dlg').innerText, a: accActive(), n: db.prof.name, o: db.days[todayK()].omset, s: Store.read('utama').days[todayK()].omset, b: !!document.getElementById('busy') && !document.getElementById('busy').hidden }));
    ok(d.a === 'utama' && d.n === nm(0) && d.o === 333000 && d.s === 333000 && !d.b, m + ': tetap di cabang sebelumnya, catatan aman, loading tertutup'); ok(/Belum bisa pindah cabang/.test(d.t) && /lemah atau terputus/.test(d.t) && /Coba lagi/.test(d.t) && /Tetap pindah/.test(d.t), m + ': pesan jelas');
    if (m === 'putus') { mode = 'normal'; await p.click('#dlg [data-v="1"]'); await buka(); ok(await aktif() === 'c3|' + nm(3) && S.some(s => s.p === 'simpan' && s.id === ID(0) && rp(333000).test(s.t)), 'Coba lagi setelah internet kembali: titipan sampai, lalu pindah') }
    if (m === 'gantung') { S = []; mode = 'putus'; await p.click('#dlg [data-v="2"]'); await buka(); ok(await aktif() === 'c3|' + nm(3), 'Tetap pindah: cabang tujuan terbuka'); ok(await p.evaluate(() => tgqBaca().some(x => x.p === 'simpan')), 'titipan tertunda tersimpan di HP');
      mode = 'normal'; await p.evaluate(() => { TGS.qk = 0; window.dispatchEvent(new Event('online')) }); await p.waitForTimeout(3500); const x = S.filter(s => s.p === 'simpan' && s.id === ID(0)); ok(x.length > 0 && x.every(s => s.n === nm(0) && rp(333000).test(s.t)), 'internet kembali: laporan cabang lama disusulkan dari cabang lain, namanya benar'); ok(await p.evaluate(() => tgqBaca().length === 0), 'antrean kosong lagi');
      await p.evaluate(() => { tgqTulis([{ a: 'akunlain', p: 'simpan', t: Date.now(), k: 'x', v: 'x', b: { id: 'f'.repeat(32), date: todayK(), text: 'RAHASIA' } }]); tgqKirim() }); await p.waitForTimeout(800); ok(!S.some(s => /RAHASIA/.test(s.t)) && await p.evaluate(() => tgqBaca().length === 0), 'titipan akun lain tidak pernah dikirim, langsung dibuang') }
    if (m === 'offline') { await p.click('#dlg .dlxx'); await p.waitForTimeout(400); ok(await aktif() === 'utama|' + nm(0), 'ditutup dengan X: tetap di cabang ini') }
  }
  console.log('— yang tidak perlu menunggu');
  mode = 'normal'; await siap(0); mode = 'putus'; await isi(5000); await pindah(4); await buka(); ok(await aktif() === 'c4|' + nm(4), 'belum ada penerima Telegram: pindah biasa walau tanpa internet');
  mode = 'normal'; await siap(); mode = 'tolak'; await isi(6000); await pindah(4); await buka(); ok(await aktif() === 'c4|' + nm(4), 'server menolak (bukan soal jaringan): tidak menahan pengguna');
  ok(errors.length === 0, 'tidak ada error halaman: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES TITIP CABANG LULUS');
})().catch(e => { console.error(e.message, errors.join(' | ')); process.exit(1) });
