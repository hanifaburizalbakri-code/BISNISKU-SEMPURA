// Tes mic: diam tidak menutup panel, sambungan putus (kode 11) pulih sendiri, balasan telat diabaikan, gelombang ikut suara asli.
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'); const ROOT = path.resolve(__dirname, '..'), errors = [];
const T = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript' }; const ok = (c, m) => { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', r => { const f = path.join(ROOT, new URL(r.request().url()).pathname); fs.existsSync(f) ? r.fulfill({ status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }) });
  await p.addInitScript(() => localStorage.setItem('bisnisku-r1', '1')); await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2300);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); save(); window.M = []; window.BisnisAndroid = { listen: () => M.push('l'), stopListen: () => M.push('s'), cancelListen: () => M.push('c') }; botOpen() });
  const W = n => p.waitForTimeout(n), n = () => p.evaluate(() => M.filter(x => x === 'l').length), tinggi = s => p.evaluate(s => [...document.querySelector(s).children].map(x => parseFloat(x.style.height) || 0), s), end = e => p.evaluate(e => onNativeSpeechEnd(e), e);
  const suara = async (v, ms) => { for (let i = 0; i < ms / 80; i++) { await p.evaluate(v => onNativeRms(v), v[i % v.length]); await W(80) } };
  console.log('— mic di obrolan'); await p.click('#cqm'); await W(300);
  await suara([-2, -1.8, -2, -1.5, -.9], 1500); ok(Math.max(...await tinggi('#cqw')) < 6, 'diam: gelombang rata, tidak naik turun');
  await suara([1, 2, 1.5], 900); const pelan = Math.max(...await tinggi('#cqw')); await suara([7, 9, 8], 900); const keras = Math.max(...await tinggi('#cqw')); ok(pelan > 6 && keras > pelan + 8, 'pelan ' + pelan + 'px, keras ' + keras + 'px: ikut keras-pelannya suara');
  await suara([-2], 2700); ok(Math.max(...await tinggi('#cqw')) < 6, 'berhenti bicara: rata lagi');
  let a = await n(); await end(null); await W(450); ok(await p.evaluate(() => !$('cql').hidden) && await n() === a + 1, 'tidak ngomong: panel tetap terbuka dan tetap mendengarkan');
  for (let i = 0; i < 6; i++) { await end(null); await W(400) } ok(await p.evaluate(() => !$('cql').hidden && CM.jeda && /belum dengar.*Ketuk mic/.test($('cqt').textContent)), 'diam terlalu lama: mic istirahat, panel tidak menutup');
  await p.click('#cqo'); await W(150); await suara([8, 9, 7], 1500); await p.evaluate(() => cmJeda()); await W(30); const g0 = Math.max(...await tinggi('#cqw')); await suara([9], 600); ok(g0 <= 4 && Math.max(...await tinggi('#cqw')) <= 4, 'mic istirahat: gelombang langsung rata dan tetap rata');
  a = await n(); await p.click('#cqo'); await W(200); ok(await n() === a + 1 && await p.evaluate(() => !CM.jeda), 'ketuk mic: lanjut mendengarkan');
  a = await n(); await end('Mic bermasalah (kode 11). Coba lagi sebentar.'); await W(700); ok(await n() === a + 1 && !(await p.evaluate(() => /kode/.test(document.body.innerText))), 'terputus (kode 11): disambung lagi diam-diam');
  await p.evaluate(() => onNativeSpeech('omset hari ini 500 ribu', true)); await end(null); await W(400); await end(null); await W(200); ok(await p.evaluate(() => $('cql').hidden && /omset hari ini 500 ribu/.test($('cq').value)), 'ucapan masuk kolom ketik');
  await p.evaluate(() => { $('cq').value = '' }); for (let i = 0; i < 4; i++) { await p.click('#cqm'); await W(120); await p.click('#cqx'); await W(80); await end(null) } await p.click('#cqm'); await W(200); ok(await p.evaluate(() => CM.on && !CM.jeda), 'buka-tutup mic 5 kali cepat: tetap jalan'); await p.click('#cqx'); ok(await p.evaluate(() => M[M.length - 1] === 'c'), 'tutup panel: mic benar-benar dimatikan');
  a = await n(); await W(1500); ok(await n() === a, 'setelah ditutup mic tidak menyala sendiri');
  console.log('— Catat pakai suara'); await p.evaluate(() => { botClose(); openSheet() }); await W(500);
  await suara([-2, -1.7], 1200); ok(Math.max(...await tinggi('#sh .vwave')) < 6, 'diam: gelombang rata'); await suara([8, 9], 700); ok(Math.max(...await tinggi('#sh .vwave')) > 20, 'bicara: gelombang naik');
  a = await n(); await end(null); await W(450); ok(await n() === a + 1 && await p.evaluate(() => $('sh').dataset.vs === 'on'), 'tidak ngomong: tetap mendengarkan');
  await p.click('#mbig'); await W(150); ok(await p.evaluate(() => $('sh').dataset.vs === 'idle'), 'mic dipencet saat mendengarkan: berhenti'); await end('Mic bermasalah (kode 11). Coba lagi sebentar.'); ok(!(await p.evaluate(() => /kode 11/.test($('mst').textContent))), 'balasan telat dari sesi lama diabaikan');
  a = await n(); await p.click('#mbig'); await W(200); ok(await n() === a + 1 && await p.evaluate(() => $('sh').dataset.vs === 'on'), 'dipencet lagi: langsung mendengarkan'); await p.evaluate(() => onNativeSpeech('omset 70 ribu', true)); ok(await p.evaluate(() => VS.items.length === 1), 'ucapan kebaca');
  await p.evaluate(() => closeSheet()); a = await n(); await W(900); ok(await n() === a, 'lembar ditutup: mic mati');
  ok(!errors.length, 'tanpa error halaman ' + errors); console.log('SEMUA TES MIC LULUS'); await b.close()
})().catch(e => { console.log(e.message, errors); process.exit(1) });
