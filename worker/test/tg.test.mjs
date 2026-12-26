// Tes laporan Telegram dengan Telegram tiruan & SQLite di memori.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { Tg, hookSecret } from '../src/tg.js';
import { tgHandle, handle, _reset } from '../src/index.js';

const TOK = '123456:ABC-tes';
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const SA = { client_email: 'x@y', private_key_id: 'k1', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) };
const ACCT = createHash('sha256').update('budi@gmail.com').digest('hex');
const ID = 'a'.repeat(32), K = 'b'.repeat(64);

function mk(envx = {}) {
  const db = new DatabaseSync(':memory:');
  const sql = (q, ...b) => db.prepare(q).all(...b);
  const sent = [];
  let blocked = new Set(); const penuh = { n: 0, w: 1 };
  let fid = 0;
  const fetchFn = async (url, o) => {
    const m = url.split('/').pop();
    let body;
    if (o.body instanceof FormData) { body = {}; for (const [k, v] of o.body.entries()) body[k] = typeof v === 'string' ? v : { file: true, size: v.size }; }
    else body = JSON.parse(o.body);
    if (m === 'sendPhoto') { const f = typeof body.photo === 'string' ? body.photo : 'FID' + (++fid); sent.push({ ...body, photo_ok: true }); return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length, photo: [{ file_id: 'kecil' }, { file_id: f }] } })); }
    if (m === 'editMessageMedia') { let media = body.media; if (typeof media === 'string') media = JSON.parse(media); const f = media.media === 'attach://f' ? 'FID' + (++fid) : media.media; sent.push({ ...body, media, edit_media: true }); return new Response(JSON.stringify({ ok: true, result: { message_id: +body.message_id, photo: [{ file_id: f }] } })); }
    if (m === 'answerCallbackQuery' || m === 'deleteMessage') { sent.push({ ...body, m }); return new Response(JSON.stringify({ ok: true, result: true })); }
    if (m === 'sendDocument') { sent.push(body); return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length, document: { file_id: typeof body.document === 'string' ? body.document : 'DOC' + (++fid) } } })); }
    if (m === 'getMe') return new Response(JSON.stringify({ ok: true, result: { username: 'BisniskuLaporanBot' } }));
    if (m === 'sendMessage' && penuh.n > 0) { penuh.n--; return new Response(JSON.stringify({ ok: false, error_code: 429, parameters: { retry_after: penuh.w } }), { status: 429 }) }
    if (m === 'sendMessage') {
      if (blocked.has(String(body.chat_id))) return new Response(JSON.stringify({ ok: false, description: 'Forbidden: bot was blocked by the user' }), { status: 403 });
      sent.push(body); return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length } }));
    }
    if (m === 'editMessageText') { sent.push({ ...body, edit: true }); return new Response(JSON.stringify({ ok: true })); }
    throw new Error('tak dikenal ' + m);
  };
  const clock = { t: Date.parse('2026-12-27T13:00:00Z') }; // 20:00 WIB
  const env = { TELEGRAM_BOT_TOKEN: TOK, PLAY_SA_JSON: JSON.stringify(SA), ...envx };
  const tg = new Tg(sql, env, fetchFn, () => clock.t);
  const call = async (path, b, hdr = {}) => (await tgHandle(tg, new Request('https://x' + path, { method: 'POST', body: JSON.stringify(b), headers: hdr }), env)).json();
  const start = (chat, code, nm = 'Pak Bos') => call('/v1/tg/hook', { message: { chat: { id: chat }, from: { first_name: nm }, text: '/start ' + code } }, { 'x-telegram-bot-api-secret-token': hookSecret(TOK) });
  return { tg, sent, clock, call, start, blocked, db, env, penuh };
}
const base = { id: ID, k: K, acct: ACCT, name: 'Kopi Senja' };

test('sambung 3 penerima lewat /start, yang ke-4 ditolak', async () => {
  const x = mk();
  for (let i = 1; i <= 3; i++) {
    const l = await x.call('/v1/tg/link', base);
    assert.equal(l.ok, true); assert.match(l.url, /^https:\/\/t\.me\/BisniskuLaporanBot\?start=[0-9a-f]{24}$/);
    await x.start(100 + i, l.code, 'Orang ' + i);
    assert.match(x.sent.at(-1).text, /^Terhubung/);
  }
  const s = await x.call('/v1/tg/state', { id: ID, k: K });
  assert.deepEqual(s.chats.map(c => c.n), ['Orang 1', 'Orang 2', 'Orang 3']);
  assert.equal((await x.call('/v1/tg/link', base)).code, 'penuh');
});

test('kode sekali pakai & kedaluwarsa 30 menit', async () => {
  const x = mk();
  const l = await x.call('/v1/tg/link', base);
  await x.start(1, l.code); await x.start(2, l.code);
  assert.match(x.sent.at(-1).text, /kedaluwarsa atau sudah dipakai/);
  const l2 = await x.call('/v1/tg/link', base);
  x.clock.t += 31 * 60000; await x.start(3, l2.code);
  assert.match(x.sent.at(-1).text, /kedaluwarsa/);
  assert.equal((await x.call('/v1/tg/state', { id: ID, k: K })).chats.length, 1);
});

test('webhook tanpa secret yang benar ditolak', async () => {
  const x = mk();
  const l = await x.call('/v1/tg/link', base);
  const r = await x.call('/v1/tg/hook', { message: { chat: { id: 9 }, text: '/start ' + l.code } }, { 'x-telegram-bot-api-secret-token': 'salah' });
  assert.equal(r.ok, false); assert.equal(x.sent.length, 0);
});

