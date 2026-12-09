// Tes server langganan dengan Google tiruan (tanpa internet).
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createHash } from 'node:crypto';
import { handle, _reset } from '../src/index.js';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const SA = { type: 'service_account', client_email: 'bisnisku-billing@bisnisku-516313.iam.gserviceaccount.com', private_key_id: 'k1', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: 'https://oauth2.googleapis.com/token' };
const env = { PLAY_SA_JSON: JSON.stringify(SA), PACKAGE_NAME: 'com.bisnisku.sempura' };
const ACCT = createHash('sha256').update('budi@gmail.com').digest('hex');
const LAIN = createHash('sha256').update('orang.lain@gmail.com').digest('hex');
const TOKEN = 'abcdefghijklmnop.AO-J1Oz_token-123';
const day = 864e5;

let google = {}, calls = [];
function fakeFetch(url, opt) {
  calls.push(url);
  if (url === SA.token_uri) {
    assert.match(String(opt.body), /assertion=[\w-]+\.[\w-]+\.[\w-]+/);
    return Promise.resolve(new Response(JSON.stringify({ access_token: 'ya29.tes', expires_in: 3600 })));
  }
  assert.ok(url.startsWith('https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.bisnisku.sempura/purchases/subscriptionsv2/tokens/'), url);
  assert.equal(opt.headers.authorization, 'Bearer ya29.tes');
  if (google.status) return Promise.resolve(new Response('{}', { status: google.status }));
  return Promise.resolve(new Response(JSON.stringify(google.body)));
}
function sub(state, expMs, extra = {}) {
  return { subscriptionState: 'SUBSCRIPTION_STATE_' + state, lineItems: [{ productId: extra.product || 'bisnisku_pro', expiryTime: new Date(Date.now() + expMs).toISOString(), offerDetails: { basePlanId: 'bulanan' } }], externalAccountIdentifiers: extra.noAcct ? undefined : { obfuscatedExternalAccountId: extra.acct || ACCT }, testPurchase: {} };
}
async function call(body, path = '/v1/verify') {
  const r = await handle(new Request('https://x.workers.dev' + path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }), env, fakeFetch);
  return { status: r.status, j: await r.json(), cors: r.headers.get('access-control-allow-origin') };
}
async function pubKey() {
  const r = await handle(new Request('https://x.workers.dev/v1/pubkey'), env, fakeFetch);
  return (await r.json()).pub;
}
// Verifikasi persis seperti di aplikasi (WebCrypto ECDSA P-256, tanda tangan r||s).
async function verifySig(pubHex, msg, sigHex) {
  const k = await crypto.subtle.importKey('raw', Buffer.from(pubHex, 'hex'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, Buffer.from(sigHex, 'hex'), new TextEncoder().encode(msg));
}
const ok = { token: TOKEN, product: 'bisnisku_pro', acct: ACCT };

test('langganan aktif: status bertanda tangan & bisa diverifikasi aplikasi', async () => {
  _reset(); google = { body: sub('ACTIVE', 20 * day) };
  const { status, j, cors } = await call(ok);
  assert.equal(status, 200); assert.equal(cors, '*'); assert.equal(j.ok, true);
  const e = JSON.parse(j.ent);
  assert.equal(e.p, 'pro'); assert.equal(e.a, ACCT); assert.equal(e.s, 'ACTIVE'); assert.equal(e.r, true); assert.equal(e.tp, true);
  assert.ok(e.e > Date.now() + 19 * day);
  assert.equal(await verifySig(await pubKey(), j.ent, j.sig), true);
  assert.equal(await verifySig(await pubKey(), j.ent.replace('"pro"', '"max"'), j.sig), false, 'isi diubah -> tanda tangan gagal');
});

test('kunci publik stabil (diturunkan dari kunci akun layanan)', async () => {
  _reset(); const a = await pubKey(); _reset(); const b = await pubKey();
  assert.equal(a, b); assert.match(a, /^04[0-9a-f]{128}$/);
});

test('masa tenggang & dibatalkan tapi belum habis: tetap aktif', async () => {
  _reset(); google = { body: sub('IN_GRACE_PERIOD', 3 * day) };
  assert.equal((await call(ok)).j.ok, true);
  google = { body: sub('CANCELED', 5 * day) };
  const { j } = await call(ok); assert.equal(j.ok, true); assert.equal(JSON.parse(j.ent).r, false, 'tidak diperpanjang otomatis');
});

test('dibatalkan & sudah habis, kedaluwarsa, ditangguhkan, refund: tidak aktif', async () => {
  for (const [st, exp] of [['CANCELED', -day], ['EXPIRED', -day], ['ON_HOLD', -day], ['PAUSED', 10 * day], ['EXPIRED', 10 * day]]) {
    _reset(); google = { body: sub(st, exp) };
    const { j } = await call(ok); assert.equal(j.ok, false, st); assert.equal(j.code, 'tidak_aktif'); assert.ok(!j.sig);
  }
});

test('pembayaran tertunda', async () => {
  _reset(); google = { body: sub('PENDING', 10 * day) };
  assert.equal((await call(ok)).j.code, 'pending');
});

test('token dari akun Bisnisku lain ditolak', async () => {
  _reset(); google = { body: sub('ACTIVE', 20 * day, { acct: LAIN }) };
  const { j } = await call(ok); assert.equal(j.ok, false); assert.equal(j.code, 'akun_beda');
});

test('pembelian tanpa penanda akun (mis. langganan lagi dari Play Store) tetap diterima', async () => {
  _reset(); google = { body: sub('ACTIVE', 20 * day, { noAcct: true }) };
  assert.equal((await call(ok)).j.ok, true);
});

test('produk tidak cocok (token Pro diklaim Max)', async () => {
  _reset(); google = { body: sub('ACTIVE', 20 * day) };
  assert.equal((await call({ ...ok, product: 'bisnisku_max' })).j.code, 'produk_beda');
});

test('token palsu / tidak dikenal Google', async () => {
  _reset(); google = { status: 404 };
  assert.equal((await call(ok)).j.code, 'token_tidak_dikenal');
  google = { status: 410 }; assert.equal((await call(ok)).j.code, 'token_tidak_dikenal');
});

test('Google error: aplikasi diberi tahu (pakai status tersimpan)', async () => {
  _reset(); google = { status: 503 };
  const r = await call(ok); assert.equal(r.status, 502); assert.equal(r.j.code, 'google_error');
  google = { status: 403 }; assert.equal((await call(ok)).j.code, 'akses_google_ditolak');
});

test('input aneh ditolak tanpa bertanya ke Google', async () => {
  _reset(); calls = [];
  assert.equal((await call({ ...ok, product: 'gratis' })).j.code, 'produk_tidak_dikenal');
  assert.equal((await call({ ...ok, token: '<script>' })).j.code, 'token_tidak_valid');
  assert.equal((await call({ ...ok, acct: 'budi@gmail.com' })).j.code, 'akun_tidak_valid');
  assert.equal(calls.length, 0);
});

test('token Google dipakai ulang (tidak minta tiap permintaan)', async () => {
  _reset(); calls = []; google = { body: sub('ACTIVE', 20 * day) };
  await call(ok); await call(ok); await call(ok);
  assert.equal(calls.filter(u => u === SA.token_uri).length, 1);
});

test('secret kosong: error rapi tanpa membocorkan apa pun', async () => {
  _reset();
  const r = await handle(new Request('https://x.workers.dev/v1/verify', { method: 'POST', body: JSON.stringify(ok) }), {}, fakeFetch);
  const j = await r.json(); assert.equal(r.status, 500); assert.deepEqual(j, { ok: false, code: 'server_error' });
});

test('banjir permintaan dari satu IP ditolak (429) sebelum menyentuh Google', async () => {
  _reset(); google = { body: sub('ACTIVE', 20 * day) }; calls = [];
  let n = 0; const env2 = { ...env, RL_VERIFY: { limit: async () => ({ success: ++n <= 2 }) } };
  const go = () => handle(new Request('https://x.workers.dev/v1/verify', { method: 'POST', body: JSON.stringify(ok), headers: { 'cf-connecting-ip': '1.2.3.4' } }), env2, fakeFetch);
  assert.equal((await go()).status, 200); assert.equal((await go()).status, 200);
  const r = await go(); assert.equal(r.status, 429); assert.equal((await r.json()).code, 'terlalu_sering');
  assert.equal(calls.filter(u => u.includes('androidpublisher')).length, 2);
});

test('kunci tanda tangan terpisah (ENT_SIGNING_KEY): dipakai menandatangani, kunci lama tetap diumumkan untuk transisi', async () => {
  _reset(); const lama = await pubKey();
  const hex = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex');
  const env2 = { ...env, ENT_SIGNING_KEY: hex };
  _reset(); google = { body: sub('ACTIVE', 20 * day) };
  const r = await handle(new Request('https://x.workers.dev/v1/verify', { method: 'POST', body: JSON.stringify(ok) }), env2, fakeFetch);
  const j = await r.json();
  const pk = await (await handle(new Request('https://x.workers.dev/v1/pubkey'), env2, fakeFetch)).json();
  assert.equal(pk.pubs.length, 2); assert.equal(pk.pubs[1], lama); assert.notEqual(pk.pub, lama);
  assert.equal(await verifySig(pk.pub, j.ent, j.sig), true, 'ditandatangani kunci baru');
  assert.equal(await verifySig(lama, j.ent, j.sig), false);
  // kunci rusak: error rapi, tidak membocorkan isi
  const bad = await handle(new Request('https://x.workers.dev/v1/pubkey'), { ...env, ENT_SIGNING_KEY: 'zz' }, fakeFetch);
  assert.ok(!JSON.stringify(await bad.json()).includes('zz'));
  _reset();
});
