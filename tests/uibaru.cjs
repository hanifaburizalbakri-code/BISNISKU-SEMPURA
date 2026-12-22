// Tes tampilan baru: Tim support (2 kartu + tombol kirim di bawah), Kunci aplikasi (saklar), tombol headset di layar kunci/masuk,
// efek tekan hanya di saklar (kartu diam), dan pop-up rating Play Store (sekali per akun).
const { chromium } = require('playwright');
const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const errors = []; let step = '';
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
async function ev(p, f, a) { for (let i = 0; i < 40; i++) { try { return await p.evaluate(f, a) } catch (e) { await p.waitForTimeout(250) } } throw new Error('halaman tidak siap') }
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    p.on('pageerror', e => errors.push(step + ': ' + e.message));
    await p.goto(APP); await p.waitForTimeout(3000);
    step = 'support ' + scheme;
    await ev(p, () => { SUPC.legacy = true; openSub('sup'); SUPC.legacy = false }); await p.waitForTimeout(500);
    const L = await ev(p, () => {
      const r = x => document.querySelector(x).getBoundingClientRect();
      const bs = [...document.querySelectorAll('#supk button')].map(x => x.getBoundingClientRect());
      const ord = document.querySelector('#supf').compareDocumentPosition(document.querySelector('#supm'));
      return { noWA: !document.querySelector('#supw') && !document.querySelector('#scw'), w: bs.map(x => Math.round(x.width)), t: bs.map(x => Math.round(x.top)), sw: r('#supm').width, sm: r('#supm').width, ord, vw: innerWidth, sh: document.documentElement.scrollWidth, wTop: r('#supm').top, mTop: r('#supm').top, wb: 0 };
    });
    ok(L.w[0] === L.w[1] && L.w[2] === L.w[3] && L.t[0] === L.t[1] && L.t[2] === L.t[3] && L.w[4] > L.w[0], scheme + ': jenis laporan rapi 2 kolom, yang kelima selebar penuh');
    ok((L.ord & 4) !== 0, scheme + ': tombol kirim ada di bawah pertanyaan yang sering ditanya');
    ok(L.sm > 100 && L.noWA, scheme + ': tombol email ada, tombol WhatsApp support sudah dihapus');
    ok(L.sh <= L.vw, scheme + ': tidak ada geser samping');
    await p.close();
  }
  // ---- Kunci aplikasi + efek tekan + headset + rating (tema terang dan gelap)
  for (const scheme of ['light', 'dark']) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    p.on('pageerror', e => errors.push(step + ': ' + e.message));
    await p.goto(APP); await p.waitForTimeout(3000);
    step = 'kunci ' + scheme;
    await ev(p, () => { openSub('pin') }); await p.waitForTimeout(500);
    ok(await ev(p, () => !!document.querySelector('#pintg.tgsw') && document.querySelector('#pintg').checked === false && document.querySelector('#pinrow').hidden), scheme + ': kartu PIN pakai saklar, mati, tombol Ganti PIN tersembunyi');
    // tekan lama di baris PIN: kartu diam, hanya saklar mengecil
    const bx = await p.locator('label[for="pintg"]').boundingBox();
    await p.mouse.move(bx.x + 40, bx.y + bx.height / 2); await p.mouse.down(); await p.waitForTimeout(350);
    const pr = await ev(p, () => { const r = document.querySelector('label[for="pintg"]'), t = document.querySelector('#pintg'); return { row: getComputedStyle(r).scale, sw: getComputedStyle(t).scale, tf: getComputedStyle(r).transform, knob: getComputedStyle(t, '::after').width } });
    await p.mouse.up(); await p.waitForTimeout(200);
    ok((pr.row === 'none' || pr.row === '1') && (pr.tf === 'none' || pr.tf === 'matrix(1, 0, 0, 1, 0, 0)'), scheme + ': kartu PIN tidak ikut bergerak saat ditekan');
    ok((pr.sw === 'none' || pr.sw === '1') && parseFloat(pr.knob) > 22, scheme + ': hanya bulatan saklar yang melebar saat ditekan, saklar dan kartu tidak berubah ukuran');
    // nyalakan PIN lewat saklar: masuk alur buat PIN
    await ev(p, () => { document.querySelector('label[for="pintg"]').click() }); await p.waitForTimeout(500);
    ok(await ev(p, () => !$('lock').hidden && /Buat PIN/.test($('lkt').textContent)), scheme + ': saklar PIN nyala membuka layar Buat PIN');
    ok(await ev(p, () => document.querySelector('#pintg').checked === false), scheme + ': saklar belum nyala sebelum PIN jadi');
    for (const [k] of [[0], [0]]) { await ev(p, () => { document.querySelector('#lock [data-pl="4"]').click() }); }
    for (let r = 0; r < 2; r++) { for (const d of '1234') { await ev(p, d => { document.querySelector('#lock .pad [data-d="' + d + '"]').click() }, d); await p.waitForTimeout(120) } await p.waitForFunction(() => /Ulangi|aktif/.test(document.getElementById('lkt').textContent) || document.getElementById('lock').hidden, null, { timeout: 3000 }).catch(() => { }); await p.waitForTimeout(150) } // tunggu layar 'Ulangi PIN' sebelum ketik ulang (aplikasi pindah layar 120 ms sesudah angka ke-4)
    await p.waitForFunction(() => pinOn() && document.querySelector('#pintg').checked, null, { timeout: 6000 }).catch(() => { }); // hash PIN berjalan async, di mesin tes bisa lambat
    ok(await ev(p, () => pinOn() && document.querySelector('#pintg').checked && !document.querySelector('#pinrow').hidden), scheme + ': PIN jadi: saklar nyala, tombol Ganti PIN muncul');
    // headset: layar kunci
    await ev(p, () => { lockShow('unlock') }); await p.waitForTimeout(500);
    ok(await ev(p, () => $('hsb').classList.contains('on')), scheme + ': tombol headset muncul di layar kunci');
    const hb = await p.locator('#hsb').boundingBox();
    ok(hb.width >= 40 && hb.height >= 40 && hb.x > 300 && hb.y < 80, scheme + ': tombol headset di pojok kanan atas, cukup besar untuk ditekan');
    await p.locator('#hsb').click(); await p.waitForTimeout(700);
    ok(await ev(p, () => { const c = $('sp-supc'); if (c.hidden) return false; const r = c.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return c.contains(e) && getComputedStyle(c).zIndex === '260' }), scheme + ': chat support terbuka di atas layar kunci');
    ok(await ev(p, () => !$('lock').hidden), scheme + ': layar kunci tetap terkunci di belakangnya');
    await p.locator('#sp-supc [data-back]').click(); await p.waitForTimeout(900);
    ok(await ev(p, () => $('sp-supc').hidden && !$('lock').hidden && $('hsb').classList.contains('on')), scheme + ': tutup chat, kembali ke layar kunci');
    // layar masuk (glog)
    await ev(p, () => { $('lock').hidden = true; glogShow() }); await p.waitForTimeout(900);
    ok(await ev(p, () => $('hsb').classList.contains('on') && getComputedStyle($('hsb')).display !== 'none'), scheme + ': tombol headset muncul di layar masuk pertama');
    await ev(p, () => { $('glog').remove() }); await p.waitForTimeout(700);
    ok(await ev(p, () => !$('hsb').classList.contains('on')), scheme + ': headset hilang kalau tidak sedang di layar kunci/masuk');
    await p.close();
  }
  // ---- Rating Play Store
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push('rating: ' + e.message));
  const t8 = Date.now() - 8 * 864e5, t1 = Date.now() - 864e5;
  await p.addInitScript(() => { window.__r = 0; window.BisnisAndroid = { rateApp() { window.__r++ }, installTime() { return String(window.__it || (Date.now() - 8 * 864e5)) } } });
  await p.goto(APP); await p.waitForTimeout(3000);
  step = 'rating';
  const show = async () => { await ev(p, () => { RATE_AT = 0; rateCheck() }); await p.waitForTimeout(500); return ev(p, () => { const d = $('dlg'); return !!d && !d.hidden && /Suka pakai Bisnisku/.test(d.textContent) }) };
  await ev(p, () => { try { localStorage.removeItem(rateKey()) } catch (e) { } });
  await ev(p, t => { window.__it = t }, t1);
  ok(!(await show()), 'rating: pemakai baru (1 hari) belum ditanya');
  await ev(p, t => { window.__it = t }, t8);
  await ev(p, () => { document.body.insertAdjacentHTML('beforeend', '<div class="subp" id="fk" style="display:block"></div>') });
  ok(!(await show()), 'rating: tidak muncul saat sedang membuka halaman lain');
  await ev(p, () => { document.getElementById('fk').remove() });
  ok(await show(), 'rating: muncul setelah 7 hari pakai, saat layar bebas');
  await ev(p, () => { document.querySelector('#dlg [data-v="0"]').click() }); await p.waitForTimeout(400);
  ok(await ev(p, () => lsg(rateKey()) === '1' && window.__r === 0), 'rating: ditutup "Nanti saja" tidak membuka Play Store');
  ok(!(await show()), 'rating: setelah ditutup tidak pernah muncul lagi untuk akun ini');
  await ev(p, () => { localStorage.removeItem(rateKey()) });
  ok(await show(), 'rating: (uji ulang) muncul lagi hanya karena penanda dihapus');
  await ev(p, () => { document.querySelector('#dlg [data-v="1"]').click() }); await p.waitForTimeout(400);
  ok(await ev(p, () => window.__r === 1), 'rating: tombol "Beri nilai" memanggil jendela rating Play Store');
  // akun berbeda dihitung sendiri; pembeli paket langsung ditanya meski baru pasang
  await ev(p, t => { window.__it = t; localStorage.removeItem(rateKey()); window.ent = function () { return { p: 'pro' } } }, t1);
  ok(await show(), 'rating: setelah beli paket berbayar langsung ditanya (sekali)');
  ok(errors.length === 0, 'tidak ada error halaman: ' + errors.join(' | '));
  await b.close(); console.log('SEMUA TES UI BARU LULUS');
})().catch(e => { console.error(e.message); process.exit(1) });