test('kunci HP salah tidak bisa baca, kirim, atau hapus', async () => {
  const x = mk();
  await x.call('/v1/tg/link', base);
  const bad = { id: ID, k: 'c'.repeat(64) };
  assert.equal((await x.call('/v1/tg/state', bad)).code, 'kunci_salah');
  assert.equal((await x.call('/v1/tg/send', { ...bad, date: '2026-12-27', text: 'x' })).code, 'kunci_salah');
  assert.equal((await x.call('/v1/tg/link', { ...base, k: 'c'.repeat(64) })).code, 'kunci_salah');
});

test('kirim laporan ke semua penerima, sekali per hari (tes boleh berulang)', async () => {
  const x = mk();
  for (const c of [11, 12]) { const l = await x.call('/v1/tg/link', base); await x.start(c, l.code); }
  x.sent.length = 0;
  const r = await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'Laporan Kopi Senja\nOmzet Rp1' });
  assert.equal(r.sent, 2); assert.deepEqual(x.sent.map(m => m.chat_id).sort(), ['11', '12']);
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'lagi' })).dup, true);
  assert.equal(x.sent.length, 2);
  const t = await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'coba', test: 1 });
  assert.equal(t.sent, 2); assert.match(x.sent.at(-1).text, /^Tes kirim laporan/);
});

test('data lebih baru di hari yang sama: tidak dikirim lagi', async () => {
  const x = mk();
  for (const c of [71, 72]) { const l = await x.call('/v1/tg/link', base); await x.start(c, l.code); }
  await x.call('/v1/tg/cfg', { id: ID, k: K, on: 1, hh: 21, mm: 0, tz: 420 });
  x.sent.length = 0;
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'omzet 1', ver: 100 })).sent, 2);
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'omzet 0 (HP lama)', ver: 50 })).dup, true);
  x.clock.t = Date.parse('2026-12-27T14:12:00Z');
  x.sent.length = 0;
  const e = await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'omzet 2', ver: 200 });
  assert.equal(e.dup, true); assert.equal(e.sent, 0); assert.equal(x.sent.length, 0, 'satu laporan per hari: data baru tidak dikirim lagi');
  assert.equal(JSON.parse(x.tg.one('SELECT msgs FROM link WHERE id=?', ID).msgs).length, 2);
});

test('tabel lama di server mendapat kolom baru tanpa kehilangan data', () => {
  const db = new DatabaseSync(':memory:');
  db.exec("CREATE TABLE link(id TEXT PRIMARY KEY, kh TEXT NOT NULL, acct TEXT DEFAULT '', name TEXT DEFAULT '', on_ INTEGER DEFAULT 0, hh INTEGER DEFAULT 21, mm INTEGER DEFAULT 0, tz INTEGER DEFAULT 420, last TEXT DEFAULT '', lastat INTEGER DEFAULT 0, alerted TEXT DEFAULT '', created INTEGER DEFAULT 0, ok_until INTEGER DEFAULT 0)");
  db.exec("INSERT INTO link(id,kh,name) VALUES('" + ID + "','x','Lama')");
  new Tg((q, ...b) => db.prepare(q).all(...b), {}, async () => new Response('{}'));
  const r = db.prepare('SELECT * FROM link').all()[0];
  assert.equal(r.name, 'Lama'); assert.equal(r.ntest, 0); assert.equal(r.msgs, '[]');
});

test('satu akun maksimal 10 usaha tersambung Telegram', async () => {
  const x = mk();
  for (let i = 0; i < 10; i++) assert.equal((await x.call('/v1/tg/link', { ...base, id: i.toString(16).padStart(32, '0') })).ok, true);
  assert.equal((await x.call('/v1/tg/link', { ...base, id: 'f'.repeat(32) })).code, 'batas_usaha');
});

test('batas spam: kirim tes 10x per hari', async () => {
  const x = mk();
  const l = await x.call('/v1/tg/link', base); await x.start(81, l.code);
  for (let i = 0; i < 10; i++) assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 't', test: 1 })).ok, true);
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 't', test: 1 })).code, 'terlalu_sering');
  x.clock.t += 864e5;
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-28', text: 't', test: 1 })).ok, true);
});

test('Telegram padat (429): tunggu singkat lalu coba lagi; kalau lama, lanjut nanti tanpa dobel', async () => {
  const x = mk();
  for (const c of [91, 92, 93]) { const l = await x.call('/v1/tg/link', base); await x.start(c, l.code); }
  x.sent.length = 0;
  x.penuh.n = 1; x.penuh.w = 1;
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'A', ver: 1 })).sent, 3, 'tunggu 1 dtk lalu berhasil');
  x.sent.length = 0;
  const r = await (async () => { await x.call('/v1/tg/send', { ...base, date: '2026-12-28', text: 'B', ver: 1 }); })();
  // hari berikutnya: penerima ke-2 kena batas lama (30 dtk)
  x.sent.length = 0;
  const y = mk();
  for (const c of [94, 95, 96]) { const l = await y.call('/v1/tg/link', base); await y.start(c, l.code); }
  y.sent.length = 0;
  let n = 0; const orig = y.tg.fetch;
  y.tg.fetch = async (u, o) => { if (u.endsWith('sendMessage') && ++n === 2) return new Response(JSON.stringify({ ok: false, parameters: { retry_after: 30 } }), { status: 429 }); return orig(u, o) };
  const p1 = await y.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'C', ver: 1 });
  assert.equal(p1.code, 'sibuk'); assert.equal(y.sent.length, 1);
  y.tg.fetch = orig;
  const p2 = await y.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'C', ver: 1 });
  assert.equal(p2.sent, 3); assert.deepEqual(y.sent.map(m => m.chat_id).sort(), ['94', '95', '96'], 'tiap penerima tepat sekali');
});

