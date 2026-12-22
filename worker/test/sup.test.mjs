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
  const sent = [], calls = []; let mid = 100;
  const fetchFn = async (url, o) => {
    const m = url.split('/').pop();
    if (m === 'sendPhoto') { const f = o.body; sent.push({ photo: true, chat_id: f.get('chat_id'), caption: f.get('caption'), message_thread_id: f.get('message_thread_id') }); return new Response(JSON.stringify({ ok: true, result: { message_id: ++mid } })) }
    const body = JSON.parse(o.body); calls.push({ m, body });
    if (m === 'createForumTopic') return new Response(JSON.stringify({ ok: true, result: { message_thread_id: 55, name: body.name } }));
    if (m === 'sendMessage') { sent.push(body); return new Response(JSON.stringify({ ok: true, result: { message_id: ++mid } })) }
    return new Response(JSON.stringify({ ok: true }));
  };
  const clock = { t: Date.parse('2026-12-05T01:00:00Z') };
  const env = { TELEGRAM_BOT_TOKEN: TOK, TELEGRAM_ADMIN_ID: ADMIN, TG_OPEN: '1', TG_BOT: 'BisniskuLaporan_bot', ...envx };
  const tg = new Tg((q, ...b) => db.prepare(q).all(...b), env, fetchFn, () => clock.t);
  const call = async (path, b, hdr = {}) => (await tgHandle(tg, new Request('https://x' + path, { method: 'POST', body: JSON.stringify(b), headers: hdr }), env)).json();
  const hook = msg => call('/v1/tg/hook', { message: msg }, { 'x-telegram-bot-api-secret-token': hookSecret(TOK) });
  return { tg, sent, calls, clock, call, hook };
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
});

test('banjir pesan dibatasi per paket: Free 5 per jam & 2 foto per hari', async () => {
  const x = mk();
  for (let i = 0; i < 5; i++) { const r = await x.call('/v1/sup/send', { ...base, text: 'p' + i }); assert.equal(r.ok, true); assert.equal(r.paket, 'free'); assert.equal(r.sisa, 4 - i); }
  const g = await x.call('/v1/sup/send', { ...base, text: 'lagi' });
  assert.equal(g.code, 'terlalu_sering'); assert.equal(g.lim, 5); assert.equal(g.tunggu, 60);
  x.clock.t += 30 * 60e3;
  assert.equal((await x.call('/v1/sup/send', { ...base, text: 'lagi' })).tunggu, 30);
  x.clock.t += 31 * 60e3;
  for (let i = 0; i < 2; i++) assert.equal((await x.call('/v1/sup/send', { ...base, img: JPG })).ok, true);
  const f = await x.call('/v1/sup/send', { ...base, img: JPG });
  assert.equal(f.code, 'foto_penuh'); assert.equal(f.lim, 2); assert.ok(f.tunggu > 0);
  assert.ok(x.sent.some(m => m.photo && m.chat_id === ADMIN));
});

