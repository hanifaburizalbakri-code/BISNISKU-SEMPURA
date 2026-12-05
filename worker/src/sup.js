// Chat support Bisnisku di dalam aplikasi.
// Pengguna menulis di aplikasi -> server -> bot mengirim ke Telegram admin (nomor/akun admin tidak pernah terlihat pengguna).
// Admin membalas dengan "reply" di Telegram -> server menyimpan -> aplikasi mengambil balasan.
// Riwayat (teks & foto) terhapus otomatis 7 hari setelah dikirim.
import { hx } from './tg.js';

export const SIMPAN_HARI = 7;
const DAY = 864e5;
const MAX_TEKS = 1000;
const MAX_FOTO = 1024 * 1024;          // 1 MB setelah dikompres di HP
const BATAS_PESAN_JAM = 20;            // per pengguna
const BATAS_FOTO_HARI = 5;             // per pengguna
const BATAS_GLOBAL_JAM = 1500;         // semua pengguna -> Telegram admin tidak kebanjiran
const BATAS_DAFTAR_JAM = 1000;          // pengguna baru per jam

export const SUP_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS sup_user(id TEXT PRIMARY KEY, kh TEXT NOT NULL, name TEXT DEFAULT '', info TEXT DEFAULT '', blocked INTEGER DEFAULT 0, created INTEGER DEFAULT 0, seen INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS sup_msg(mid INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, dir TEXT NOT NULL, text TEXT DEFAULT '', img BLOB, at INTEGER NOT NULL, tgmid INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS sup_msg_uid ON sup_msg(uid, mid)`,
  `CREATE INDEX IF NOT EXISTS sup_msg_tg ON sup_msg(tgmid)`,
  `CREATE TABLE IF NOT EXISTS sup_map(tgmid INTEGER PRIMARY KEY, uid TEXT NOT NULL, at INTEGER NOT NULL)`,
];

// teks bersih: buang karakter kontrol & karakter arah teks yang bisa menipu tampilan, batasi panjang
export function bersih(s, max = MAX_TEKS) {
  return String(s || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩﻿]/g, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, max);
}
function b64ToBytes(b) {
  const s = atob(b); const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}
// hanya JPEG asli (dibuat ulang di HP lewat canvas): cek tanda awal & akhir file
export function fotoValid(b64) {
  if (typeof b64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64) || b64.length > Math.ceil(MAX_FOTO / 3) * 4 + 4) return null;
  let u; try { u = b64ToBytes(b64); } catch (e) { return null; }
  if (u.length < 200 || u.length > MAX_FOTO) return null;
  if (u[0] !== 0xFF || u[1] !== 0xD8 || u[2] !== 0xFF) return null;
  if (u[u.length - 2] !== 0xFF || u[u.length - 1] !== 0xD9) return null;
  return u;
}

export class Sup {
  constructor(tg) { this.tg = tg; this.q = tg.q; this.env = tg.env; for (const s of SUP_SCHEMA) this.q(s); }
  one(q, ...b) { return this.q(q, ...b)[0] || null; }
  admin() { const a = String(this.env.TELEGRAM_ADMIN_ID || '').trim(); return /^-?\d{3,20}$/.test(a) ? a : ''; }
  now() { return this.tg.now(); }

  auth(b, buat) {
    const id = String(b.id || ''), k = String(b.k || '');
    if (!/^[0-9a-f]{32}$/.test(id) || !/^[0-9a-f]{64}$/.test(k)) return { err: 'format_salah' };
    const kh = hx('sup:' + k);
    let u = this.one('SELECT * FROM sup_user WHERE id=?', id);
    if (!u) {
      if (!buat) return { err: 'belum_ada' };
      const jam = this.now() - 3600e3;
      if ((this.one('SELECT COUNT(*) AS n FROM sup_user WHERE created>?', jam).n || 0) >= BATAS_DAFTAR_JAM) return { err: 'sibuk' };
      this.q('INSERT INTO sup_user(id, kh, created) VALUES(?,?,?)', id, kh, this.now());
      u = this.one('SELECT * FROM sup_user WHERE id=?', id);
    } else if (u.kh !== kh) return { err: 'kunci_salah' };
    return { u };
  }
  pesan(uid, since = 0) {
    const batas = this.now() - SIMPAN_HARI * DAY;
    return this.q('SELECT mid, dir, text, at, (img IS NOT NULL) AS f FROM sup_msg WHERE uid=? AND mid>? AND at>? ORDER BY mid LIMIT 200', uid, since, batas)
      .map(m => ({ id: m.mid, d: m.dir, t: m.text, at: m.at, f: !!m.f }));
  }

  async send(b) {
    if (!this.admin() || !this.env.TELEGRAM_BOT_TOKEN) return { ok: false, code: 'support_belum_siap' };
    const { u, err } = this.auth(b, true); if (err) return { ok: false, code: err };
    if (u.blocked) return { ok: false, code: 'diblokir' };
    const text = bersih(b.text);
    let img = null;
    if (b.img != null && b.img !== '') { img = fotoValid(b.img); if (!img) return { ok: false, code: 'foto_tidak_valid' }; }
    if (!text && !img) return { ok: false, code: 'kosong' };
    const now = this.now();
    if ((this.one(`SELECT COUNT(*) AS n FROM sup_msg WHERE uid=? AND dir='u' AND at>?`, u.id, now - 3600e3).n || 0) >= BATAS_PESAN_JAM) return { ok: false, code: 'terlalu_sering' };
    if (img && (this.one(`SELECT COUNT(*) AS n FROM sup_msg WHERE uid=? AND dir='u' AND img IS NOT NULL AND at>?`, u.id, now - DAY).n || 0) >= BATAS_FOTO_HARI) return { ok: false, code: 'foto_penuh' };
    if ((this.one(`SELECT COUNT(*) AS n FROM sup_msg WHERE dir='u' AND at>?`, now - 3600e3).n || 0) >= BATAS_GLOBAL_JAM) return { ok: false, code: 'sibuk' };
    const name = bersih(b.name, 40) || 'Pengguna', info = bersih(b.info, 120);
    this.q('UPDATE sup_user SET name=?, info=? WHERE id=?', name, info, u.id);
    const kepala = 'Chat support · ' + name + (info ? '\n' + info : '') + '\nKode: ' + u.id.slice(0, 8) + '\n\n';
    const r = img
      ? await this.foto(this.admin(), img, (kepala + (text || '(foto)')).slice(0, 1000))
      : await this.tg.api('sendMessage', { chat_id: this.admin(), text: kepala + text + '\n\nGeser pesan ini ke kiri (Reply) untuk menjawab. Reply /blokir untuk memblokir.', disable_web_page_preview: true });
    if (!r.ok) return { ok: false, code: 'gagal_kirim' };
    const tgmid = (r.j && r.j.result && r.j.result.message_id) || 0;
    if (tgmid) this.q('INSERT OR REPLACE INTO sup_map(tgmid, uid, at) VALUES(?,?,?)', tgmid, u.id, now);
    this.q('INSERT INTO sup_msg(uid, dir, text, img, at, tgmid) VALUES(?,?,?,?,?,?)', u.id, 'u', text, img, now, tgmid);
    const mid = this.one('SELECT MAX(mid) AS m FROM sup_msg WHERE uid=?', u.id).m;
    return { ok: true, id: mid, at: now };
  }
  async foto(chat, bytes, caption) {
    const tok = this.env.TELEGRAM_BOT_TOKEN;
    const fd = new FormData();
    fd.append('chat_id', String(chat)); fd.append('caption', caption);
    fd.append('photo', new Blob([bytes], { type: 'image/jpeg' }), 'foto.jpg');
    const res = await this.tg.fetch('https://api.telegram.org/bot' + tok + '/sendPhoto', { method: 'POST', body: fd });
    let j = {}; try { j = await res.json(); } catch (e) { }
    return { ok: res.ok && j.ok !== false, j };
  }
  list(b) {
    const { u, err } = this.auth(b, false);
    if (err === 'belum_ada') return { ok: true, msgs: [], hari: SIMPAN_HARI };
    if (err) return { ok: false, code: err };
    this.q('UPDATE sup_user SET seen=? WHERE id=?', this.now(), u.id);
    return { ok: true, msgs: this.pesan(u.id, Math.max(0, parseInt(b.since, 10) || 0)), hari: SIMPAN_HARI, blok: !!u.blocked, siap: !!this.admin() };
  }
  img(b) {
    const { u, err } = this.auth(b, false); if (err) return { ok: false, code: err };
    const m = this.one('SELECT img, at FROM sup_msg WHERE uid=? AND mid=?', u.id, parseInt(b.mid, 10) || 0);
    if (!m || !m.img || m.at < this.now() - SIMPAN_HARI * DAY) return { ok: false, code: 'tidak_ada' };
    const by = new Uint8Array(m.img); let s = '';
    for (let i = 0; i < by.length; i += 8192) s += String.fromCharCode.apply(null, by.subarray(i, i + 8192));
    return { ok: true, img: btoa(s) };
  }

  // pesan dari Telegram: hanya admin yang bisa membalas / memblokir
  async hook(m) {
    const chat = String(m.chat.id), t = (m.text || '').trim();
    if (/^\/idsaya(?:@\w+)?$/i.test(t)) { await this.tg.kirim(chat, 'ID Telegram kamu: ' + chat + '\n\nSimpan angka ini di GitHub Secrets dengan nama TELEGRAM_ADMIN_ID kalau kamu pemilik Bisnisku. Jangan dibagikan ke orang lain.'); return true; }
    if (!this.admin() || chat !== this.admin() || m.chat.type !== 'private') return false;
    const rep = m.reply_to_message;
    if (/^\/(start|stop)\b/i.test(t) && !rep) return false;
    let asal = null;
    if (rep) asal = this.one('SELECT uid FROM sup_map WHERE tgmid=?', rep.message_id) || this.one(`SELECT uid FROM sup_msg WHERE tgmid=? AND dir='u'`, rep.message_id);
    else if (!t.startsWith('/') || /^\/(blokir|buka)\b/i.test(t)) {
      // tanpa reply: ke pengguna yang terakhir chat (24 jam terakhir)
      asal = this.one(`SELECT uid FROM sup_msg WHERE dir='u' AND at>? ORDER BY mid DESC LIMIT 1`, this.now() - DAY);
    }
    if (!asal) { if (!t.startsWith('/') || rep) await this.tg.kirim(chat, rep ? 'Pesan itu sudah terhapus (lebih dari ' + SIMPAN_HARI + ' hari) atau bukan chat support.' : 'Belum ada chat support dalam 24 jam terakhir.'); return true; }
    const pu = this.one('SELECT name FROM sup_user WHERE id=?', asal.uid) || {};
    const label = (pu.name || 'Pengguna') + ' (' + asal.uid.slice(0, 8) + ')';
    const tandai = async teks => { const r2 = await this.tg.api('sendMessage', { chat_id: chat, text: teks, disable_web_page_preview: true }); const id2 = r2.ok && r2.j.result && r2.j.result.message_id; if (id2) this.q('INSERT OR REPLACE INTO sup_map(tgmid, uid, at) VALUES(?,?,?)', id2, asal.uid, this.now()); };
    if (/^\/blokir(?:@\w+)?$/i.test(t)) { this.q('UPDATE sup_user SET blocked=1 WHERE id=?', asal.uid); await tandai(label + ' diblokir. Reply /buka di pesan ini untuk membuka lagi.'); return true; }
    if (/^\/buka(?:@\w+)?$/i.test(t)) { this.q('UPDATE sup_user SET blocked=0 WHERE id=?', asal.uid); await tandai('Blokir ' + label + ' dibuka.'); return true; }
    const jawab = bersih(m.text || m.caption || '', 2000);
    if (!jawab) { await this.tg.kirim(chat, 'Balasan support hanya bisa teks.'); return true; }
    this.q('INSERT INTO sup_msg(uid, dir, text, at, tgmid) VALUES(?,?,?,?,?)', asal.uid, 'a', jawab, this.now(), m.message_id || 0);
    await this.tg.api('setMessageReaction', { chat_id: chat, message_id: m.message_id, reaction: [{ type: 'emoji', emoji: '👍' }] }).catch(() => { });
    if (!rep) await tandai('✓ Terkirim ke ' + label + '. Kalau ada beberapa pengguna, geser pesan mereka ke kiri (Reply) supaya tidak tertukar.');
    return true;
  }

  cron() {
    const batas = this.now() - SIMPAN_HARI * DAY;
    this.q('DELETE FROM sup_msg WHERE at<?', batas);
    this.q('DELETE FROM sup_map WHERE at<?', batas);
    this.q('DELETE FROM sup_user WHERE blocked=0 AND created<? AND id NOT IN (SELECT DISTINCT uid FROM sup_msg)', batas);
  }
}
