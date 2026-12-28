// Laporan Telegram otomatis Bisnisku.
// Satu bot resmi. Aplikasi (HP kasir) mengirim laporan (teks atau gambar struk) ke sini pada jam yang diatur pemilik,
// server meneruskan ke maksimal 3 penerima. Isi laporan TIDAK disimpan, hanya diteruskan; untuk gambar struk yang disimpan
// hanya kode file Telegram (file_id) supaya tombol "rincian belanja" bisa menukar gambar tanpa menyimpan gambarnya di sini.
// Yang disimpan: id sambungan, hash kunci HP, nama usaha, jam kirim, chat id penerima, tanggal terakhir terkirim.
import { p256 } from '@noble/curves/p256';
import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex } from '@noble/hashes/utils';
import { Sup } from './sup.js';

const te = new TextEncoder();
export const MAX_PENERIMA = 3;
const KODE_MENIT = 30;
const TELAT_MENIT = 30;
const DAY = 864e5;
const TRIAL_HARI = 7;
// laporan bulanan/tahunan bentuk gambar: beri HP waktu sebentar untuk mengirim gambarnya, setelah itu server mengirim teksnya
const TUNGGU_GAMBAR = 8 * 60000;

export const hx = s => bytesToHex(sha256(te.encode(s)));
export const hookSecret = tok => hx('bisnisku-tg-hook:' + tok).slice(0, 48);
// HTML Telegram yang diizinkan dari aplikasi: <b>, <i>, <blockquote> (boleh "expandable") + entitas &amp; &lt; &gt; &quot; &#39;
export function htmlAman(t) {
  const sisa = String(t).replace(/<\/?(?:b|i)>|<blockquote(?: expandable)?>|<\/blockquote>/g, '').replace(/&(?:amp|lt|gt|quot|#39);/g, '');
  if (/[<>]/.test(sisa) || /&/.test(sisa)) return false;
  const st = []; for (const m of String(t).matchAll(/<(\/?)(b|i|blockquote)\b[^>]*>/g)) { if (!m[1]) st.push(m[2]); else if (st.pop() !== m[2]) return false; }
  return st.length === 0;
}
// gambar laporan: hanya PNG asli (tanda awal file), maks 900 KB
export function pngValid(b64) {
  if (typeof b64 !== 'string' || b64.length > 1240000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
  let s; try { s = atob(b64); } catch (e) { return null; }
  if (s.length < 100 || s.length > 900 * 1024) return null;
  const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  const sig = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]; for (let i = 0; i < 8; i++) if (u[i] !== sig[i]) return null;
  return u;
}

function tglLokal(now, tz) { return new Date(now + tz * 60000).toISOString().slice(0, 10); }
function menitLokal(now, tz) { const d = new Date(now + tz * 60000); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
const jam = (h, m) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS link(id TEXT PRIMARY KEY, kh TEXT NOT NULL, acct TEXT DEFAULT '', name TEXT DEFAULT '', on_ INTEGER DEFAULT 0, hh INTEGER DEFAULT 21, mm INTEGER DEFAULT 0, tz INTEGER DEFAULT 420, last TEXT DEFAULT '', lastat INTEGER DEFAULT 0, lastver INTEGER DEFAULT 0, msgs TEXT DEFAULT '[]', pdate TEXT DEFAULT '', pdone TEXT DEFAULT '[]', nday TEXT DEFAULT '', ntest INTEGER DEFAULT 0, nedit INTEGER DEFAULT 0, alerted TEXT DEFAULT '', created INTEGER DEFAULT 0, ok_until INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS chat(id TEXT NOT NULL, chat INTEGER NOT NULL, fname TEXT DEFAULT '', at INTEGER DEFAULT 0, PRIMARY KEY(id, chat))`,
  `CREATE TABLE IF NOT EXISTS kode(code TEXT PRIMARY KEY, id TEXT NOT NULL, exp INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS trial(acct TEXT PRIMARY KEY, first INTEGER NOT NULL)`,
  // laporan bulanan (j='b') & tahunan (j='t'): satu kiriman berikutnya per usaha. Hanya teks + waktu kirim; gambarnya tidak pernah disimpan di sini.
  // Teks dihapus begitu terkirim. last/lfmt = periode terakhir yang terkirim dan bentuknya (mencegah kiriman dobel).
  `CREATE TABLE IF NOT EXISTS jad(id TEXT NOT NULL, j TEXT NOT NULL, on_ INTEGER DEFAULT 0, per TEXT DEFAULT '', at INTEGER DEFAULT 0, fmt TEXT DEFAULT 'txt', text TEXT DEFAULT '', html INTEGER DEFAULT 0, last TEXT DEFAULT '', lfmt TEXT DEFAULT '', pdone TEXT DEFAULT '', PRIMARY KEY(id, j))`,
  // teks laporan terakhir per usaha (hanya teks, tanpa gambar), dipakai kalau HP mati saat jam kirim
  `CREATE TABLE IF NOT EXISTS rep(id TEXT PRIMARY KEY, date TEXT NOT NULL, text TEXT NOT NULL, html INTEGER DEFAULT 0, ver INTEGER DEFAULT 0, sub INTEGER DEFAULT 0, det INTEGER DEFAULT 1, at INTEGER DEFAULT 0)`,
];

export class Tg {
  // sql(query, ...binds) -> array of rows
  // opsi: sup=false -> tanpa chat support (Durable Object laporan); link=false -> tanpa tabel laporan (Durable Object support)
  constructor(sql, env, fetchFn, now = () => Date.now(), opsi = {}) {
    this.kunci = new Map(); this.q = sql; this.env = env; this.fetch = fetchFn; this.now = now || (() => Date.now()); this.opsi = { sup: true, link: true, ...opsi };
    for (const s of SCHEMA) this.q(s);
    // tabel lama di server: tambahkan kolom baru tanpa menghapus data
    const ada = new Set(this.q('PRAGMA table_info(link)').map(c => c.name));
    for (const [c, def] of [['lastfp', "TEXT DEFAULT ''"], ['lastver', 'INTEGER DEFAULT 0'], ['msgs', "TEXT DEFAULT '[]'"], ['nday', "TEXT DEFAULT ''"], ['pdate', "TEXT DEFAULT ''"], ['pdone', "TEXT DEFAULT '[]'"], ['ntest', 'INTEGER DEFAULT 0'], ['nedit', 'INTEGER DEFAULT 0'], ['nnote', 'INTEGER DEFAULT 0'], ['fmt', "TEXT DEFAULT 'txt'"], ['f1', "TEXT DEFAULT ''"], ['f2', "TEXT DEFAULT ''"], ['sub', 'INTEGER DEFAULT 0'], ['det', 'INTEGER DEFAULT 1']])
      if (!ada.has(c)) this.q('ALTER TABLE link ADD COLUMN ' + c + ' ' + def);
    if (this.opsi.link) { const adaR = new Set(this.q('PRAGMA table_info(rep)').map(c => c.name)); if (!adaR.has('fp')) this.q("ALTER TABLE rep ADD COLUMN fp TEXT DEFAULT ''"); }
    this.sup = this.opsi.sup ? new Sup(this) : null;
  }
  one(q, ...b) { return this.q(q, ...b)[0] || null; }

  async api(method, body) {
    const tok = this.env.TELEGRAM_BOT_TOKEN;
    if (!tok) throw Object.assign(new Error('bot belum siap'), { code: 'bot_belum_siap' });
    const r = await this.fetch('https://api.telegram.org/bot' + tok + '/' + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body, (k, v) => k === '__ulang' ? undefined : v) });
    let j = {}; try { j = await r.json(); } catch (e) { }
    // Telegram membatasi ~30 pesan/detik untuk semua bot: kalau disuruh tunggu sebentar (<=2 dtk) tunggu lalu coba sekali lagi
    if (r.status === 429 && !body.__ulang) {
      const w = +(j.parameters && j.parameters.retry_after) || 1;
      if (w <= 2) { await new Promise(res => setTimeout(res, w * 1000 + 50)); return this.api(method, { ...body, __ulang: 1 }); }
    }
    return { ok: r.ok && j.ok !== false, status: r.status, j, sibuk: r.status === 429 };
  }
  async kirim(chat, text, html, markup) {
    const body = { chat_id: chat, text, disable_web_page_preview: true };
    if (html) body.parse_mode = 'HTML';
    if (markup) body.reply_markup = markup;
    const r = await this.api('sendMessage', body);
    // diblokir / chat hilang: hapus penerima itu
    if (!r.ok && (r.status === 403 || (r.status === 400 && /chat not found/i.test(r.j.description || '')))) this.q('DELETE FROM chat WHERE chat=?', chat);
    this.sibuk = !!r.sibuk;
    return r.ok ? ((r.j.result && r.j.result.message_id) || true) : false;
  }
  // kirim / ganti gambar (multipart). foto = bytes PNG atau file_id (string)
  async media(method, fields, foto) {
    const tok = this.env.TELEGRAM_BOT_TOKEN;
    if (!tok) throw Object.assign(new Error('bot belum siap'), { code: 'bot_belum_siap' });
    if (typeof foto === 'string') {
      const body = { ...fields };
      if (method === 'sendPhoto') body.photo = foto;
      else body.media = { type: 'photo', media: foto, caption: fields.caption || '' };
      if (method !== 'sendPhoto') delete body.caption;
      return this.api(method, body);
    }
    const fd = new FormData();
    for (const [k, v] of Object.entries(fields)) if (v != null && k !== 'caption' || (k === 'caption' && method === 'sendPhoto')) fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    if (method === 'sendPhoto') fd.append('photo', new Blob([foto], { type: 'image/png' }), 'laporan.png');
    else { fd.append('media', JSON.stringify({ type: 'photo', media: 'attach://f', caption: fields.caption || '' })); fd.append('f', new Blob([foto], { type: 'image/png' }), 'laporan.png'); }
    const r = await this.fetch('https://api.telegram.org/bot' + tok + '/' + method, { method: 'POST', body: fd });
    let j = {}; try { j = await r.json(); } catch (e) { }
    return { ok: r.ok && j.ok !== false, status: r.status, j, sibuk: r.status === 429 };
  }
  // file (dokumen): gambar laporan bulanan/tahunan dikirim sebagai file supaya tidak dikecilkan Telegram. isi = bytes PNG atau file_id
  async berkas(chat, isi, nama, caption) {
    const tok = this.env.TELEGRAM_BOT_TOKEN;
    if (!tok) throw Object.assign(new Error('bot belum siap'), { code: 'bot_belum_siap' });
    let r;
    if (typeof isi === 'string') r = await this.api('sendDocument', { chat_id: chat, document: isi, caption });
    else {
      const fd = new FormData(); fd.append('chat_id', String(chat)); if (caption) fd.append('caption', caption);
      fd.append('document', new Blob([isi], { type: 'image/png' }), nama);
      const q = await this.fetch('https://api.telegram.org/bot' + tok + '/sendDocument', { method: 'POST', body: fd });
      let j = {}; try { j = await q.json(); } catch (e) { }
      r = { ok: q.ok && j.ok !== false, status: q.status, j, sibuk: q.status === 429 };
    }
    this.sibuk = !!r.sibuk;
    if (!r.ok && (r.status === 403 || (r.status === 400 && /chat not found/i.test((r.j && r.j.description) || '')))) this.q('DELETE FROM chat WHERE chat=?', chat);
    const d = r.ok && r.j.result && r.j.result.document; return r.ok ? { fid: (d && d.file_id) || '' } : null;
  }
  static fid(j) { const ph = j && j.result && j.result.photo; return Array.isArray(ph) && ph.length ? ph[ph.length - 1].file_id : ''; }
  async botName() {
    if (this.env.TG_BOT) return this.env.TG_BOT;
    if (this._bn) return this._bn;
    const r = await this.api('getMe', {});
    if (!r.ok || !r.j.result) throw Object.assign(new Error('bot belum siap'), { code: 'bot_belum_siap' });
    return (this._bn = r.j.result.username);
  }

  // ===== izin paket: Max (status bertanda tangan dari server langganan) atau masa coba 7 hari per akun
  bolehMax(b, pub, row) {
    const now = this.now();
    if (this.env.TG_OPEN === '1') return true;
    // pemilik / tester gratis: `tu` (batas waktu) hanya diisi oleh worker setelah token Google diperiksa, tidak pernah dari klien
    const tu = +b.tu;
    if (tu > now && tu < now + 4 * 366 * DAY) { if (row) this.q('UPDATE link SET ok_until=? WHERE id=?', tu, row.id); return true; }
    const acct = String(b.acct || '');
    if (b.ent && b.sig && pub) {
      try {
        const e = JSON.parse(b.ent);
        if (e.p === 'max' && e.e > now && (!acct || e.a === acct) && [].concat(pub).some(pk => { try { return p256.verify(String(b.sig), sha256(te.encode(String(b.ent))), pk); } catch (x) { return false; } })) {
          if (row) this.q('UPDATE link SET ok_until=? WHERE id=?', e.e, row.id);
          return true;
        }
      } catch (x) { }
    }
    if (!/^[0-9a-f]{64}$/.test(acct)) return false;
    let t = this.one('SELECT first FROM trial WHERE acct=?', acct);
    if (!t) { this.q('INSERT INTO trial(acct, first) VALUES(?,?)', acct, now); t = { first: now }; }
    const until = t.first + TRIAL_HARI * DAY;
    if (row && until > (row.ok_until || 0)) this.q('UPDATE link SET ok_until=? WHERE id=?', until, row.id);
    return until > now;
  }

  // ===== sambungan aplikasi: id + kunci rahasia HP (hanya hash yang disimpan)
  auth(b, buat) {
    const id = String(b.id || ''), k = String(b.k || '');
    if (!/^[0-9a-f]{32}$/.test(id) || !/^[0-9a-f]{64}$/.test(k)) return { err: 'format_salah' };
    const kh = hx(k);
    let row = this.one('SELECT * FROM link WHERE id=?', id);
    if (!row) {
      if (!buat) return { err: 'belum_terdaftar' };
      // satu akun Google maksimal 10 usaha yang tersambung Telegram
      const ac = String(b.acct || '');
      if (/^[0-9a-f]{64}$/.test(ac) && (this.one('SELECT COUNT(*) AS n FROM link WHERE acct=?', ac).n || 0) >= 10) return { err: 'batas_usaha' };
      // banjir pendaftaran palsu: maks 5000 sambungan baru per jam
      if ((this.one('SELECT COUNT(*) AS n FROM link WHERE created>?', this.now() - 3600e3).n || 0) >= 5000) return { err: 'sibuk' };
      this.q('INSERT INTO link(id, kh, acct, name, created) VALUES(?,?,?,?,?)', id, kh, String(b.acct || '').slice(0, 64), String(b.name || '').slice(0, 40), this.now());
      row = this.one('SELECT * FROM link WHERE id=?', id);
    } else if (row.kh !== kh) return { err: 'kunci_salah' };
    return { row };
  }
  // /stop atau bot diblokir: hapus penerima dari semua sambungan di sini
  lepas(chat) { if (!/^-?\d{1,20}$/.test(chat)) return 0; const n = (this.one('SELECT COUNT(*) AS n FROM chat WHERE chat=?', chat) || {}).n || 0; if (n) this.q('DELETE FROM chat WHERE chat=?', chat); return n; }
  // pindah sambungan lama dari Durable Object "utama" ke shard-nya
  ambil(id) {
    if (!/^[0-9a-f]{32}$/.test(id)) return {};
    const row = this.one('SELECT * FROM link WHERE id=?', id); if (!row) return {};
    const chats = this.q('SELECT * FROM chat WHERE id=?', id); const jads = this.q('SELECT * FROM jad WHERE id=?', id); this.q('DELETE FROM jad WHERE id=?', id);
    this.q('DELETE FROM chat WHERE id=?', id); this.q('DELETE FROM link WHERE id=?', id);
    return { row, chats, jads };
  }
  taruh(x) {
    const r = x.row; if (!r || !/^[0-9a-f]{32}$/.test(r.id) || this.one('SELECT id FROM link WHERE id=?', r.id)) return;
    const kol = new Set(this.q('PRAGMA table_info(link)').map(c => c.name)), ks = Object.keys(r).filter(k => kol.has(k));
    this.q('INSERT INTO link(' + ks.join(',') + ') VALUES(' + ks.map(() => '?').join(',') + ')', ...ks.map(k => r[k]));
    for (const c of x.chats || []) this.q('INSERT OR IGNORE INTO chat(id, chat, fname, at) VALUES(?,?,?,?)', c.id, c.chat, c.fname || '', c.at || 0);
    for (const j of x.jads || []) this.q('INSERT OR IGNORE INTO jad(id, j, on_, per, at, fmt, text, html, last, lfmt, pdone) VALUES(?,?,?,?,?,?,?,?,?,?,?)', r.id, j.j, j.on_ || 0, j.per || '', j.at || 0, j.fmt || 'txt', j.text || '', j.html || 0, j.last || '', j.lfmt || '', j.pdone || '');
  }
  chats(id) { return this.q('SELECT chat, fname, at FROM chat WHERE id=? ORDER BY at', id).map(c => ({ c: String(c.chat), n: c.fname, at: c.at })); }

  async link(b, pub) {
    const { row, err } = this.auth(b, true); if (err) return { ok: false, code: err };
    if (b.name) this.q('UPDATE link SET name=? WHERE id=?', String(b.name).slice(0, 40), row.id);
    if (!this.bolehMax(b, pub, row)) return { ok: false, code: 'perlu_max' };
    if (this.chats(row.id).length >= MAX_PENERIMA) return { ok: false, code: 'penuh' };
    const now = this.now();
    this.q('DELETE FROM kode WHERE exp<?', now);
    if ((this.one('SELECT COUNT(*) AS n FROM kode WHERE id=?', row.id).n || 0) >= 10) return { ok: false, code: 'terlalu_sering' };
    const r = crypto.getRandomValues(new Uint8Array(12));
    const code = row.id[0] + bytesToHex(r).slice(1);
    this.q('INSERT INTO kode(code, id, exp) VALUES(?,?,?)', code, row.id, now + KODE_MENIT * 60000);
    const bot = await this.botName();
    return { ok: true, code, bot, url: 'https://t.me/' + bot + '?start=' + code, exp: now + KODE_MENIT * 60000 };
  }
  state(b) {
    const { row, err } = this.auth(b, false); if (err) return { ok: err === 'belum_terdaftar', code: err, chats: [] };
    return { ok: true, chats: this.chats(row.id), on: !!row.on_, hh: row.hh, mm: row.mm, last: row.last, lastat: row.lastat, fmt: row.fmt || 'txt' };
  }
  async del(b) {
    const { row, err } = this.auth(b, false); if (err) return { ok: false, code: err };
    const c = String(b.chat || '');
    const ada = this.one('SELECT chat FROM chat WHERE id=? AND chat=?', row.id, c);
    if (!ada) return { ok: true, chats: this.chats(row.id) };
    this.q('DELETE FROM chat WHERE id=? AND chat=?', row.id, c);
    try { await this.kirim(c, 'Kamu tidak lagi menerima laporan ' + (row.name || 'Bisnisku') + '.'); } catch (e) { }
    return { ok: true, chats: this.chats(row.id) };
  }
  cfg(b) {
    const { row, err } = this.auth(b, true); if (err) return { ok: false, code: err };
    const hh = Math.min(23, Math.max(0, parseInt(b.hh, 10) || 0)), mm = Math.min(59, Math.max(0, parseInt(b.mm, 10) || 0));
    const tz = Math.min(840, Math.max(-720, parseInt(b.tz, 10) || 0));
    const now = this.now(), today = tglLokal(now, tz);
    // jam baru sudah lewat hari ini -> jangan langsung kirim peringatan "belum masuk"
    const alerted = menitLokal(now, tz) >= hh * 60 + mm ? today : row.alerted;
    this.q('UPDATE link SET on_=?, hh=?, mm=?, tz=?, name=?, alerted=? WHERE id=?', b.on ? 1 : 0, hh, mm, tz, String(b.name || row.name).slice(0, 40), alerted, row.id);
    return { ok: true };
  }
  // aplikasi menyimpan teks laporan hari ini (tanpa gambar) supaya server bisa mengirimnya saat HP mati
  simpan(b, pub) {
    const { row, err } = this.auth(b, false); if (err) return { ok: false, code: err };
    // ikut memperbarui masa berlaku (ok_until) supaya kirim otomatis dari server tidak tertahan.
    // pub wajib ikut: tanpa itu bukti langganan Max tidak terbaca dan titipan pelanggan yang masa cobanya lewat ditolak
    if (!this.bolehMax(b, pub, row)) return { ok: false, code: 'perlu_max' };
    const date = String(b.date || '');
    if (!/^\d{4}-\d\d-\d\d$/.test(date)) return { ok: false, code: 'format_salah' };
    // belum ada catatan hari itu: buang teks yang tersimpan supaya server tidak mengirim laporan kosong
    if (+b.emp) { this.q('DELETE FROM rep WHERE id=? AND date=?', row.id, date); return { ok: true, kosong: true }; }
    let text = String(b.text || '').trim();
    if (!text) return { ok: false, code: 'kosong' };
    let html = !!b.html && htmlAman(text);
    if (!html && b.html) text = text.replace(/<[^>]*>/g, '');
    if (text.length > 3500) { text = text.slice(0, 3500) + '…'; if (html && !htmlAman(text)) { html = false; text = text.replace(/<[^>]*>/g, ''); } }
    const ver = Math.max(0, Math.floor(+b.ver || 0));
    this.q('INSERT OR REPLACE INTO rep(id, date, text, html, ver, sub, det, at, fp) VALUES(?,?,?,?,?,?,?,?,?)', row.id, date, text, html ? 1 : 0, ver, b.sub ? 1 : 0, b.det == null ? 1 : (+!!+b.det), this.now(), String(b.fp || '').slice(0, 64));
    return { ok: true };
  }
  // ===== laporan bulanan & tahunan
  static jadBaca(b) {
    const j = b.j === 'b' || b.j === 't' ? b.j : '', per = String(b.per || '');
    if (!j || !(j === 'b' ? /^\d{4}-(0[1-9]|1[0-2])$/ : /^\d{4}$/).test(per)) return null;
    let text = String(b.text || '').trim(), html = !!b.html && htmlAman(text);
    if (!html && b.html) text = text.replace(/<[^>]*>/g, '');
    if (text.length > 3500) { text = text.slice(0, 3500) + '…'; if (html && !htmlAman(text)) { html = false; text = text.replace(/<[^>]*>/g, ''); } }
    return { j, per, text, html };
  }
  jad(id, j) { let r = this.one('SELECT * FROM jad WHERE id=? AND j=?', id, j); if (!r) { this.q('INSERT INTO jad(id, j) VALUES(?,?)', id, j); r = this.one('SELECT * FROM jad WHERE id=? AND j=?', id, j); } return r; }
  // aplikasi menitipkan kiriman berikutnya (teks saja) atau mematikan jadwalnya
  psimpan(b, pub) {
    const { row, err } = this.auth(b, true); if (err) return { ok: false, code: err };
    const j = b.j === 'b' || b.j === 't' ? b.j : ''; if (!j) return { ok: false, code: 'format_salah' };
    const s = this.jad(row.id, j);
    if (!+b.on) { this.q("UPDATE jad SET on_=0, text='', per='', at=0, pdone='' WHERE id=? AND j=?", row.id, j); return { ok: true }; }
    if (!this.bolehMax(b, pub, row)) return { ok: false, code: 'perlu_max' };
    const x = Tg.jadBaca(b), at = Math.floor(+b.at || 0), now = this.now();
    if (!x || !(at > now - 4 * DAY && at < now + 400 * DAY)) return { ok: false, code: 'format_salah' };
    if (s.last === x.per) return { ok: true, dup: true };
    // belum ada catatan di periode itu: jadwal tetap tercatat, tapi tidak ada yang dikirim
    this.q('UPDATE jad SET on_=1, per=?, at=?, fmt=?, text=?, html=?, pdone=CASE WHEN per=? THEN pdone ELSE \'\' END WHERE id=? AND j=?', x.per, at, b.fmt === 'img' ? 'img' : 'txt', +b.emp ? '' : x.text, x.html ? 1 : 0, x.per, row.id, j);
    return { ok: true };
  }
  // kirim laporan bulanan/tahunan (dari HP, aplikasi, atau tes). Satu kali per periode; kunci yang sama dipakai cadangan server.
  async psend(b, pub) {
    const { row, err } = this.auth(b, false); if (err) return { ok: false, code: err };
    if (!this.bolehMax(b, pub, row)) return { ok: false, code: 'perlu_max' };
    const x = Tg.jadBaca(b), test = !!+b.test; if (!x) return { ok: false, code: 'format_salah' };
    if (+b.emp && !test) return { ok: false, code: 'kosong_hari_ini' };
    if (!x.text) return { ok: false, code: 'kosong' };
    let img = null; if (b.fmt === 'img') { img = pngValid(b.img); if (!img) return { ok: false, code: 'gambar_tidak_valid' }; }
    // belum waktunya: HP yang jamnya kecepatan tidak boleh mengirim lebih awal
    if (!test) { const s = this.jad(row.id, x.j); if (s.on_ && s.per === x.per && s.at > this.now() + 5 * 60000) return { ok: false, code: 'belum_waktunya' }; }
    return this.jadKirim(row, { ...x, img, nama: String(b.file || 'Laporan').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60) || 'Laporan' }, test);
  }
  async jadKirim(row, x, test) {
    const k = row.id + '|' + x.j + x.per, t0 = this.kunci.get(k);
    if (!test) { if (t0 && this.now() - t0 < 90000) return { ok: false, code: 'sibuk', sent: 0 }; this.kunci.set(k, this.now()); }
    try {
      const s = this.jad(row.id, x.j), hari = new Date(this.now()).toISOString().slice(0, 10);
      if (test) {
        if (row.nday !== hari) { this.q('UPDATE link SET nday=?, ntest=0, nedit=0, nnote=0 WHERE id=?', hari, row.id); row.ntest = 0; }
        if (row.ntest >= 10) return { ok: false, code: 'terlalu_sering' };
        this.q('UPDATE link SET ntest=ntest+1 WHERE id=?', row.id);
      } else if (s.last === x.per && !(x.img && s.lfmt === 'txt!')) return { ok: true, dup: true, sent: 0 };
      const cs = this.chats(row.id); if (!cs.length) return { ok: false, code: 'belum_ada_penerima' };
      // penerima yang sudah kebagian (Telegram sempat padat di tengah jalan) tidak dikirimi lagi
      let sudah = []; if (!test && s.last !== x.per) { try { const p = JSON.parse(s.pdone || '{}'); if (p.per === x.per) sudah = p.c || []; } catch (e) { } }
      let fid = '', n = 0, padat = false;
      for (const c of cs) {
        if (sudah.includes(c.c)) continue;
        let ok = false;
        if (x.img) { const r = await this.berkas(c.c, fid || x.img, x.nama + '.png', (test ? 'Tes kirim laporan\n' : '') + x.nama + ' · ' + (row.name || 'Bisnisku')); if (r) { ok = true; if (r.fid) fid = r.fid; } }
        else ok = !!(await this.kirim(c.c, (test ? (x.html ? '<b>Tes kirim laporan</b>\n\n' : 'Tes kirim laporan\n\n') : '') + x.text, x.html));
        if (ok) { n++; sudah.push(c.c); } else if (this.sibuk) { padat = true; break; }
      }
      if (test) return n ? { ok: true, sent: n } : { ok: false, code: padat ? 'sibuk' : 'gagal_kirim' };
      if (padat) { this.q('UPDATE jad SET pdone=? WHERE id=? AND j=?', JSON.stringify({ per: x.per, c: sudah }), row.id, x.j); return { ok: false, code: 'sibuk', sent: n }; }
      if (!sudah.length) return { ok: false, code: 'gagal_kirim' };
      // 'txt!' = teks cadangan padahal pilihannya gambar: gambarnya masih boleh menyusul satu kali saat aplikasi dibuka
      this.q("UPDATE jad SET last=?, lfmt=?, text='', pdone='' WHERE id=? AND j=?", x.per, x.img ? 'img' : x.cadangan ? 'txt!' : 'txt', row.id, x.j);
      return { ok: true, sent: n };
    } finally { if (!test) this.kunci.delete(k); }
  }
  // tiap menit: teks cadangan untuk HP yang mati / tidak ada internet saat waktunya kirim (paling lama 3 hari sesudahnya)
  async jadCron(now) {
    let n = 0;
    for (const s of this.q("SELECT * FROM jad WHERE on_=1 AND text<>'' AND at<=? AND at>? ORDER BY at LIMIT 200", now, now - 3 * DAY)) {
      if (s.last === s.per || (s.fmt === 'img' && now < s.at + TUNGGU_GAMBAR)) continue;
      const row = this.one('SELECT * FROM link WHERE id=?', s.id); if (!row || (this.env.TG_OPEN !== '1' && !(row.ok_until > now))) continue;
      try { const r = await this.jadKirim(row, { j: s.j, per: s.per, text: s.text, html: !!s.html, cadangan: s.fmt === 'img' }); if (r && r.ok && r.sent) n++; else if (r && r.code === 'sibuk') break; } catch (e) { }
    }
    // sudah lewat 3 hari dan tidak pernah terkirim: isinya dibuang
    this.q("UPDATE jad SET text='' WHERE text<>'' AND at<?", now - 3 * DAY);
    return n;
  }
  // Kirim laporan otomatis dengan kunci per usaha+tanggal: permintaan paralel (HP asli + WebView) tidak pernah
  // mengirim 2 laporan kembar. Yang kalah diminta mencoba lagi ('sibuk'); setelah itu ia melihat laporan hari ini sudah ada.
  async send(b, pub) {
    if (b && b.test) return this._send(b, pub);
    const { row, err } = this.auth(b, false); if (err) return { ok: false, code: err };
    const k = row.id + '|' + String(b.date || ''), t0 = this.kunci.get(k);
    if (t0 && this.now() - t0 < 90000) return { ok: false, code: 'sibuk', sent: 0 };
    this.kunci.set(k, this.now());
    try { return await this._send(b, pub); } finally { this.kunci.delete(k); }
  }
  async kirimTersimpan(row, rp) {
    const k = row.id + '|' + rp.date, t0 = this.kunci.get(k);
    if (t0 && this.now() - t0 < 90000) return;
    this.kunci.set(k, this.now());
    try { return await this._send({ date: rp.date, text: rp.text, html: rp.html, ver: rp.ver, fp: rp.fp, sub: rp.sub, det: rp.det, fmt: 'txt' }, undefined, row); }
    finally { this.kunci.delete(k); }
  }
  async _send(b, pub, row0) {
    const { row, err } = row0 ? { row: row0 } : this.auth(b, false); if (err) return { ok: false, code: err };
    if (!row0 && !this.bolehMax(b, pub, row)) return { ok: false, code: 'perlu_max' };
    const date = String(b.date || ''), test = !!b.test;
    if (!/^\d{4}-\d\d-\d\d$/.test(date)) return { ok: false, code: 'format_salah' };
    // belum ada catatan: laporan otomatis tidak dikirim dan jatah sehari tidak terpakai (tes manual tetap boleh)
    if (!test && +b.emp) return { ok: false, code: 'kosong_hari_ini' };
    let text = String(b.text || '').trim();
    if (!text) return { ok: false, code: 'kosong' };
    // teks HTML hanya boleh tag tebal/miring/kutipan; selain itu dikirim sebagai teks biasa
    let html = !!b.html && htmlAman(text);
    if (!html && b.html) text = text.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    if (text.length > 3500) { text = text.slice(0, 3500) + '…'; if (html && !htmlAman(text)) { html = false; text = text.replace(/<[^>]*>/g, ''); } }
    const ver = Math.max(0, Math.floor(+b.ver || 0)), fp = String(b.fp || '').slice(0, 64);
    // gambar struk: PNG asli, maks 900 KB per gambar; img2 = versi tanpa rincian belanja
    const fmt = b.fmt === 'img' ? 'img' : 'txt';
    let img = null, img2 = null;
    if (fmt === 'img') { img = pngValid(b.img); if (!img) return { ok: false, code: 'gambar_tidak_valid' }; if (b.img2) { img2 = pngValid(b.img2); if (!img2) return { ok: false, code: 'gambar_tidak_valid' }; } }
    const sub = !!(fmt === 'img' ? img2 : b.sub), det = b.det == null ? true : !!+b.det;
    // batas harian supaya bot tidak dipakai untuk spam: tes 10x, pembaruan pesan 30x per hari
    const hari = new Date(this.now()).toISOString().slice(0, 10);
    if (row.nday !== hari) { this.q('UPDATE link SET nday=?, ntest=0, nedit=0, nnote=0 WHERE id=?', hari, row.id); row.ntest = 0; row.nedit = 0; row.nnote = 0; }
    if (test && row.ntest >= 10) return { ok: false, code: 'terlalu_sering' };
    if (!test && row.last === date && ver > row.lastver && row.nedit >= 30) return { ok: true, dup: true, sent: 0 };
    const d0 = new Date(this.now() + row.tz * 60000), jm = jam(d0.getUTCHours(), d0.getUTCMinutes());
    const cap = (pre) => (pre || '') + 'Laporan ' + (row.name || 'Bisnisku') + ' · ' + date;
    const tombol = (lihat) => sub ? { inline_keyboard: [[{ text: lihat ? 'Sembunyikan rincian belanja' : 'Tampilkan rincian belanja', callback_data: 'rb:' + row.id + ':' + (lihat ? 0 : 1) }]] } : undefined;
    // satu laporan per hari. Satu-satunya kiriman tambahan: laporan sudah terkirim sebagai teks cadangan dari server
    // (HP tertutup), lalu aplikasi dibuka dan mengirim gambar struk. Teks lama tetap ada, gambar dikirim sebagai pesan tambahan.
    if (!test && row.last === date) {
      if (!(fmt === 'img' && row.fmt !== 'img')) return { ok: true, dup: true, sent: 0 };
      let ms0 = []; try { ms0 = JSON.parse(row.msgs || '[]'); } catch (e) { }
      const tampil0 = det || !sub, ids = { f1: row.f1 || '', f2: row.f2 || '' }, baru = [];
      for (const c of this.chats(row.id)) { const mid = await this.gambarBaru(c.c, ids, img, img2, tampil0, cap(''), tombol(tampil0)); if (mid) baru.push([c.c, mid]); }
      if (!baru.length) return { ok: false, code: 'gagal_kirim' };
      this.q("UPDATE link SET lastver=?, lastfp=?, fmt='img', msgs=?, f1=?, f2=?, sub=?, det=? WHERE id=?", ver, fp, JSON.stringify(ms0.concat(baru)), ids.f1, ids.f2, sub ? 1 : 0, det ? 1 : 0, row.id);
      return { ok: true, sent: baru.length, tambah: true };
    }
    const cs = this.chats(row.id);
    if (!cs.length) return { ok: false, code: 'belum_ada_penerima' };
    // laporan yang sempat terkirim sebagian (Telegram sedang padat) -> lanjutkan hanya ke penerima yang belum
    let ms = [];
    if (!test && row.pdate === date) { try { ms = JSON.parse(row.pdone || '[]'); } catch (e) { ms = []; } }
    const sudah = new Set(ms.map(x => String(x[0])));
    let padat = false;
    const tampil = det || !sub, ids = { f1: test ? '' : (row.pdate === date ? row.f1 : ''), f2: test ? '' : (row.pdate === date ? row.f2 : '') };
    for (const c of cs) {
      if (sudah.has(String(c.c))) continue;
      let mid = 0;
      if (fmt === 'img') mid = await this.gambarBaru(c.c, ids, img, img2, tampil, cap(test ? 'Tes kirim laporan\n' : ''), test ? undefined : tombol(tampil));
      else mid = await this.kirim(c.c, (test ? (html ? '<b>Tes kirim laporan</b>\n\n' : 'Tes kirim laporan\n\n') : '') + text, html, undefined);
      if (mid) ms.push([c.c, mid]); else if (this.sibuk) { padat = true; break; }
    }
    if (test) { this.q('UPDATE link SET ntest=ntest+1 WHERE id=?', row.id); return ms.length ? { ok: true, sent: ms.length } : { ok: false, code: padat ? 'sibuk' : 'gagal_kirim' }; }
    if (padat) { this.q('UPDATE link SET pdate=?, pdone=?, f1=?, f2=? WHERE id=?', date, JSON.stringify(ms), ids.f1 || '', ids.f2 || '', row.id); return { ok: false, code: 'sibuk', sent: ms.length }; }
    if (!ms.length) return { ok: false, code: 'gagal_kirim' };
    this.q("UPDATE link SET last=?, lastat=?, lastver=?, lastfp=?, msgs=?, pdate='', pdone='[]', fmt=?, f1=?, f2=?, sub=?, det=? WHERE id=?", date, this.now(), ver, fp, JSON.stringify(ms), fmt, ids.f1 || '', ids.f2 || '', sub ? 1 : 0, det ? 1 : 0, row.id);
    return { ok: true, sent: ms.length };
  }
  // gambar ke satu penerima. Penerima pertama: unggah gambar; kalau ada versi tanpa rincian, kode file-nya diambil dengan
  // mengganti gambar sebentar lalu dikembalikan (tidak ada gambar yang disimpan di server). Penerima berikutnya memakai kode file.
  async gambarBaru(chat, ids, img, img2, tampil, caption, markup) {
    const pakai = tampil ? 'f1' : 'f2', lain = tampil ? 'f2' : 'f1', bPakai = tampil ? img : img2, bLain = tampil ? img2 : img;
    const f = { chat_id: chat, caption }; if (markup) f.reply_markup = markup;
    const r = await this.media('sendPhoto', f, ids[pakai] || bPakai);
    this.sibuk = !!r.sibuk;
    if (!r.ok) { if (r.status === 403 || (r.status === 400 && /chat not found/i.test((r.j && r.j.description) || ''))) this.q('DELETE FROM chat WHERE chat=?', chat); return 0; }
    const mid = r.j.result && r.j.result.message_id; if (!ids[pakai]) ids[pakai] = Tg.fid(r.j);
    if (bLain && !ids[lain] && mid) {
      const e = { chat_id: chat, message_id: mid, caption }; if (markup) e.reply_markup = markup;
      const r2 = await this.media('editMessageMedia', e, bLain);
      if (r2.ok) { ids[lain] = Tg.fid(r2.j); await this.media('editMessageMedia', e, ids[pakai]); }
    }
    return mid || 0;
  }
  async gambarEdit(chat, mid, ids, img, img2, tampil, caption, markup) {
    const pakai = tampil ? 'f1' : 'f2', lain = tampil ? 'f2' : 'f1', bPakai = tampil ? img : img2, bLain = tampil ? img2 : img;
    const e = { chat_id: chat, message_id: mid, caption }; if (markup) e.reply_markup = markup;
    if (bLain && !ids[lain]) { const r0 = await this.media('editMessageMedia', e, bLain); if (r0.ok) ids[lain] = Tg.fid(r0.j); }
    const r = await this.media('editMessageMedia', e, ids[pakai] || bPakai);
    if (r.ok && !ids[pakai]) ids[pakai] = Tg.fid(r.j);
    return r.ok || /not modified/i.test((r.j && r.j.description) || '');
  }
  // pesan singkat dari aplikasi (mis. "Belanja sekarang" -> kirim ke Telegram). Maks 30 per hari per usaha.
  async note(b, pub) {
    const { row, err } = this.auth(b, false); if (err) return { ok: false, code: err };
    if (!this.bolehMax(b, pub, row)) return { ok: false, code: 'perlu_max' };
    const text = String(b.text || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, 1500);
    if (!text) return { ok: false, code: 'kosong' };
    const hari = new Date(this.now()).toISOString().slice(0, 10);
    if (row.nday !== hari) { this.q('UPDATE link SET nday=?, ntest=0, nedit=0, nnote=0 WHERE id=?', hari, row.id); row.nnote = 0; }
    if ((row.nnote || 0) >= 30) return { ok: false, code: 'terlalu_sering' };
    const cs = this.chats(row.id); if (!cs.length) return { ok: false, code: 'belum_ada_penerima' };
    let n = 0; for (const c of cs) { if (await this.kirim(c.c, text)) n++; }
    this.q('UPDATE link SET nnote=nnote+1 WHERE id=?', row.id);
    return n ? { ok: true, sent: n } : { ok: false, code: 'gagal_kirim' };
  }
  // tombol "Sembunyikan/Tampilkan rincian belanja" di bawah gambar laporan
  async tombol(cq) {
    const m = String(cq.data || '').match(/^rb:([0-9a-f]{32}):([01])$/), msg = cq.message;
    const jawab = t => this.api('answerCallbackQuery', { callback_query_id: cq.id, text: t || undefined }).catch(() => { });
    if (!m || !msg || !msg.chat) { await jawab(); return; }
    const row = this.one('SELECT * FROM link WHERE id=?', m[1]);
    let ms = []; try { ms = JSON.parse((row && row.msgs) || '[]'); } catch (e) { }
    const punya = row && ms.some(x => String(x[0]) === String(msg.chat.id) && +x[1] === +msg.message_id);
    if (!punya || row.fmt !== 'img' || !row.f1 || !row.f2) { await jawab('Laporan ini sudah tidak bisa diubah.'); return; }
    const lihat = m[2] === '1';
    const markup = { inline_keyboard: [[{ text: lihat ? 'Sembunyikan rincian belanja' : 'Tampilkan rincian belanja', callback_data: 'rb:' + row.id + ':' + (lihat ? 0 : 1) }]] };
    await this.media('editMessageMedia', { chat_id: msg.chat.id, message_id: msg.message_id, caption: msg.caption || '', reply_markup: markup }, lihat ? row.f1 : row.f2);
    await jawab();
  }

  // ===== pesan dari Telegram (webhook)
  async hook(u) {
    if (u.callback_query) return this.tombol(u.callback_query);
    const m = u.message || u.edited_message;
    const mc = u.my_chat_member;
    if (mc && mc.new_chat_member && ['kicked', 'left'].includes(mc.new_chat_member.status)) { this.q('DELETE FROM chat WHERE chat=?', String(mc.chat.id)); return; }
    if (!m || !m.chat) return;
    if (this.sup && await this.sup.hook(m)) return;
    if (typeof m.text !== 'string') return;
    const chat = String(m.chat.id), t = m.text.trim();
    const mt = t.match(/^\/start(?:@\w+)?(?:\s+([0-9a-f]{24}))?$/i);
    if (mt) {
      const code = (mt[1] || '').toLowerCase();
      if (!code) return this.kirim(chat, 'Halo! Ini bot laporan Bisnisku.\n\nUntuk menerima laporan harian, minta pemilik usaha membuka Bisnisku > Pengaturan > Laporan Telegram > Tambah penerima, lalu buka link yang dikirimkan.');
      const k = this.one('SELECT * FROM kode WHERE code=?', code);
      if (!k || k.exp < this.now()) return this.kirim(chat, 'Link ini sudah kedaluwarsa atau sudah dipakai. Minta link baru dari aplikasi Bisnisku.');
      const row = this.one('SELECT * FROM link WHERE id=?', k.id);
      this.q('DELETE FROM kode WHERE code=?', code);
      if (!row) return;
      const nama = row.name || 'Bisnisku';
      if (this.one('SELECT chat FROM chat WHERE id=? AND chat=?', row.id, chat)) return this.kirim(chat, 'Kamu sudah terhubung ke laporan ' + nama + '.');
      if (this.chats(row.id).length >= MAX_PENERIMA) return this.kirim(chat, 'Penerima laporan ' + nama + ' sudah ' + MAX_PENERIMA + ' orang. Minta pemilik menghapus salah satu dulu.');
      const fn = [m.from && m.from.first_name, m.from && m.from.last_name].filter(Boolean).join(' ').slice(0, 40) || (m.chat.title || 'Penerima');
      this.q('INSERT INTO chat(id, chat, fname, at) VALUES(?,?,?,?)', row.id, chat, fn, this.now());
      return this.kirim(chat, 'Terhubung. Laporan ' + nama + ' akan dikirim ke sini' + (row.on_ ? ' tiap hari jam ' + jam(row.hh, row.mm) : ' sesuai jadwal yang diatur di aplikasi') + '.\n\nKetik /stop kalau tidak mau menerima lagi.');
    }
    if (/^\/stop(?:@\w+)?$/i.test(t)) {
      const n = this.one('SELECT COUNT(*) AS n FROM chat WHERE chat=?', chat).n;
      this.q('DELETE FROM chat WHERE chat=?', chat);
      return this.kirim(chat, n ? 'Selesai. Kamu tidak lagi menerima laporan.' : 'Kamu belum terhubung ke laporan mana pun.');
    }
    return this.kirim(chat, 'Bot ini hanya mengirim laporan dari aplikasi Bisnisku. Ketik /stop untuk berhenti menerima laporan.');
  }

  // ===== tiap 5 menit: laporan yang belum masuk 30 menit setelah jam kirim -> kabari penerima
  async cron() {
    const now = this.now(); let n = 0;
    try { if (this.sup) await this.sup.cron(); } catch (e) { }
    // kumpulkan yang perlu diperingatkan, maks 300 per putaran (sisanya 5 menit lagi), kirim 5 sekaligus
    const due = [];
    const kirimAuto = [];
    for (const r of this.q('SELECT * FROM link WHERE on_=1')) {
      const today = tglLokal(now, r.tz), lm = menitLokal(now, r.tz), at = r.hh * 60 + r.mm;
      if (this.env.TG_OPEN !== '1' && !(r.ok_until > now)) continue;
      const rp = this.one('SELECT * FROM rep WHERE id=?', r.id);
      // satu laporan per hari: sudah terkirim = selesai, perubahan data sesudahnya tidak dikirim lagi
      if (r.last === today) continue;
      if (rp && rp.date === today && lm >= at && lm <= at + 6 * 60) { kirimAuto.push({ r, rp }); continue; }
      if (r.alerted === today) continue;
      if (lm < at + TELAT_MENIT || lm > at + 6 * 60) continue;
      due.push({ r, today }); if (due.length >= 300) break;
    }
    if (this.opsi.link) { try { n += await this.jadCron(now); } catch (e) { } }
    for (const { r, rp } of kirimAuto.slice(0, 300)) { try { const j = await this.kirimTersimpan(r, rp); if (j && j.ok && j.sent) n++; } catch (e) { } }
    // buang teks laporan yang sudah lewat (simpan paling lama 2 hari)
    const lusa = tglLokal(now - 2 * DAY, 0);
    this.q('DELETE FROM rep WHERE date<?', lusa);
    for (let i = 0; i < due.length; i += 5) {
      await Promise.all(due.slice(i, i + 5).map(async ({ r, today }) => {
        const cs = this.chats(r.id); if (!cs.length) return;
        this.q('UPDATE link SET alerted=? WHERE id=?', today, r.id);
        for (const c of cs) { try { await this.kirim(c.c, 'Laporan ' + (r.name || 'Bisnisku') + ' hari ini belum masuk (jadwal ' + jam(r.hh, r.mm) + ').\n\nBisa jadi belum ada catatan hari ini, HP kasir mati, tidak ada internet, atau aplikasinya dibatasi penghemat baterai.'); n++; } catch (e) { } }
      }));
    }
    return n;
  }
}
