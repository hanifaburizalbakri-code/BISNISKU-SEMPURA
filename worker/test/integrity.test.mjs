// Play Integrity (cadangan, mati bawaan). Google tiruan, tanpa internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { integritasOk, handle, _reset } from '../src/index.js';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const SA = { client_email: 'x@y.iam.gserviceaccount.com', private_key_id: 'k', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: 'https://oauth2.googleapis.com/token' };
const base = { PLAY_SA_JSON: JSON.stringify(SA), PACKAGE_NAME: 'com.bisnisku.sempura' };
let verdict;
function ff(url, opt) {
  if (url === SA.token_uri) { assert.match(decodeURIComponent(String(opt.body)), /assertion=/); return Promise.resolve(new Response(JSON.stringify({ access_token: 'ya29.itg', expires_in: 3600 }))); }
  assert.equal(url, 'https://playintegrity.googleapis.com/v1/com.bisnisku.sempura:decodeIntegrityToken');
  assert.equal(opt.headers.authorization, 'Bearer ya29.itg');
  return Promise.resolve(new Response(JSON.stringify({ tokenPayloadExternal: verdict })));
}
const req = (h = {}, p = '/v1/tg/link') => new Request('https://x.dev' + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: '{}' });
const ok = () => ({ requestDetails: { requestPackageName: 'com.bisnisku.sempura', timestampMillis: String(Date.now()) }, appIntegrity: { appRecognitionVerdict: 'PLAY_RECOGNIZED' }, deviceIntegrity: { deviceRecognitionVerdict: ['MEETS_DEVICE_INTEGRITY'] } });
const T = 'x'.repeat(40);

test('bawaan mati: tanpa token tetap lolos', async () => {
  assert.equal(await integritasOk(req(), base, () => { throw new Error('tidak boleh memanggil Google'); }), true);
  assert.equal(await integritasOk(req(), { ...base, INTEGRITY_CHECK: '0' }, ff), true);
});
test('nyala: tanpa token ditolak 403 di /v1/tg/link dan /v1/sup/send', async () => {
  _reset();
  const env = { ...base, INTEGRITY_CHECK: '1' };
  for (const p of ['/v1/tg/link', '/v1/sup/send']) {
    const r = await handle(req({}, p), env, ff);
    assert.equal(r.status, 403); assert.equal((await r.json()).code, 'integritas_gagal');
  }
});
test('nyala: putusan Google dicek ketat', async () => {
  _reset();
  const env = { ...base, INTEGRITY_CHECK: '1' };
  verdict = ok(); assert.equal(await integritasOk(req({ 'x-itg': T }), env, ff), true);
  verdict = ok(); verdict.appIntegrity.appRecognitionVerdict = 'UNRECOGNIZED_VERSION'; assert.equal(await integritasOk(req({ 'x-itg': T }), env, ff), false);
  verdict = ok(); verdict.deviceIntegrity.deviceRecognitionVerdict = []; assert.equal(await integritasOk(req({ 'x-itg': T }), env, ff), false);
  verdict = ok(); verdict.requestDetails.requestPackageName = 'com.palsu'; assert.equal(await integritasOk(req({ 'x-itg': T }), env, ff), false);
  verdict = ok(); verdict.requestDetails.timestampMillis = String(Date.now() - 3600e3); assert.equal(await integritasOk(req({ 'x-itg': T }), env, ff), false);
});
