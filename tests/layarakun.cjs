// Layar "menyiapkan akun" (ganti akun, pulihkan data): logo dan pop-up harus benar-benar terlihat di atas alas polos, di dua tema, terang & gelap; isi akun lama tidak boleh tembus.
const { chromium } = require('playwright');
const path = require('path'), APP = 'file://' + path.resolve(__dirname, '..', 'index.html'), errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  for (const [st, th] of [['modern', 'light'], ['modern', 'dark'], ['warna', 'light'], ['warna', 'dark']]) for (const jln of ['ganti akun', 'pulihkan data']) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), N = (st === 'modern' ? 'Profesional' : 'Hitam Putih') + ' ' + th + ', ' + jln + ': ';
    p.on('pageerror', e => errors.push(N + e.message)); await p.goto(APP); await p.waitForTimeout(2500);
    await p.evaluate(([st, th]) => { db.onb = 1; db.prof = { name: 'AKUN LAMA' }; db.style = st; db.theme = th; save(); lookNext(db); WIPED = true }, [st, th]); await p.reload(); await p.waitForTimeout(3500);
    const kena = (x, y, s) => p.evaluate(([x, y, s]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest(s)) }, [x, y, s]);
    await p.evaluate(j => { tab(4); cvNow(j === 'ganti akun' ? 'Menyiapkan akun' : 'Mengembalikan data dari Google Drive', j === 'ganti akun' ? 'a@b.c' : '') }, jln); await p.waitForTimeout(1300);
    const k = await p.evaluate(() => { const r = document.querySelector('#spl .spi').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] });
    ok(await kena(k[0], k[1], '#spl .spi'), N + 'logo terlihat');
    ok(await kena(60, 60, '#spl') && await kena(195, 800, '#spl') && await kena(360, 420, '#spl'), N + 'Pengaturan akun lama tertutup');
    // gambar aslinya: ada biru logo di tengah, bukan polos
    const biru = await p.evaluate(async d => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const a = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let q = 0; q < a.length; q += 4) if (a[q + 2] > 120 && a[q + 2] > a[q] + 60 && a[q + 2] > a[q + 1] + 60) n++; return n }, (await p.screenshot({ clip: { x: k[0] - 50, y: k[1] - 50, width: 100, height: 100 } })).toString('base64'));
    ok(biru > 2000, N + 'logo benar-benar tergambar (' + biru + ' titik)');
    if (jln === 'ganti akun') {
      await p.evaluate(() => { window.__j = null; ask('Akun ini belum punya data Bisnisku', 'a@b.c belum pernah menyimpan data Bisnisku.', 'Mulai dari kosong', 'warn').then(v => window.__j = v) }); await p.waitForTimeout(700);
      for (const v of ['1', '0']) { const r = await p.evaluate(v => { const q = [...document.querySelectorAll('#dlg .dlbt button')].find(x => x.dataset.v === v).getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2] }, v); ok(await kena(r[0], r[1], '#dlg .dlbt'), N + 'tombol pop-up ' + (v === '1' ? 'Mulai dari kosong' : 'Batal') + ' terlihat & bisa diketuk') }
      await p.click('#dlg .dlbt [data-v="0"]'); await p.waitForTimeout(100); ok(await p.evaluate(() => window.__j) === false, N + 'Batal berfungsi');
      await p.evaluate(() => cvOff()); await p.waitForTimeout(500); ok(!(await kena(195, 800, '#spl')) && await p.evaluate(s => getComputedStyle(document.body).isolation === (s === 'modern' ? 'isolate' : 'auto'), st), N + 'kembali ke tampilan biasa, latar kepala tetap di tempatnya');
    }
    await c.close();
  }
  ok(errors.length === 0, 'tidak ada error halaman: ' + errors.join(' | ')); await b.close(); console.log('SEMUA TES LAYAR AKUN LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