test('belum ada penerima / teks kosong', async () => {
  const x = mk();
  await x.call('/v1/tg/link', base);
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'a' })).code, 'belum_ada_penerima');
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: '  ' })).code, 'kosong');
});

test('hapus penerima: dia diberi tahu; /stop & blokir bot menghapus juga', async () => {
  const x = mk();
  for (const c of [21, 22, 23]) { const l = await x.call('/v1/tg/link', base); await x.start(c, l.code); }
  const d = await x.call('/v1/tg/del', { id: ID, k: K, chat: '21' });
  assert.deepEqual(d.chats.map(c => c.c), ['22', '23']); assert.match(x.sent.at(-1).text, /tidak lagi menerima/);
  await x.call('/v1/tg/hook', { message: { chat: { id: 22 }, text: '/stop' } }, { 'x-telegram-bot-api-secret-token': hookSecret(TOK) });
  x.blocked.add('23');
  await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'x' });
  assert.equal((await x.call('/v1/tg/state', { id: ID, k: K })).chats.length, 0);
});

test('peringatan "belum masuk" 30 menit setelah jam kirim, sekali saja', async () => {
  const x = mk();
  const l = await x.call('/v1/tg/link', base); await x.start(31, l.code);
  await x.call('/v1/tg/cfg', { id: ID, k: K, on: 1, hh: 21, mm: 0, tz: 420, name: 'Kopi Senja' });
  x.sent.length = 0;
  x.clock.t = Date.parse('2026-12-27T14:20:00Z'); await x.tg.cron(); assert.equal(x.sent.length, 0, '21:20 belum');
  x.clock.t = Date.parse('2026-12-27T14:31:00Z'); await x.tg.cron(); assert.equal(x.sent.length, 1);
  assert.match(x.sent[0].text, /Kopi Senja hari ini belum masuk \(jadwal 21:00\)/);
  await x.tg.cron(); assert.equal(x.sent.length, 1, 'tidak berulang');
  // besok terkirim tepat waktu -> tidak ada peringatan
  await x.call('/v1/tg/send', { ...base, date: '2026-12-28', text: 'lap' });
  x.clock.t = Date.parse('2026-12-28T14:40:00Z'); await x.tg.cron(); assert.equal(x.sent.at(-1).text, 'lap');
});

test('belum ada catatan: tidak dikirim, jatah sehari utuh; catatan masuk kemudian terkirim; tes manual tetap boleh', async () => {
  const x = mk();
  const l = await x.call('/v1/tg/link', base); await x.start(61, l.code);
  await x.call('/v1/tg/cfg', { id: ID, k: K, on: 1, hh: 21, mm: 0, tz: 420, name: 'Kopi Senja' });
  x.sent.length = 0;
  // aplikasi/HP mencoba kirim laporan kosong: ditolak, tidak ada pesan, hari tidak ditandai terkirim
  const e = await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'Belum ada catatan hari ini.', emp: 1, ver: 1 });
  assert.equal(e.ok, false); assert.equal(e.code, 'kosong_hari_ini'); assert.equal(x.sent.length, 0);
  assert.equal((await x.call('/v1/tg/state', { id: ID, k: K })).last || '', '');
  // teks kosong yang tersimpan di server (versi lama) dibuang
  await x.call('/v1/tg/simpan', { ...base, date: '2026-12-27', text: 'Belum ada catatan hari ini.', ver: 1 });
  await x.call('/v1/tg/simpan', { ...base, date: '2026-12-27', text: 'Belum ada catatan hari ini.', ver: 2, emp: 1 });
  x.clock.t = Date.parse('2026-12-27T14:00:30Z'); await x.tg.cron(); assert.equal(x.sent.length, 0, 'jam kirim: tidak ada laporan kosong');
  // 30 menit kemudian: penerima diberi tahu belum masuk
  x.clock.t = Date.parse('2026-12-27T14:31:00Z'); await x.tg.cron(); assert.equal(x.sent.length, 1);
  assert.match(x.sent[0].text, /belum masuk \(jadwal 21:00\)/); assert.match(x.sent[0].text, /belum ada catatan/);
  // catatan masuk setelah itu (masih dalam 6 jam): laporan asli terkirim otomatis dari server
  await x.call('/v1/tg/simpan', { ...base, date: '2026-12-27', text: 'Omzet Rp50.000', ver: 3 });
  x.clock.t = Date.parse('2026-12-27T14:32:30Z'); await x.tg.cron();
  assert.equal(x.sent.length, 2); assert.equal(x.sent[1].text, 'Omzet Rp50.000');
  assert.equal((await x.call('/v1/tg/state', { id: ID, k: K })).last, '2026-12-27');
  // tes manual di hari kosong tetap terkirim
  const y = mk(); const l2 = await y.call('/v1/tg/link', base); await y.start(62, l2.code); y.sent.length = 0;
  const t = await y.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'Belum ada catatan hari ini.', emp: 1, test: 1 });
  assert.equal(t.ok, true); assert.equal(y.sent.length, 1); assert.match(y.sent[0].text, /^Tes kirim laporan/);
});

