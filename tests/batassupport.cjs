// Tes chat support di dalam aplikasi (server tiruan): kirim teks & foto, balasan admin muncul,
// teks berbahaya tetap teks, foto dibuat ulang jadi JPEG kecil, riwayat sementara 1 jam, tanda balasan baru.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript', '.wav': 'audio/wav' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ path: f, contentType: ty }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
// Tes batas pesan support per paket: sisa jatah, terkunci + menit, reset, pop-up upgrade, tanpa tombol WhatsApp.
const SV = { sends: [], mode: 'ok', sisa: 4, n: 0, msgs: [] };
function fake(route) {
  const ep = new URL(route.request().url()).pathname.split('/').pop(); let b = {};
  try { b = JSON.parse(route.request().postData() || '{}') } catch (e) { }
  const j = o => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
  if (ep === 'send') {
    SV.sends.push(b);
    if (SV.mode === 'penuh') return j({ ok: false, code: 'terlalu_sering', paket: SV.paket || 'free', lim: 5, tunggu: 12 });
    const id = ++SV.n; SV.msgs.push({ id, d: 'u', t: b.text || '', at: Date.now() }); return j({ ok: true, id, at: Date.now(), paket: 'free', lim: 5, sisa: SV.sisa, pulih: Date.now() + 40 * 60000 });
  }
  if (ep === 'list') return j({ ok: true, msgs: SV.msgs, jam: 1 });
  return j({ ok: false });
}
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialog bawaan: ' + d.message()); d.dismiss() });
  await p.route('https://bisnisku.test/**', serve);
  await p.route('https://bisnisku-billing.bisnisku-support.workers.dev/v1/sup/**', fake);
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1') });
  await p.goto(APP); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; save(); tab(4) });
  await p.click('[data-sp="sup"]'); await p.waitForTimeout(500);
  const txt = s => p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : '' }, s);
  const hid = s => p.evaluate(s => { const e = document.querySelector(s); return !e || e.hidden }, s);
  ok(await p.evaluate(() => document.getElementById('sct').placeholder) === 'Tulis semua dalam 1 pesan', 'placeholder pendek: Tulis semua dalam 1 pesan');
  ok(await hid('#scsl'), 'jatah masih banyak: tidak ada tulisan sisa');
  ok(await p.evaluate(() => !document.getElementById('scw') && !document.getElementById('supw') && !/6288901178824/.test(document.documentElement.outerHTML)), 'tombol & nomor WhatsApp support tidak ada');
  // sisa 2 -> tulisan kecil muncul
  SV.sisa = 2; await p.fill('#sct', 'satu'); await p.click('#scs'); await p.waitForTimeout(600);
  ok(!(await hid('#scsl')) && /Sisa 2 pesan jam ini/.test(await txt('#scsl')), 'sisa 2: muncul "Sisa 2 pesan jam ini"');
  ok(SV.sends[0] && 'ent' in SV.sends[0] && 'sig' in SV.sends[0], 'status langganan ikut dikirim ke server');
  // sisa 0 -> terkunci
  SV.sisa = 0; await p.fill('#sct', 'dua'); await p.click('#scs'); await p.waitForTimeout(600);
  ok(/Jatah pesan habis\. Kamu bisa kirim lagi dalam (39|40) menit\./.test(await txt('#scb')), 'jatah habis: tulisan merah di bawah chat dengan menit');
  ok(await p.evaluate(() => /Tunggu (39|40) menit lagi/.test(document.getElementById('sct').placeholder) && document.getElementById('sct').readOnly), 'kolom terkunci + "Tunggu N menit lagi"');
  ok(await hid('#scsl'), 'saat terkunci tulisan sisa hilang');
  // memaksa kirim -> pop-up upgrade
  const n0 = SV.sends.length; await p.click('#scs'); await p.waitForTimeout(500);
  ok(SV.sends.length === n0, 'saat terkunci tidak ada pesan dikirim ke server');
  const pop = await p.evaluate(() => document.body.innerText);
  ok(/Jatah pesan Free habis/.test(pop) && /Pro dapat 20 pesan per jam, Max 40 pesan per jam/.test(pop), 'pop-up upgrade Free menyebut Pro 20 dan Max 40');
  // reset: waktu lewat
  await p.evaluate(() => { dlgEnd(0); const o = supLim(); o.u = Date.now() - 1000; supLimSet(o); supRender(true) });
  await p.waitForTimeout(300);
  ok(/Jatah kamu sudah direset, silakan lanjutkan chat kamu\./.test(await txt('#scb')), 'waktu habis: tulisan hijau "sudah direset"');
  ok(await p.evaluate(() => !document.getElementById('sct').readOnly && document.getElementById('sct').placeholder === 'Tulis semua dalam 1 pesan'), 'kolom bisa dipakai lagi');
  // kirim lagi -> tulisan hilang
  SV.sisa = 4; await p.fill('#sct', 'tiga'); await p.click('#scs'); await p.waitForTimeout(600);
  ok(!/sudah direset|Jatah pesan habis/.test(await txt('#scb')), 'setelah kirim lagi tulisan jatah hilang');
  // server menolak (jatah habis di server) -> terkunci, teks dikembalikan ke kolom
  SV.mode = 'penuh'; await p.fill('#sct', 'empat'); await p.click('#scs'); await p.waitForTimeout(700);
  ok(/kirim lagi dalam 12 menit/.test(await txt('#scb')) && await p.evaluate(() => document.getElementById('sct').value === 'empat'), 'server menolak: terkunci 12 menit, teks tidak hilang');
  ok(!errors.length, 'tanpa error halaman' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await b.close(); console.log('SEMUA TES BATAS SUPPORT LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
