// Tes masa coba 7 hari per akun Google (server mengingat tanggal mulai). Google tiruan dan SQLite tiruan, tanpa internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { handle, TrialHub } from '../src/index.js';

const APP = '647227162060-ectviu389glb4r7jdc6qg6hkoretcc0o.apps.googleusercontent.com';
const SC = 'https://www.googleapis.com/auth/drive.appdata';
const DAY = 864e5;

function google(email = 'budisantoso@gmail.com', ok = true) {
  return async (url) => {
    if (url.startsWith('https://www.googleapis.com/oauth2/v3/tokeninfo')) {
      if (!ok) return new Response('{}', { status: 400 });
      return new Response(JSON.stringify({ scope: SC, aud: APP, azp: APP, email, email_verified: 'true' }), { status: 200 });
    }
    throw new Error('url tak terduga ' + url);
  };
}
// Durable Object tiruan: satu SQLite di memori per nama, kelas asli TrialHub.
function env() {
  const hubs = new Map(), dbs = [];
  return {
    dbs,
    TRIAL: {
      idFromName: n => n,
      get: n => {
        if (!hubs.has(n)) {
          const db = new DatabaseSync(':memory:'); dbs.push(db);
          hubs.set(n, new TrialHub({ storage: { sql: { exec: (q, ...b) => ({ toArray: () => { const st = db.prepare(q); return /^\s*select/i.test(q) ? st.all(...b) : (st.run(...b), []); } }) } } }));
        }
        return { fetch: (u, o) => hubs.get(n).fetch(new Request(u, o)) };
      },
    },
  };
}
const TOKEN = 'ya29.a0AfB_tes-token_123';
const call = (e, body, g = google()) => handle(new Request('https://w.test/v1/trial', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), e, g);

test('akun baru: tanggal mulai dari HP dicatat apa adanya', async () => {
  const e = env(), l = Date.now() - 3 * DAY, r = await (await call(e, { token: TOKEN, l })).json();
  assert.equal(r.ok, true); assert.equal(r.t, l);
});
test('pasang ulang di akun yang sama: server mengembalikan tanggal mulai yang lama', async () => {
  const e = env(), l = Date.now() - 6 * DAY;
  await call(e, { token: TOKEN, l });
  const r = await (await call(e, { token: TOKEN, l: Date.now() })).json();
  assert.equal(r.t, l);
});
test('tanggal lebih awal dari HP lain menggeser ke awal, tidak pernah mundur', async () => {
  const e = env(), a = Date.now() - 2 * DAY, b = Date.now() - 5 * DAY;
  await call(e, { token: TOKEN, l: a });
  assert.equal((await (await call(e, { token: TOKEN, l: b })).json()).t, b);
  assert.equal((await (await call(e, { token: TOKEN, l: a })).json()).t, b);
});
test('tanggal di masa depan atau kosong dipotong ke sekarang', async () => {
  const e = env(), t0 = Date.now(), r = await (await call(e, { token: TOKEN, l: t0 + 30 * DAY })).json();
  assert.ok(r.t >= t0 && r.t <= Date.now());
  const e2 = env(), r2 = await (await call(e2, { token: TOKEN })).json();
  assert.ok(r2.t >= t0 && r2.t <= Date.now());
});
test('email huruf besar atau kecil dianggap akun yang sama; akun lain terpisah', async () => {
  const e = env(), l = Date.now() - 4 * DAY;
  await call(e, { token: TOKEN, l }, google('Budi.Santoso@Gmail.com'));
  assert.equal((await (await call(e, { token: TOKEN, l: Date.now() }, google('budi.santoso@gmail.com'))).json()).t, l);
  const lain = await (await call(e, { token: TOKEN, l: Date.now() }, google('orang.lain@gmail.com'))).json();
  assert.ok(lain.t > l + 3 * DAY);
});
test('token ditolak Google: tidak ada yang tersimpan', async () => {
  const e = env(), res = await call(e, { token: TOKEN, l: Date.now() }, google('x@gmail.com', false));
  assert.equal(res.status, 401);
  assert.equal(e.dbs.length, 0);
});
test('tanpa token: ditolak 400', async () => {
  const res = await call(env(), { l: Date.now() });
  assert.equal(res.status, 400);
});
test('yang tersimpan hanya sidik jari 64 huruf heks + waktu, tanpa email', async () => {
  const e = env(); await call(e, { token: TOKEN, l: Date.now() }, google('budisantoso@gmail.com'));
  const rows = e.dbs.flatMap(d => d.prepare('SELECT a, t FROM trial').all());
  assert.equal(rows.length, 1);
  assert.match(rows[0].a, /^[0-9a-f]{64}$/);
  assert.ok(!JSON.stringify(rows).includes('budisantoso'));
});
test('server belum disiapkan (tanpa penyimpanan): 503, aplikasi mengabaikan', async () => {
  const res = await call({}, { token: TOKEN, l: Date.now() });
  assert.equal(res.status, 503);
});

// ---- mode tamu: kode perangkat ----
const DEV = 'ab'.repeat(32), DEV2 = 'cd'.repeat(32);
test('tamu (tanpa akun): perangkat yang sama pasang ulang tetap memakai tanggal mulai lama', async () => {
  const e = env(), l = Date.now() - 6 * DAY;
  assert.equal((await (await call(e, { d: DEV, l })).json()).t, l);
  const r = await (await call(e, { d: DEV, l: Date.now() })).json();
  assert.equal(r.t, l);
});
test('perangkat lain terpisah', async () => {
  const e = env(), l = Date.now() - 6 * DAY;
  await call(e, { d: DEV, l });
  const r = await (await call(e, { d: DEV2, l: Date.now() })).json();
  assert.ok(r.t > l + 5 * DAY);
});
test('login di perangkat yang sudah memakai masa coba: akun ikut tanggal perangkat, lalu terbawa ke HP lain', async () => {
  const e = env(), l = Date.now() - 5 * DAY;
  await call(e, { d: DEV, l });
  const r = await (await call(e, { token: TOKEN, d: DEV, l: Date.now() })).json();
  assert.equal(r.t, l);
  const lain = await (await call(e, { token: TOKEN, d: DEV2, l: Date.now() })).json();
  assert.equal(lain.t, l);
});
test('token Google gagal tapi kode perangkat ada: tetap dicatat per perangkat', async () => {
  const e = env(), l = Date.now() - 2 * DAY;
  const res = await call(e, { token: TOKEN, d: DEV, l }, google('x@gmail.com', false));
  assert.equal(res.status, 200); assert.equal((await res.json()).t, l);
});
test('kode perangkat salah format ditolak; tanpa token dan tanpa kode ditolak', async () => {
  assert.equal((await call(env(), { d: 'abc', l: Date.now() })).status, 400);
  assert.equal((await call(env(), { d: DEV.toUpperCase().slice(0, 63), l: Date.now() })).status, 400);
  assert.equal((await call(env(), { l: Date.now() })).status, 400);
});
test('yang tersimpan hanya sidik jari: kode perangkat dari HP tidak muncul apa adanya', async () => {
  const e = env(); await call(e, { d: DEV, l: Date.now() });
  const rows = e.dbs.flatMap(d => d.prepare('SELECT a, t FROM trial').all());
  assert.equal(rows.length, 1);
  assert.match(rows[0].a, /^[0-9a-f]{64}$/);
  assert.notEqual(rows[0].a, DEV);
});
