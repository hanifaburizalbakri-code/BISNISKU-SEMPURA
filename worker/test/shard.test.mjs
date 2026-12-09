// Tes pembagian Durable Object: 16 shard laporan + 1 support, pemindahan sambungan lama dari "utama",
// arah webhook (/start, /stop, tombol, admin), dan batas permintaan per IP + id (CGNAT).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { handle, TgHub, SupHub } from '../src/index.js';
import { Tg, hookSecret } from '../src/tg.js';

const TOK = '123456:ABC-tes';
const ACCT = createHash('sha256').update('budi@gmail.com').digest('hex');
const sec = { 'x-telegram-bot-api-secret-token': hookSecret(TOK) };

function dunia() {
  const sent = [];
  globalThis.fetch = async (url, o) => {
    const m = String(url).split('/').pop(), body = o && typeof o.body === 'string' ? JSON.parse(o.body) : {};
    if (m === 'getMe') return new Response(JSON.stringify({ ok: true, result: { username: 'BisniskuLaporanBot' } }));
    sent.push({ m, ...body }); return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length } }));
  };
  const dbs = {}, hubs = {};
  const ctx = n => { const db = dbs[n] = dbs[n] || new DatabaseSync(':memory:'); return { storage: { sql: { exec: (q, ...b) => ({ toArray: () => db.prepare(q).all(...b) }) } } }; };
  const env = { TELEGRAM_BOT_TOKEN: TOK, TELEGRAM_ADMIN_ID: '777000111', TG_OPEN: '1' };
  const ns = (Cls, pre) => ({ idFromName: n => pre + n, get: id => { if (!hubs[id]) hubs[id] = new Cls(ctx(id), env); return { fetch: (u, o) => hubs[id].fetch(u instanceof Request ? u : new Request(u, o)) }; } });
  env.TG = ns(TgHub, 'tg:'); env.SUP = ns(SupHub, 'sup:');
  const call = async (p, b, hdr = {}) => (await handle(new Request('https://x' + p, { method: 'POST', body: JSON.stringify(b), headers: { 'cf-connecting-ip': '1.2.3.4', ...hdr } }), env)).json();
  return { env, sent, dbs, hubs, call };
}
const lnk = (id, k = 'b'.repeat(64)) => ({ id, k, acct: ACCT, name: 'Usaha ' + id[0] });

test('sambungan disimpan di shard sesuai huruf pertama id; /start diarahkan lewat kode', async () => {
  const w = dunia();
  const A = 'a'.repeat(32), C = 'c' + '1'.repeat(31);
  const la = await w.call('/v1/tg/link', lnk(A)), lc = await w.call('/v1/tg/link', lnk(C));
  assert.equal(la.code[0], 'a'); assert.equal(lc.code[0], 'c');
  await w.call('/v1/tg/hook', { message: { chat: { id: 11 }, from: { first_name: 'Bos' }, text: '/start ' + la.code } }, sec);
  await w.call('/v1/tg/hook', { message: { chat: { id: 11 }, from: { first_name: 'Bos' }, text: '/start ' + lc.code } }, sec);
  assert.equal((await w.call('/v1/tg/state', lnk(A))).chats.length, 1);
  assert.equal((await w.call('/v1/tg/state', lnk(C))).chats.length, 1);
  assert.ok(w.dbs['tg:tg-a'] && w.dbs['tg:tg-c'], 'dua shard berbeda');
  assert.equal(w.dbs['tg:tg-a'].prepare('SELECT COUNT(*) AS n FROM link').get().n, 1);
  // /stop menghapus dari semua shard, dibalas sekali
  const n0 = w.sent.length;
  await w.call('/v1/tg/hook', { message: { chat: { id: 11 }, text: '/stop' } }, sec);
  assert.equal(w.sent.slice(n0).filter(m => m.m === 'sendMessage').length, 1);
  assert.match(w.sent.at(-1).text, /tidak lagi menerima/);
  assert.equal((await w.call('/v1/tg/state', lnk(A))).chats.length, 0);
  assert.equal((await w.call('/v1/tg/state', lnk(C))).chats.length, 0);
});

