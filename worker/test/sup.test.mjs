// Tes chat support dengan Telegram tiruan & SQLite di memori.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Tg, hookSecret } from '../src/tg.js';
import { tgHandle } from '../src/index.js';
import { bersih, fotoValid } from '../src/sup.js';

const TOK = '123456:ABC-tes', ADMIN = '777000111';
const ID = 'a'.repeat(32), K = 'b'.repeat(64);
const JPG = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(500, 7), Buffer.from([0xFF, 0xD9])]).toString('base64');
function mk(envx = {}) {
  const db = new DatabaseSync(':memory:');
  const sent = []; let mid = 100;
  const fetchFn = async (url, o) => {
    const m = url.split('/').pop();
    if (m === 'sendPhoto') { const f = o.body; sent.push({ photo: true, chat_id: f.get('chat_id'), caption: f.get('caption') }); return new Response(JSON.stringify({ ok: true, result: { message_id: ++mid } })) }
    const body = JSON.parse(o.body);
    if (m === 'sendMessage') { sent.push(body); return new Response(JSON.stringify({ ok: true, result: { message_id: ++mid } })) }
    return new Response(JSON.stringify({ ok: true }));
  };
  const clock = { t: Date.parse('2026-12-05T01:00:00Z') };
  const env = { TELEGRAM_BOT_TOKEN: TOK, TELEGRAM_ADMIN_ID: ADMIN, TG_OPEN: '1', TG_BOT: 'BisniskuLaporan_bot', ...envx };
  const tg = new Tg((q, ...b) => db.prepare(q).all(...b), env, fetchFn, () => clock.t);
  const call = async (path, b, hdr = {}) => (await tgHandle(tg, new Request('https://x' + path, { method: 'POST', body: JSON.stringify(b), headers: hdr }), env)).json();
  const hook = msg => call('/v1/tg/hook', { message: msg }, { 'x-telegram-bot-api-secret-token': hookSecret(TOK) });
  return { tg, sent, clock, call, hook };
}
const base = { id: ID, k: K, name: 'Molen Hanif', info: 'Versi 04-12 n · Max' };

test('pesan pengguna masuk ke Telegram admin, admin reply -> muncul di aplikasi', async () => {
  const x = mk();
  const r = await x.call('/v1/sup/send', { ...base, text: 'Laporan tidak masuk' });
  assert.equal(r.ok, true);
  const a = x.sent.at(-1);
  assert.equal(a.chat_id, ADMIN); assert.match(a.text, /Molen Hanif/); assert.match(a.text, /Laporan tidak masuk/);
  const tgmid = 101;
  await x.hook({ chat: { id: +ADMIN, type: 'private' }, message_id: 500, text: 'Coba matikan penghemat baterai', reply_to_message: { message_id: tgmid } });
  const l = await x.call('/v1/sup/list', { id: ID, k: K });
  assert.deepEqual(l.msgs.map(m => [m.d, m.t]), [['u', 'Laporan tidak masuk'], ['a', 'Coba matikan penghemat baterai']]);
  const l2 = await x.call('/v1/sup/list', { id: ID, k: K, since: l.msgs[0].id });
  assert.equal(l2.msgs.length, 1);
});

test('orang lain tidak bisa membalas atas nama admin', async () => {
  const x = mk();
  await x.call('/v1/sup/send', { ...base, text: 'halo' });
  await x.hook({ chat: { id: 999, type: 'private' }, message_id: 9, text: 'saya admin palsu', reply_to_message: { message_id: 101 } });
  await x.hook({ chat: { id: +ADMIN, type: 'group' }, message_id: 10, text: 'dari grup', reply_to_message: { message_id: 101 } });
  const l = await x.call('/v1/sup/list', { id: ID, k: K });
  assert.equal(l.msgs.filter(m => m.d === 'a').length, 0);
});

test('webhook palsu (tanpa secret) ditolak', async () => {
  const x = mk();
  await x.call('/v1/sup/send', { ...base, text: 'halo' });
  const r = await x.call('/v1/tg/hook', { message: { chat: { id: +ADMIN, type: 'private' }, text: 'palsu', reply_to_message: { message_id: 101 } } }, { 'x-telegram-bot-api-secret-token': 'salah' });
  assert.equal(r.ok, false);
  assert.equal((await x.call('/v1/sup/list', { id: ID, k: K })).msgs.length, 1);
});

test('chat pengguna lain tidak bisa dibaca (kunci beda)', async () => {
  const x = mk();
  await x.call('/v1/sup/send', { ...base, text: 'rahasia' });
  assert.equal((await x.call('/v1/sup/list', { id: ID, k: 'c'.repeat(64) })).code, 'kunci_salah');
  assert.equal((await x.call('/v1/sup/send', { ...base, k: 'c'.repeat(64), text: 'x' })).code, 'kunci_salah');
  assert.equal((await x.call('/v1/sup/img', { id: ID, k: 'c'.repeat(64), mid: 1 })).code, 'kunci_salah');
});

test('banjir pesan dibatasi: 20 per jam, 5 foto per hari', async () => {
  const x = mk();
  for (let i = 0; i < 20; i++) assert.equal((await x.call('/v1/sup/send', { ...base, text: 'p' + i })).ok, true);
  assert.equal((await x.call('/v1/sup/send', { ...base, text: 'lagi' })).code, 'terlalu_sering');
  x.clock.t += 3601e3;
  for (let i = 0; i < 5; i++) assert.equal((await x.call('/v1/sup/send', { ...base, img: JPG })).ok, true);
  assert.equal((await x.call('/v1/sup/send', { ...base, img: JPG })).code, 'foto_penuh');
  assert.ok(x.sent.some(m => m.photo && m.chat_id === ADMIN));
});

