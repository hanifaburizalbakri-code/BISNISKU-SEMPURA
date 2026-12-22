// Chat support Bisnisku di dalam aplikasi.
// Pengguna menulis di aplikasi -> server -> bot meneruskan ke Telegram admin (nomor/akun admin tidak pernah terlihat pengguna).
// Dua cara admin menerima pesan:
//  - TELEGRAM_ADMIN_ID = ID grup forum (-100...): tiap pengguna dapat topik sendiri; admin cukup membalas di topik itu.
//  - TELEGRAM_ADMIN_ID = ID chat pribadi admin: admin membalas dengan "Reply" (cara lama).
// Riwayat (teks) terhapus otomatis 1 jam setelah chat terakhir (pengguna atau admin). Foto tidak disimpan di server:
// langsung diteruskan ke Telegram admin, salinannya hanya ada di HP pengirim.
import { p256 } from '@noble/curves/p256';
import { sha256 } from '@noble/hashes/sha256';
import { hx } from './tg.js';

const te = new TextEncoder();

export const SIMPAN_JAM = 1;
const JAM = 3600e3;
const SESI = SIMPAN_JAM * JAM;
const DAY = 864e5;
const MAX_TEKS = 1000;
const MAX_FOTO = 1024 * 1024;          // 1 MB setelah dikompres di HP
// batas per paket (pesan per jam, foto per hari). Paket dibaca dari status langganan bertanda tangan server, tidak dari pengakuan HP
export const BATAS = { free: { pesan: 5, foto: 2 }, pro: { pesan: 20, foto: 8 }, max: { pesan: 40, foto: 15 } };
const BATAS_GLOBAL_JAM = 1500;         // semua pengguna -> Telegram admin tidak kebanjiran
const BATAS_ALARM_JAM = 20;             // alarm aplikasi palsu: semua HP, per jam (cegah banjir Telegram)
const BATAS_DAFTAR_JAM = 1000;          // pengguna baru per jam

