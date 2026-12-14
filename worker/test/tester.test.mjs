// Tes endpoint tester gratis dengan Google tiruan (tanpa internet).
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, normEmail } from '../src/index.js';

const APP = '647227162060-ectviu389glb4r7jdc6qg6hkoretcc0o.apps.googleusercontent.com';
const ENV = { TESTER_EMAILS: 'Budi.Santoso@gmail.com, tester2@yahoo.co.id\nwargopos@gmail.com' };
const TOKEN = 'ya29.a0AfB_tes-token_123';
const SC = 'https://www.googleapis.com/auth/drive.appdata';
const ANDROID = '647227162060-androidclientabc123.apps.googleusercontent.com';
const UNTIL = '2027-12-14T23:59:59+07:00';

// Google tiruan: tokeninfo mengikuti opsi, Drive mengembalikan email cadangan.
function googleTiruan(opt = {}) {
  const calls = [];
  const fetchFn = async (url) => {
    calls.push(url);
    if (url.startsWith('https://www.googleapis.com/oauth2/v3/tokeninfo')) {
      if (opt.tokenInfoStatus && opt.tokenInfoStatus !== 200) return new Response('{}', { status: opt.tokenInfoStatus });
      if (opt.gagal) throw new Error('jaringan putus');
      const info = opt.info ?? { scope: SC, aud: APP, azp: APP, email: 'budisantoso@gmail.com', email_verified: 'true' };
      return new Response(JSON.stringify(info), { status: 200 });
    }
    if (url.startsWith('https://www.googleapis.com/drive/v3/about')) {
      return new Response(JSON.stringify({ user: { emailAddress: opt.driveEmail ?? 'wargopos@gmail.com' } }), { status: 200 });
    }
    throw new Error('url tak terduga ' + url);
  };
  return { fetchFn, calls };
}

function cek(token, g, env = ENV) {
  const req = new Request('https://w.test/v1/tester', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }),
  });
  return handle(req, env, g.fetchFn);
}

test('email di daftar tester dapat masa tester sampai 14 Des 2027', async () => {
  const g = googleTiruan();
  const res = await cek(TOKEN, g);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, tester: true, until: UNTIL });
});

test('pemilik dapat Max sampai 2099, walau tidak ada di daftar tester', async () => {
  const g = googleTiruan({ info: { scope: SC, aud: APP, azp: APP, email: 'Bisnisku.Support@gmail.com', email_verified: 'true' } });
  const body = await (await cek(TOKEN, g, {})).json();
  assert.deepEqual(body, { ok: true, tester: true, owner: true, until: '2099-12-31T23:59:59+07:00' });
});

test('email di luar daftar bukan tester dan tidak dapat tanggal', async () => {
  const g = googleTiruan({ info: { scope: SC, aud: APP, azp: APP, email: 'orang.asing@gmail.com', email_verified: 'true' } });
  const body = await (await cek(TOKEN, g)).json();
  assert.deepEqual(body, { ok: true, tester: false });
});

test('email dibandingkan tanpa peduli huruf besar dan titik Gmail', async () => {
  const g = googleTiruan({ info: { scope: SC, aud: APP, email: 'BudiSantoso@Googlemail.com', email_verified: 'true' } });
  const body = await (await cek(TOKEN, g)).json();
  assert.equal(body.tester, true);
});

test('token untuk aplikasi lain ditolak', async () => {
  const g = googleTiruan({ info: { aud: 'aplikasi-lain.apps.googleusercontent.com', azp: 'aplikasi-lain', email: 'budisantoso@gmail.com', email_verified: 'true' } });
  const res = await cek(TOKEN, g);
  assert.equal(res.status, 401);
  assert.equal((await res.json()).tester, undefined);
});

test('token Android (client ID Android satu proyek, tanpa email) diterima', async () => {
  const g = googleTiruan({ info: { scope: SC, aud: ANDROID, azp: ANDROID }, driveEmail: 'wargopos@gmail.com' });
  assert.equal((await (await cek(TOKEN, g)).json()).tester, true);
});

test('token tanpa izin Drive appdata ditolak', async () => {
  const g = googleTiruan({ info: { aud: ANDROID, azp: ANDROID, email: 'budisantoso@gmail.com', email_verified: 'true' } });
  assert.equal((await cek(TOKEN, g)).status, 401);
});

test('token kedaluwarsa atau tidak valid ditolak', async () => {
  const res = await cek(TOKEN, googleTiruan({ tokenInfoStatus: 400 }));
  assert.equal(res.status, 401);
});

test('tanpa email di tokeninfo, email diambil dari Drive', async () => {
  const g = googleTiruan({ info: { scope: SC, aud: APP, azp: APP }, driveEmail: 'tester2@yahoo.co.id' });
  const body = await (await cek(TOKEN, g)).json();
  assert.equal(body.tester, true);
  assert.ok(g.calls.some(u => u.includes('/drive/v3/about')));
});

test('email belum terverifikasi tidak dipakai langsung, pindah ke Drive', async () => {
  const g = googleTiruan({ info: { scope: SC, aud: APP, email: 'budisantoso@gmail.com', email_verified: 'false' }, driveEmail: 'orang.asing@gmail.com' });
  const body = await (await cek(TOKEN, g)).json();
  assert.deepEqual(body, { ok: true, tester: false });
});

test('daftar tester kosong berarti tidak ada yang dapat masa tester', async () => {
  const body = await (await cek(TOKEN, googleTiruan(), {})).json();
  assert.deepEqual(body, { ok: true, tester: false });
});

test('format token salah ditolak sebelum menghubungi Google', async () => {
  const g = googleTiruan();
  const res = await cek('pendek', g);
  assert.equal(res.status, 400);
  assert.equal(g.calls.length, 0);
  const res2 = await cek('ada spasi di token ini 12345', g);
  assert.equal(res2.status, 400);
});

test('gagal menghubungi Google menghasilkan 502, bukan tester', async () => {
  const res = await cek(TOKEN, googleTiruan({ gagal: true }));
  assert.equal(res.status, 502);
});

test('normEmail menyamakan Gmail dengan titik dan +tambahan', () => {
  assert.equal(normEmail('Budi.Santoso+tes@gmail.com'), 'budisantoso@gmail.com');
  assert.equal(normEmail('tester2@yahoo.co.id'), 'tester2@yahoo.co.id');
  assert.equal(normEmail('bukan-email'), '');
});
