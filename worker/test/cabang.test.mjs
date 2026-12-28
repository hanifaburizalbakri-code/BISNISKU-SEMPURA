// 10 cabang satu akun, satu nomor Telegram, jam kirim sama, pelanggan Max yang masa cobanya sudah lewat, tidak ada cabang yang dibuka saat jam kirim.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createHash, generateKeyPairSync } from 'node:crypto';
import worker, { handle, TgHub, SupHub } from '../src/index.js';
import { signEnt, deriveKey } from '../src/key.js';
import { hookSecret } from '../src/tg.js';

const TOK = '123456:ABC-tes', DAY = 864e5;
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const PEM = privateKey.export({ type: 'pkcs8', format: 'pem' }), SA = JSON.stringify({ client_email: 'x@y', private_key_id: 'k1', private_key: PEM });
const ACCT = createHash('sha256').update('budi@gmail.com').digest('hex');
const nyata = Date.now;

// Telegram tiruan yang ketat: satu pesan per detik ke chat yang sama, selebihnya ditolak 429
function dunia(jeda = 1000, tunggu = 1) {
  const sent = [], dbs = {}, hubs = {}; let akhir = 0, tolak = 0;
  globalThis.fetch = async (url, o) => {
    const m = String(url).split('/').pop(), b = o && typeof o.body === 'string' ? JSON.parse(o.body) : {};
    if (m === 'getMe') return new Response(JSON.stringify({ ok: true, result: { username: 'Bot' } }));
    if (/^<?b?>?Laporan|omset/.test(b.text || '')) { const n = nyata(); if (n - akhir < jeda) { tolak++; return new Response(JSON.stringify({ ok: false, error_code: 429, parameters: { retry_after: tunggu } }), { status: 429 }); } akhir = n; }
    sent.push({ m, ...b }); return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length } }));
  };
  const env = { TELEGRAM_BOT_TOKEN: TOK, TELEGRAM_ADMIN_ID: '777000111', TG_OPEN: '0', PLAY_SA_JSON: SA };
  const ctx = n => { const db = dbs[n] = dbs[n] || new DatabaseSync(':memory:'); return { storage: { sql: { exec: (q, ...b) => ({ toArray: () => db.prepare(q).all(...b) }) } } }; };
  const ns = (C, p) => ({ idFromName: n => p + n, get: id => { if (!hubs[id]) hubs[id] = new C(ctx(id), env); return { fetch: (u, o) => hubs[id].fetch(u instanceof Request ? u : new Request(u, o)) }; } });
  env.TG = ns(TgHub, 'tg:'); env.SUP = ns(SupHub, 'sup:');
  const call = async (p, b, h = {}) => (await handle(new Request('https://x' + p, { method: 'POST', body: JSON.stringify(b), headers: { 'cf-connecting-ip': '1.2.3.4', ...h } }), env)).json();
  const cron = async () => { const W = []; worker.scheduled({}, env, { waitUntil: p => W.push(p) }); await Promise.all(W); };
  return { env, sent, dbs, call, cron, tolak: () => tolak };
}
const ent = (p, e) => { const s = JSON.stringify({ v: 1, a: ACCT, p, e }); return { ent: s, sig: signEnt(deriveKey(PEM).priv, s) }; };