test('ubah jam ke waktu yang sudah lewat: tidak langsung diperingatkan', async () => {
  const x = mk();
  const l = await x.call('/v1/tg/link', base); await x.start(41, l.code);
  x.clock.t = Date.parse('2026-12-27T15:00:00Z'); // 22:00 WIB
  await x.call('/v1/tg/cfg', { id: ID, k: K, on: 1, hh: 21, mm: 0, tz: 420 });
  x.sent.length = 0; await x.tg.cron(); assert.equal(x.sent.length, 0);
});

test('paket: tanpa TG_OPEN perlu Max bertanda tangan atau masa coba 7 hari', async () => {
  _reset();
  const pub = (await (await handle(new Request('https://x/v1/pubkey'), { PLAY_SA_JSON: JSON.stringify(SA) })).json()).pub;
  assert.match(pub, /^04/);
  const x = mk({ TG_OPEN: '0' });
  const l = await x.call('/v1/tg/link', base); assert.equal(l.ok, true, 'masa coba');
  await x.start(51, l.code);
  x.clock.t += 8 * 864e5;
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2027-01-04', text: 'a' })).code, 'perlu_max');
  // status Max palsu (tanda tangan salah)
  const ent = JSON.stringify({ v: 1, a: ACCT, p: 'max', e: x.clock.t + 864e5 });
  assert.equal((await x.call('/v1/tg/send', { ...base, ent, sig: '00'.repeat(64), date: '2027-01-04', text: 'a' })).code, 'perlu_max');
  // status Max asli dari server langganan
  const { signEnt, deriveKey } = await import('../src/key.js');
  const sig = signEnt(deriveKey(SA.private_key).priv, ent);
  assert.equal((await x.call('/v1/tg/send', { ...base, ent, sig, date: '2027-01-04', text: 'a' })).sent, 1);
  // Pro tidak cukup
  const entP = JSON.stringify({ v: 1, a: ACCT, p: 'pro', e: x.clock.t + 864e5 });
  assert.equal((await x.call('/v1/tg/send', { ...base, ent: entP, sig: signEnt(deriveKey(SA.private_key).priv, entP), date: '2027-01-05', text: 'a' })).code, 'perlu_max');
});

test('/start tanpa kode & pesan lain dibalas petunjuk', async () => {
  const x = mk();
  await x.call('/v1/tg/hook', { message: { chat: { id: 61 }, text: '/start' } }, { 'x-telegram-bot-api-secret-token': hookSecret(TOK) });
  assert.match(x.sent.at(-1).text, /Tambah penerima/);
  await x.call('/v1/tg/hook', { message: { chat: { id: 61 }, text: 'halo' } }, { 'x-telegram-bot-api-secret-token': hookSecret(TOK) });
  assert.match(x.sent.at(-1).text, /\/stop/);
});

test('rute /v1/tg tanpa Durable Object: bot belum siap', async () => {
  const r = await handle(new Request('https://x/v1/tg/state', { method: 'POST', body: '{}' }), {});
  assert.equal(r.status, 503);
});

const PNG = n => Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(200, n)]).toString('base64');

test('laporan teks HTML: tag aman dikirim sebagai HTML, tag lain dibuang', async () => {
  const x = mk();
  const l = await x.call('/v1/tg/link', base); await x.start(31, l.code); x.sent.length = 0;
  await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: '<b>Laporan</b>\n🟢 Omzet: +Rp1\n<blockquote expandable>• Tepung</blockquote>', html: 1, ver: 1 });
  assert.equal(x.sent[0].parse_mode, 'HTML'); assert.match(x.sent[0].text, /<blockquote expandable>/);
  await x.call('/v1/tg/send', { ...base, date: '2026-12-28', text: '<b>x</b><a href="https://jahat">klik</a>', html: 1, ver: 2 });
  assert.equal(x.sent.at(-1).parse_mode, undefined); assert.equal(x.sent.at(-1).text, 'xklik');
});