export const SUP_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS sup_user(id TEXT PRIMARY KEY, kh TEXT NOT NULL, name TEXT DEFAULT '', info TEXT DEFAULT '', blocked INTEGER DEFAULT 0, created INTEGER DEFAULT 0, seen INTEGER DEFAULT 0, last INTEGER DEFAULT 0, thread_id INTEGER DEFAULT 0, nfoto TEXT DEFAULT '[]')`,
  `CREATE TABLE IF NOT EXISTS sup_msg(mid INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, dir TEXT NOT NULL, text TEXT DEFAULT '', img BLOB, at INTEGER NOT NULL, tgmid INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS sup_msg_uid ON sup_msg(uid, mid)`,
  `CREATE INDEX IF NOT EXISTS sup_msg_tg ON sup_msg(tgmid)`,
  `CREATE TABLE IF NOT EXISTS sup_map(tgmid INTEGER PRIMARY KEY, uid TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sup_alarm(dev TEXT PRIMARY KEY, at INTEGER NOT NULL)`,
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
  constructor(tg) {
    this.tg = tg; this.q = tg.q; this.env = tg.env;
    for (const s of SUP_SCHEMA) this.q(s);
    const ada = new Set(this.q('PRAGMA table_info(sup_user)').map(c => c.name));
    for (const [c, def] of [['last', 'INTEGER DEFAULT 0'], ['thread_id', 'INTEGER DEFAULT 0'], ['nfoto', "TEXT DEFAULT '[]'"]]) if (!ada.has(c)) this.q('ALTER TABLE sup_user ADD COLUMN ' + c + ' ' + def);
    // foto lama yang terlanjur tersimpan dibuang
    try { this.q('UPDATE sup_msg SET img=NULL WHERE img IS NOT NULL'); } catch (e) { }
  }
  one(q, ...b) { return this.q(q, ...b)[0] || null; }
  admin() { const a = String(this.env.TELEGRAM_ADMIN_ID || '').trim(); return /^-?\d{3,20}$/.test(a) ? a : ''; }
  forum() { return /^-100\d{5,}$/.test(this.admin()); }
  now() { return this.tg.now(); }

  auth(b, buat) {
    const id = String(b.id || ''), k = String(b.k || '');
    if (!/^[0-9a-f]{32}$/.test(id) || !/^[0-9a-f]{64}$/.test(k)) return { err: 'format_salah' };
    const kh = hx('sup:' + k);
    let u = this.one('SELECT * FROM sup_user WHERE id=?', id);
    if (!u) {
      if (!buat) return { err: 'belum_ada' };
      const jam = this.now() - JAM;
      if ((this.one('SELECT COUNT(*) AS n FROM sup_user WHERE created>?', jam).n || 0) >= BATAS_DAFTAR_JAM) return { err: 'sibuk' };
      this.q('INSERT INTO sup_user(id, kh, created, last) VALUES(?,?,?,?)', id, kh, this.now(), this.now());
      u = this.one('SELECT * FROM sup_user WHERE id=?', id);
    } else if (u.kh !== kh) return { err: 'kunci_salah' };
    return { u };
  }
  // sesi selesai kalau 1 jam tidak ada pesan dari pengguna maupun admin
  habis(u) { return !!u && (u.last || u.created || 0) < this.now() - SESI; }
  pesan(uid, since = 0) {
    return this.q('SELECT mid, dir, text, at FROM sup_msg WHERE uid=? AND mid>? ORDER BY mid LIMIT 200', uid, since)
      .map(m => ({ id: m.mid, d: m.dir, t: m.text, at: m.at, f: m.text === '' }));
  }
  // topik forum untuk pengguna ini (dibuat sekali per sesi)
  async topik(u, baru) {
    if (!this.forum()) return 0;
    if (u.thread_id && !baru) return u.thread_id;
    const name = (bersih(u.name || 'Pengguna', 80) + ' · ' + u.id.slice(0, 8)).slice(0, 128);
    const r = await this.tg.api('createForumTopic', { chat_id: this.admin(), name });
    const th = (r.ok && r.j.result && r.j.result.message_thread_id) || 0;
    if (th) { this.q('UPDATE sup_user SET thread_id=? WHERE id=?', th, u.id); u.thread_id = th; }
    return th;
  }
  async kirimAdmin(u, text, img) {
    const th = await this.topik(u);
    const coba = async (thread) => img
      ? this.foto(this.admin(), img, text.slice(0, 1000), thread)
      : this.tg.api('sendMessage', Object.assign({ chat_id: this.admin(), text, disable_web_page_preview: true }, thread ? { message_thread_id: thread } : {}));
    let r = await coba(th);
    // topik terhapus manual oleh admin -> buat topik baru sekali
    if (!r.ok && th && /thread not found|TOPIC_(DELETED|CLOSED)|topic/i.test((r.j && r.j.description) || '')) { const th2 = await this.topik(u, true); if (th2) r = await coba(th2); }
    return r;
  }

  // Alarm aplikasi palsu: dikirim dari kode asli Android saat pengecekan keaslian gagal (isi diubah / tanda tangan beda).
  // Tanpa data pribadi: hanya kode HP (hash acak), versi, model, Android. Satu alarm per HP per hari, dan batas per jam untuk semua HP.
  async alarm(b) {
    if (!this.admin() || !this.env.TELEGRAM_BOT_TOKEN) return { ok: false, code: 'support_belum_siap' };
    const dev = String(b.d || '');
    if (!/^[0-9a-f]{16,64}$/.test(dev)) return { ok: false, code: 'format_salah' };
    const ALASAN = { ttd: 'tanda tangan aplikasi berbeda', isi: 'isi aplikasi diubah', cek: 'pengecekan keaslian gagal' };
    const why = ALASAN[b.why] ? b.why : 'cek';
    const now = this.now();
    this.q('DELETE FROM sup_alarm WHERE at<?', now - 7 * DAY);
    const r = this.one('SELECT at FROM sup_alarm WHERE dev=?', dev);
    if (r && now - r.at < DAY) return { ok: true, skip: 'sudah_hari_ini' };
    if ((this.one('SELECT COUNT(*) AS n FROM sup_alarm WHERE at>?', now - JAM).n || 0) >= BATAS_ALARM_JAM) return { ok: true, skip: 'terlalu_banyak' };
    this.q('INSERT OR REPLACE INTO sup_alarm(dev, at) VALUES(?,?)', dev, now);
    const ver = bersih(b.ver, 16).replace(/[^0-9A-Za-z._-]/g, ''), mdl = bersih(b.mdl, 40), sdk = Math.max(0, Math.min(99, parseInt(b.sdk, 10) || 0));
    const text = '⚠️ Aplikasi Bisnisku palsu terdeteksi\nAlasan: ' + ALASAN[why] + '\nVersi: ' + (ver || '?') + '\nHP: ' + (mdl || '?') + ' (Android API ' + (sdk || '?') + ')\nKode HP: ' + dev.slice(0, 8);
    const k = await this.tg.api('sendMessage', { chat_id: this.admin(), text, disable_web_page_preview: true });
    return { ok: !!k.ok };
  }

  // paket pengirim: 'pro' / 'max' hanya kalau status langganan bertanda tangan valid dan belum habis; selain itu 'free'
  paket(b, pub) {
    try {
      if (b.ent && b.sig && pub) {
        const e = JSON.parse(String(b.ent));
        if ((e.p === 'pro' || e.p === 'max') && e.e > this.now() && [].concat(pub).some(pk => { try { return p256.verify(String(b.sig), sha256(te.encode(String(b.ent))), pk); } catch (x) { return false; } })) return e.p;
      }
    } catch (x) { }
    return 'free';
  }
  async send(b, pub) {
    if (!this.admin() || !this.env.TELEGRAM_BOT_TOKEN) return { ok: false, code: 'support_belum_siap' };
    let { u, err } = this.auth(b, true); if (err) return { ok: false, code: err };
    if (u.blocked) return { ok: false, code: 'diblokir' };
    // sesi lama sudah lewat 1 jam: topik & riwayat lama ditutup, mulai sesi baru
    if (this.habis(u) && (u.thread_id || this.one('SELECT mid FROM sup_msg WHERE uid=? LIMIT 1', u.id))) { await this.akhiri(u); ({ u, err } = this.auth(b, true)); if (err) return { ok: false, code: err }; }
    const text = bersih(b.text);
    let img = null;
    if (b.img != null && b.img !== '') { img = fotoValid(b.img); if (!img) return { ok: false, code: 'foto_tidak_valid' }; }
    if (!text && !img) return { ok: false, code: 'kosong' };
    const now = this.now();
    const paket = this.paket(b, pub), lim = BATAS[paket];
    const jam = this.q(`SELECT at FROM sup_msg WHERE uid=? AND dir='u' AND at>? ORDER BY at`, u.id, now - JAM).map(r => r.at);
    if (jam.length >= lim.pesan) return { ok: false, code: 'terlalu_sering', paket, lim: lim.pesan, tunggu: Math.max(1, Math.ceil((jam[0] + JAM - now) / 60e3)) };
    let nf = []; try { nf = JSON.parse(u.nfoto || '[]').filter(t => t > now - DAY); } catch (e) { }
    if (img && nf.length >= lim.foto) return { ok: false, code: 'foto_penuh', paket, lim: lim.foto, tunggu: Math.max(1, Math.ceil((Math.min(...nf) + DAY - now) / 60e3)) };
    if ((this.one(`SELECT COUNT(*) AS n FROM sup_msg WHERE dir='u' AND at>?`, now - JAM).n || 0) >= BATAS_GLOBAL_JAM) return { ok: false, code: 'sibuk' };
    const name = bersih(b.name, 40) || 'Pengguna', info = bersih(b.info, 120);
    this.q('UPDATE sup_user SET name=?, info=? WHERE id=?', name, info, u.id); u.name = name;
    const kepala = this.forum() ? '' : 'Chat support · ' + name + (info ? '\n' + info : '') + '\nKode: ' + u.id.slice(0, 8) + '\n\n';
    const pertama = this.forum() && !u.thread_id;
    const isi = (pertama ? name + (info ? '\n' + info : '') + '\n\n' : kepala) + (text || '(foto)');
    const r = await this.kirimAdmin(u, img ? isi : isi + (this.forum() ? '' : '\n\nGeser pesan ini ke kiri (Reply) untuk menjawab. Reply /blokir untuk memblokir.'), img);
    if (!r.ok) return { ok: false, code: 'gagal_kirim' };
    const tgmid = (r.j && r.j.result && r.j.result.message_id) || 0;
    if (tgmid) this.q('INSERT OR REPLACE INTO sup_map(tgmid, uid, at) VALUES(?,?,?)', tgmid, u.id, now);
    // foto tidak disimpan di server: hanya catatan bahwa ada foto
    this.q('INSERT INTO sup_msg(uid, dir, text, img, at, tgmid) VALUES(?,?,?,?,?,?)', u.id, 'u', text, null, now, tgmid);
    if (img) nf.push(now);
    this.q('UPDATE sup_user SET last=?, nfoto=? WHERE id=?', now, JSON.stringify(nf), u.id);
    const mid = this.one('SELECT MAX(mid) AS m FROM sup_msg WHERE uid=?', u.id).m;
    // sisa jatah pesan jam ini (termasuk pesan yang baru dikirim) dan kapan jatah mulai bertambah lagi
    const pakai = jam.length + 1, pulih = jam.length ? jam[0] + JAM : now + JAM;
    return { ok: true, id: mid, at: now, jam: SIMPAN_JAM, paket, lim: lim.pesan, sisa: Math.max(0, lim.pesan - pakai), pulih };
  }
  async foto(chat, bytes, caption, thread) {
    const tok = this.env.TELEGRAM_BOT_TOKEN;
    const fd = new FormData();
    fd.append('chat_id', String(chat)); fd.append('caption', caption);
    if (thread) fd.append('message_thread_id', String(thread));
    fd.append('photo', new Blob([bytes], { type: 'image/jpeg' }), 'foto.jpg');
    const res = await this.tg.fetch('https://api.telegram.org/bot' + tok + '/sendPhoto', { method: 'POST', body: fd });
    let j = {}; try { j = await res.json(); } catch (e) { }
    return { ok: res.ok && j.ok !== false, j };
  }
  list(b) {
    const { u, err } = this.auth(b, false);
    if (err === 'belum_ada') return { ok: true, msgs: [], jam: SIMPAN_JAM, siap: !!this.admin() };
    if (err) return { ok: false, code: err };
    this.q('UPDATE sup_user SET seen=? WHERE id=?', this.now(), u.id);
    const lewat = this.habis(u);
    return { ok: true, msgs: lewat ? [] : this.pesan(u.id, Math.max(0, parseInt(b.since, 10) || 0)), jam: SIMPAN_JAM, reset: lewat, blok: !!u.blocked, siap: !!this.admin() };
  }
  // foto tidak disimpan di server (salinan ada di HP pengirim)
  img() { return { ok: false, code: 'tidak_ada' }; }

  // pesan dari Telegram: hanya admin (chat pribadi admin atau grup forum admin) yang bisa membalas / memblokir
  async hook(m) {
    const chat = String(m.chat.id), t = (m.text || '').trim();
    if (/^\/idsaya(?:@\w+)?$/i.test(t)) { await this.tg.kirim(chat, (m.chat.type === 'private' ? 'ID Telegram kamu: ' : 'ID grup ini: ') + chat + '\n\nSimpan angka ini di GitHub Secrets dengan nama TELEGRAM_ADMIN_ID kalau kamu pemilik Bisnisku. Jangan dibagikan ke orang lain.'); return true; }
    if (!this.admin() || chat !== this.admin()) return false;
    if (this.forum()) return this.hookForum(m, chat, t);
    if (m.chat.type !== 'private') return false;
    const rep = m.reply_to_message;
    if (/^\/(start|stop)\b/i.test(t) && !rep) return false;
    let asal = null;
    if (rep) asal = this.one('SELECT uid FROM sup_map WHERE tgmid=?', rep.message_id) || this.one(`SELECT uid FROM sup_msg WHERE tgmid=? AND dir='u'`, rep.message_id);
    else if (!t.startsWith('/') || /^\/(blokir|buka)\b/i.test(t)) {
      // tanpa reply: ke pengguna yang terakhir chat (sesi masih berjalan)
      asal = this.one(`SELECT uid FROM sup_msg WHERE dir='u' AND at>? ORDER BY mid DESC LIMIT 1`, this.now() - SESI);
    }
    if (!asal) { if (!t.startsWith('/') || rep) await this.tg.kirim(chat, rep ? 'Chat itu sudah berakhir (lebih dari ' + SIMPAN_JAM + ' jam tanpa balasan) atau bukan chat support.' : 'Belum ada chat support yang masih berjalan.'); return true; }
    return this.balas(m, chat, asal.uid, !rep);
  }
  async hookForum(m, chat, t) {
    // pesan layanan forum (topik dibuat/ditutup), pesan di topik umum, atau pesan dari bot sendiri: diabaikan
    if (m.forum_topic_created || m.forum_topic_closed || m.forum_topic_reopened || m.forum_topic_edited || (m.from && m.from.is_bot)) return true;
    const th = m.message_thread_id || 0;
    const u = th ? this.one('SELECT id FROM sup_user WHERE thread_id=?', th) : null;
    if (!u) { if (th && (t || m.caption)) await this.tg.api('sendMessage', { chat_id: chat, message_thread_id: th, text: 'Chat ini sudah berakhir (lebih dari ' + SIMPAN_JAM + ' jam tanpa balasan). Pesan baru dari pengguna akan masuk sebagai topik baru.' }); return true; }
    return this.balas(m, chat, u.id, false, th);
  }
  async balas(m, chat, uid, tanpaReply, th) {
    const t = (m.text || '').trim();
    const pu = this.one('SELECT name FROM sup_user WHERE id=?', uid) || {};
    const label = (pu.name || 'Pengguna') + ' (' + uid.slice(0, 8) + ')';
    const tandai = async teks => { const r2 = await this.tg.api('sendMessage', Object.assign({ chat_id: chat, text: teks, disable_web_page_preview: true }, th ? { message_thread_id: th } : {})); const id2 = r2.ok && r2.j.result && r2.j.result.message_id; if (id2) this.q('INSERT OR REPLACE INTO sup_map(tgmid, uid, at) VALUES(?,?,?)', id2, uid, this.now()); };
    if (/^\/blokir(?:@\w+)?$/i.test(t)) { this.q('UPDATE sup_user SET blocked=1 WHERE id=?', uid); await tandai(label + ' diblokir. Kirim /buka ' + (th ? 'di topik ini' : 'sebagai reply pesan ini') + ' untuk membuka lagi.'); return true; }
    if (/^\/buka(?:@\w+)?$/i.test(t)) { this.q('UPDATE sup_user SET blocked=0 WHERE id=?', uid); await tandai('Blokir ' + label + ' dibuka.'); return true; }
    if (/^\/(start|stop)\b/i.test(t)) return true;
    const jawab = bersih(m.text || m.caption || '', 2000);
    if (!jawab) { await this.tg.api('sendMessage', Object.assign({ chat_id: chat, text: 'Balasan support hanya bisa teks.' }, th ? { message_thread_id: th } : {})); return true; }
    const now = this.now();
    this.q('INSERT INTO sup_msg(uid, dir, text, at, tgmid) VALUES(?,?,?,?,?)', uid, 'a', jawab, now, m.message_id || 0);
    this.q('UPDATE sup_user SET last=? WHERE id=?', now, uid);
    await this.tg.api('setMessageReaction', { chat_id: chat, message_id: m.message_id, reaction: [{ type: 'emoji', emoji: '👍' }] }).catch(() => { });
    if (tanpaReply) await tandai('✓ Terkirim ke ' + label + '. Kalau ada beberapa pengguna, geser pesan mereka ke kiri (Reply) supaya tidak tertukar.');
    return true;
  }
  // akhiri sesi: hapus topik forum (atau tutup kalau tidak bisa dihapus), hapus semua pesan & penanda
  async akhiri(u) {
    if (u.thread_id && this.forum()) {
      const r = await this.tg.api('deleteForumTopic', { chat_id: this.admin(), message_thread_id: u.thread_id }).catch(() => ({}));
      if (!r || !r.ok) await this.tg.api('closeForumTopic', { chat_id: this.admin(), message_thread_id: u.thread_id }).catch(() => { });
    }
    this.q('DELETE FROM sup_msg WHERE uid=?', u.id);
    this.q('DELETE FROM sup_map WHERE uid=?', u.id);
    if (u.blocked) this.q('UPDATE sup_user SET thread_id=0 WHERE id=?', u.id);
    else this.q('DELETE FROM sup_user WHERE id=?', u.id);
    u.thread_id = 0;
  }
  async cron() {
    const batas = this.now() - SESI;
    const L = this.q('SELECT * FROM sup_user WHERE COALESCE(NULLIF(last,0), created) < ? AND (thread_id>0 OR blocked=0 OR id IN (SELECT DISTINCT uid FROM sup_msg)) LIMIT 200', batas);
    for (const u of L) { try { await this.akhiri(u); } catch (e) { } }
    this.q('DELETE FROM sup_map WHERE at<?', batas);
    return L.length;
  }
}
