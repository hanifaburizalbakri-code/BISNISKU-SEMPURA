// Tema Profesional: latar biru satu ukuran & diam, isi yang bergerak; batas ganti nama tetap setelah aplikasi dibuka ulang; grafik Buku.
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'); const ROOT = path.resolve(__dirname, '..');
const serve = r => { const f = path.join(ROOT, new URL(r.request().url()).pathname); fs.existsSync(f) ? r.fulfill({ contentType: /html$/.test(f) ? 'text/html; charset=utf-8' : /js$/.test(f) ? 'application/javascript' : 'font/woff2', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }) };
const er = []; const ok = (c, m) => { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m) };
async function buka(b, o) {
  const c = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 800 }, reducedMotion: o.rm ? 'reduce' : 'no-preference' }), p = await c.newPage(); p.on('pageerror', e => er.push(e.message)); await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(o => { if (localStorage.getItem('_s')) return; localStorage.setItem('_s', '1'); const days = {}, n = new Date(), q = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-'; for (let i = 1; i <= n.getDate(); i++) days[q + String(i).padStart(2, '0')] = { omset: 400000 + i * 9000, modal: i === 2 ? 900000 : 150000 }; localStorage.setItem('bisnisku-r1', '1'); localStorage.setItem('laporan-lapak-v2', JSON.stringify({ days, sa: {}, man: {}, prof: { name: 'Warung Uji' }, style: o.st || 'modern', theme: o.th || 'light', lang: o.lang, sv: 2, onb: 1, coach: { off: 1 }, prod: [{ id: 'a', name: 'Molen', price: 2000 }] })) }, o);
  await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2600); return p
}
(async () => {
  const b = await chromium.launch();
  for (const [th, w] of [['light', 390], ['dark', 320]]) {
    const p = await buka(b, { th, w, h: 700 }); await p.evaluate(() => { bkSkip = true }); const T = [];
    for (const t of [0, 1, 2, 3, 5, 4]) {
      await p.evaluate(t => tab(t), t); await p.waitForTimeout(800);
      T.push(await p.evaluate(t => { const g = $('mbg').getBoundingClientRect(), s = [...document.querySelectorAll('#p' + t + '>.ttl')].map(e => e.getBoundingClientRect())[0]; let tb = 0; const K = [...document.querySelectorAll('#hd>*,#mh,#p' + t + '>.ttl>*')].filter(e => e.offsetWidth).map(e => { if (e.id !== 'mh') return e.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }); if (t === 1) { const r = $('prev').getBoundingClientRect(); if (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) !== $('prev')) tb++ } K.forEach((a, i) => K.slice(i + 1).forEach(c => { if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 6 && a.height > 14 && c.height > 14) tb++ })); return { g: g.top + '/' + g.height, s: s ? s.top + '/' + s.height : '', over: document.documentElement.scrollWidth - innerWidth, tb } }, t));
    }
    ok(new Set(T.map(x => x.g)).size === 1, `${th} ${w}: tinggi biru sama di 6 halaman (${T[0].g})`);
    ok(new Set(T.map(x => x.s).filter(Boolean)).size === 1 && T.every(x => x.over <= 0 && !x.tb), `${th} ${w}: baris judul sejajar, tidak ada yang bertumpuk atau keluar layar`);
    const S = await p.evaluate(async () => { const o = []; for (const i of ['tg', 'tema', 'wa', 'prof', 'supc']) { openSub(i); await new Promise(r => setTimeout(r, 750)); o.push(document.querySelector('#sp-' + i + ' .subh').offsetHeight); closeSub(); await new Promise(r => setTimeout(r, 300)) } return o });
    ok(new Set(S).size === 1 && S[0] === Math.round(+T[0].g.split('/')[1]), `${th} ${w}: halaman dalam sama tingginya (${S.join()})`);
    // latar diam saat pindah, isi lama hilang dulu
    const G = await p.evaluate(async () => { const o = new Set(); let ani = 0; document.querySelector('#nav [data-t="1"]').click(); const s = performance.now(); while (performance.now() - s < 900) { await new Promise(requestAnimationFrame); const r = $('mbg').getBoundingClientRect(); o.add(r.left + '/' + r.top + '/' + r.height + '/' + getComputedStyle($('mbg')).opacity); if (document.getAnimations().some(a => a.effect.target === $('p2') || a.effect.target === $('p4'))) ani = 1 } return { n: o.size, ani, tab: document.documentElement.dataset.tab } });
    ok(G.n === 1 && G.ani && G.tab === '2', `${th} ${w}: latar tidak bergerak, isinya yang bergerak`);
    // ketuk cepat beruntun
    await p.evaluate(async () => { for (const t of [0, 3, 5, 4, 0, 5]) { document.querySelector('#nav [data-t="' + t + '"]').click(); await new Promise(r => setTimeout(r, 40)) } }); await p.waitForTimeout(1300);
    ok(await p.evaluate(() => document.documentElement.dataset.tab === '5' && [0, 1, 2, 3, 4].every(i => $('p' + i).hidden) && getComputedStyle($('p5')).opacity === '1' && !document.querySelector('.sbg2') && !document.getAnimations().some(a => /^p\d$/.test(a.effect.target && a.effect.target.id))), `${th} ${w}: ketuk cepat berhenti di menu terakhir, tidak ada sisa bayangan`);
    // pindah ke menu yang sama setelah keluar sebagian: kembali terlihat
    await p.evaluate(async () => { document.querySelector('#nav [data-t="0"]').click(); await new Promise(r => setTimeout(r, 30)); document.querySelector('#nav [data-t="5"]').click() }); await p.waitForTimeout(3200);
    ok(await p.evaluate(() => { const v = document.documentElement.dataset.tab, e = $('p' + v), n = document.querySelector('#nav [aria-current="true"]').dataset.t; return !e.hidden && getComputedStyle(e).opacity === '1' && n === v }), `${th} ${w}: batal pindah: halaman tetap terlihat dan menu cocok`);
    await p.evaluate(() => { tab(1) }); await p.waitForTimeout(700);
    ok(await p.evaluate(() => document.querySelectorAll('#c1 .hit').length >= 28 && !/NaN|undefined/.test($('c1').innerHTML)), `${th} ${w}: grafik Buku lengkap`);
    ok(await p.evaluate(() => { const l = labaHid; labaHid = () => true; build(); const t = $('c1').textContent, h = [...document.querySelectorAll('#c1 .hit')].map(x => decodeURIComponent(x.dataset.t)).join(); labaHid = l; const r = !/^.*per hari.*Margin/.test(t.replace('dan margin per hari', 'per hari')) && !/Margin/.test(h); yy = 2031; mm = 1; build(); return r && !/NaN|undefined/.test($('c1').innerHTML) }), `${th} ${w}: mode karyawan tanpa margin di grafik; bulan kosong aman`);
    await p.context().close();
  }
  for (const lang of ['en', 'ms']) { const p = await buka(b, { w: 320, h: 640, lang }); ok(await p.evaluate(async () => { for (const t of [1, 3, 5, 4]) { tab(t); await new Promise(r => setTimeout(r, 700)); if (document.documentElement.scrollWidth > innerWidth) return false; const L = [...document.querySelectorAll('#p' + t + '>.ttl>*')].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect()); if (L.some(r => r.right > innerWidth || r.left < 0) || L.some((r, i) => i && r.left < L[i - 1].right - 1)) return false } return true }), `${lang} 320px: baris judul muat`); await p.context().close() }
  let p = await buka(b, { rm: 1 }); await p.evaluate(() => document.querySelector('#nav [data-t="3"]').click()); await p.waitForTimeout(250);
  ok(await p.evaluate(() => document.documentElement.dataset.tab === '3' && !document.getAnimations().some(a => a.effect.target === $('p3'))), 'kurangi animasi: pindah langsung'); await p.context().close();
  p = await buka(b, {}); await p.evaluate(() => { db.prof.name = 'Baru'; rlUse('nama'); db.rl = {}; save() }); await p.waitForTimeout(600); await p.reload(); await p.waitForTimeout(2600);
  ok(await p.evaluate(() => rlLeft('nama') === 0), 'batas ganti nama tetap berlaku setelah aplikasi dibuka ulang dan data lama dipulihkan');
  ok(await p.evaluate(() => { db.prof.photo = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; prof(); return $('zb-us').classList.contains('foto') && getComputedStyle($('lg0')).display === 'none' }), 'foto usaha ada di gambar orang kecil, bukan di samping nama'); await p.context().close();
  p = await buka(b, { st: 'warna' }); ok(await p.evaluate(async () => { tab(3); await new Promise(requestAnimationFrame); const n = document.getAnimations().filter(a => a.effect.target && a.effect.target.parentElement === $('p3')).length; return n > 1 && getComputedStyle($('mbg')).display === 'none' && getComputedStyle($('lg0')).display !== 'none' }), 'Hitam Putih: kartu berurutan, tanpa latar biru, foto di tempat lama');
  ok(!er.length, 'tanpa error ' + er.slice(0, 2).join()); await b.close(); console.log('SEMUA TES KEPALA LULUS')
})().catch(e => { console.error(e.message); process.exit(1) });