test('laporan gambar struk: unggah sekali, penerima lain pakai kode file, tombol rincian menukar gambar', async () => {
  const x = mk();
  for (const c of [41, 42]) { const l = await x.call('/v1/tg/link', base); await x.start(c, l.code); }
  x.sent.length = 0;
  const r = await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'Laporan', fmt: 'img', img: PNG(1), img2: PNG(2), det: 1, ver: 10 });
  assert.equal(r.sent, 2);
  const ph = x.sent.filter(m => m.photo_ok), ed = x.sent.filter(m => m.edit_media);
  assert.equal(ph.length, 2); assert.equal(ph[0].photo.file, true, 'penerima pertama: diunggah'); assert.equal(ph[1].photo, 'FID1', 'penerima kedua: pakai kode file');
  assert.equal(ed.length, 2, 'versi tanpa rincian diambil kode file-nya lalu dikembalikan'); assert.equal(ed[1].media.media, 'FID1');
  const kb = JSON.parse(ph[0].reply_markup).inline_keyboard[0][0];
  assert.equal(kb.text, 'Sembunyikan rincian belanja'); assert.equal(kb.callback_data, 'rb:' + ID + ':0');
  const row = x.tg.one('SELECT f1, f2, fmt FROM link WHERE id=?', ID);
  assert.deepEqual([row.f1, row.f2, row.fmt], ['FID1', 'FID2', 'img']);
  // tombol ditekan penerima 42 -> gambar tanpa rincian
  const m42 = JSON.parse(x.tg.one('SELECT msgs FROM link WHERE id=?', ID).msgs).find(z => String(z[0]) === '42')[1];
  x.sent.length = 0;
  await x.call('/v1/tg/hook', { callback_query: { id: 'q1', data: 'rb:' + ID + ':0', message: { chat: { id: 42 }, message_id: m42, caption: 'Laporan Kopi Senja · 2026-12-27' } } }, { 'x-telegram-bot-api-secret-token': hookSecret(TOK) });
  const e = x.sent.find(m => m.edit_media);
  assert.equal(e.media.media, 'FID2'); assert.equal(e.reply_markup.inline_keyboard[0][0].text, 'Tampilkan rincian belanja');
  assert.ok(x.sent.some(m => m.m === 'answerCallbackQuery'));
  // tombol palsu (pesan bukan milik laporan ini) ditolak
  x.sent.length = 0;
  await x.call('/v1/tg/hook', { callback_query: { id: 'q2', data: 'rb:' + ID + ':1', message: { chat: { id: 999 }, message_id: m42 } } }, { 'x-telegram-bot-api-secret-token': hookSecret(TOK) });
  assert.ok(!x.sent.some(m => m.edit_media)); assert.match(x.sent.at(-1).text, /tidak bisa diubah/);
  // data berubah sesudah terkirim: tidak ada kiriman baru
  x.sent.length = 0; x.clock.t = Date.parse('2026-12-27T14:05:00Z');
  const u = await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'Laporan', fmt: 'img', img: PNG(3), img2: PNG(4), det: 1, ver: 20 });
  assert.equal(u.dup, true); assert.equal(x.sent.length, 0);
});

test('gambar palsu ditolak; tanpa rincian belanja tidak ada tombol', async () => {
  const x = mk();
  const l = await x.call('/v1/tg/link', base); await x.start(51, l.code); x.sent.length = 0;
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'a', fmt: 'img', img: Buffer.from('<svg onload=x>').toString('base64') })).code, 'gambar_tidak_valid');
  const r = await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'a', fmt: 'img', img: PNG(5), ver: 1 });
  assert.equal(r.sent, 1); assert.equal(x.sent[0].reply_markup, undefined); assert.ok(!x.sent.some(m => m.edit_media));
});

test('teks lalu gambar di hari yang sama: gambar ditambahkan, teks tetap ada', async () => {
  const x = mk();
  const l = await x.call('/v1/tg/link', base); await x.start(61, l.code); x.sent.length = 0;
  await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'teks', ver: 1 });
  const r = await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'gbr', fmt: 'img', img: PNG(6), ver: 2 });
  assert.equal(r.sent, 1); assert.ok(!x.sent.some(m => m.m === 'deleteMessage')); assert.ok(x.sent.some(m => m.photo_ok));
});

test('kirim belanja ke Telegram (note): ke semua penerima, maks 30 per hari', async () => {
  const x = mk();
  for (const c of [71, 72]) { const l = await x.call('/v1/tg/link', base); await x.start(c, l.code); }
  x.sent.length = 0;
  assert.equal((await x.call('/v1/tg/note', { ...base, text: '🛒 Belanja bahan\n• Tepung 2 kg — Rp30.000' })).sent, 2);
  for (let i = 0; i < 29; i++) await x.call('/v1/tg/note', { ...base, text: 'b' + i });
  assert.equal((await x.call('/v1/tg/note', { ...base, text: 'lagi' })).code, 'terlalu_sering');
  assert.equal((await x.call('/v1/tg/note', { ...base, k: 'c'.repeat(64), text: 'x' })).code, 'kunci_salah');
});

test('kode /start diawali huruf pertama id sambungan (untuk diarahkan ke shard yang benar)', async () => {
  const x = mk();
  const l = await x.call('/v1/tg/link', base);
  assert.equal(l.code[0], ID[0]);
});

test('anti-dobel: 2 permintaan paralel (HP + WebView) hanya mengirim 1 laporan', async () => {
  const x = mk(); const l = await x.call('/v1/tg/link', base); await x.start(500, l.code, 'Bos');
  const n0 = x.sent.length;
  const b = { ...base, date: '2026-12-27', text: 'Laporan Kopi Senja\nOmzet Rp1', ver: 5 };
  const [a, c] = await Promise.all([x.call('/v1/tg/send', b), x.call('/v1/tg/send', b)]);
  const ok = [a, c].filter(r => r.ok && r.sent === 1), sibuk = [a, c].filter(r => r.code === 'sibuk');
  assert.equal(ok.length, 1); assert.equal(sibuk.length, 1);
  assert.equal(x.sent.length - n0, 1);
  // percobaan ulang setelah itu: sudah terkirim, tidak dikirim lagi
  const r2 = await x.call('/v1/tg/send', b);
  assert.equal(r2.dup, true); assert.equal(x.sent.length - n0, 1);
  // data lebih baru di hari yang sama: tidak dikirim lagi
  const r3 = await x.call('/v1/tg/send', { ...b, text: 'Laporan Kopi Senja\nOmzet Rp2', ver: 6 });
  assert.equal(r3.dup, true); assert.equal(x.sent.length - n0, 1);
});

