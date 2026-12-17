// Tes alarm aplikasi palsu: kode asli Android -> server -> Telegram admin. Tanpa data pribadi, dibatasi per HP dan per jam.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Tg } from '../src/tg.js';
import { tgHandle } from '../src/index.js';

const TOK = '123456:ABC-tes', ADMIN = '777000111';
function mk(envx = {}) {
  const db = new DatabaseSync(':memory:');
  const sent = []; let mid = 100;
  const fetchFn = async (url, o) => { const m = url.split('/').pop(); const body = JSON.parse(o.body); if (m === 'sendMessage') { sent.push(body); return new Response(JSON.stringify({ ok: true, result: { message_id: ++mid } })) } return new Response(JSON.stringify({ ok: true })) };
  const clock = { t: Date.parse('2026-12-17T10:00:00Z') };
  const env = { TELEGRAM_BOT_TOKEN: TOK, TELEGRAM_ADMIN_ID: ADMIN, TG_OPEN: '1', TG_BOT: 'BisniskuLaporan_bot', ...envx };
  const tg = new Tg((q, ...b) => db.prepare(q).all(...b), env, fetchFn, () => clock.t);
  const call = async (b) => (await tgHandle(tg, new Request('https://x/v1/sup/alarm', { method: 'POST', body: JSON.stringify(b) }), env)).json();
  return { sent, clock, call };
}
const hp = (n, extra = {}) => ({ d: String(n).padStart(32, 'a'), why: 'ttd', ver: '1.0.151', mdl: 'Redmi 9', sdk: 30, ...extra });

test('alarm masuk ke Telegram admin: alasan, versi, HP; tanpa data pribadi', async () => {
  const x = mk();
  const r = await x.call(hp(1));
  assert.equal(r.ok, true);
  const a = x.sent.at(-1);
  assert.equal(a.chat_id, ADMIN);
  assert.match(a.text, /palsu terdeteksi/); assert.match(a.text, /tanda tangan aplikasi berbeda/); assert.match(a.text, /1\.0\.151/); assert.match(a.text, /Redmi 9/);
  assert.ok(!/@|email|omzet/i.test(a.text), 'tidak ada data pribadi');
});

test('satu alarm per HP per hari, besok boleh lagi', async () => {
  const x = mk();
  await x.call(hp(2));
  const r2 = await x.call(hp(2));
  assert.equal(r2.skip, 'sudah_hari_ini'); assert.equal(x.sent.length, 1);
  x.clock.t += 25 * 3600e3;
  await x.call(hp(2)); assert.equal(x.sent.length, 2);
});

test('batas per jam untuk semua HP: Telegram admin tidak kebanjiran', async () => {
  const x = mk();
  for (let i = 0; i < 40; i++) await x.call(hp(100 + i));
  assert.equal(x.sent.length, 20);
});

test('kode HP tidak valid ditolak; alasan asing dianggap pengecekan gagal; teks dibersihkan', async () => {
  const x = mk();
  assert.equal((await x.call({ ...hp(3), d: 'bukan-hex!' })).ok, false);
  assert.equal(x.sent.length, 0);
  await x.call(hp(4, { why: '<script>', mdl: 'HP\u202Eevil\nbaris2', ver: '1.0.151<b>' }));
  const a = x.sent.at(-1);
  assert.match(a.text, /pengecekan keaslian gagal/); assert.ok(!/\u202E/.test(a.text)); assert.ok(!/<b>/.test(a.text));
});

test('tanpa admin atau bot: gagal rapi, tidak ada yang terkirim', async () => {
  const x = mk({ TELEGRAM_ADMIN_ID: '' });
  const r = await x.call(hp(5));
  assert.equal(r.ok, false); assert.equal(x.sent.length, 0);
});
