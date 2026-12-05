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
  const fetchFn = async (url, o) => {
    const m = url.split('/').pop(), body = JSON.parse(o.body);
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

test('data lebih baru di hari yang sama: pesan diperbarui, bukan dikirim ulang', async () => {
  const x = mk();
  for (const c of [71, 72]) { const l = await x.call('/v1/tg/link', base); await x.start(c, l.code); }
  await x.call('/v1/tg/cfg', { id: ID, k: K, on: 1, hh: 21, mm: 0, tz: 420 });
  x.sent.length = 0;
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'omzet 1', ver: 100 })).sent, 2);
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'omzet 0 (HP lama)', ver: 50 })).dup, true);
  x.clock.t = Date.parse('2026-12-27T14:12:00Z');
  const e = await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'omzet 2', ver: 200 });
  assert.equal(e.edited, 2);
  const ed = x.sent.filter(m => m.edit);
  assert.equal(ed.length, 2); assert.equal(ed[0].text, 'omzet 2\n\nDiperbarui 21:12'); assert.ok(ed[0].message_id);
  assert.equal((await x.call('/v1/tg/send', { ...base, date: '2026-12-27', text: 'omzet 2', ver: 200 })).dup, true);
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