test('batas Pro 20 dan Max 40 per jam hanya dengan status langganan bertanda tangan valid', async () => {
  const KEY = '11'.repeat(32);
  const { signEnt, keyFromHex } = await import('../src/key.js');
  const priv = keyFromHex(KEY).priv;
  const mkEnt = (p, e) => { const ent = JSON.stringify({ v: 1, a: 'x'.repeat(64), p, e }); return { ent, sig: signEnt(priv, ent) }; };
  const x = mk({ ENT_SIGNING_KEY: KEY });
  const exp = x.clock.t + 864e5 * 5;
  const kirim = async (u, n, extra) => { let last; for (let i = 0; i < n; i++) last = await x.call('/v1/sup/send', { ...base, id: u, text: 't' + i, ...extra }); return last };
  const pro = mkEnt('pro', exp), max = mkEnt('max', exp);
  let r = await kirim('1'.repeat(32), 20, pro); assert.equal(r.ok, true); assert.equal(r.paket, 'pro'); assert.equal(r.sisa, 0);
  assert.equal((await x.call('/v1/sup/send', { ...base, id: '1'.repeat(32), text: 'z', ...pro })).code, 'terlalu_sering');
  r = await kirim('2'.repeat(32), 40, max); assert.equal(r.ok, true); assert.equal(r.paket, 'max');
  const t = await x.call('/v1/sup/send', { ...base, id: '2'.repeat(32), text: 'z', ...max }); assert.equal(t.code, 'terlalu_sering'); assert.equal(t.lim, 40);
  // palsu / kedaluwarsa / tanda tangan salah -> Free
  const palsu = { ent: JSON.stringify({ v: 1, p: 'max', e: exp }), sig: 'a'.repeat(128) };
  const lama = mkEnt('max', x.clock.t - 1000);
  for (const [i, ex] of [palsu, lama, { ent: max.ent }].entries()) { const u = String(i + 3).repeat(32); r = await kirim(u, 5, ex); assert.equal(r.paket, 'free'); assert.equal((await x.call('/v1/sup/send', { ...base, id: u, text: 'z', ...ex })).code, 'terlalu_sering'); }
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

test('chat terhapus otomatis 1 jam setelah pesan terakhir (pengguna atau admin)', async () => {
  const x = mk();
  await x.call('/v1/sup/send', { ...base, text: 'halo' });
  x.clock.t += 50 * 60000;
  await x.hook({ chat: { id: +ADMIN, type: 'private' }, message_id: 800, text: 'iya?', reply_to_message: { message_id: 101 } });
  x.clock.t += 50 * 60000; // 100 menit sejak pesan pengguna, 50 menit sejak balasan admin: masih jalan
  await x.tg.sup.cron();
  let l = await x.call('/v1/sup/list', { id: ID, k: K });
  assert.deepEqual(l.msgs.map(m => m.t), ['halo', 'iya?']); assert.equal(l.jam, 1);
  x.clock.t += 11 * 60000; // 61 menit tanpa pesan
  assert.equal((await x.call('/v1/sup/list', { id: ID, k: K })).reset, true, 'aplikasi diberi tahu sesi sudah berakhir');
  await x.tg.sup.cron();
  l = await x.call('/v1/sup/list', { id: ID, k: K });
  assert.deepEqual(l.msgs, []);
  assert.equal(x.tg.q('SELECT COUNT(*) AS n FROM sup_msg')[0].n, 0, 'pesan terhapus dari server');
  assert.equal(x.tg.q('SELECT COUNT(*) AS n FROM sup_user')[0].n, 0);
});

test('foto tidak disimpan di server setelah diteruskan ke admin', async () => {
  const x = mk();
  const r = await x.call('/v1/sup/send', { ...base, img: JPG, text: 'lihat' });
  assert.equal(r.ok, true); assert.ok(x.sent.some(m => m.photo));
  assert.equal(x.tg.q('SELECT COUNT(*) AS n FROM sup_msg WHERE img IS NOT NULL')[0].n, 0);
  assert.equal((await x.call('/v1/sup/img', { id: ID, k: K, mid: r.id })).ok, false);
});

test('grup forum: tiap pengguna jadi topik sendiri, admin cukup membalas di topik', async () => {
  const G = '-1001234567890';
  const x = mk({ TELEGRAM_ADMIN_ID: G });
  await x.call('/v1/sup/send', { ...base, text: 'tolong' });
  const ct = x.calls.find(c => c.m === 'createForumTopic');
  assert.ok(ct && ct.body.chat_id === G && /Molen Hanif · aaaaaaaa/.test(ct.body.name));
  const msg = x.sent.at(-1); assert.equal(msg.chat_id, G); assert.equal(msg.message_thread_id, 55);
  await x.call('/v1/sup/send', { ...base, text: 'lagi' });
  assert.equal(x.calls.filter(c => c.m === 'createForumTopic').length, 1, 'topik dipakai ulang');
  // admin membalas di topik tanpa reply
  await x.hook({ chat: { id: +G, type: 'supergroup', is_forum: true }, from: { id: 1, first_name: 'Hanif' }, message_id: 900, message_thread_id: 55, text: 'Siap dibantu' });
  const l = await x.call('/v1/sup/list', { id: ID, k: K });
  assert.equal(l.msgs.at(-1).t, 'Siap dibantu'); assert.equal(l.msgs.at(-1).d, 'a');
  // pesan layanan / dari bot / di topik umum diabaikan tanpa membalas
  const n0 = x.sent.length;
  await x.hook({ chat: { id: +G, type: 'supergroup' }, message_id: 901, message_thread_id: 55, forum_topic_created: { name: 'x' } });
  await x.hook({ chat: { id: +G, type: 'supergroup' }, message_id: 902, from: { is_bot: true }, message_thread_id: 55, text: 'bot' });
  assert.equal(x.sent.length, n0);
  assert.equal((await x.call('/v1/sup/list', { id: ID, k: K })).msgs.length, 3);
  // /blokir di topik
  await x.hook({ chat: { id: +G, type: 'supergroup' }, from: { id: 1 }, message_id: 903, message_thread_id: 55, text: '/blokir' });
  assert.equal((await x.call('/v1/sup/send', { ...base, text: 'x' })).code, 'diblokir');
  await x.hook({ chat: { id: +G, type: 'supergroup' }, from: { id: 1 }, message_id: 904, message_thread_id: 55, text: '/buka' });
  // 1 jam tanpa pesan: topik dihapus
  x.clock.t += 61 * 60000; await x.tg.sup.cron();
  assert.ok(x.calls.some(c => c.m === 'deleteForumTopic' && c.body.message_thread_id === 55));
  // grup lain tidak bisa membalas
  await x.call('/v1/sup/send', { ...base, text: 'baru' });
  await x.hook({ chat: { id: -100999, type: 'supergroup' }, from: { id: 2 }, message_id: 905, message_thread_id: 55, text: 'palsu' });
  assert.equal((await x.call('/v1/sup/list', { id: ID, k: K })).msgs.filter(m => m.d === 'a').length, 0);
});

test('/idsaya di grup membalas ID grup', async () => {
  const x = mk();
  await x.hook({ chat: { id: -1005550001, type: 'supergroup' }, text: '/idsaya' });
  assert.match(x.sent.at(-1).text, /ID grup ini: -1005550001/);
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
  x.clock.t += 2 * 3600e3;
  await x.hook({ chat: { id: +ADMIN, type: 'private' }, message_id: 702, text: 'telat' });
  assert.match(x.sent.at(-1).text, /Belum ada chat support/);
});
