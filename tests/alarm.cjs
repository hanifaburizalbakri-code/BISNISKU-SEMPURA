// Tes alarm pengingat: mode "bunyi terus" dijadwalkan lewat Android, notifikasi biasa tidak dobel,
// dan alarm ditandai beres begitu hari ini sudah dicatat / laporan sudah dikirim.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const APP = 'https://bisnisku.test/index.html';
const serve = route => { const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); const ty = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.js': 'text/javascript', '.wav': 'audio/wav' }[path.extname(f)] || 'application/octet-stream'; return route.fulfill({ status: 200, contentType: ty, body: fs.readFileSync(f) }) };
const errors = [];
function ok(c, m) { if (!c) throw new Error('GAGAL: ' + m); console.log('  ok  ' + m); }
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.route('https://bisnisku.test/**', serve);
  await p.addInitScript(() => {
    localStorage.setItem('bisnisku-r1', '1');
    window.__al = []; window.__mk = []; window.__ln = [];
    const b64e = s => btoa(unescape(encodeURIComponent(s))), b64d = s => decodeURIComponent(escape(atob(s)));
    window.BisnisAndroid = { sndPick: () => { window.__pick = 1 }, sndPlay: k => { window.__play = k }, enc: s => 'K' + b64e(s), dec: s => { try { return b64d(s.slice(1)) } catch (e) { return '' } }, alarmSet: j => { window.__al.push(JSON.parse(j)); return true }, alarmTest: k => { window.__test = k }, alarmAvatar: b => { window.__av = (b || '').length }, alarmBatteryOk: () => true, alarmMark: (k, d) => window.__mk.push(k + ':' + d), alarmExactOk: () => false, alarmExactAsk: () => { window.__ask = 1 } };
    window.Capacitor = { Plugins: { LocalNotifications: { cancel: () => Promise.resolve(), requestPermissions: () => Promise.resolve({ display: 'granted' }), checkPermissions: () => Promise.resolve({ display: 'granted' }), createChannel: () => Promise.resolve(), listChannels: () => Promise.resolve({ channels: [] }), getPending: () => Promise.resolve({ notifications: [] }), schedule: o => { window.__ln.push(o); return Promise.resolve() }, addListener: () => { } } } };
  });
  await p.goto(APP); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; db.days = {}; save(); tab(4); openSub('rem') });
  ok(await p.evaluate(() => !document.getElementById('remab').hidden), 'pilihan cara mengingatkan tampil di Pengingat');
  await p.check('#remon'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const d = document.getElementById('dlg'); return !!d && !d.hidden && /tidak telat/.test(d.innerText) }), 'nyalakan pengingat: langsung diajak izinkan supaya tidak telat');
  await p.evaluate(() => dlgEnd(0));
  ok(await p.evaluate(() => document.getElementById('remt').readOnly && !!document.getElementById('remtc')), 'jam pengingat terkunci, ada tombol Ganti jam');
  await p.click('#remtc'); await p.fill('#remt', '19:30'); await p.click('#remts'); await p.waitForTimeout(400);
  let last = await p.evaluate(() => window.__al.filter(a => a.k === 'rem').pop());
  ok(last && last.on && last.h === 19 && last.m === 30 && last.mode === 'once', 'pengingat jam 19.30 dijadwalkan lewat Android (bukan notifikasi biasa yang sering telat)');
  ok(await p.evaluate(() => document.getElementById('remt').readOnly && rlLeft('jam') === 1 && db.rem.tset === 1), 'ganti jam pertama kali: tersimpan & terkunci lagi, belum dihitung batas');
  await p.click('#remtc'); await p.fill('#remt', '20:00'); await p.click('#remts'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const d = document.getElementById('dlg'); return !!d && !d.hidden && /1 kali dalam 2 hari/.test(d.innerText) }), 'ganti jam berikutnya: konfirmasi batas 1 kali dalam 2 hari');
  await p.click('#dlg [data-v="1"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => db.rem.t === '20:00' && rlLeft('jam') === 0), 'jam pengingat diganti ke 20:00');
  await p.click('#remtc'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const d = document.getElementById('dlg'); return !!d && !d.hidden && /belum bisa diganti/.test(d.innerText) && document.getElementById('remt').readOnly }), 'ganti jam lagi dalam 2 hari ditolak');
  await p.evaluate(() => { dlgEnd(0); db.rem.t = '19:30'; db.rl.jam = []; localStorage.removeItem('bisnisku-batas'); save(); remSched() }); await p.waitForTimeout(300);
  last = await p.evaluate(() => window.__al.filter(a => a.k === 'rem').pop());
  ok(/^FF[0-9A-F]{6}$/.test(last.col) && last.usaha !== undefined && last.snd, 'notifikasi membawa warna tema, nama usaha, dan suara pilihan');
  ok(await p.evaluate(() => { window.__ln = []; return remSched().then(() => !window.__ln.some(o => o.notifications.some(n => n.id === 7 || n.id === 8))) }), 'notifikasi biasa (yang telat) tidak dipakai lagi');
  ok(await p.evaluate(() => !document.getElementById('remx').hidden), 'HP belum izinkan "Alarm & pengingat": muncul tombol Izinkan supaya tidak telat');
  await p.click('#remxb'); ok(await p.evaluate(() => window.__ask === 1), 'tombol Izinkan membuka pengaturan Alarm & pengingat');
  for (const [md, nm] of [['10m', 'ulang tiap 10 menit'], ['loop', 'bunyi terus'], ['once', 'sekali']]) {
    await p.click(`#remmd [data-md="${md}"]`); await p.waitForTimeout(300);
    last = await p.evaluate(() => window.__al.filter(a => a.k === 'rem').pop());
    ok(last.mode === md && await p.evaluate(m => document.querySelector(`#remmd [data-md="${m}"]`).getAttribute('aria-pressed') === 'true', md), 'pilih cara: ' + nm);
  }
  ok(await p.evaluate(() => !window.__mk.some(x => x.startsWith('rem:'))), 'belum mencatat: pengingat belum ditandai beres');
  await p.evaluate(() => { const k = todayK(), c = dcols()[0]; dayAdd(k, c.id, 50000); save(); remBanner() });
  ok(await p.evaluate(() => window.__mk.includes('rem:' + todayK())), 'sudah mencatat hari ini: pengingat berhenti / tidak muncul');
  await p.evaluate(() => { const w = waCfg(); w.on = true; w.per = 'm'; w.t = '08:00'; save(); remSched() }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const a = window.__al.filter(a => a.k === 'wa').pop(); return a && a.on && a.mon && a.h === 8 }), 'laporan bulanan dijadwalkan tiap tanggal 1');
  await p.evaluate(() => waDone());
  ok(await p.evaluate(() => window.__mk.includes('wa:' + todayK())), 'laporan sudah dikirim: pengingat laporan berhenti');
  ok(await p.evaluate(() => !!document.querySelector('#sndl [data-snd="pick"]')), 'ada pilihan nada dari musik HP');
  await p.click('#sndl [data-snd="pick"]'); ok(await p.evaluate(() => window.__pick === 1), 'Pilih dari musik HP membuka pemilih file musik');
  await p.evaluate(() => onSndPick(JSON.stringify({ ok: true, id: 'c_abc', name: 'Lagu Saya' }))); await p.waitForTimeout(400);
  last = await p.evaluate(() => window.__al.filter(a => a.k === 'rem').pop());
  ok(last.snd === 'c_abc' && await p.evaluate(() => /Lagu Saya/.test(document.getElementById('sndl').innerText) && document.querySelector('#sndl [data-snd="c_abc"]').getAttribute('aria-pressed') === 'true'), 'musik pilihan dipakai sebagai nada pengingat');
  await p.evaluate(() => onSndPick(JSON.stringify({ ok: false, err: 'File ini bukan musik yang bisa diputar HP.' }))); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const d = document.getElementById('dlg'); return !!d && !d.hidden && /bukan musik/.test(d.innerText) }), 'file bukan musik: pesan jelas'); await p.evaluate(() => dlgEnd(0));
  await p.click('#sndt'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__test === 'rem'), 'notifikasi tes memakai gaya yang sama (muncul di layar kunci)');
  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  console.log('SEMUA TES ALARM LULUS');
  await b.close();
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
