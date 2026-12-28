// Tes: robot dibantu AI. Izin dulu, kalimat jelas tetap di HP, tidak pernah kirim dua kali, cadangan ke robot biasa, PIN dan paket tetap berlaku.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ty, body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  let K = [], jawab = () => ({ ok: true, cmd: { aksi: 'lain' }, sisa: 27, batas: 30 }), status = 200, gantung = false;
  await p.route('https://bisnisku.test/**', serve);
  await p.route('**/v1/ai/paham', async r => { const j = JSON.parse(r.request().postData() || '{}'); if (!j.lihat) K.push(j); if (gantung === 'putus') return r.abort(); if (gantung) return; const o = jawab(j); await r.fulfill({ status, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(o) }) });
  await p.clock.install({ time: new Date('2026-12-24T18:30:00') });
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1') });
  await p.goto('https://bisnisku.test/index.html'); await p.clock.runFor(2500);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); window.isiData = () => { db.days = {}; for (let i = 0; i < 60; i++) { const n = new Date(); db.days[dk2(new Date(n.getFullYear(), n.getMonth(), n.getDate() - i))] = { omset: 600000, modal: 200000, ops: 30000 } } db.prod = [{ id: 'a', name: 'Ayam goreng', price: 10000, cost: 6500, img: '' }]; save() }; isiData(); botOpen() });
  const jalan = async (n = 4) => { for (let i = 0; i < n; i++) { await p.waitForTimeout(30); await p.clock.runFor(700) } };
  // di mesin lambat kiriman ke AI bisa baru sampai setelah jalan() selesai: tunggu jawabannya (waktu asli, jam aplikasi tidak dimajukan) supaya tidak terhitung di pertanyaan berikutnya
  const tuntas = async () => { for (let i = 0; i < 100 && !gantung && await p.evaluate(() => !!AIW); i++) await p.waitForTimeout(50) };
  const tanya = async (t, n) => { await p.evaluate(t => chatAsk(t), t); await jalan(n); await tuntas(); await jalan(1); return akhir() };
  const akhir = () => p.evaluate(() => [...document.querySelectorAll('#chat .msg.b')].pop().innerText.replace(/\s+/g, ' ').trim());
  const bersih = () => p.evaluate(() => { isiData(); RX = null; RXU = null; for (const k in CX) delete CX[k]; AIX = 0; AIW = null; AIP = null; chatReset() });
  const cmd = c => { jawab = () => ({ ok: true, cmd: c, sisa: 27, batas: 30 }) };

  console.log('— izin dulu');
  let a = await tanya('omset hari ini berapa'); ok(K.length === 0 && /600\.000/.test(a) && !/AI/.test(a), 'kalimat jelas dijawab di HP, tidak ada yang dikirim');
  for (const t of ['haii', 'halooo bree', 'laba 7 hari terakhir berapa', 'isi omset hari ini 500rb, modal 200rb', 'ubah pengeluaran pribadi kemarin bisa?', 'hapus omset kemarin']) ok(await p.evaluate(t => { RX = null; return aiYakin(t) }, t), 'tetap di HP: ' + t);
  for (const t of ['pinten bathi dinten niki', 'kalau ayam 12rb', 'besok hujan ga', 'gimana kondisi usahaku', 'hapus yang tadi salah itu']) ok(await p.evaluate(t => { RX = null; return !aiYakin(t) }, t), 'boleh dibantu AI: ' + t);
  cmd({ aksi: 'tanya', apa: 'laba', kapan: 'hari_ini' });
  a = await tanya('pinten bathi dinten niki'); ok(K.length === 0 && /^Mau aku lebih paham/.test(a) && /tidak ikut dikirim/.test(a), 'sebelum diizinkan, tidak ada yang dikirim');
  await p.click('#chat [data-aiz="1"]'); await jalan(); a = await akhir();
  ok(K.length === 1 && /^Maksudmu: laba hari ini Hari ini kamu untung Rp370\.000/.test(a) && /Dipahami dengan AI Laporkan$/.test(a), 'sesudah diizinkan: ' + a.slice(0, 70));
  ok(JSON.stringify(Object.keys(K[0]).filter(k => K[0][k]).sort()) === JSON.stringify(['k', 't']), 'yang dikirim hanya kalimat dan nama kolom: ' + JSON.stringify(K[0]));
  ok(!/600000|200000|Rp/.test(JSON.stringify(K[0])), 'tidak ada angka catatan yang ikut');
  ok(await p.evaluate(() => document.querySelectorAll('#chat .msg.u').length === 2), 'balon pertanyaan tidak dobel');

  console.log('— ditolak');
  await p.evaluate(() => localStorage.removeItem('bisnisku-ai')); await bersih(); K = [];
  await tanya('pinten bathi dinten niki'); await p.click('#chat [data-aiz="0"]'); await jalan(); a = await akhir();
  ok(K.length === 0 && !/Maksudmu/.test(a) && a.length > 10, 'Nanti saja: robot biasa yang menjawab'); a = await tanya('kamari untung teu');
  ok(K.length === 0 && !/Mau aku lebih paham/.test(a), 'tidak ditanya terus-terusan');
  await p.evaluate(() => aiSimpan(1));

  console.log('— tidak pernah dikirim');
  for (const t of ['catat hutang bu sari 081234567890', 'kirim ke budi@gmail.com ya bos', 'rekening 1234 5678 9012 punya siapa', 'x'.repeat(201)]) { await bersih(); K = []; await tanya(t, 2); ok(K.length === 0, t.slice(0, 40)) }
  await bersih(); K = []; await tanya('duit 1.500.000 tahan brapa lama yak', 2); ok(K.length === 1, 'angka rupiah bertitik tetap boleh');

  console.log('— satu kalimat satu kali kirim');
  for (const c of [{ aksi: 'lain' }, { aksi: 'aneh' }, { aksi: 'tanya', apa: 'Kolom hilang', kapan: 'hari_ini' }, { aksi: 'cara', topik: ['tema'] }, { aksi: 'isi', apa: 'pengeluaran', kapan: 'hari_ini', jumlah: null, mode: 'tambah' }]) { await bersih(); K = []; cmd(c); a = await tanya('wah piye iki enake', 8); ok(K.length === 1 && a.length > 5, JSON.stringify(c) + ' => ' + a.slice(0, 50)) }

  console.log('— gagal jaringan');
  await bersih(); K = []; status = 503; jawab = () => ({ ok: false, code: 'ai_sibuk', sisa: 28, batas: 30 }); a = await tanya('piro bathi dino iki'); ok(K.length === 1 && a.length > 5 && !/Maksudmu/.test(a), 'server sibuk: robot biasa menjawab');
  status = 200; await bersih(); K = []; gantung = 'putus'; a = await tanya('piro bathi dino iki'); ok(a.length > 5 && !/Maksudmu/.test(a), 'internet putus: robot biasa menjawab');
  K = []; await tanya('kepiye kondisine'); ok(K.length === 0, 'sesudah gagal, sebentar tidak mencoba lagi');
  await bersih(); gantung = true; K = []; await p.evaluate(() => chatAsk('piro bathi dino iki')); await jalan(3); ok((await akhir()) === '', 'masih menunggu'); await jalan(16); a = await akhir(); ok(a.length > 5 && !/Maksudmu/.test(a), 'server menggantung: paling lama 9 detik, lalu robot biasa');
  gantung = false; await bersih(); K = []; status = 429; jawab = () => ({ ok: false, code: 'jatah_habis', sisa: 0, batas: 30 }); await tanya('piro bathi dino iki'); await tanya('piye kabare dagangan'); ok(K.length === 1, 'jatah habis: tidak mengirim lagi sampai jam 7 pagi');
  ok(await p.evaluate(() => new Date(AIX).toISOString()) === '2026-12-25T00:00:00.000Z', 'kembali jam 07.00 WIB'); status = 200;

  console.log('— ditutup atau berganti saat menunggu');
  await bersih(); cmd({ aksi: 'isi', apa: 'Operasional harian', kapan: 'hari_ini', jumlah: 25000, mode: 'tambah' });
  await p.evaluate(() => { chatAsk('mau tuku gas selawe ewu'); botClose() }); await jalan(); ok(await p.evaluate(() => !RX && db.days[todayK()].ops === 30000), 'robot ditutup: tidak ada perubahan yang menggantung');
  await p.evaluate(() => botOpen());

  console.log('— mengubah catatan tetap minta persetujuan');
  await bersih(); a = await tanya('mau tuku gas 25rb'); ok(/Rp30\.000 → Rp55\.000/.test(a) && /Sudah benar\? Ya Tidak/.test(a), 'minta persetujuan dulu');
  ok(await p.evaluate(() => db.days[todayK()].ops === 30000), 'belum berubah sebelum Ya'); await p.click('#chat [data-rx="Ya"]'); await jalan(); ok(await p.evaluate(() => db.days[todayK()].ops === 55000), 'Ya: tersimpan'); await p.click('#chat [data-rx="urungkan"]'); await jalan(); ok(await p.evaluate(() => db.days[todayK()].ops === 30000), 'Urungkan: kembali');
  await bersih(); cmd({ aksi: 'isi', apa: 'omset', kapan: 'hari_ini', jumlah: 7000000, mode: 'tambah' }); a = await tanya('dagangan laku 700rb tulis yak'); ok(/Rp700\.000 ini totalnya, atau tambahan/.test(a), 'angka diambil dari kalimatnya, bukan dari tebakan AI; omset ditanya total atau tambahan');
  await bersih(); cmd({ aksi: 'hapus', apa: 'semua', kapan: 'kemarin' }); a = await tanya('buangen cathetan wingi'); ok(/Rabu, 23 Desember\. Apa yang dihapus/.test(a), 'hapus: ditanya dulu'); ok(await p.evaluate(() => Object.keys(db.days).length === 60), 'belum ada yang terhapus');

  console.log('— "hapus semua catatan hari ini" tidak lagi berarti semua bulan');
  for (const [t, l] of [['hapus semua catatan hari ini', '2026-12-24'], ['hapus semua data kemarin', '2026-12-23'], ['hapus semua data bulan ini', '2026-12-01'], ['hapus semua catatan', '0000-00-00'], ['hapus semua bulan', '0000-00-00']]) ok(await p.evaluate(t => rxRange(sNorm(t)).from, t) === l, t + ' => mulai ' + l);

  console.log('— jawaban baru');
  await bersih(); cmd({ aksi: 'banding', kapan: 'kemarin', banding: 'hari_ini' }); a = await tanya('gedean mana wingi karo saiki'); ok(/Hari ini dibanding kemarin: Omset Rp600\.000 kemarin Rp600\.000 \(sama\)/.test(a), 'banding dua hari');
  await bersih(); cmd({ aksi: 'andai', apa: 'harga', mode: 'jadi', jumlah: 12000 }); a = await tanya('ayam goreng didol 12rb piye'); ok(/dijual Rp12\.000: untung per porsi Rp3\.500 jadi Rp5\.500/.test(a), 'harga baru'); 
  await bersih(); cmd({ aksi: 'mampu' }); a = await tanya('kuat ora tuku kulkas'); ok(/belum tahu uang tunaimu/.test(a) && /laba belum tentu sama dengan uang/.test(a), 'sanggup beli: jujur belum tahu uang kas');

  console.log('— laba khusus pemilik dan paket');
  await p.evaluate(() => { window._lh = labaHid; labaHid = () => true });
  for (const c of [{ aksi: 'tanya', apa: 'laba', kapan: 'hari_ini' }, { aksi: 'mampu' }, { aksi: 'banding', kapan: 'hari_ini', banding: 'kemarin' }, { aksi: 'andai', apa: 'harga', mode: 'jadi', jumlah: 12000 }]) { await bersih(); cmd(c); a = await tanya('piro oleh oleh e dino iki'); ok(!/untung Rp|laba Rp|Laba Rp|jadi Rp5/.test(a) && a.length > 5, c.aksi + ': laba tidak bocor ke karyawan') }
  await p.evaluate(() => { labaHid = window._lh; window._im = isMax; isMax = () => false }); await bersih(); K = []; a = await tanya('pinten bathi dinten niki'); ok(K.length === 0 && !/Mau aku lebih paham/.test(a), 'bukan Max: tidak dikirim dan tidak ditawari');
  await p.evaluate(() => { isMax = window._im });

  console.log('— Setelan dan Laporkan');
  await bersih(); cmd({ aksi: 'ramai' }); await tanya('dina apa sing paling rame'); await p.click('#chat [data-ailap]'); await jalan(2);
  ok(await p.evaluate(() => $('ais').hidden && /Jawaban robot kurang pas/.test($('sct').value) && /dina apa sing/.test($('sct').value)), 'Laporkan membuka chat support dengan tulisan siap kirim, belum terkirim');
  await p.evaluate(() => { closeSub(); tab(4); openSub('fit') }); await jalan(2); ok(await p.evaluate(() => $('aitg').checked && /Sisa hari ini 27 dari 30/.test($('ainote').textContent)), 'tombol menyala dan sisa jatah terlihat');
  await p.evaluate(() => $('aitg').click()); await jalan(1); ok(await p.evaluate(() => aiOn() === 0), 'bisa dimatikan'); await p.evaluate(() => { closeSub(); botOpen() }); await bersih(); K = []; await tanya('pinten bathi dinten niki'); ok(K.length === 0, 'sesudah dimatikan tidak ada yang dikirim');
  ok(await p.evaluate(() => { aiSimpan(1); const k = aiKey; aiKey = () => 'akunlain'; const v = aiOn(); aiKey = k; return v === null && aiOn() === 1 }), 'izin berlaku per akun, akun lain ditanya sendiri');
  ok(errors.length === 0, 'tanpa error halaman' + (errors.length ? ': ' + errors[0] : ''));
  await b.close(); console.log('SEMUA TES ROBOT AI LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
