// Yang diuji di sini robot biasa di HP (AI dimatikan). Robot dibantu AI diuji di robotai.cjs.
// Tes obrolan santai: sapaan berhuruf dobel, keluhan, isengan, soal muka robot, belum gaji; pertanyaan usaha tidak ikut tertangkap.
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'); const ROOT = path.resolve(__dirname, '..'), errors = [];
const T = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript' }; const ok = (c, m) => { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', r => { const f = path.join(ROOT, new URL(r.request().url()).pathname); fs.existsSync(f) ? r.fulfill({ status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }) });
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1'); localStorage.setItem('bisnisku-ai', '{"tamu":0}') }); await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2300);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); for (let i = 0; i < 20; i++) { const d = new Date(); d.setDate(d.getDate() - i); db.days[dk(d)] = { omset: 500000, pegawai: 60000 } } save(); botOpen() });
  const tanya = async q => { await p.evaluate(q => chatAsk(q), q); await p.waitForTimeout(1000); return p.evaluate(() => [...document.querySelectorAll('#chat .msg.b')].pop().textContent) };
  const KASUS = [['haii', /Selamat/], ['halooo bree', /Selamat/], ['gimana sih masa nggak paham', /maaf/i], ['lu knp bree kok kya panik?', /panik|kepikiran|santai/], ['kan gua belum gaji karyawan', /belum dibayar.*(Laba|laba)/], ['lu udah makan belum', /angka/], ['lu jomblo ya', /robot/], ['siapa nama lu', /asisten Bisnisku/], ['gabut nih', /gabut/]];
  for (const [q, re] of KASUS) { const a = await tanya(q); ok(re.test(a), q + ' -> ' + a.slice(0, 90)) }
  for (const q of ['gaji pegawai bulan ini berapa', 'untung bulan ini berapa', 'kenapa omset turun', 'gimana kondisi usahaku', 'omset hari ini berapa']) { const a = await tanya(q); ok(!/belum dibayar|maaf|kepikiran|santai|hadir|gabut/i.test(a), q + ' -> tetap dijawab angka: ' + a.slice(0, 70)) }
  ok(!errors.length, 'tanpa error halaman ' + errors); console.log('SEMUA TES GAUL LULUS'); await b.close()
})().catch(e => { console.log(e.message, errors); process.exit(1) });