for (const [nama, idOf, tunggu] of [['tersebar', i => i.toString(16) + 'a'.repeat(31), 1], ['menumpuk di satu tempat, Telegram menyuruh tunggu lama', i => 'a' + String(i).padStart(31, '0'), 5]]) test('10 cabang ke satu nomor di jam yang sama: semua terkirim tepat satu kali (' + nama + ')', async () => {
  let t = Date.parse('2026-12-28T20:00:00+07:00'); Date.now = () => t;
  try {
    const x = dunia(1000, tunggu), mx = ent('max', t + 20 * DAY);
    for (let i = 0; i < 10; i++) {
      const a = { id: idOf(i), k: 'b'.repeat(64), acct: ACCT, name: 'Cabang ' + i, ...mx };
      const l = await x.call('/v1/tg/link', a); assert.equal(l.ok, true, 'cabang ' + i + ' ' + l.code);
      await x.call('/v1/tg/hook', { message: { chat: { id: 77 }, from: { first_name: 'Bos' }, text: '/start ' + l.code } }, { 'x-telegram-bot-api-secret-token': hookSecret(TOK) });
      assert.equal((await x.call('/v1/tg/cfg', { ...a, on: 1, hh: 21, mm: 0, tz: 420 })).ok, true);
      assert.equal((await x.call('/v1/tg/simpan', { ...a, date: '2026-12-28', text: 'omset cabang ' + i + ' selesai', ver: 1 })).ok, true);
    }
    // masa coba akun ini sudah lama lewat
    for (const d of Object.values(x.dbs)) try { d.prepare('UPDATE trial SET first=?').run(t - 60 * DAY); } catch (e) { }
    x.sent.length = 0; t = Date.parse('2026-12-28T20:59:00+07:00'); await x.cron(); assert.equal(x.sent.length, 0, 'belum jamnya');
    let putaran = 0; for (t = Date.parse('2026-12-28T21:00:00+07:00'); putaran < 15; t += 60000) { putaran++; await x.cron(); if (new Set(x.sent.map(s => s.text)).size === 10) break; await new Promise(r => setTimeout(r, 1010)); }
    for (let i = 0; i < 10; i++) assert.equal(x.sent.filter(s => s.text === 'omset cabang ' + i + ' selesai' && s.chat_id == 77).length, 1, 'cabang ' + i);
    console.log('# ' + nama + ': selesai dalam ' + putaran + ' menit, ditahan Telegram ' + x.tolak() + 'x');
    const n = x.sent.length; t += 60000; await x.cron(); t += 40 * 60000; await x.cron(); assert.equal(x.sent.length, n, 'tidak ada yang dobel dan tidak ada peringatan "belum masuk"');
  } finally { Date.now = nyata; }
});

test('titipan harian & bulanan: pelanggan Max diterima walau masa coba lewat; Pro, bukti palsu, bukti kedaluwarsa, akun lain ditolak', async () => {
  const x = dunia(0), t = Date.now(), a = { id: 'c'.repeat(32), k: 'b'.repeat(64), acct: ACCT, name: 'Satu' }, mx = ent('max', t + 20 * DAY);
  assert.equal((await x.call('/v1/tg/link', { ...a, ...mx })).ok, true);
  const lewat = () => { for (const d of Object.values(x.dbs)) try { d.prepare('INSERT OR REPLACE INTO trial(acct, first) VALUES(?,?)').run(ACCT, t - 60 * DAY); } catch (e) { } }; lewat();
  const hari = b => x.call('/v1/tg/simpan', { ...a, ...b, date: '2026-12-28', text: 'x', ver: 1 }), bulan = b => x.call('/v1/tg/psimpan', { ...a, ...b, j: 'b', on: 1, per: '2026-12', at: t + DAY, text: 'x' });
  for (const f of [hari, bulan]) {
    assert.equal((await f(mx)).ok, true);
    for (const [n, b] of [['tanpa bukti', {}], ['Pro', ent('pro', t + 20 * DAY)], ['kedaluwarsa', ent('max', t - 1000)], ['isi diubah', { ent: ent('pro', t + 20 * DAY).ent.replace('pro', 'max'), sig: ent('pro', t + 20 * DAY).sig }], ['akun lain', { ...mx, acct: 'd'.repeat(64) }]]) {
      if (n === 'akun lain') for (const d of Object.values(x.dbs)) try { d.prepare('INSERT OR REPLACE INTO trial(acct, first) VALUES(?,?)').run('d'.repeat(64), t - 60 * DAY); } catch (e) { }
      assert.equal((await f(b)).code, 'perlu_max', n);
    }
  }
});
