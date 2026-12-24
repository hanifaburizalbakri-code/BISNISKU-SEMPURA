// Tes: beban gambar halaman Buku. Hiasan latar yang tidak kelihatan pernah memakan memori gambar HP,
// akibatnya kepala tabel dan bagian atas Buku kadang tidak tergambar (1.0.218, Hitam Putih mode terang).
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ty, body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  for (const [style, theme] of [['foto', 'light'], ['foto', 'dark'], ['modern', 'light'], ['modern', 'dark']]) {
    const p = await b.newPage({ viewport: { width: 386, height: 858 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    p.on('pageerror', e => errors.push(e.message));
    await p.route('https://bisnisku.test/**', serve);
    await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1') });
    await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2000);
    await p.evaluate(([style, theme]) => {
      try { bkSkip = true } catch (e) { } window.PRO_TUTUP = false; db.onb = 1; db.style = style; db.theme = theme; ensureX();
      const n = new Date(); for (let i = 0; i < 52; i++) db.days[dk2(new Date(n.getFullYear(), n.getMonth(), n.getDate() - i))] = { modal: 150000, omset: 500000, ops: 40000, gaji: 50000 };
      save(); applyTheme(); build(); tab(0);
    }, [style, theme]);
    await p.waitForTimeout(700);
    const c = await p.context().newCDPSession(p); let L = [];
    c.on('LayerTree.layerTreeDidChange', e => { if (e.layers) L = e.layers });
    await c.send('DOM.enable'); await c.send('LayerTree.enable');
    await p.evaluate(() => tab(1)); await p.waitForTimeout(2500);
    const nm = (style === 'foto' ? 'Hitam Putih ' : 'Profesional ') + (theme === 'light' ? 'terang' : 'gelap');
    const s = await p.evaluate(() => [document.documentElement.dataset.style, getComputedStyle(document.body, '::before').display]);
    ok(s[0] === (style === 'foto' ? 'warna' : 'modern'), nm + ': tema terpasang');
    ok(s[1] === 'none', nm + ': hiasan latar yang tidak kelihatan tidak ikut digambar');
    const mb = Math.round(L.filter(l => l.drawsContent).reduce((a, l) => a + l.width * l.height * 9 * 4 / 1048576, 0));
    console.log('      perkiraan beban Buku ' + nm + ': ' + mb + ' MB');
    if (style === 'foto') ok(mb > 0 && mb <= 150, nm + ': beban Buku tidak lebih dari 150 MB');
    await p.close();
  }
  ok(errors.length === 0, 'tanpa error halaman' + (errors.length ? ': ' + errors[0] : ''));
  await b.close(); console.log('SEMUA TES BEBAN LAYAR LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