test('banjir dari banyak HP palsu: batas global & batas pendaftaran', async () => {
  const x = mk();
  let gagal = '';
  for (let i = 0; i < 1100; i++) { const r = await x.call('/v1/sup/send', { ...base, id: i.toString(16).padStart(32, '0'), text: 'spam' }); if (!r.ok) { gagal = r.code; break } }
  assert.equal(gagal, 'sibuk');
});

test('foto palsu ditolak (bukan JPEG, terlalu besar, base64 rusak)', async () => {
  const x = mk();
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(500)]).toString('base64');
  for (const img of [png, 'bukan base64 !!', Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF]), Buffer.alloc(1100000), Buffer.from([0xFF, 0xD9])]).toString('base64'), Buffer.from('<script>alert(1)</script>').toString('base64')])
    assert.equal((await x.call('/v1/sup/send', { ...base, img })).code, 'foto_tidak_valid');
  assert.ok(fotoValid(JPG));
});

test('teks dibersihkan: karakter tersembunyi & pembalik arah dibuang, panjang dibatasi', () => {
  assert.equal(bersih('a‮b\u0000c​d'), 'abcd');
  assert.equal(bersih('x'.repeat(5000)).length, 1000);
  assert.equal(bersih('  <script>alert(1)</script> '), '<script>alert(1)</script>', 'teks tetap teks; aplikasi menampilkannya sebagai teks biasa');
});

test('/blokir & /buka oleh admin', async () => {
  const x = mk();
  await x.call('/v1/sup/send', { ...base, text: 'ganggu' });
  await x.hook({ chat: { id: +ADMIN, type: 'private' }, message_id: 600, text: '/blokir', reply_to_message: { message_id: 101 } });
  assert.equal((await x.call('/v1/sup/send', { ...base, text: 'lagi' })).code, 'diblokir');
  assert.equal((await x.call('/v1/sup/list', { id: ID, k: K })).blok, true);
  await x.hook({ chat: { id: +ADMIN, type: 'private' }, message_id: 601, text: '/buka', reply_to_message: { message_id: 101 } });
  assert.equal((await x.call('/v1/sup/send', { ...base, text: 'maaf' })).ok, true);
});

test('riwayat terhapus otomatis 7 hari setelah dikirim', async () => {
  const x = mk();
  await x.call('/v1/sup/send', { ...base, text: 'lama' });
  x.clock.t += 6 * 864e5;
  await x.call('/v1/sup/send', { ...base, text: 'baru' });
  x.clock.t += 1.5 * 864e5;
  await x.tg.cron();
  const l = await x.call('/v1/sup/list', { id: ID, k: K });
  assert.deepEqual(l.msgs.map(m => m.t), ['baru']);
  assert.equal(l.hari, 7);
});

test('/idsaya membalas ID Telegram; /start untuk laporan tetap jalan di chat admin', async () => {
  const x = mk();
  await x.hook({ chat: { id: 4242, type: 'private' }, text: '/idsaya' });
  assert.match(x.sent.at(-1).text, /ID Telegram kamu: 4242/);
  const l = await x.call('/v1/tg/link', { id: ID, k: K, name: 'Molen' });
  await x.hook({ chat: { id: +ADMIN, type: 'private' }, from: { first_name: 'Hanif' }, text: '/start ' + l.code });
  assert.match(x.sent.at(-1).text, /^Terhubung/);
});

test('support belum siap kalau admin belum diatur', async () => {
  const x = mk({ TELEGRAM_ADMIN_ID: '' });
  assert.equal((await x.call('/v1/sup/send', { ...base, text: 'x' })).code, 'support_belum_siap');
});

test('foto bisa diambil lagi oleh pengirimnya', async () => {
  const x = mk();
  const r = await x.call('/v1/sup/send', { ...base, img: JPG, text: 'lihat' });
  const g = await x.call('/v1/sup/img', { id: ID, k: K, mid: r.id });
  assert.equal(g.img, JPG);
});

test('admin menjawab tanpa reply -> ke pengguna terakhir; reply ke pesan bot juga jalan', async () => {
  const x = mk();
  await x.call('/v1/sup/send', { ...base, text: 'halo' });
  await x.hook({ chat: { id: +ADMIN, type: 'private' }, message_id: 700, text: 'Halo juga' });
  let l = await x.call('/v1/sup/list', { id: ID, k: K });
  assert.equal(l.msgs.at(-1).t, 'Halo juga');
  const konf = x.sent.at(-1); assert.match(konf.text, /Terkirim ke Molen Hanif/);
  const konfId = 100 + x.sent.length;
  await x.hook({ chat: { id: +ADMIN, type: 'private' }, message_id: 701, text: 'lanjut', reply_to_message: { message_id: konfId } });
  l = await x.call('/v1/sup/list', { id: ID, k: K });
  assert.equal(l.msgs.at(-1).t, 'lanjut');
  x.clock.t += 2 * 864e5;
  await x.hook({ chat: { id: +ADMIN, type: 'private' }, message_id: 702, text: 'telat' });
  assert.match(x.sent.at(-1).text, /Belum ada chat support/);
});
