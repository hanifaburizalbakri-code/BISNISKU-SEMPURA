// MOCKUP 22 Des: gambar rancangan baru (mockup/dasbor-baru.html), tiap layar dipotret sendiri
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const ROOT = path.resolve(__dirname, '..'); const OUT = path.join(ROOT, 'shots'); fs.rmSync(OUT,{recursive:true,force:true}); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1.5 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(ROOT, 'mockup/dasbor-baru.html')); await p.waitForTimeout(2000);
  const phs = await p.$$('.ph'); let i = 0;
  for (const el of phs) { const id = await el.evaluate(e => e.closest('section').id + (e.classList.contains('dk') ? '-gelap' : '-terang')); await el.screenshot({ path: path.join(OUT, id + '.jpg'), type: 'jpeg', quality: 80 }); i++; }
  // cek teks keluar kotak
  const over = await p.evaluate(() => [...document.querySelectorAll('.ph *')].filter(e => e.children.length===0 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow!=='visible').map(e => e.className+':'+e.textContent.slice(0,20)).slice(0,20));
  console.log('ok', i, 'err:', errs.join('|'), 'over:', JSON.stringify(over));
  await b.close(); process.exit(0);
})();
