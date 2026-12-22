// Tes chat support di dalam aplikasi (server tiruan): kirim teks & foto, balasan admin muncul,
// teks berbahaya tetap teks, foto dibuat ulang jadi JPEG kecil, riwayat sementara 1 jam, tanda balasan baru.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript', '.wav': 'audio/wav' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ path: f, contentType: ty }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
const SV = { msgs: [], n: 0, sends: [], down: false, imgs: {} };
function fake(route) {
  const ep = new URL(route.request().url()).pathname.split('/').pop(); let b = {};
  try { b = JSON.parse(route.request().postData() || '{}') } catch (e) { }
  const j = o => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
  if (SV.down) return route.abort();
  if (ep === 'send') { SV.sends.push(b); if (b.text === 'spam') return j({ ok: false, code: 'terlalu_sering' }); const m = { id: ++SV.n, d: 'u', t: b.text || '', at: Date.now(), f: !!b.img }; if (b.img) SV.imgs[m.id] = b.img; SV.msgs.push(m); return j({ ok: true, id: m.id, at: m.at }) }
  if (ep === 'list') return j({ ok: true, msgs: SV.msgs, jam: 1 });
  if (ep === 'img') { SV.imgCalls = (SV.imgCalls || 0) + 1; return j({ ok: false, code: 'tidak_ada' }) }
  if (ep === 'img-lama') return j(SV.imgs[b.mid] ? { ok: true, img: SV.imgs[b.mid] } : { ok: false, code: 'tidak_ada' });
  return j({ ok: false });
}
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialog bawaan: ' + d.message()); d.dismiss() });
  await p.route('https://bisnisku.test/**', serve);
  await p.route('https://bisnisku-billing.bisnisku-support.workers.dev/v1/sup/**', fake);
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1'); window.open = u => { window.__opened = u; return {} } });
  await p.goto(APP); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; db.prof = Object.assign(db.prof || {}, { name: 'Molen Hanif' }); save(); tab(4) });
  const vis = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; let x = e; while (x && x !== document.body) { if (x.hidden || getComputedStyle(x).display === 'none') return false; x = x.parentElement } return true }, sel);

  await p.click('[data-sp="sup"]'); await p.waitForTimeout(500);
  ok(await vis('#sp-supc') && /terhapus otomatis 1 jam setelah tidak ada pesan baru/.test(await p.evaluate(() => document.getElementById('scb').innerText)), 'Hubungi tim support membuka chat di dalam aplikasi + keterangan 1 jam');
  ok(await p.evaluate(() => !localStorage.getItem('bisnisku-sup')), 'belum ada kunci sebelum mengirim (tidak menyentuh server)');

  await p.fill('#sct', 'Laporan Telegram tidak masuk'); await p.click('#scs'); await p.waitForTimeout(500);
  const s0 = SV.sends[0];
  ok(s0 && s0.text === 'Laporan Telegram tidak masuk' && s0.name === 'Molen Hanif' && /Versi 04-12/.test(s0.info) && /^[0-9a-f]{32}$/.test(s0.id) && /^[0-9a-f]{64}$/.test(s0.k), 'pesan terkirim dengan nama usaha & versi, tanpa data keuangan');
  ok(!Object.keys(s0).some(k => /days|omset|sales|prod/.test(k)) && !/omset|Rp/.test(JSON.stringify(s0)), 'tidak ada angka keuangan yang ikut terkirim');
  ok(await p.evaluate(() => document.getElementById('sct').value === '' && /^\d{2}:\d{2}/.test(document.querySelector('#scb .scm.me small').textContent.trim()) && !/terhapus/.test(document.querySelector('#scb .scm.me small').textContent)), 'kolom kosong lagi, pesan tampil dengan jam kirim (tanpa tanggal hapus per pesan)');

  // teks berbahaya tetap teks
  await p.fill('#sct', '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>'); await p.click('#scs'); await p.waitForTimeout(500);
  SV.msgs.push({ id: ++SV.n, d: 'a', t: '<b onclick=alert(1)>halo</b> https://penipu.example', at: Date.now() });
  await p.evaluate(() => supFetch().then(() => supRender())); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !window.__xss && !document.querySelector('#scb script,#scb img[src="x"],#scb [onclick],#scb a')), 'kode di pesan tidak dijalankan & link tidak bisa diklik');
  ok(await p.evaluate(() => /<b onclick=alert\(1\)>halo<\/b>/.test(document.getElementById('scb').innerText)), 'balasan tampil apa adanya sebagai teks');

  // foto dibuat ulang jadi JPEG kecil
  const png = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const x = c.getContext('2d'); for (let i = 0; i < 400; i++) { x.fillStyle = 'hsl(' + i + ',70%,50%)'; x.fillRect(Math.random() * 3000, Math.random() * 2000, 200, 200) } return c.toDataURL('image/png').split(',')[1] });
  fs.writeFileSync('/tmp/_sup_big.png', Buffer.from(png, 'base64'));
  await p.setInputFiles('#scf', '/tmp/_sup_big.png'); await p.waitForTimeout(1200);
  ok(await vis('#scpv img'), 'foto siap dikirim tampil di atas kolom ketik');
  await p.click('#scs'); await p.waitForTimeout(800);
  const im = SV.sends.at(-1).img, buf = Buffer.from(im, 'base64');
  ok(buf[0] === 0xFF && buf[1] === 0xD8 && buf.length < 1024 * 1024, 'foto dikirim sebagai JPEG < 1 MB (' + Math.round(buf.length / 1024) + ' KB)');
  ok(!buf.includes(Buffer.from('Exif')), 'data EXIF/lokasi foto tidak ikut');
  fs.writeFileSync('/tmp/_sup_fake.jpg', Buffer.from('ini bukan foto <script>'));
  await p.setInputFiles('#scf', '/tmp/_sup_fake.jpg'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !SUPC.img), 'file palsu bernama .jpg ditolak');

  // batas pengiriman & tanpa internet
  await p.fill('#sct', 'spam'); await p.click('#scs'); await p.waitForTimeout(500);
  ok(/Terlalu banyak pesan/.test(await p.evaluate(() => document.getElementById('scb').innerText)) && await p.evaluate(() => { const m = [...document.querySelectorAll('#scb .scm.err')].pop(); return !!m && /spam/.test(m.innerText) && !!m.querySelector('[data-scr]') }), 'dibatasi server: pesan error jelas, pesan tetap di chat dengan Kirim ulang');
  SV.down = true; await p.fill('#sct', 'tanpa internet'); await p.click('#scs'); await p.waitForTimeout(800);
  ok(/Tidak ada internet/.test(await p.evaluate(() => document.getElementById('scb').innerText)), 'tanpa internet: diberi tahu, bisa kirim ulang');
  SV.down = false;
  ok(await p.evaluate(() => (document.getElementById('sct').getAttribute('maxlength')) === '1000'), 'panjang pesan dibatasi 1.000 huruf');

  // balasan baru saat chat tertutup -> tanda di Pengaturan
  await p.evaluate(() => { while (closeSub()); });
  SV.msgs.push({ id: ++SV.n, d: 'a', t: 'Sudah kami cek ya', at: Date.now() });
  await p.evaluate(() => { SUPC.lt = 0; supCheck() }); await p.waitForTimeout(600);
  ok(await vis('.mrow[data-sp="sup"] .supdot') && /balasan baru/.test(await p.evaluate(() => document.getElementById('spsup').textContent)), 'ada balasan: titik merah & keterangan di Pengaturan');
  await p.click('[data-sp="sup"]'); await p.waitForTimeout(600);
  ok(!(await vis('.mrow[data-sp="sup"] .supdot')) && /Sudah kami cek ya/.test(await p.evaluate(() => document.getElementById('scb').innerText)), 'buka chat: balasan terbaca, tanda hilang');

  // foto tidak diambil lagi dari server (server tidak menyimpan foto)
  ok(!SV.imgCalls, 'foto tidak pernah diminta dari server (hanya salinan kecil di HP)');
  // sesi 1 jam: pesan lama dalam sesi aktif tetap tampil, sesi yang sudah lewat 1 jam terhapus seluruhnya
  await p.evaluate(() => { const L = supCache(); L.unshift({ id: 0.5, d: 'a', t: 'pesan awal sesi', at: Date.now() - 2 * 3600e3 }); localStorage.setItem('bisnisku-supm', JSON.stringify(L)); supRender() });
  ok(/pesan awal sesi/.test(await p.evaluate(() => document.getElementById('scb').innerText)), 'masih ada pesan dalam 1 jam terakhir: seluruh percakapan tetap tampil');
  SV.msgs.length = 0;
  await p.evaluate(() => { const L = supCache().map(m => Object.assign(m, { at: Date.now() - 2 * 3600e3 })); localStorage.setItem('bisnisku-supm', JSON.stringify(L)); supRender() });
  ok(await p.evaluate(() => supCache().length === 0 && !/pesan awal sesi|Sudah kami cek ya/.test(document.getElementById('scb').innerText)), '1 jam tanpa pesan baru: chat di HP terhapus otomatis');

  // tombol WhatsApp support sudah dihapus, nomor tidak ada lagi di aplikasi; Email dan FAQ tetap ada
  ok(await p.evaluate(() => !document.getElementById('scw') && !document.getElementById('supw') && !/6288901178824|wa\.me\/628/.test(document.documentElement.outerHTML)), 'tombol dan nomor WhatsApp support sudah dihapus');
  ok(await p.evaluate(() => !!document.getElementById('scm') && !!document.getElementById('scq')), 'Email dan FAQ tetap ada');
  await p.click('#scq'); await p.waitForTimeout(400);
  ok(await vis('#sp-sup') && await vis('#supf'), 'FAQ & cara lama tetap bisa dibuka');

  ok(!errors.length, 'tanpa error halaman' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('SEMUA TES SUPPORT LULUS'); await b.close();
})().catch(e => { console.error(e.message); process.exit(1) });
