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
    window.BisnisAndroid = { enc: s => 'K' + b64e(s), dec: s => { try { return b64d(s.slice(1)) } catch (e) { return '' } }, alarmSet: (k, on, h, m, t, x) => { window.__al.push({ k, on, h, m, t }); return true }, alarmMark: (k, d) => window.__mk.push(k + ':' + d), alarmExactOk: () => false, alarmExactAsk: () => { window.__ask = 1 } };
    window.Capacitor = { Plugins: { LocalNotifications: { cancel: () => Promise.resolve(), requestPermissions: () => Promise.resolve({ display: 'granted' }), checkPermissions: () => Promise.resolve({ display: 'granted' }), createChannel: () => Promise.resolve(), listChannels: () => Promise.resolve({ channels: [] }), getPending: () => Promise.resolve({ notifications: [] }), schedule: o => { window.__ln.push(o); return Promise.resolve() }, addListener: () => { } } } };
  });
  await p.goto(APP); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; db.days = {}; save(); tab(4); openSub('rem') });
  ok(await p.evaluate(() => !document.getElementById('remab').hidden), 'pilihan "bunyi terus seperti alarm" tampil di Pengingat');
  await p.check('#remon'); await p.fill('#remt', '19:30'); await p.dispatchEvent('#remt', 'change'); await p.check('#remal'); await p.waitForTimeout(500);
  const last = await p.evaluate(() => window.__al.filter(a => a.k === 'rem').pop());
  ok(last && last.on && last.h === 19 && last.m === 30, 'alarm mencatat dijadwalkan jam 19.30 lewat Android');
  ok(await p.evaluate(() => { const n0 = window.__ln.length; return new Promise(r => setTimeout(() => r(window.__ln.slice(n0 ? 0 : 0)), 50)) }).then(() => p.evaluate(() => { window.__ln = []; return remSched().then(() => !window.__ln.some(o => o.notifications.some(n => n.id === 7))) })), 'notifikasi biasa tidak ikut dijadwalkan (tidak dobel)');
  ok(await p.evaluate(() => !document.getElementById('remx').hidden), 'HP belum izinkan alarm tepat waktu: muncul tombol Izinkan');
  await p.click('#remxb'); ok(await p.evaluate(() => window.__ask === 1), 'tombol Izinkan membuka pengaturan Alarm & pengingat');
  ok(await p.evaluate(() => !window.__mk.some(x => x.startsWith('rem:'))), 'belum mencatat: alarm belum ditandai beres');
  await p.evaluate(() => { const k = todayK(), c = dcols()[0]; dayAdd(k, c.id, 50000); save(); remBanner() });
  ok(await p.evaluate(() => window.__mk.includes('rem:' + todayK())), 'sudah mencatat hari ini: alarm ditandai beres (tidak bunyi / langsung berhenti)');
  await p.evaluate(() => { const w = waCfg(); w.on = true; w.per = 'd'; w.t = '21:00'; save(); remSched() }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const a = window.__al.filter(a => a.k === 'wa').pop(); return a && a.on && a.h === 21 }), 'alarm laporan WA harian ikut dijadwalkan');
  await p.evaluate(() => waDone());
  ok(await p.evaluate(() => window.__mk.includes('wa:' + todayK())), 'laporan sudah dikirim: alarm laporan ditandai beres');
  await p.uncheck('#remal'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const a = window.__al.filter(a => a.k === 'rem').pop(); return a && !a.on && window.__ln.some(o => o.notifications.some(n => n.id === 7)) }), 'mode alarm dimatikan: kembali ke notifikasi biasa');
  ok(errors.length === 0, 'tidak ada error: ' + errors.join(' | '));
  console.log('SEMUA TES ALARM LULUS');
  await b.close();
})().catch(e => { console.error(e.message); console.error(errors.join('\n')); process.exit(1) });
