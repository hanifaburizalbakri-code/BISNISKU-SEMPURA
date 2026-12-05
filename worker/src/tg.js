// Laporan Telegram otomatis Bisnisku.
// Satu bot resmi. Aplikasi (HP kasir) mengirim teks laporan ke sini pada jam yang diatur pemilik,
// server meneruskan ke maksimal 3 penerima. Isi laporan TIDAK disimpan, hanya diteruskan.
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

export const hx = s => bytesToHex(sha256(te.encode(s)));
export const hookSecret = tok => hx('bisnisku-tg-hook:' + tok).slice(0, 48);

function tglLokal(now, tz) { return new Date(now + tz * 60000).toISOString().slice(0, 10); }
function menitLokal(now, tz) { const d = new Date(now + tz * 60000); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
const jam = (h, m) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS link(id TEXT PRIMARY KEY, kh TEXT NOT NULL, acct TEXT DEFAULT '', name TEXT DEFAULT '', on_ INTEGER DEFAULT 0, hh INTEGER DEFAULT 21, mm INTEGER DEFAULT 0, tz INTEGER DEFAULT 420, last TEXT DEFAULT '', lastat INTEGER DEFAULT 0, lastver INTEGER DEFAULT 0, msgs TEXT DEFAULT '[]', pdate TEXT DEFAULT '', pdone TEXT DEFAULT '[]', nday TEXT DEFAULT '', ntest INTEGER DEFAULT 0, nedit INTEGER DEFAULT 0, alerted TEXT DEFAULT '', created INTEGER DEFAULT 0, ok_until INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS chat(id TEXT NOT NULL, chat INTEGER NOT NULL, fname TEXT DEFAULT '', at INTEGER DEFAULT 0, PRIMARY KEY(id, chat))`,
  `CREATE TABLE IF NOT EXISTS kode(code TEXT PRIMARY KEY, id TEXT NOT NULL, exp INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS trial(acct TEXT PRIMARY KEY, first INTEGER NOT NULL)`,
];

export class Tg {
  // sql(query, ...binds) -> array of rows
  constructor(sql, env, fetchFn, now = () => Date.now()) {
    this.q = sql; this.env = env; this.fetch = fetchFn; this.now = now;
    for (const s of SCHEMA) this.q(s);
    // tabel lama di server: tambahkan kolom baru tanpa menghapus data
    const ada = new Set(this.q('PRAGMA table_info(link)').map(c => c.name));
    for (const [c, def] of [['lastver', 'INTEGER DEFAULT 0'], ['msgs', "TEXT DEFAULT '[]'"], ['nday', "TEXT DEFAULT ''"], ['pdate', "TEXT DEFAULT ''"], ['pdone', "TEXT DEFAULT '[]'"], ['ntest', 'INTEGER DEFAULT 0'], ['nedit', 'INTEGER DEFAULT 0']])
      if (!ada.has(c)) this.q('ALTER TABLE link ADD COLUMN ' + c + ' ' + def);
    this.sup = new Sup(this);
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
  async kirim(chat, text) {
    const r = await this.api('sendMessage', { chat_id: chat, text, disable_web_page_preview: true });
    // diblokir / chat hilang: hapus penerima itu
    if (!r.ok && (r.status === 403 || (r.status === 400 && /chat not found/i.test(r.j.description || '')))) this.q('DELETE FROM chat WHERE chat=?', chat);
    this.sibuk = !!r.sibuk;
    return r.ok ? ((r.j.result && r.j.result.message_id) || true) : false;
  }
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
    const acct = String(b.acct || '');
    if (b.ent && b.sig && pub) {
      try {
        const e = JSON.parse(b.ent);
        if (e.p === 'max' && e.e > now && (!acct || e.a === acct) && p256.verify(String(b.sig), sha256(te.encode(String(b.ent))), pub)) {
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
    const code = bytesToHex(r);
    this.q('INSERT INTO kode(code, id, exp) VALUES(?,?,?)', code, row.id, now + KODE_MENIT * 60000);
    const bot = await this.botName();
    return { ok: true, code, bot, url: 'https://t.me/' + bot + '?start=' + code, exp: now + KODE_MENIT * 60000 };
  }
  state(b) {
    const { row, err } = this.auth(b, false); if (err) return { ok: err === 'belum_terdaftar', code: err, chats: [] };
    return { ok: true, chats: this.chats(row.id), on: !!row.on_, hh: row.hh, mm: row.mm, last: row.last, lastat: row.lastat };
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
  async send(b, pub) {
    const { row, err } = this.auth(b, false); if (err) return { ok: false, code: err };
    if (!this.bolehMax(b, pub, row)) return { ok: false, code: 'perlu_max' };
    const date = String(b.date || ''), test = !!b.test;
    if (!/^\d{4}-\d\d-\d\d$/.test(date)) return { ok: false, code: 'format_salah' };
    let text = String(b.text || '').trim();
    if (!text) return { ok: false, code: 'kosong' };
    if (text.length > 3500) text = text.slice(0, 3500) + '…';
    const ver = Math.max(0, Math.floor(+b.ver || 0));
    // batas harian supaya bot tidak dipakai untuk spam: tes 10x, pembaruan pesan 30x per hari
    const hari = new Date(this.now()).toISOString().slice(0, 10);
    if (row.nday !== hari) { this.q('UPDATE link SET nday=?, ntest=0, nedit=0 WHERE id=?', hari, row.id); row.ntest = 0; row.nedit = 0; }
    if (test && row.ntest >= 10) return { ok: false, code: 'terlalu_sering' };
    if (!test && row.last === date && ver > row.lastver && row.nedit >= 30) return { ok: true, dup: true, sent: 0 };
    // laporan hari ini sudah terkirim: kalau datanya lebih baru (mis. HP kasir baru menyimpan), pesan yang sama diperbarui, ditandai jamnya
    if (!test && row.last === date) {
      if (!(ver > row.lastver)) return { ok: true, dup: true, sent: 0 };
      let ms = []; try { ms = JSON.parse(row.msgs || '[]'); } catch (e) { }
      const d = new Date(this.now() + row.tz * 60000), jm = jam(d.getUTCHours(), d.getUTCMinutes());
      let n = 0;
      for (const [c, mid] of ms) {
        const r = await this.api('editMessageText', { chat_id: c, message_id: mid, text: text + '\n\nDiperbarui ' + jm, disable_web_page_preview: true });
        if (r.ok || /not modified/i.test((r.j && r.j.description) || '')) n++;
      }
      this.q('UPDATE link SET lastver=?, nedit=nedit+1 WHERE id=?', ver, row.id);
      return { ok: true, edited: n, sent: 0 };
    }
    const cs = this.chats(row.id);
    if (!cs.length) return { ok: false, code: 'belum_ada_penerima' };
    // laporan yang sempat terkirim sebagian (Telegram sedang padat) -> lanjutkan hanya ke penerima yang belum
    let ms = [];
    if (!test && row.pdate === date) { try { ms = JSON.parse(row.pdone || '[]'); } catch (e) { ms = []; } }
    const sudah = new Set(ms.map(x => String(x[0])));
    let padat = false;
    for (const c of cs) {
      if (sudah.has(String(c.c))) continue;
      const mid = await this.kirim(c.c, test ? 'Tes kirim laporan\n\n' + text : text);
      if (mid) ms.push([c.c, mid]); else if (this.sibuk) { padat = true; break; }
    }
    if (test) { this.q('UPDATE link SET ntest=ntest+1 WHERE id=?', row.id); return ms.length ? { ok: true, sent: ms.length } : { ok: false, code: padat ? 'sibuk' : 'gagal_kirim' }; }
    if (padat) { this.q('UPDATE link SET pdate=?, pdone=? WHERE id=?', date, JSON.stringify(ms), row.id); return { ok: false, code: 'sibuk', sent: ms.length }; }
    if (!ms.length) return { ok: false, code: 'gagal_kirim' };
    this.q("UPDATE link SET last=?, lastat=?, lastver=?, msgs=?, pdate='', pdone='[]' WHERE id=?", date, this.now(), ver, JSON.stringify(ms), row.id);
    return { ok: true, sent: ms.length };
  }

  // ===== pesan dari Telegram (webhook)
  async hook(u) {
    const m = u.message || u.edited_message;
    const mc = u.my_chat_member;
    if (mc && mc.new_chat_member && ['kicked', 'left'].includes(mc.new_chat_member.status)) { this.q('DELETE FROM chat WHERE chat=?', String(mc.chat.id)); return; }
    if (!m || !m.chat) return;
    if (await this.sup.hook(m)) return;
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
      return this.kirim(chat, 'Terhubung. Laporan ' + nama + ' akan dikirim ke sini' + (row.on_ ? ' tiap hari jam ' + jam(row.hh, row.mm) : ' saat laporan otomatis dinyalakan') + '.\n\nKetik /stop kalau tidak mau menerima lagi.');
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
    try { this.sup.cron(); } catch (e) { }
    for (const r of this.q('SELECT * FROM link WHERE on_=1')) {
      const today = tglLokal(now, r.tz), lm = menitLokal(now, r.tz), at = r.hh * 60 + r.mm;
      if (r.last === today || r.alerted === today) continue;
      if (lm < at + TELAT_MENIT || lm > at + 6 * 60) continue;
      if (this.env.TG_OPEN !== '1' && !(r.ok_until > now)) continue;
      const cs = this.chats(r.id); if (!cs.length) continue;
      this.q('UPDATE link SET alerted=? WHERE id=?', today, r.id);
      for (const c of cs) { try { await this.kirim(c.c, 'Laporan ' + (r.name || 'Bisnisku') + ' hari ini belum masuk (jadwal ' + jam(r.hh, r.mm) + ').\n\nBisa jadi HP kasir mati, tidak ada internet, atau aplikasinya dibatasi penghemat baterai.'); n++; } catch (e) { } }
    }
    return n;
  }
}
