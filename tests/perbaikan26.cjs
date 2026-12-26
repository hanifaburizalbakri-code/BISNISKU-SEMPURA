// Perbaikan 26 Des: tema tidak kedip saat pindah usaha, titik PIN, Analisis di atas, simpan (X + hapus), panduan, tombol hanya mendem saat ditekan, grafik tidak sempat tampil jadi.
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'); const ROOT = path.resolve(__dirname, '..');
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) }
(async () => {
  const b = await chromium.launch(), errors = [];
  const buka = async (th, st) => {
    const p = await b.newPage({ viewport: { width: 390, height: 800 } }); p.on('pageerror', e => errors.push(e.message));
    await p.route('https://bisnisku.test/**', r => { const u = new URL(r.request().url()).pathname; if (u === '/index.html') return require('./_tema_buka.cjs')(r, ROOT); const f = path.join(ROOT, u); return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' }) });
    await p.addInitScript(([th, st]) => { localStorage.setItem('bisnisku-r1', '1'); if (sessionStorage.t) return; sessionStorage.t = 1; const days = {}; for (let i = 1; i <= 28; i++) days['2026-12-' + String(i).padStart(2, '0')] = { omset: 400000 + i * 9000, modal: 150000 }; localStorage.setItem('laporan-lapak-v2', JSON.stringify({ days, sa: {}, man: {}, prof: { name: 'Warung Berkah' }, style: st, theme: th, sv: 2, onb: 1, prod: [{ id: 'a', name: 'Molen', price: 2000 }] })) }, [th, st]);
    await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2600); await p.evaluate(() => { bkSkip = true; coAuto = function () { } }); return p };
  for (const [st, th] of [['modern', 'light'], ['modern', 'dark'], ['warna', 'light'], ['warna', 'dark']]) {
    const n = st + '/' + th; let p = await buka(th, st);
    ok(await p.evaluate(() => { tab(5); return !!$('kanb').offsetWidth && !document.querySelector('.kan') }), n + ': tombol Analisis di atas Kasir, yang bawah sudah tidak ada');
    const k = await p.evaluate(() => { const a = document.querySelector('.kvs').getBoundingClientRect(), i = document.querySelector('.kvs i').getBoundingClientRect(); return Math.abs((a.y + a.height / 2) - (i.y + i.height / 2)) }); ok(k < 1, n + ': bulatan geser Kasir pas di tengah');
    await p.evaluate(() => { window.__h = 0; window.__b = 0; window.BisnisAndroid = { hapusSimpanan() { __h++; return true }, batalSimpan() { __b++ } }; dlSim('a.png') });
    await p.click('#dlx'); await p.evaluate(() => onNativeDone(true, 'a.png', 'Galeri'));
    ok(await p.evaluate(() => __b === 1 && __h === 1 && !$('dlp').classList.contains('on')), n + ': X saat menyimpan membatalkan, file telanjur jadi dibuang');
    await p.evaluate(() => { dlSim('b.png'); onNativeDone(true, 'b.png', 'Galeri') }); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !$('dlhp').hidden && /foto/.test($('dlhp').textContent)), n + ': tombol Hapus foto barusan tampil'); await p.click('#dlhp'); ok(await p.evaluate(() => __h === 2), n + ': menghapus satu kali saja');
    await p.evaluate(() => { delete window.BisnisAndroid; dlSim('c.png'); onNativeDone(true, 'c.png', 'Folder Download') }); ok(await p.evaluate(() => $('dlhp').hidden), n + ': aplikasi versi lama tidak menampilkan tombol hapus');
    ok(await p.evaluate(() => { busyOn('x', 'y'); return !document.querySelector('#busy .dlbtl') }), n + ': layar ganti akun tanpa X'); await p.close();
  }
  let p = await buka('light', 'modern'); await p.evaluate(() => { lockShow('unlock') }); for (const d of '12') await p.click(`#lock [data-d="${d}"]`); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const c = i => getComputedStyle($('lkd').children[i]).backgroundColor; return c(0) === 'rgb(255, 255, 255)' && c(3) !== c(0) }), 'titik PIN terisi sesuai angka'); await p.close();
  for (const [dari, ke] of [['modern', 'warna'], ['warna', 'modern']]) {
    p = await buka('light', dari); await p.addInitScript(() => { const L = []; new MutationObserver(() => { const v = document.documentElement && document.documentElement.getAttribute('data-style'); if (v && L[L.length - 1] !== v) { L.push(v); sessionStorage.L = L.join() } }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-style'] }) });
    await p.evaluate(k => { const L = accList(); L.push({ id: 'z1', name: 'Z' }); accSave(L); Store.write('z1', { days: {}, sa: {}, man: {}, prof: { name: 'Z' }, theme: 'dark', style: k, sv: SV, onb: 1 }); accGo('z1') }, ke); await p.waitForTimeout(3500);
    ok(await p.evaluate(() => sessionStorage.L) === ke, `pindah usaha ${dari} ke ${ke}: tidak ada tema lain di tengah`); await p.close() }
  p = await buka('light', 'modern'); await p.evaluate(() => tab(4)); await p.waitForTimeout(600);
  ok(await p.evaluate(async () => { const e = document.querySelector('#p4 button'), r = e.getBoundingClientRect(), f = (t, y) => e.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: r.x + 9, clientY: r.y + y })), w = m => new Promise(k => setTimeout(k, m)), h = () => e.classList.contains('tkn'); f('pointerdown', 5); f('pointermove', 30); await w(120); const a = h(); f('pointerup', 30); f('pointerdown', 5); await w(110); const c = h(); f('pointerup', 5); await w(250); return !a && c && !h() }), 'tombol mendem saat ditekan, tidak saat layar digeser');
  ok(await p.evaluate(() => { tab(0); return [...document.querySelectorAll('#p0 .zb-gs')].every(e => e.classList.contains('gtunggu') || e.getAnimations({ subtree: true }).length > 0) }), 'grafik langsung mulai dari nol, tidak sempat tampil jadi'); await p.close();
  p = await b.newPage({ reducedMotion: 'reduce' }); await p.close();
  ok(errors.length === 0, 'tanpa galat ' + errors[0]); await b.close(); console.log('SELESAI') })().catch(e => { console.error(e.message); process.exit(1) });
