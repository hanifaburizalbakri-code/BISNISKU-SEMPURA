// Tes mic: diam = mati sendiri, sambungan putus (kode 11) pulih sendiri, gelombang rata saat diam/bising dan ikut suara saat bicara.
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'); const ROOT = path.resolve(__dirname, '..'), errors = [];
const T = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript' }; const ok = (c, m) => { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', r => { const f = path.join(ROOT, new URL(r.request().url()).pathname); fs.existsSync(f) ? r.fulfill({ status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }) });
  await p.addInitScript(() => localStorage.setItem('bisnisku-r1', '1')); await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2300);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); save(); window.M = []; window.BisnisAndroid = { listen: () => M.push('l'), stopListen: () => M.push('s'), cancelListen: () => M.push('c') }; botOpen() });
  const W = n => p.waitForTimeout(n), n = () => p.evaluate(() => M.filter(x => x === 'l').length), end = e => p.evaluate(e => onNativeSpeechEnd(e), e);
  const tinggi = s => p.evaluate(s => Math.max(...[...document.querySelector(s).children].map(x => +(/scaleY\(([\d.]+)\)/.exec(x.style.transform) || [0, 0])[1])), s);
  const suara = async (v, ms, kata) => { for (let i = 0; i < ms / 80; i++) { await p.evaluate(([v, k]) => { if (k) onNativeSpeech(k, false); onNativeRms(v) }, [v[i % v.length], kata]); await W(80) } };
  console.log('— mic di obrolan'); await p.click('#cqm'); await W(300);
  await suara([2, 7, 9, 3], 1200); ok(await tinggi('#cqw') === 0, 'belum ngomong (walau sekitar bising): gelombang rata');
  await suara([4.5, 5, 4.8], 900, 'omset'); const pelan = await tinggi('#cqw'); await suara([7, 9, 8], 900, 'omset hari'); const keras = await tinggi('#cqw'); ok(pelan > 0 && keras > pelan + .2, 'pelan ' + pelan + ', keras ' + keras + ': ikut suara asli');
  await W(500); ok(await tinggi('#cqw') === 0, 'berhenti: rata lagi');
  await p.evaluate(() => { CM.part = '' }); await end(null); await W(400); ok(await p.evaluate(() => $('cql').hidden), 'diam: mic mati sendiri, tidak menyambung terus');
  let a = await n(); await W(1500); ok(await n() === a, 'sesudah mati tidak menyala sendiri');
  await p.click('#cqm'); await W(200); a = await n(); await end('Mic bermasalah (kode 11). Coba lagi sebentar.'); await W(700); ok(await n() === a + 1 && !(await p.evaluate(() => /kode/.test(document.body.innerText))), 'terputus (kode 11): disambung lagi diam-diam');
  await p.evaluate(() => onNativeSpeech('omset hari ini 500 ribu', true)); await end(null); await W(400); await end(null); await W(200); ok(await p.evaluate(() => $('cql').hidden && /omset hari ini 500 ribu/.test($('cq').value)), 'ucapan masuk kolom ketik');
  await p.evaluate(() => { $('cq').value = '' }); for (let i = 0; i < 4; i++) { await p.click('#cqm'); await W(120); await p.click('#cqx'); await W(80); await end(null) } await p.click('#cqm'); await W(200); ok(await p.evaluate(() => CM.on), 'buka-tutup mic 5 kali cepat: tetap jalan'); await p.click('#cqx'); ok(await p.evaluate(() => M[M.length - 1] === 'c'), 'tutup: mic benar-benar dimatikan');
  console.log('— Catat pakai suara'); await p.evaluate(() => { botClose(); openSheet() }); await W(500);
  await suara([2, 8, 9], 800); ok(await tinggi('#sh .vwave') === 0, 'belum ngomong: gelombang rata'); await suara([8, 9], 700, 'omset'); ok(await tinggi('#sh .vwave') > .4, 'bicara: gelombang naik');
  await p.click('#mbig'); await W(150); ok(await p.evaluate(() => $('sh').dataset.vs === 'idle') && await tinggi('#sh .vwave') === 0, 'dipencet saat mendengarkan: berhenti, rata'); await end('Mic bermasalah (kode 11). Coba lagi sebentar.'); ok(!(await p.evaluate(() => /kode 11/.test($('mst').textContent))), 'balasan telat diabaikan');
  a = await n(); await p.click('#mbig'); await W(200); ok(await n() === a + 1, 'dipencet lagi: langsung mendengarkan');
  await p.evaluate(() => { VS.items = []; VS.heard = false; $('mtr').innerHTML = '' }); a = await n(); await end(null); await W(900); ok(await n() === a && await p.evaluate(() => $('sh').dataset.vs === 'idle'), 'diam: berhenti sendiri');
  ok(!errors.length, 'tanpa error halaman ' + errors); console.log('SEMUA TES MIC LULUS'); await b.close()
})().catch(e => { console.log(e.message, errors); process.exit(1) });
