// Tes 20 Des (poin 13): semua teks di layar terbaca di 2 tema x terang/gelap.
// Untuk setiap teks yang terlihat (tombol, tab, badge, isian, toast, lembar bawah, kalkulator, akun),
// warna huruf dibandingkan dengan warna latar di belakangnya (termasuk tiap warna gradasi).
// Gagal kalau ada teks dengan kontras di bawah 3:1 (contoh lama: teks putih di atas tombol putih).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const findLib = rel => { for (const base of [process.env.LIBNM, path.join(ROOT, 'node_modules')].filter(Boolean)) { const f = path.join(base, rel); if (fs.existsSync(f)) return f } return null };
const LIB = { '/lib/jsQR.js': findLib('jsqr/dist/jsQR.js'), '/lib/qrcode.js': findLib('qrcode-generator/qrcode.js') };
const serve = route => { const u = new URL(route.request().url()); if (u.pathname === '/index.html') return require('./_tema_buka.cjs')(route, ROOT); if (LIB[u.pathname] && LIB[u.pathname]) return route.fulfill({ path: LIB[u.pathname] }); const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); return route.fulfill({ path: f }) };
const MIN = 3;
// dijalankan di halaman: cari semua teks terlihat di dalam root dan hitung kontrasnya
const AUDIT = ([sel, MIN]) => {
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4) }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]) };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) };
  const cv = document.createElement('canvas').getContext('2d');
  const parse = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1] };
  const blend = (top, bot) => { const a = top[3]; return [top[0] * a + bot[0] * (1 - a), top[1] * a + bot[1] * (1 - a), top[2] * a + bot[2] * (1 - a), 1] };
  const stops = img => { const out = []; const re = /(rgba?\([^)]+\)|#[0-9a-f]{3,8}\b)/gi; let m; while ((m = re.exec(img))) { let c = m[1]; if (c[0] === '#') { cv.fillStyle = '#000'; cv.fillStyle = c; c = cv.fillStyle; if (c[0] === '#') c = 'rgb(' + [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16)).join(',') + ')' } const q = parse(c); if (q) out.push(q) } return out };
  const base = () => { const b = parse(getComputedStyle(document.body).backgroundColor); if (b && b[3] > .5) return b; return document.documentElement.getAttribute('data-theme') === 'dark' ? [0, 0, 0, 1] : [255, 255, 255, 1] };
  // daftar warna latar yang mungkin ada di belakang el (gradasi = beberapa warna)
  const backs = el => {
    const layers = [], er = el.getBoundingClientRect(), cx = er.left + er.width / 2, cy = er.top + er.height / 2;
    for (let x = el; x && x !== document.documentElement; x = x.parentElement) {
      if (x !== el) { const xr = x.getBoundingClientRect(); if (cx < xr.left || cx > xr.right || cy < xr.top || cy > xr.bottom) continue } // teks diletakkan di luar kotak induk (mis. label di bawah tombol bulat): latar induk itu bukan latarnya
      // tema biru: latar navy halaman selain Dasbor adalah lapisan #mbg di belakang kepala, bukan induk teksnya
      if (x === document.body) { const g = document.getElementById('mbg'), gr = g && g.getBoundingClientRect(); if (g && getComputedStyle(g).display !== 'none' && el.closest('.ttl,#mh,#pbk') && cx >= gr.left && cx <= gr.right && cy >= gr.top && cy <= gr.bottom) { layers.push({ set: stops(getComputedStyle(g).backgroundImage).filter(c => c[3] >= .95) }); break } }
      const cs = getComputedStyle(x);
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && /gradient/.test(cs.backgroundImage)) { const all = stops(cs.backgroundImage), op = all.filter(c => c[3] >= .95), tr = all.filter(c => c[3] >= .5 && c[3] < .95); // gradasi berlapis: sapuan tembus pandang digambar di atas gradasi padat di lapisan yang sama, bukan di atas halaman
        const st = op.length ? op.concat(...tr.map(t => op.map(o => blend(t, o)))) : all.filter(c => c[3] > .5); if (st.length) { layers.push({ set: st }); break } }
      if (cs.backgroundImage && /url\(/.test(cs.backgroundImage)) return null; // ada foto di belakang: lewati
      const bc = parse(cs.backgroundColor); if (bc && bc[3] > 0) { layers.push({ one: bc }); if (bc[3] >= .95) break }
    }
    let res = [base()];
    for (let i = layers.length - 1; i >= 0; i--) { const L = layers[i]; if (L.set) res = L.set.map(c => c[3] < 1 ? blend(c, res[0]) : c); else res = res.map(r => blend(L.one, r)) }
    return res;
  };
  const roots = sel.split('|').map(s => document.querySelector(s)).filter(Boolean);
  const bad = []; let n = 0;
  roots.forEach(root => {
    const all = [root, ...root.querySelectorAll('*')];
    all.forEach(el => {
      if (/^(SCRIPT|STYLE|SVG|svg|PATH|path|CANVAS|IMG|OPTION)$/.test(el.tagName)) return;
      const own = [...el.childNodes].some(t => t.nodeType === 3 && t.textContent.trim());
      if (el.closest('x-rl')) return; /* angka yang sedang bergulir (1 detik) bukan teks tetap */
      const isField = el.matches('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea,select') && (el.value || '').trim();
      if (!own && !isField) return;
      if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
      const cs = getComputedStyle(el);
      if (cs.webkitTextFillColor && /rgba?\(0, 0, 0, 0\)|transparent/.test(cs.webkitTextFillColor)) return; // teks gradasi
      let fg = parse(cs.color); if (!fg || fg[3] < .05) return;
      const bk = backs(el); if (!bk) return;
      n++;
      let worst = 99, wb = null;
      bk.forEach(b => { const f = fg[3] < 1 ? blend(fg, b) : fg; const q = ratio(f, b); if (q < worst) { worst = q; wb = b } });
      if (worst < MIN) {
        const txt = (isField ? el.value : [...el.childNodes].filter(t => t.nodeType === 3).map(t => t.textContent).join(' ')).trim().replace(/\s+/g, ' ').slice(0, 40);
        const id = el.id ? '#' + el.id : (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '');
        bad.push(worst.toFixed(2) + ' "' + txt + '" ' + el.tagName.toLowerCase() + id + ' huruf ' + cs.color + ' latar rgb(' + wb.slice(0, 3).map(Math.round).join(',') + ')');
      }
    });
  });
  return { n, bad };
};
(async () => {
  const b = await chromium.launch(); const fails = []; let total = 0; const errors = [];
  for (const [st, th] of [['modern', 'light'], ['modern', 'dark'], ['warna', 'light'], ['warna', 'dark']]) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const tag = (st === 'modern' ? 'Profesional' : 'Hitam Putih') + ' ' + (th === 'dark' ? 'gelap' : 'terang');
    p.on('pageerror', e => errors.push(tag + ': ' + e.message));
    p.on('dialog', d => d.dismiss());
    await p.route('https://bisnisku.test/**', serve);
    await p.route(/^https:\/\/(?!bisnisku\.test)/, r => r.abort());
    await p.addInitScript(([st, th]) => {
      localStorage.setItem('bisnisku-r1', '1'); localStorage.setItem('bisnisku-look', st + '|' + th);
      window.open = () => ({}); window.print = () => { };
      window.BisnisAndroid = { alarmSet: () => true, alarmExactOk: () => true, alarmBatteryOk: () => true, alarmMark: () => { }, alarmTest: () => { }, sndPick: () => { }, sndPlay: () => { }, tgSet: () => true, tgMsg: () => { }, setBars: () => { }, bioAvailable: () => false, installTime: () => Date.now() };
    }, [st, th]);
    await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2500);
    await p.evaluate(([st, th]) => {
      try { bkSkip = true } catch (e) { } db.onb = 1; ensureX(); db.prof = { name: 'Kopi Senja' };
      db.style = st === 'warna' ? 'foto' : 'modern'; db.theme = th;
      db.prod = [{ id: 'p1', name: 'Es kopi susu', price: 18000, cost: 7000 }, { id: 'p2', name: 'Croissant', price: 22000, cost: 9000 }];
      db.bahan = [{ id: 'b1', name: 'Susu', unit: 'liter', stock: 5, use: 1, min: 1, track: true, sd: todayK(), price: 18000 }];
      const n = new Date(); for (let i = 1; i <= 20; i++) { const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - i); db.days[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = { omset: 900000 + i * 7000, modal: 400000 } }
      save(); applyTheme(); try { renDash() } catch (e) { }
    }, [st, th]);
    await p.waitForTimeout(600);
    const okStyle = await p.evaluate(() => document.documentElement.getAttribute('data-style'));
    if (okStyle !== st) fails.push(tag + ': tema tidak terpasang (' + okStyle + ')');
    const reset = () => p.evaluate(() => { try { dlgEnd(0) } catch (e) { } try { gsClose() } catch (e) { } try { pwClose() } catch (e) { } try { while (closeSub()); } catch (e) { } try { busyOff() } catch (e) { } try { botClose() } catch (e) { } ['calc', 'qe', 'sh', 'acc', 'cus'].forEach(i => { const e = document.getElementById(i); if (e) e.hidden = true }) });
    const screens = [['dasbor', 'tab(0)', '#p0|#nav'], ['harian', 'tab(1)', '#p1'], ['bulanan', 'tab(2)', '#p2'], ['kasir', 'tab(5)', '#p5|#nav'], ['stok', 'tab(3)', '#p3'], ['setelan', 'tab(4)', '#p4'],
      ['kalkulator', 'tab(0);calOpen()', '#calc'], ['akun', 'tab(4);openAcc()', '#acc'], ['toast', "tab(0);toast('Tersimpan')", '#toast']];
    const subs = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-sp]')].map(b => b.dataset.sp))].filter(x => !/^(gacc|plan)$/.test(x)));
    subs.forEach(s => screens.push(['sub-' + s, "tab(4);openSub('" + s + "')", '#sp-' + s]));
    for (const [nm, js, sel] of screens) {
      await reset(); const e = await p.evaluate(js).then(() => null, e => e.message); if (e) continue;
      await p.waitForTimeout(nm === 'kalkulator' ? 500 : 350);
      if (nm === 'kalkulator') await p.evaluate(() => { const b = document.querySelector('#calc [data-k="7"],#calc button'); b && b.click() }).catch(() => { });
      const r = await p.evaluate(AUDIT, [sel, MIN]);
      total += r.n; r.bad.forEach(x => fails.push(tag + ' [' + nm + '] ' + x));
    }
    if (st === 'modern') {
      await reset(); await p.evaluate(() => tab(1)); await p.waitForTimeout(500);
      const q = await p.evaluate(() => { const i = document.getElementById('navind'); return { pill: i ? +getComputedStyle(i).opacity : 0, w: i ? i.getBoundingClientRect().width : 0, acc: getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() } });
      if (!(q.pill > .9 && q.w > 20)) fails.push(tag + ': kapsul aktif di tombol bawah tidak terlihat (' + JSON.stringify(q) + ')');
      if (q.acc) fails.push(tag + ': masih ada aksen oranye lama (' + q.acc + ')');
      await p.evaluate(() => tab(5)); await p.waitForTimeout(500);
      const k = await p.evaluate(() => { const nv = document.getElementById('nav'), i = document.getElementById('navind'), m = document.getElementById('micb'), bs = [].slice.call(nv.querySelectorAll('button')); const ir = i.getBoundingClientRect(), mr = m.getBoundingClientRect(), nr = nv.getBoundingClientRect(); return { pill: +getComputedStyle(i).opacity, cover: Math.abs((ir.left + ir.right) - (mr.left + mr.right)) <= 8 && ir.height >= 36 && ir.width >= 36, h: bs.map(b => Math.round(b.getBoundingClientRect().height)), sv: bs.map(b => Math.round(Math.max.apply(null, [].map.call(b.querySelectorAll(':scope > svg'), x => x.getBoundingClientRect().width)))), top: bs.map(b => Math.round(b.getBoundingClientRect().top)), inBar: mr.top >= nr.top - 1 && mr.bottom <= nr.bottom + 1, bg: getComputedStyle(m).backgroundColor, wide: nr.width / innerWidth } });
      const same = a => a.every(v => Math.abs(v - a[0]) <= 1);
      if (!(k.pill > .9 && k.cover)) fails.push(tag + ': kapsul tidak membungkus tombol Kasir (' + JSON.stringify(k) + ')');
      if (!same(k.h) || !same(k.sv) || !same(k.top) || !k.inBar) fails.push(tag + ': 5 tombol bawah tidak sama ukuran / Kasir menonjol (' + JSON.stringify(k) + ')');
      if (k.bg !== 'rgba(0, 0, 0, 0)') fails.push(tag + ': tombol Kasir masih punya latar sendiri (' + k.bg + ')');
      if (!(k.wide > .88)) fails.push(tag + ': bar bawah belum selebar layar (' + k.wide + ')');
      await p.evaluate(() => tab(0)); await p.waitForTimeout(400);
      const mx = await p.evaluate(() => { DRG = 7; dSet('dch', dChart()); const e = document.querySelector('#dch .gsw path.l'); return e ? getComputedStyle(e).stroke : null });
      const rgb = (mx || '').match(/\d+/g) || []; if (!(+rgb[2] > +rgb[0] + 60)) fails.push(tag + ': garis omset tidak biru (' + mx + ')');
      else console.log('  ok  ' + tag + ': kapsul membungkus 5 tombol sama besar, garis omset biru');
    }
    if (st === 'warna') { // Hitam Putih: tidak boleh ada teks oranye/biru sisa tema Profesional (mis. tautan Detail)
      const f0 = fails.length;
      for (const t of [0, 1, 4]) {
        await reset(); await p.evaluate(t => tab(t), t); await p.waitForTimeout(450);
        const col = await p.evaluate(() => { const out = []; document.querySelectorAll('#p0 *,#p1 *,#p4 *').forEach(el => { if (!el.offsetParent || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; const m = getComputedStyle(el).color.match(/\d+(\.\d+)?/g); if (!m) return; const [r, g, b] = m.map(Number).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return; const sat = d / (1 - Math.abs(mx + mn - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; if (sat > .45 && ((h >= 15 && h <= 45) || (h >= 205 && h <= 245))) out.push(el.textContent.trim().slice(0, 30) + ' ' + getComputedStyle(el).color) }); return out.slice(0, 8) });
        if (col.length) fails.push(tag + ' tab ' + t + ': teks berwarna di Hitam Putih: ' + col.join(' | '));
      }
      if (fails.length === f0) console.log('  ok  ' + tag + ': teks dasbor, buku, setelan tetap monokrom');
    }
    const txt = await p.evaluate(() => document.body.innerText);
    if (/Dari foto profil|From profile photo|Ikon aplikasi ikut berganti/.test(txt)) fails.push(tag + ': masih ada teks tema foto profil / ganti ikon');
    await p.close();
  }
  await b.close();
  console.log('  teks diperiksa: ' + total);
  const uniq = [...new Set(fails)];
  if (errors.length) uniq.unshift('error halaman: ' + [...new Set(errors)].slice(0, 5).join('; '));
  if (uniq.length) { console.error('GAGAL kontras (min ' + MIN + ':1), ' + uniq.length + ' teks:\n' + uniq.slice(0, 80).join('\n')); process.exit(1) }
  console.log('  ok  semua teks terbaca (kontras minimal ' + MIN + ':1) di Profesional & Hitam Putih, terang & gelap');
  console.log('SEMUA OK');
})().catch(e => { console.error(e.message); process.exit(1) });