test('HP mati: teks laporan tersimpan dikirim server tepat setelah jam kirim, sekali saja', async () => {
  const x = mk(); const l = await x.call('/v1/tg/link', base); await x.start(61, l.code);
  await x.call('/v1/tg/cfg', { id: ID, k: K, on: 1, hh: 21, mm: 0, tz: 420 });
  x.sent.length = 0;
  assert.equal((await x.call('/v1/tg/simpan', { ...base, date: '2026-12-27', text: 'omzet 9', ver: 7 })).ok, true);
  assert.equal((await x.call('/v1/tg/simpan', { ...base, k: 'c'.repeat(64), date: '2026-12-27', text: 'bocor' })).code, 'kunci_salah');
  assert.equal((await x.call('/v1/tg/simpan', { ...base, date: 'besok', text: 'x' })).code, 'format_salah');
  x.clock.t = Date.parse('2026-12-27T13:50:00Z'); await x.tg.cron(); assert.equal(x.sent.length, 0, '20:50 belum jam kirim');
  x.clock.t = Date.parse('2026-12-27T14:01:00Z'); await x.tg.cron();
  assert.equal(x.sent.filter(m => m.text && /omzet 9/.test(m.text)).length, 1);
  assert.equal(x.tg.one('SELECT last, lastver FROM link WHERE id=?', ID).last, '2026-12-27');
  x.sent.length = 0; await x.tg.cron(); assert.equal(x.sent.length, 0, 'tidak berulang');
  // HP kembali dan kirim versi gambar: teks tetap, gambar dikirim sebagai tambahan
  const msgTeks = JSON.parse(x.tg.one('SELECT msgs FROM link WHERE id=?', ID).msgs);
  x.sent.length = 0;
  const r = await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'omzet 9', fmt: 'img', img: PNG(1), img2: PNG(2), det: 1, ver: 8 });
  assert.equal(r.sent, 1);
  assert.ok(!x.sent.some(m => m.m === 'deleteMessage'), 'teks cadangan tidak dihapus'); assert.equal(JSON.parse(x.tg.one('SELECT msgs FROM link WHERE id=?', ID).msgs).length, 2);
  assert.ok(x.sent.some(m => m.photo_ok));
});

test('akun masa coba: laporan tersimpan tetap terkirim walau aplikasi belum pernah kirim (ok_until harus ikut diperbarui)', async () => {
  const x = mk(); const l = await x.call('/v1/tg/link', base); await x.start(81, l.code);
  await x.call('/v1/tg/cfg', { id: ID, k: K, on: 1, hh: 21, mm: 0, tz: 420 });
  assert.equal((await x.call('/v1/tg/simpan', { ...base, date: '2026-12-27', text: 'omzet 5', ver: 3 })).ok, true);
  x.sent.length = 0;
  x.clock.t = Date.parse('2026-12-27T14:02:00Z'); await x.tg.cron();
  assert.equal(x.sent.filter(m => m.text && /omzet 5/.test(m.text)).length, 1, 'harus terkirim dari server');
});

test('teks cadangan server + gambar dari HP (versi data sama): gambar ditambahkan sekali', async () => {
  const x = mk(); const l = await x.call('/v1/tg/link', base); await x.start(95, l.code);
  await x.call('/v1/tg/cfg', { id: ID, k: K, on: 1, hh: 21, mm: 0, tz: 420 });
  await x.call('/v1/tg/simpan', { ...base, date: '2026-12-27', text: 'omzet 7', ver: 50 });
  x.clock.t = Date.parse('2026-12-27T14:02:00Z'); await x.tg.cron();
  const mid = JSON.parse(x.tg.one('SELECT msgs FROM link WHERE id=?', ID).msgs)[0][1];
  x.sent.length = 0;
  const r = await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'omzet 7', fmt: 'img', img: PNG(1), img2: PNG(2), det: 1, ver: 50 });
  assert.equal(r.sent, 1);
  assert.ok(!x.sent.some(m => m.m === 'deleteMessage' && m.message_id === mid));
  assert.ok(x.sent.some(m => m.photo_ok));
  assert.equal(x.tg.one('SELECT fmt FROM link WHERE id=?', ID).fmt, 'img');
  x.sent.length = 0;
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'omzet 7', fmt: 'img', img: PNG(1), img2: PNG(2), det: 1, ver: 50 })).dup, true);
});

