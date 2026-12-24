// Tes robot AI di server: hak akses, jatah harian, saringan jawaban. AI, Google, dan SQLite tiruan, tanpa internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync } from 'node:crypto';
import { handle, TrialHub, _reset } from '../src/index.js';
import { AiHub, rapikan, perintah, kolomRapi, pahami, BATAS_AKUN, BATAS_UNIT, MODEL } from '../src/ai.js';
import { keyFromHex, signEnt, hashHex } from '../src/key.js';

const APP = '647227162060-ectviu389glb4r7jdc6qg6hkoretcc0o.apps.googleusercontent.com', SC = 'https://www.googleapis.com/auth/drive.appdata', HARI = 864e5;
const KEY = '1'.repeat(64), ACC = 'a'.repeat(64), DEV = 'd'.repeat(64);
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const google = (email, itg = true) => async url => {
  if (url.includes('/tokeninfo')) return email ? new Response(JSON.stringify({ scope: SC, aud: APP, azp: APP, email, email_verified: 'true' })) : new Response('{}', { status: 400 });
  if (url.includes('oauth2.googleapis.com/token')) return new Response(JSON.stringify({ access_token: 'x', expires_in: 3600 }));
  if (url.includes('playintegrity')) return new Response(JSON.stringify({ tokenPayloadExternal: { requestDetails: { requestPackageName: 'com.bisnisku.sempura', timestampMillis: Date.now() }, appIntegrity: { appRecognitionVerdict: itg ? 'PLAY_RECOGNIZED' : 'UNRECOGNIZED_VERSION' }, deviceIntegrity: { deviceRecognitionVerdict: ['MEETS_DEVICE_INTEGRITY'] } } }));
  throw new Error('url tak terduga ' + url);
};
const ns = Kelas => { const H = new Map(); return { H, idFromName: n => n, get: n => { if (!H.has(n)) { const db = new DatabaseSync(':memory:'), o = new Kelas({ storage: { sql: { exec: (q, ...b) => ({ toArray: () => { const st = db.prepare(q); return /^\s*select/i.test(q) ? st.all(...b) : (st.run(...b), []); } }) } } }); o.db = db; H.set(n, o); } return { fetch: (u, x) => H.get(n).fetch(new Request(u, x)) }; } }; };
function env(ai) { _reset(); const seen = []; return { seen, ENT_SIGNING_KEY: KEY, PLAY_SA_JSON: JSON.stringify({ client_email: 'a@b', private_key: privateKey, private_key_id: 'k' }), INTEGRITY_CHECK: '1', TESTER_EMAILS: 'budi@gmail.com', TRIAL: ns(TrialHub), AIHUB: ns(AiHub), AI: { run: async (m, o) => { seen.push([m, o]); return ai ? ai(m, o) : { choices: [{ message: { content: '{"aksi":"tanya","apa":"omset","kapan":"kemarin"}' } }], usage: { neurons: 20 } }; } } }; }
const maks = (o = {}) => { const ent = JSON.stringify({ v: 1, a: ACC, p: 'max', e: Date.now() + HARI, ...o }); return { ent, sig: signEnt(keyFromHex(KEY).priv, ent), acct: ACC }; };
const call = async (e, body, g = google(''), hd = {}) => { const r = await handle(new Request('https://w.test/v1/ai/paham', { method: 'POST', headers: { 'content-type': 'application/json', ...hd }, body: JSON.stringify(body) }), e, g); return { s: r.status, ...(await r.json()) }; };
const Q = { t: 'omset wingi piro', k: ['Modal belanja', 'Gaji pegawai'] }, ITG = { 'x-itg': 'z'.repeat(40) };

