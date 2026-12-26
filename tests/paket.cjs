// Tes 04-12 n: paket Free selamanya (catat harian/bulanan + kalkulator, Kasir & Stok terkunci),
require('./_tema_kunci.cjs');
// Pro tanpa fitur Max (mode pemilik, Telegram), WhatsApp jadi manual, dan Laporan Telegram otomatis (server tiruan).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript', '.wav': 'audio/wav' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ path: f, contentType: ty }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }

// server Telegram tiruan (aturan sama dengan worker/src/tg.js)
const TG = { calls: [], chats: [], on: 0, hh: 21, mm: 0, last: '', id: null, k: null, pendingStart: null };
function tgFake(route) {
  const u = new URL(route.request().url()), ep = u.pathname.split('/').pop(); let b = {};
  try { b = JSON.parse(route.request().postData() || '{}') } catch (e) { }
  TG.calls.push({ ep, b });
  const j = o => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  if (!/^[0-9a-f]{32}$/.test(b.id || '') || !/^[0-9a-f]{64}$/.test(b.k || '')) return j({ ok: false, code: 'format_salah' });
  if (TG.id && (TG.id !== b.id || TG.k !== b.k)) return j({ ok: false, code: 'kunci_salah' });
  TG.id = b.id; TG.k = b.k;
  if (ep === 'state') { if (TG.pendingStart) { TG.chats.push(TG.pendingStart); TG.pendingStart = null } return j({ ok: true, chats: TG.chats, on: !!TG.on, hh: TG.hh, mm: TG.mm, last: TG.last }) }
  if (ep === 'link') { if (TG.chats.length >= 3) return j({ ok: false, code: 'penuh' }); return j({ ok: true, code: 'c'.repeat(24), url: 'https://t.me/BisniskuLaporanBot?start=' + 'c'.repeat(24) }) }
  if (ep === 'cfg') { TG.on = b.on; TG.hh = b.hh; TG.mm = b.mm; return j({ ok: true }) }
  if (ep === 'del') { TG.chats = TG.chats.filter(c => c.c !== String(b.chat)); return j({ ok: true, chats: TG.chats }) }
  if (ep === 'send') { if (!TG.chats.length) return j({ ok: false, code: 'belum_ada_penerima' }); if (!b.test && TG.last === b.date) return j({ ok: true, dup: true, sent: 0 }); if (!b.test) TG.last = b.date; return j({ ok: true, sent: TG.chats.length }) }
  return j({ ok: false, code: 'tidak_ada' });
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.dismiss());
  await p.route('https://bisnisku.test/**', require('./_tema_kunci.cjs')(serve, ROOT));
  await p.route('https://bisnisku-billing.bisnisku-support.workers.dev/v1/tg/**', tgFake);
  // jam tiruan: tes ini dibuat untuk siang hari (sebelum jam kirim laporan 21:00); supaya hasilnya sama di jam berapa pun dijalankan,
  // jam aplikasi digeser ke hari ini pukul 12:00 (waktu terus berjalan normal)
  const t0 = new Date(); t0.setHours(12, 0, 0, 0);
  await p.addInitScript(off => { const R = Date; class D extends R { constructor(...a) { if (a.length === 0) super(R.now() + off); else super(...a) } static now() { return R.now() + off } } window.Date = D }, t0.getTime() - Date.now());
  await p.addInitScript(() => {
    localStorage.setItem('bisnisku-r1', '1');
    window.__nat = [];
    window.BisnisAndroid = Object.assign(window.BisnisAndroid || {}, {
      tgSet: j => { window.__nat.push(['set', JSON.parse(j)]); return true }, tgMsg: (d, t, v) => window.__nat.push(['msg', d, t, v]), tgMsg2: (d, t, v, x) => window.__nat.push(['msg', d, t, v, JSON.parse(x)]), tgEmpty: j => window.__nat.push(['empty', JSON.parse(j)]), tgDone: () => '',
      alarmSet: () => true, alarmExactOk: () => true, alarmBatteryOk: () => true, alarmMark: () => { },
    });
    window.open = u => { window.__opened = u; return {} };
  });
  await p.goto(APP); await p.waitForTimeout(2500);
  const vis = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; let x = e; while (x && x !== document.body) { if (x.hidden || getComputedStyle(x).display === 'none') return false; x = x.parentElement } return true }, sel);
  const dlg = () => p.evaluate(() => { const d = document.getElementById('dlg'); return d && !d.hidden ? d.innerText : '' });
  await p.evaluate(() => {
    try { bkSkip = true } catch (e) { } db.onb = 1; ensureX();
    db.prof = { name: 'Molen Hanif' };
    db.prod = [{ id: 'p1', name: 'Piscok', price: 10000, cost: 4000 }, { id: 'p2', name: 'Molen', price: 2000, cost: 900 }];
    db.wa = { on: true, per: 'd', fmt: 'teks', t: '21:00' };
    save();
  });

  console.log('— WhatsApp jadi manual');
  await p.reload(); await p.waitForTimeout(3200);
  ok(await p.evaluate(() => db.wa.on === false), 'laporan WA otomatis lama dimatikan (pindah ke Telegram)');
  await p.evaluate(() => { tab(4); openSub('wa') }); await p.waitForTimeout(300);
  ok(!(await vis('#waon')) && await vis('#wago1'), 'halaman WA: hanya kirim manual, pilihan otomatis disembunyikan');
  ok(await p.evaluate(() => document.getElementById('spwa').textContent) === 'Kirim manual', 'keterangan di Pengaturan: Kirim manual');
  await p.evaluate(() => { while (closeSub()); });

  console.log('— paket Free (setelah masa coba habis)');
  await p.evaluate(() => { PAY_ENFORCE = true; db.trialA = 1; lss('bisnisku-trialA', '1'); lss('bisnisku-freeinfo', null); lss('bisnisku-ent', null); save(); planUI(); renGate(); tab(0); renDash() });
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => plan() === 'free' && pFree() && document.documentElement.classList.contains('pfree')), 'plan free terdeteksi');
  {
    const r = await p.evaluate(() => { dlayOpen(); const rows = [].slice.call(document.querySelectorAll('#dlayv .dlr')); const out = rows.map(x => { const b = x.querySelector('.vz'); return { n: x.querySelector('b').textContent, lk: b.classList.contains('lkp'), dis: b.disabled, txt: b.textContent.trim(), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), x: Math.round(b.getBoundingClientRect().right) } }); const pre = JSON.stringify(db.dlay || null); const l = document.querySelector('#dlayv .vz.lkp'); if (l) l.click(); const post = JSON.stringify(db.dlay || null); dlayClose(); return { out, same: pre === post } });
    const lk = r.out.filter(x => x.lk).map(x => x.n).sort().join('|');
    ok(lk === ['Gelembung laba bulanan', 'Grafik omset', 'Ke mana uang pergi', 'Pengingat'].sort().join('|'), 'Atur dasbor (Free): 4 kartu Pro bergembok (' + lk + ')');
    ok(r.out.filter(x => x.lk).every(x => x.dis && x.txt === ''), 'Atur dasbor (Free): tombol gembok tanpa tulisan dan tidak bisa diketuk');
    ok(new Set(r.out.map(x => x.w + 'x' + x.h + '@' + x.x)).size === 1, 'Atur dasbor (Free): tombol gembok sejajar & sama ukuran dengan tombol Tampil (' + JSON.stringify(r.out.map(x => x.w + 'x' + x.h + '@' + x.x)) + ')');
    ok(r.same, 'Atur dasbor (Free): mengetuk gembok tidak mengubah susunan');
  }
  await p.evaluate(() => pwAuto()); await p.waitForTimeout(300);
  ok(/sekarang di paket Free/.test(await dlg()), 'pemberitahuan sekali: kamu sekarang di paket Free');
  await p.click('#dlg [data-v="0"]'); await p.waitForTimeout(250);
  await p.evaluate(() => pwAuto()); await p.waitForTimeout(250);
  ok(!(await dlg()), 'pemberitahuan tidak muncul lagi (tidak menagih tiap hari)');
  ok(await vis('#dhero') && await vis('.dfree') && !(await vis('#dch')) && !(await vis('#dtgt')), 'beranda ringkas: angka utama tampil, grafik & target disembunyikan, ada kartu Paket Free');
  ok(await vis('.botb') && !(await vis('.botq')) && await p.evaluate(() => getComputedStyle($('botb'), ':after').backgroundImage.includes('svg') && !botHint()), 'Free: robot terlihat bergembok, tanpa balon');
  await p.click('#botb', { force: true }); await p.waitForTimeout(300); ok(/Tanya apa saja ke robot/.test(await dlg()) && await p.evaluate(() => $('ais').hidden), 'Free: ketuk robot -> penjelasan, obrolan tetap terkunci');
  await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(300); ok(!(await p.evaluate(() => document.getElementById('pw').hidden)), 'Free: Lihat paket membuka halaman paket'); await p.evaluate(() => pwClose()); await p.waitForTimeout(200);
  { const g = await p.evaluate(() => ['5', '3'].map(t => { const e = document.querySelector('#nav [data-t="' + t + '"]'), a = getComputedStyle(e, ':after'); return a.top + a.right })); ok(g[0] === g[1], 'Free: gembok Kasir sejajar dengan gembok Stok (' + g + ')') }

  // catat harian tetap bisa
  await p.evaluate(() => qeOpen()); await p.waitForTimeout(500);
  await p.fill('#qe_omset', '250.000'); await p.click('#qes'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => (db.days[todayK()] || {}).omset === 250000) && await p.evaluate(() => document.getElementById('pw').hidden), 'catat cepat tetap bisa (tanpa paywall)');
  await p.evaluate(() => tab(1)); await p.waitForTimeout(300);
  const cell = await p.$('#tb input'); await cell.focus(); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.activeElement && document.activeElement.closest('#tb') && document.getElementById('pw').hidden), 'tabel harian bisa diketik');
  ok(!(await vis('#c1')) && !(await vis('#ptarD')), 'pembukuan: grafik & target disembunyikan');
  await p.click('#exp1'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('pw').hidden && !document.getElementById('ex').hidden), 'unduh laporan gratis, tanpa popup paket');
  await p.evaluate(() => { document.getElementById('ex').hidden = true });
  const cap = await p.evaluate(() => { const asli = plan, f = CanvasRenderingContext2D.prototype.fillText, R = {}; let ada = false;
    CanvasRenderingContext2D.prototype.fillText = function (t) { if (t === 'Dibuat dengan Bisnisku') ada = true; return f.apply(this, arguments) };
    for (const x of ['free', 'trial', 'pro', 'max']) { plan = () => x; ada = false; const c = drawReport(repData(1)); R[x] = [ada, c.height] }
    plan = asli; CanvasRenderingContext2D.prototype.fillText = f; return R });
  ok(cap.free[0] && cap.trial[0] && !cap.pro[0] && !cap.max[0], 'watermark unduhan: ada di Gratis & masa coba, hilang di Pro & Max');
  ok(cap.pro[1] < cap.free[1] && cap.max[1] === cap.pro[1], 'tanpa watermark, ruang kosong bawah dirapatkan');
  await p.evaluate(() => { tab(1); try { seg(1) } catch (e) { } });

  // Kasir & Stok terkunci: tidak pindah halaman, langsung pilihan paket
  for (const [nav, nama] of [['#micb', 'Kasir'], ['#nav [data-t="3"]', 'Stok']]) {
    await p.evaluate(() => tab(1)); await p.waitForTimeout(300); await p.click(nav); await p.waitForTimeout(400);
    const v = await p.evaluate(() => ({ tab: document.documentElement.getAttribute('data-tab'), pw: !document.getElementById('pw').hidden, t: document.getElementById('pwv').innerText, plk: !!document.querySelector('#plk3,#plk5') }));
    ok(v.tab === '1' && v.pw && !v.plk && new RegExp(nama + ' ada di paket Pro').test(v.t) && !/Free selamanya/.test(v.t), nama + ': terkunci -> langsung pilihan paket, halaman tidak berpindah');
    await p.evaluate(() => pwClose());
  }
  ok(await p.evaluate(() => { const a = getComputedStyle(document.querySelector('#nav [data-t="3"]'), '::after'); return a.content !== 'none' && a.content !== '' }), 'ikon gembok kecil di tab Stok & Kasir');
  await p.click('.dqa [data-q="cal"]').catch(async () => { await p.evaluate(() => calOpen()) }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('calc').hidden), 'kalkulator tetap gratis');
  await p.evaluate(() => { calMode('c'); CAL.e = '20000+5000'; calShow(); try { calKem() } catch (e) { } });
  await p.evaluate(() => { document.getElementById('calc').hidden = true });

  // Pengaturan: label Pro/Max, pintu fitur terkunci
  await p.evaluate(() => tab(4)); await p.waitForTimeout(200);
  const chip = sel => p.evaluate(s => { const c = document.querySelector(s + ' .pchip'); return c ? c.textContent : '' }, sel);
  ok(await chip('[data-sp="wa"]') === 'Pro' && await chip('[data-ks="qris"]') === 'Pro' && await chip('[data-sp="tg"]') === 'Max' && await chip('[data-sp="own"]') === 'Max', 'label Pro/Max di Pengaturan');
  ok(!(await chip('[data-sp="gd"]')) && !(await chip('[data-sp="pin"]')), 'Backup Drive & kunci PIN tetap gratis');
  await p.click('[data-sp="tg"]'); await p.waitForTimeout(300);
  ok(!(await p.evaluate(() => document.getElementById('pw').hidden)) && await p.evaluate(() => document.getElementById('sp-tg').hidden), 'Laporan Telegram di Free -> paket Max');
  await p.evaluate(() => pwClose());
  await p.click('[data-sp="pin"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('sp-pin').hidden && document.getElementById('pw').hidden), 'Kunci aplikasi bisa dibuka di Free');
  await p.evaluate(() => { while (closeSub()); });

  console.log('— paket Pro (tanpa Max)');
  await p.evaluate(() => { window.__plan = plan; plan = function () { return 'pro' }; ownPut({ h: 'p2$00$00', len: 4 }); planUI(); tab(5) });
  await p.waitForTimeout(250);
  ok(await p.evaluate(() => !document.documentElement.classList.contains('pfree') && !document.getElementById('plk5')), 'Pro: Kasir terbuka');
  ok(await p.evaluate(() => !ownOn()), 'Pro: mode pemilik & karyawan tidak aktif (fitur Max)');
  ok(await chip('[data-sp="own"]') === 'Max' && await chip('[data-sp="tg"]') === 'Max' && !(await chip('[data-sp="wa"]')), 'Pro: label Max hanya di Telegram & pemilik');
  await p.evaluate(() => { ownPut({ off: 1 }); plan = window.__plan; PAY_ENFORCE = false; planUI(); renDash() });
  ok(await p.evaluate(() => !document.documentElement.classList.contains('pfree') && !document.querySelector('.pchip')), 'kembali mode pengembang: semua terbuka');

  console.log('— Laporan Telegram');
  await p.evaluate(() => {
    window.__og = []; window.__ownGate = ownGate; ownGate = function (w, fn, f) { window.__og.push([w, f]); fn() };
    const k = todayK(); db.prof = Object.assign(db.prof || {}, { name: 'Molen Hanif' }); db.prod = [{ id: 'p1', name: 'Piscok', price: 10000, cost: 4000 }, { id: 'p2', name: 'Molen', price: 2000, cost: 900 }]; db.days[k] = { omset: 850000, modal: 300000 };
    db.kords = {}; db.kords[k] = [{ no: 1, tot: 30000, m: 'tunai', L: [] }, { no: 2, tot: 20000, m: 'qris', L: [] }];
    db.sales = {}; db.sales[k] = { p1: 3, p2: 10 }; save();
    tab(4); openSub('tg');
  });
  await p.waitForTimeout(800);
  ok(await vis('#sp-tg') && /Belum ada penerima/.test(await p.evaluate(() => document.getElementById('tgcl').innerText)), 'halaman Telegram terbuka, belum ada penerima');
  ok(await p.evaluate(() => $('tgpc').hidden && $('tgfm').hidden), 'belum dinyalakan: contoh laporan tidak ditampilkan');
  const pv = await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = tgText(todayK()); return d.textContent });
  ok(/Laporan Molen Hanif/.test(pv) && /Omzet: \+Rp850\.000/.test(pv) && /Modal belanja: -Rp300\.000/.test(pv) && /Total pengeluaran: -Rp300\.000/.test(pv) && /Laba bersih: Rp550\.000/.test(pv), 'contoh pesan: omzet +, modal -, total pengeluaran, laba bersih dari catatan');
  ok(/Transaksi kasir: 2/.test(pv) && /Terlaris: Molen \(10\)/.test(pv) && /Tunai Rp30\.000 · QRIS Rp20\.000/.test(pv), 'contoh pesan: transaksi, terlaris, tunai vs QRIS');
  const idk = await p.evaluate(() => [db.tgr.id, db.tgr.k]);
  ok(/^[0-9a-f]{32}$/.test(idk[0]) && /^[0-9a-f]{64}$/.test(idk[1]), 'kunci sambungan acak dibuat & disimpan di data usaha');

  // tambah penerima
  await p.click('#tgadd'); await p.waitForTimeout(500);
  ok(/Tambah penerima/.test(await dlg()), 'dialog: buka Telegram di HP ini / kirim link ke orang lain');
  ok(await p.evaluate(() => window.__og.some(x => x[0] === 'Menambah penerima laporan' && x[1] === true)), 'tambah penerima wajib PIN pemilik');
  TG.pendingStart = { c: '501', n: 'Hanif', at: Date.now() };
  await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.__opened) === 'https://t.me/BisniskuLaporanBot?start=' + 'c'.repeat(24), 'link bot dibuka di Telegram');
  await p.waitForTimeout(4600);
  ok(/Hanif/.test(await p.evaluate(() => document.getElementById('tgcl').innerText)) && /1 dari 3 orang/.test(await p.evaluate(() => document.getElementById('tgcl').innerText)), 'setelah Start: penerima muncul sendiri (1 dari 3)');

  // nyalakan otomatis
  await p.evaluate(() => { window.__nat.length = 0 });
  await p.click('#tgon'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => db.tgr.on === true) && TG.on === 1 && TG.hh === 21 && TG.mm === 0, 'nyala otomatis: tersimpan & server tahu jam 21:00');
  ok(await p.evaluate(() => window.__og.some(x => x[0] === 'Menyalakan laporan otomatis' && x[1] === true)), 'nyala/mati wajib PIN pemilik');
  const ns = await p.evaluate(() => window.__nat.filter(x => x[0] === 'set').pop());
  ok(ns && ns[1].on === true && ns[1].h === 21 && ns[1].m === 0 && ns[1].auth.id === idk[0] && /\/v1\/tg\/$/.test(ns[1].url), 'jadwal Android dipasang (jalan walau aplikasi tertutup)');
  ok(await p.evaluate(() => window.__nat.some(x => x[0] === 'msg' && x[1] === todayK() && /Omzet: \+Rp850\.000/.test(x[2]))), 'isi laporan hari ini disiapkan di HP');
  ok(await p.evaluate(() => window.__nat.some(x => x[0] === 'msg' && x[4] && /Omzet: \+Rp850\.000/.test(x[4].text) && 'sub' in x[4])) && await p.evaluate(() => { const s = window.__nat.filter(x => x[0] === 'set').pop(); return s && (s[1].fmt === 'txt' || s[1].fmt === 'img') }), 'isi laporan lengkap (teks + format) disimpan langsung di HP');
  ok(await p.evaluate(() => window.__nat.some(x => x[0] === 'empty' && x[1] && Object.keys(x[1]).length === 0)), 'hari tanpa catatan: HP tidak menyiapkan laporan kosong (tidak dikirim)');

  // ganti jam
  ok(await p.evaluate(() => !document.getElementById('tgt') && !!document.getElementById('tgtc')), 'jadwal tersimpan tertutup sebelum Ganti jadwal'); await p.waitForTimeout(1500);
  ok(/Laporan Molen Hanif/.test(await p.evaluate(() => document.getElementById('tgpc').innerText)), 'dinyalakan: contoh laporan dari data asli tampil');
  await p.click('#tgtc'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !!document.getElementById('tgt') && window.__og.some(x => x[0] === 'Mengganti jadwal laporan')), 'Ganti jam: PIN pemilik lalu bisa diubah');
  await p.fill('#tgt', '20:30'); await p.click('#tgts'); await p.waitForTimeout(400); ok(/besok/.test(await dlg()) && await p.evaluate(() => db.tgr.t) === '21:00', 'Simpan: ditanya dulu, belum berubah'); await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !document.getElementById('tgtc') && /besok/.test(document.getElementById('tgca').innerText)), 'setelah disimpan: terkunci sampai besok');
  ok(await p.evaluate(() => db.tgr.t) === '20:30' && TG.hh === 20 && TG.mm === 30, 'jam baru tersimpan di HP & server');
  ok(await p.evaluate(() => { const s = window.__nat.filter(x => x[0] === 'set').pop(); return s[1].h === 20 && s[1].m === 30 }), 'jadwal Android ikut 20:30');
  ok(/21[.:]00/.test(await p.evaluate(() => document.getElementById('tgca').innerText)), 'info: kalau belum masuk sampai 21:00 penerima diberi tahu');

  // data berubah -> isi laporan di HP ikut diperbarui
  await p.evaluate(() => { window.__nat.length = 0; db.days[todayK()].omset = 900000; save() }); await p.waitForTimeout(3300);
  ok(await p.evaluate(() => window.__nat.some(x => x[0] === 'msg' && /Omzet: \+Rp900\.000/.test(x[2]))), 'catatan berubah: isi laporan di HP ikut terbaru');

  // kirim tes
  TG.last = ''; /* di luar jam laporan (mis. malam) kirim-susul otomatis sudah jalan sebelum ini; tes ini hanya memeriksa tombol Kirim tes */
  const before = TG.calls.length;
  await p.click('#tgtest'); await p.waitForTimeout(500);
  const sc = TG.calls.slice(before).find(c => c.ep === 'send');
  ok(sc && sc.b.test === 1 && /Omzet: \+Rp900\.000/.test(sc.b.text) && TG.last === '', 'kirim tes: terkirim tanpa menandai laporan hari ini');

  // lewat jam kirim & belum terkirim -> aplikasi mengirim sendiri saat dibuka
  await p.evaluate(() => { db.tgr.t = '00:00'; TGS.lt = 0; TGS.sending = 0; lss('bisnisku-tgsend', null); tgCatch() }); await p.waitForTimeout(500);
  ok(TG.last === await p.evaluate(() => todayK()), 'lewat jam kirim: laporan hari ini terkirim otomatis');
  await p.evaluate(() => { TGS.lt = 0; TGS.sending = 0; lss('bisnisku-tgsend', null); tgCatch() }); await p.waitForTimeout(300);
  ok(TG.calls.filter(c => c.ep === 'send' && !c.b.test).length === 1 && TG.last === await p.evaluate(() => todayK()), 'angka laporan sama: aplikasi tidak mengirim ulang (tidak dobel)');

  // hapus penerima
  await p.evaluate(() => { db.tgr.t = '20:30'; tgUI() });
  await p.click('[data-tgdel="501"]'); await p.waitForTimeout(300);
  ok(/Hapus Hanif\?/.test(await dlg()), 'hapus penerima: konfirmasi');
  await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(400);
  ok(TG.chats.length === 0 && /Belum ada penerima/.test(await p.evaluate(() => document.getElementById('tgcl').innerText)), 'penerima dihapus');
  ok(await p.evaluate(() => window.__og.some(x => x[0] === 'Menghapus penerima laporan' && x[1] === true)), 'hapus penerima wajib PIN pemilik');

  // turun ke Pro: jadwal Android dimatikan (server juga), data pengaturan tetap
  await p.evaluate(() => { window.__nat.length = 0; PAY_ENFORCE = true; plan = function () { return 'pro' }; tgSync() }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const s = window.__nat.filter(x => x[0] === 'set').pop(); return s && s[1].on === false && db.tgr.on === true }) && TG.on === 0, 'bukan Max lagi: kirim otomatis berhenti, pengaturan tetap tersimpan');
  await p.evaluate(() => { plan = window.__plan; PAY_ENFORCE = false; ownGate = window.__ownGate });

  ok(!errors.length, 'tanpa error halaman' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('SEMUA TES PAKET LULUS'); await b.close();
})().catch(e => { console.error(e.message); process.exit(1) });