test('pergantian hari: sebelum jam kirim tidak ada pesan, mengubah hari lama tidak memicu apa-apa, jam kirim hari baru terkirim', async () => {
  const x = mk(); const l = await x.call('/v1/tg/link', base); await x.start(99, l.code);
  await x.call('/v1/tg/cfg', { id: ID, k: K, on: 1, hh: 19, mm: 0, tz: 420 });
  // hari D (27 Des): terkirim jam 19:00, revisi jam 23:30
  await x.call('/v1/tg/simpan', { ...base, date: '2026-12-27', text: 'hari D awal', ver: 1, fp: 'a1' });
  x.clock.t = Date.parse('2026-12-27T12:05:00Z'); await x.tg.cron();   // 19:05 WIB
  assert.equal(x.sent.filter(m => m.text && /hari D awal/.test(m.text)).length, 1);
  await x.call('/v1/tg/simpan', { ...base, date: '2026-12-27', text: 'hari D revisi', ver: 2, fp: 'a2' });
  x.clock.t = Date.parse('2026-12-27T16:35:00Z'); await x.tg.cron();   // 23:35 WIB
  assert.equal(x.sent.filter(m => m.text && /hari D revisi/.test(m.text)).length, 0, 'revisi sesudah terkirim tidak dikirim');
  // lewat tengah malam: hari baru. Mengubah hari lama (teks D lebih baru) dan menulis hari baru sebelum jam kirim: tidak ada pesan
  x.sent.length = 0;
  await x.call('/v1/tg/simpan', { ...base, date: '2026-12-27', text: 'hari D diubah lagi', ver: 3, fp: 'a3' });
  x.clock.t = Date.parse('2026-12-27T17:30:00Z'); await x.tg.cron();   // 00:30 WIB tgl 28
  await x.call('/v1/tg/simpan', { ...base, date: '2026-12-28', text: 'hari E catatan jam 1', ver: 4, fp: 'e1' });
  x.clock.t = Date.parse('2026-12-28T05:00:00Z'); await x.tg.cron();   // 12:00 WIB, sebelum 19:00
  assert.equal(x.sent.length, 0, 'sebelum jam kirim hari baru: tidak ada pesan apa pun');
  x.clock.t = Date.parse('2026-12-28T12:05:00Z'); await x.tg.cron();   // 19:05 WIB
  assert.equal(x.sent.filter(m => m.text && /hari E catatan jam 1/.test(m.text)).length, 1, 'jam kirim hari baru: laporan hari baru terkirim');
  assert.equal(x.sent.some(m => m.text && /hari D diubah lagi/.test(m.text)), false, 'hari lama tidak pernah dikirim ulang');
});

test('pemilik/tester gratis (tu dari server): lolos izin Max walau masa coba habis, dan ok_until ikut diperpanjang', async () => {
  const x = mk({ TG_OPEN: '0' });
  const l = await x.call('/v1/tg/link', base); await x.start(71, l.code);
  x.clock.t += 8 * 864e5;
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2027-01-04', text: 'a' })).code, 'perlu_max');
  const tu = x.clock.t + 300 * 864e5;
  assert.equal((await x.call('/v1/tg/send', { ...base, tu, date: '2027-01-04', text: 'a' })).sent, 1);
  assert.equal(x.db.prepare('SELECT ok_until FROM link WHERE id=?').get(ID).ok_until, tu);
  // tu yang sudah lewat atau terlalu jauh ke depan ditolak
  assert.equal((await x.call('/v1/tg/send', { ...base, tu: x.clock.t - 1, date: '2027-01-05', text: 'a' })).code, 'perlu_max');
  assert.equal((await x.call('/v1/tg/send', { ...base, tu: x.clock.t + 9000 * 864e5, date: '2027-01-05', text: 'a' })).code, 'perlu_max');
});