test('Max: kalimat dipahami, sisa jatah berkurang', async () => {
  const e = env(), r = await call(e, { ...Q, ...maks() });
  assert.equal(r.s, 200); assert.deepEqual(r.cmd, { aksi: 'tanya', apa: 'omset', kapan: 'kemarin' }); assert.equal(r.sisa, BATAS_AKUN - 1); assert.equal(r.batas, 30);
});
test('bukan Max ditolak dan AI tidak dipanggil: gratis, Pro, habis masa, tanda tangan palsu, akun lain', async () => {
  const e = env(), m = maks();
  for (const b of [{}, maks({ p: 'pro' }), maks({ e: Date.now() - 1 }), { ...m, sig: '0'.repeat(128) }, { ...m, acct: 'b'.repeat(64) }, { ...m, ent: m.ent.replace('"max"', '"max" ') }]) { const r = await call(e, { ...Q, ...b }); assert.equal(r.s, 403); assert.equal(r.code, 'khusus_max'); }
  assert.equal(e.seen.length, 0);
});
test('tester dan pemilik lewat token Google; akun lain ditolak', async () => {
  const e = env(), T = { ...Q, tok: 'ya29.a0AfB_tes-token_123' };
  assert.equal((await call(e, T, google('Bu.di@gmail.com'))).s, 200); assert.equal((await call(e, T, google('bisnisku.support@gmail.com'))).s, 200);
  assert.equal((await call(e, T, google('orang@gmail.com'))).s, 403); assert.equal((await call(e, T, google(''))).s, 403);
});
test('masa coba: 7 hari sejak tanggal di server, wajib aplikasi asli, dan tidak membuat masa coba baru', async () => {
  const e = env(), h = hashHex('bisnisku-trial-dev:' + DEV), T = { ...Q, d: DEV };
  assert.equal((await call(e, T, google(''), ITG)).s, 403, 'perangkat yang belum pernah tercatat');
  const hub = e.TRIAL.get('t-' + h[0]), catat = l => hub.fetch('https://do/trial', { method: 'POST', body: JSON.stringify({ a: h, l }) });
  assert.equal(e.TRIAL.H.get('t-' + h[0]).db.prepare('SELECT COUNT(*) n FROM trial').get().n, 0);
  await catat(Date.now() - 6 * HARI); assert.equal((await call(e, T, google(''), ITG)).s, 200);
  assert.equal((await call(e, T, google(''))).s, 403, 'tanpa bukti aplikasi asli'); assert.equal((await call(e, T, google('', false), ITG)).s, 403, 'aplikasi palsu');
  await catat(Date.now() - 8 * HARI); assert.equal((await call(e, T, google(''), ITG)).s, 403, 'lewat 7 hari');
});
test('batas 30 per akun per hari, akun lain tidak terganggu, besoknya kembali', async () => {
  const e = env(), m = maks(); for (let i = 0; i < 30; i++) assert.equal((await call(e, { ...Q, ...m })).ok, true);
  const r = await call(e, { ...Q, ...m }); assert.equal(r.s, 429); assert.equal(r.code, 'jatah_habis'); assert.equal(r.sisa, 0); assert.equal(e.seen.length, 30);
  assert.equal((await call(e, { ...Q, tok: 'ya29.a0AfB_tes-token_123' }, google('budi@gmail.com'))).ok, true);
  const hub = e.AIHUB.H.get('ai'); hub.now = () => Date.now() + HARI; const b = await call(e, { ...Q, ...m }); assert.equal(b.ok, true); assert.equal(b.sisa, 29);
  assert.equal(hub.db.prepare('SELECT COUNT(*) n FROM pakai').get().n, 1, 'catatan hari sebelumnya dihapus');
});
test('jatah bersama dijaga di bawah batas gratis', async () => {
  const e = env(); await call(e, { ...Q, ...maks() }); const hub = e.AIHUB.H.get('ai');
  assert.equal(hub.db.prepare('SELECT u FROM total').get().u, 20, 'unit asli, bukan taksiran');
  hub.db.prepare('UPDATE total SET u = ?').run(BATAS_UNIT - 10); const r = await call(e, { ...Q, ...maks() }); assert.equal(r.code, 'jatah_umum_habis'); assert.equal(e.seen.length, 1);
});
test('AI gagal: coba model kedua; dua-duanya gagal: jatah dikembalikan', async () => {
  let e = env(m => { if (m === MODEL[0]) throw new Error('penuh'); return { response: '{"aksi":"ramai"}' }; }); let r = await call(e, { ...Q, ...maks() }); assert.deepEqual(r.cmd, { aksi: 'ramai' });
  e = env(() => { throw new Error('mati'); }); r = await call(e, { ...Q, ...maks() }); assert.equal(r.s, 503); assert.equal(r.code, 'ai_sibuk'); assert.equal(r.sisa, 30);
  assert.equal(await pahami({ run: () => new Promise(() => { }) }, 'x y', [], 900), null, 'AI menggantung tidak ikut menggantung');
});
test('melihat sisa tidak memakai jatah', async () => { const e = env(); const r = await call(e, { lihat: 1, ...maks() }); assert.equal(r.sisa, 30); assert.equal(e.seen.length, 0); assert.equal((await call(e, { lihat: 1 })).s, 403) });
test('kalimat kosong, terlalu panjang, atau bentuk salah ditolak', async () => { const e = env(); for (const t of ['', 'a', 'x'.repeat(201)]) assert.equal((await call(e, { ...maks(), t })).s, 400); assert.equal((await call(e, { ...Q, ...maks(), z: 'x'.repeat(13000) }, google(''), { 'content-length': '13100' })).s, 413); assert.equal(e.seen.length, 0) });
test('yang dikirim ke AI hanya kalimat dan nama kolom; tidak ada kode akun, dan kalimat tidak tersimpan', async () => {
  const e = env(), log = [], L = console.log; console.log = (...a) => log.push(a.join(' ')); await call(e, { ...Q, ...maks(), laba: 999 }); console.log = L;
  const s = JSON.stringify(e.seen); assert.ok(s.includes('omset wingi piro') && s.includes('Modal belanja')); assert.ok(!s.includes(ACC) && !s.includes('999')); assert.equal(log.length, 0);
  assert.ok(!JSON.stringify(e.AIHUB.H.get('ai').db.prepare('SELECT * FROM pakai').all()).includes('wingi'));
});
test('server belum siap: jawaban jelas, tidak error', async () => { const e = env(); delete e.AI; assert.equal((await call(e, { ...Q, ...maks() })).code, 'belum_siap') });
test('saringan: hanya perintah dari daftar yang lolos', () => {
  const K = ['Modal belanja', 'Pengeluaran pribadi'], R = o => rapikan(typeof o === 'string' ? o : JSON.stringify(o), K), LAIN = { aksi: 'lain' };
  for (const x of ['', 'halo', '{', '[]', '{"aksi":"hapus_semua"}', '{"aksi":"tanya","apa":"<img onerror=x>","kapan":"kemarin"}', '{"aksi":"tanya","apa":"omset","kapan":"lusa"}', '{"aksi":"cara","topik":"javascript:1"}', '[{"aksi":"ramai"},{"aksi":"stok"}]']) assert.deepEqual(R(x), LAIN, x);
  assert.deepEqual(R('```json\n{"aksi":"isi","apa":"pengeluaran_pribadi","kapan":"hari_ini","jumlah":100000,"mode":"tambah","html":"<b>"}\n```'), { aksi: 'isi', apa: 'Pengeluaran pribadi', kapan: 'hari_ini', jumlah: 100000, mode: 'tambah' });
  assert.deepEqual(R({ aksi: 'isi', apa: 'laba', jumlah: 5e4 }), { aksi: 'isi', apa: 'omset', kapan: 'hari_ini', jumlah: 50000, mode: 'tambah' });
  assert.equal(R({ aksi: 'isi', apa: 'omset', jumlah: -5 }).jumlah, null); assert.equal(R({ aksi: 'isi', apa: 'omset', jumlah: 1e15 }).jumlah, null);
  assert.deepEqual(R({ aksi: 'banding', kapan: 'kemarin,hari_ini' }), { aksi: 'banding', kapan: 'kemarin', banding: 'hari_ini' }); assert.deepEqual(R({ aksi: 'banding', kapan: 'kemarin', banding: 'kemarin' }), LAIN);
  assert.deepEqual(R({ aksi: 'tanya', apa: 'omset', kapan: 'tgl_31' }).kapan, 'tgl_31'); assert.deepEqual(R({ aksi: 'tanya', apa: 'omset', kapan: 'tgl_32' }), LAIN);
  assert.deepEqual(R({ aksi: 'arti', topik: 'omset,laba_kotor,laba_bersih' }).topik, ['omset', 'laba_kotor']); assert.deepEqual(R({ aksi: 'cara', isian: { topik: 'tema' } }), { aksi: 'cara', topik: ['tema'] });
  assert.deepEqual(kolomRapi(['a"\nb', 'Omset', ...Array(20).fill(0).map((_, i) => 'k' + i)]).length, 12); assert.ok(!perintah(kolomRapi(['x"\n{y}'])).includes('{y}'));
});
