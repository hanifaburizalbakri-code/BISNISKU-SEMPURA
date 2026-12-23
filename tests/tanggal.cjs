// tanggal tahun ini tampil tanpa tahun; tanggal tahun lain wajib pakai tahun
const { chromium } = require((process.env.LIBNM ? process.env.LIBNM + '/' : '') + 'playwright'); const path = require('path'), fs = require('fs'); const ROOT = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.route('https://bisnisku.test/**', r => { const f = path.join(ROOT, new URL(r.request().url()).pathname); fs.existsSync(f) ? r.fulfill({ status: 200, contentType: f.endsWith('.html') ? 'text/html' : 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }) });
  await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(1500);
  const h = await p.evaluate(() => { const y = new Date().getFullYear(); return { y, ini: fmtD(y + '-01-03'), lalu: fmtD((y - 1) + '-01-03'), depan: fmtD((y + 1) + '-12-31') } });
  const cek = (c, m) => { if (!c) { console.log('GAGAL: ' + m, JSON.stringify(h)); process.exit(1) } console.log('  ok ', m) };
  cek(h.ini === '3 Jan', 'tahun ini tanpa tahun');
  cek(h.lalu === '3 Jan ' + (h.y - 1), 'tahun lalu pakai tahun');
  cek(h.depan === '31 Des ' + (h.y + 1), 'tahun depan pakai tahun');
  console.log('SEMUA TES TANGGAL LULUS'); await b.close();
})();
