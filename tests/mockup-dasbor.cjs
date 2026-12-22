// MOCKUP 22 Des: gambar rancangan baru Dasbor (mockup/dasbor-baru.html) untuk dicek sebelum dikirim
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const ROOT = path.resolve(__dirname, '..'); const OUT = path.join(ROOT, 'shots'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch();
  for (const w of [1100, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2 });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.join(ROOT, 'mockup/dasbor-baru.html')); await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(OUT, 'dasbor-baru-' + w + '.jpg'), type: 'jpeg', quality: 80, fullPage: true });
    console.log('ok', w, errs.join('|'));
  }
  await b.close(); process.exit(0);
})();