test('worker: tu dari klien dibuang; hanya token Google milik pemilik/tester yang mengisi tu', async () => {
  const APPID = '647227162060-ectviu389glb4r7jdc6qg6hkoretcc0o.apps.googleusercontent.com';
  let masuk = null;
  const env = { TESTER_EMAILS: 'tester1@gmail.com', OWNER_EMAILS: 'pemilik@gmail.com', TG: { idFromName: n => n, get: () => ({ fetch: async r => { masuk = await r.json(); return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json' } }); } }) } };
  const google = email => async url => {
    if (url.startsWith('https://www.googleapis.com/oauth2/v3/tokeninfo')) return new Response(JSON.stringify({ scope: 'https://www.googleapis.com/auth/drive.appdata', aud: APPID, azp: APPID, email, email_verified: 'true' }), { status: 200 });
    throw new Error('url tak terduga');
  };
  const kirim = (b, f) => handle(new Request('https://w.test/v1/tg/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: ID, k: K, ...b }) }), env, f);
  // tanpa token, tu palsu dari klien dibuang
  await kirim({ tu: 9e15 }, google('orang@gmail.com')); assert.equal(masuk.tu, undefined); assert.equal(masuk.tok, undefined);
  // token orang asing: tidak ada tu
  await kirim({ tok: 'ya29.token_orang_asing_12345', tu: 9e15 }, google('orang@gmail.com')); assert.equal(masuk.tu, undefined); assert.equal(masuk.tok, undefined);
  // token tester: tu = batas tester
  await kirim({ tok: 'ya29.token_tester_satu_12345' }, google('Tester1@gmail.com')); assert.equal(masuk.tu, Date.parse('2027-12-14T23:59:59+07:00')); assert.equal(masuk.tok, undefined);
  // token pemilik: tu = batas pemilik
  await kirim({ tok: 'ya29.token_pemilik_12345678' }, google('pemilik@gmail.com')); assert.ok(masuk.tu > Date.now() + 2 * 366 * 864e5 && masuk.tu < Date.now() + 4 * 366 * 864e5 - 864e5, 'tu pemilik harus masuk jendela yang diterima server tg (di bawah 4 tahun)');
  assert.equal(masuk.id, ID);
});

// ===== laporan bulanan & tahunan
const PNGJ = Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), Buffer.alloc(300, 7)]).toString('base64');
async function siapJ(n = 2) { const x = mk(); for (let i = 1; i <= n; i++) { const l = await x.call('/v1/tg/link', base); await x.start(200 + i, l.code, 'Orang ' + i); } x.sent.length = 0; return x; }
const jd = (x, o = {}) => ({ ...base, j: 'b', on: 1, per: '2026-11', at: x.clock.t + 3600e3, fmt: 'txt', text: '<b>Laporan November</b>', html: 1, ...o });

test('bulanan: teks titipan dikirim server tepat waktu, sekali saja, lalu isinya dihapus', async () => {
  const x = await siapJ(); assert.equal((await x.call('/v1/tg/psimpan', jd(x))).ok, true);
  await x.tg.cron(); assert.equal(x.sent.length, 0);
  x.clock.t += 3600e3; await x.tg.cron(); assert.equal(x.sent.length, 2); assert.match(x.sent[0].text, /November/);
  x.clock.t += 60e3; await x.tg.cron(); assert.equal(x.sent.length, 2);
  assert.equal(x.db.prepare('SELECT text FROM jad').get().text, '');
  assert.equal((await x.call('/v1/tg/psimpan', jd(x))).dup, true); await x.tg.cron(); assert.equal(x.sent.length, 2);
});
test('bulanan bentuk gambar: dikirim sebagai file, penerima kedua memakai kode file, server tidak ikut mengirim teks', async () => {
  const x = await siapJ(); await x.call('/v1/tg/psimpan', jd(x, { fmt: 'img' })); x.clock.t += 3600e3; await x.tg.cron(); assert.equal(x.sent.length, 0, 'beri HP waktu dulu');
  const r = await x.call('/v1/tg/psend', { ...jd(x), fmt: 'img', img: PNGJ, file: 'Laporan November 2026' }); assert.equal(r.sent, 2);
  assert.equal(x.sent[0].document.file, true); assert.equal(typeof x.sent[1].document, 'string');
  x.clock.t += 30 * 60e3; await x.tg.cron(); assert.equal(x.sent.length, 2);
  assert.equal((await x.call('/v1/tg/psend', { ...jd(x), fmt: 'img', img: PNGJ })).dup, true); assert.equal(x.sent.length, 2);
});
test('HP mati: teks cadangan setelah 8 menit, gambarnya boleh menyusul satu kali', async () => {
  const x = await siapJ(1); await x.call('/v1/tg/psimpan', jd(x, { fmt: 'img' })); x.clock.t += 3600e3 + 9 * 60e3; await x.tg.cron(); assert.equal(x.sent.length, 1); assert.match(x.sent[0].text, /November/);
  assert.equal((await x.call('/v1/tg/psend', { ...jd(x), fmt: 'img', img: PNGJ })).sent, 1); assert.equal(x.sent.length, 2);
  assert.equal((await x.call('/v1/tg/psend', { ...jd(x), fmt: 'img', img: PNGJ })).dup, true); assert.equal(x.sent.length, 2);
});
test('tahunan terpisah dari bulanan; mati = tidak terkirim; belum waktunya ditolak; kosong tidak dikirim', async () => {
  const x = await siapJ(1); await x.call('/v1/tg/psimpan', jd(x)); await x.call('/v1/tg/psimpan', jd(x, { j: 't', per: '2025', text: 'Tahun 2025' }));
  assert.equal((await x.call('/v1/tg/psend', jd(x))).code, 'belum_waktunya');
  await x.call('/v1/tg/psimpan', { ...base, j: 'b', on: 0 }); x.clock.t += 3600e3; await x.tg.cron(); assert.equal(x.sent.length, 1); assert.match(x.sent[0].text, /2025/);
  await x.call('/v1/tg/psimpan', jd(x, { emp: 1, per: '2026-12' })); x.clock.t += 2 * 3600e3; await x.tg.cron(); assert.equal(x.sent.length, 1);
  assert.equal((await x.call('/v1/tg/psimpan', jd(x, { per: '2026-13' }))).code, 'format_salah');
  assert.equal((await x.call('/v1/tg/psend', { ...jd(x), k: 'c'.repeat(64) })).code, 'kunci_salah');
});
test('bukan Max lagi: titipan bulanan tidak dikirim', async () => {
  const x = await siapJ(1); await x.call('/v1/tg/psimpan', jd(x, { at: x.clock.t + 9 * 864e5 })); x.clock.t += 9 * 864e5; await x.tg.cron(); assert.equal(x.sent.length, 0);
  assert.equal((await x.call('/v1/tg/psimpan', jd(x))).code, 'perlu_max');
});
test('Telegram padat di tengah jalan: dilanjutkan hanya ke penerima yang belum', async () => {
  const x = await siapJ(2); await x.call('/v1/tg/psimpan', jd(x)); x.clock.t += 3600e3; const k0 = x.tg.kirim.bind(x.tg); let n = 0;
  x.tg.kirim = async (...a) => { if (++n === 2) { x.tg.sibuk = true; return false; } return k0(...a); }; await x.tg.cron(); assert.equal(x.sent.length, 1);
  x.tg.kirim = k0; x.clock.t += 60e3; await x.tg.cron(); assert.equal(x.sent.length, 2); assert.notEqual(x.sent[0].chat_id, x.sent[1].chat_id);
});
test('tes bulanan memakai jatah tes harian yang sama dan tidak menghabiskan kiriman aslinya', async () => {
  const x = await siapJ(1); await x.call('/v1/tg/psimpan', jd(x)); for (let i = 0; i < 10; i++) assert.equal((await x.call('/v1/tg/psend', { ...jd(x), test: 1 })).ok, true);
  assert.equal((await x.call('/v1/tg/psend', { ...jd(x), test: 1 })).code, 'terlalu_sering'); x.sent.length = 0; x.clock.t += 3600e3; await x.tg.cron(); assert.equal(x.sent.length, 1);
});