test('sambungan lama di "utama" dipindah otomatis ke shard-nya tanpa kehilangan penerima', async () => {
  const w = dunia();
  const B = 'b'.repeat(32), K = 'b'.repeat(64);
  // isi DO lama langsung
  const old = w.env.TG.get(w.env.TG.idFromName('utama'));
  const tgLama = w.hubs['tg:utama'].tg;
  tgLama.q('INSERT INTO link(id, kh, acct, name, on_, hh, mm, created) VALUES(?,?,?,?,?,?,?,?)', B, createHash('sha256').update(K).digest('hex'), ACCT, 'Lama', 1, 19, 0, 1);
  tgLama.q('INSERT INTO chat(id, chat, fname, at) VALUES(?,?,?,?)', B, 501, 'Pemilik', 1);
  const s = await w.call('/v1/tg/state', lnk(B, K));
  assert.equal(s.ok, true); assert.deepEqual(s.chats.map(c => c.n), ['Pemilik']); assert.equal(s.hh, 19);
  assert.equal(tgLama.q('SELECT COUNT(*) AS n FROM link')[0].n, 0, 'sudah tidak ada di utama');
  assert.ok(old);
});

test('webhook: pesan admin ke support, tombol ke shard laporan, pesan lain dibalas petunjuk', async () => {
  const w = dunia();
  const r = await w.call('/v1/sup/send', { id: 'd'.repeat(32), k: 'e'.repeat(64), name: 'Molen', text: 'halo' });
  assert.equal(r.ok, true);
  const n0 = w.sent.length;
  await w.call('/v1/tg/hook', { message: { chat: { id: 777000111, type: 'private' }, message_id: 9, text: 'Halo juga', reply_to_message: { message_id: 1 } } }, sec);
  const l = await w.call('/v1/sup/list', { id: 'd'.repeat(32), k: 'e'.repeat(64) });
  assert.equal(l.msgs.at(-1).t, 'Halo juga');
  assert.ok(!w.sent.slice(n0).some(m => /hanya mengirim laporan/.test(m.text || '')), 'pesan admin tidak dibalas petunjuk bot laporan');
  await w.call('/v1/tg/hook', { message: { chat: { id: 4 }, text: 'halo bot' } }, sec);
  assert.match(w.sent.at(-1).text, /hanya mengirim laporan/);
  // webhook tanpa secret ditolak
  assert.equal((await w.call('/v1/tg/hook', { message: { chat: { id: 4 }, text: 'x' } })).ok, false);
});

test('batas permintaan dihitung per IP + id (banyak HP di belakang 1 IP operator tidak saling menghabiskan)', async () => {
  const w = dunia(); const keys = [];
  w.env.RL_TG = { limit: async ({ key }) => { keys.push(key); return { success: keys.filter(k => k === key).length <= 3 }; } };
  for (let i = 0; i < 3; i++) await w.call('/v1/tg/state', lnk('a'.repeat(32)));
  assert.equal((await w.call('/v1/tg/state', lnk('a'.repeat(32)))).code, 'terlalu_sering', 'id yang sama kena batas');
  assert.notEqual((await w.call('/v1/tg/state', lnk('f'.repeat(32)))).code, 'terlalu_sering', 'HP lain di IP yang sama tetap jalan');
  assert.ok(keys[0].startsWith('1.2.3.4:'));
  // batas kasar per IP tetap ada
  let n = 0; w.env.RL_IP = { limit: async () => ({ success: ++n <= 2 }) };
  await w.call('/v1/tg/state', lnk('1'.repeat(32))); await w.call('/v1/tg/state', lnk('2'.repeat(32)));
  assert.equal((await w.call('/v1/tg/state', lnk('3'.repeat(32)))).code, 'terlalu_sering');
});

test('cron menyentuh semua shard + support', async () => {
  const w = dunia();
  const { default: mod } = await import('../src/index.js');
  const jobs = []; mod.scheduled({}, w.env, { waitUntil: p => jobs.push(p) });
  await Promise.all(jobs);
  for (const c of '0123456789abcdef') assert.ok(w.hubs['tg:tg-' + c], 'shard ' + c);
  assert.ok(w.hubs['sup:sup']);
});
