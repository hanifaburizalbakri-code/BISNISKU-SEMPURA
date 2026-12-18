// Tes batas usaha/cabang: Max boleh sampai 10 per akun; yang ke-11 ditolak dengan pesan, daftar tidak berubah. Teks paket ikut "sampai 10" di tiga bahasa.
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const errors = []; let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
async function len(p){for(let i=0;i<40;i++){try{return await p.evaluate(()=>accList().length)}catch(e){await p.waitForTimeout(250)}}throw new Error('halaman tidak siap')}
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    p.on('pageerror', e => errors.push(step + ': ' + e.message));
    p.on('dialog', d => d.accept());
    await p.goto(APP); await p.waitForTimeout(3000);
    step = 'isi ' + scheme;
    const n0 = await p.evaluate(() => accList().length);
    await p.evaluate(n => { const L = accList(); for (let i = L.length; i < 9; i++) L.push({ id: 'x' + i, name: 'Cabang ' + i }); accSave(L) }, n0);
    ok(await len(p) === 9, scheme + ': siap dengan 9 usaha/cabang');
    await p.evaluate(() => { prof(); openAcc() }); await p.waitForTimeout(300);
    await p.fill('#accn', 'Cabang ke-10'); await p.click('#acca'); await p.waitForTimeout(3500); // menambah usaha memuat ulang aplikasi
    ok(await len(p) === 10, scheme + ': usaha/cabang ke-10 masih boleh');
    await p.evaluate(() => { prof(); openAcc() }); await p.waitForTimeout(300);
    await p.fill('#accn', 'Cabang ke-11'); await p.click('#acca'); await p.waitForTimeout(300);
    ok(await len(p) === 10, scheme + ': yang ke-11 ditolak, daftar tetap 10');
    ok(await p.evaluate(() => /10/.test($('toast').textContent) && !$('toast').hidden), scheme + ': muncul pesan batas 10');
    await p.close();
  }
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(step + ': ' + e.message));
  await p.goto(APP); await p.waitForTimeout(2500);
  const fs = require('fs');
  const src = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');
  const ln = src.split('\n').find(l => l.startsWith('var D={'));
  ok(!!ln, 'tabel terjemahan ditemukan');
  const D = (() => { const t = ln.slice(6); let d = 0, q = false, e = false, k = 0; for (; k < t.length; k++) { const c = t[k]; if (q) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') q = false } else if (c === '"') q = true; else if (c === '{' || c === '[') d++; else if (c === '}' || c === ']') { d--; if (d === 0) break } } return JSON.parse(t.slice(0, k + 1)) })(); const i = D.k.indexOf('Usaha & cabang (sampai 10)');
  const mx = await p.evaluate(() => PLANS.max.f.join('|'));
  ok(/Usaha & cabang \(sampai 10\)/.test(mx) && !/tanpa batas/.test(mx), 'teks paket Max: "sampai 10", tidak ada lagi "tanpa batas"');
  ok(i > 0 && /up to 10/.test(D.en[i]) && /sehingga 10/.test(D.ms[i]), 'terjemahan Inggris dan Melayu ikut "sampai 10"');
  const j = D.k.indexOf('Batas 10 usaha/cabang per akun');
  ok(j > 0 && /10/.test(D.en[j]) && /10/.test(D.ms[j]), 'pesan batas ada di tiga bahasa');
  ok(errors.length === 0, 'tidak ada error halaman: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES CABANG LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
