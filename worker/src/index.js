// Bisnisku — server pemeriksa langganan Google Play.
// POST /v1/verify {token, product, acct} -> status langganan bertanda tangan.
// Tidak menyimpan data apa pun: setiap permintaan langsung ditanyakan ke Google lalu dilupakan.
import { deriveKey, keyFromHex, signEnt, hashHex } from './key.js';
import { Tg, hookSecret } from './tg.js';
import { AiHub, pahami, kolomRapi, BATAS_AKUN } from './ai.js';
import { p256 } from '@noble/curves/p256';
import { sha256 } from '@noble/hashes/sha256';
export { AiHub };

const PRODUCTS = { bisnisku_pro: 'pro', bisnisku_max: 'max' };
const AKTIF = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD'];
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, x-itg',
  'access-control-max-age': '86400',
};

let tokCache = null;
let keyCache = null;

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS } });
}

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToDer(pem) {
  const b = atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u;
}

function readSa(env) {
  let sa;
  try { sa = JSON.parse(env.PLAY_SA_JSON || ''); } catch (e) { throw new Error('PLAY_SA_JSON tidak valid'); }
  if (!sa.client_email || !sa.private_key) throw new Error('PLAY_SA_JSON tidak lengkap');
  return sa;
}

// kunci penanda tangan: ENT_SIGNING_KEY (terpisah) kalau ada; kalau belum, turunan dari akun layanan (cara lama)
function signingKey(env) {
  const src = env.ENT_SIGNING_KEY ? 'k:' + String(env.ENT_SIGNING_KEY).slice(0, 6) : null;
  if (src) { if (!keyCache || keyCache.src !== src) keyCache = { src, ...keyFromHex(env.ENT_SIGNING_KEY) }; return keyCache; }
  const sa = readSa(env);
  if (!keyCache || keyCache.src !== sa.private_key_id) keyCache = { src: sa.private_key_id, ...deriveKey(sa.private_key) };
  return keyCache;
}
// semua kunci publik yang masih diterima (baru + lama), untuk memeriksa status Max yang dikirim aplikasi
function pubList(env) {
  const L = [];
  try { L.push(signingKey(env).pub); } catch (e) { }
  try { if (env.ENT_SIGNING_KEY && env.PLAY_SA_JSON) L.push(deriveKey(readSa(env).private_key).pub); } catch (e) { }
  return L;
}

async function googleToken(sa, fetchFn, scope = 'https://www.googleapis.com/auth/androidpublisher') {
  const now = Math.floor(Date.now() / 1000);
  const c = tokCache && tokCache[scope];
  if (c && c.email === sa.client_email && c.exp > now + 120) return c.tok;
  const aud = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const te = new TextEncoder();
  const head = b64url(te.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: sa.private_key_id })));
  const claim = b64url(te.encode(JSON.stringify({ iss: sa.client_email, scope, aud, iat: now, exp: now + 3600 })));
  const key = await crypto.subtle.importKey('pkcs8', pemToDer(sa.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, te.encode(head + '.' + claim)));
  const r = await fetchFn(aud, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + head + '.' + claim + '.' + b64url(sig),
  });
  if (!r.ok) throw new Error('token Google gagal (' + r.status + ')');
  const j = await r.json();
  tokCache = { ...(tokCache || {}), [scope]: { email: sa.client_email, tok: j.access_token, exp: now + (j.expires_in || 3600) } };
  return j.access_token;
}

// Play Integrity (cadangan, mati secara bawaan: INTEGRITY_CHECK="0").
// Kalau dinyalakan ("1"), /v1/sup/send dan /v1/tg/link wajib membawa header x-itg berisi token Play Integrity
// dari aplikasi asli di HP asli. Aplikasi belum mengirim token ini, jadi JANGAN dinyalakan sebelum sisi Android siap.
const PERLU_ITG = ['/v1/sup/send', '/v1/tg/link'];
export async function integritasOk(req, env, fetchFn) {
  if (String(env.INTEGRITY_CHECK || '0') !== '1') return true;
  const t = String(req.headers.get('x-itg') || '');
  if (t.length < 20 || t.length > 8000) return false;
  try {
    const sa = readSa(env), pkg = env.PACKAGE_NAME || 'com.bisnisku.sempura';
    const at = await googleToken(sa, fetchFn, 'https://www.googleapis.com/auth/playintegrity');
    const r = await fetchFn('https://playintegrity.googleapis.com/v1/' + encodeURIComponent(pkg) + ':decodeIntegrityToken', {
      method: 'POST', headers: { authorization: 'Bearer ' + at, 'content-type': 'application/json' },
      body: JSON.stringify({ integrity_token: t }),
    });
    if (!r.ok) return false;
    const v = (await r.json()).tokenPayloadExternal || {};
    const rd = v.requestDetails || {}, ai = v.appIntegrity || {}, di = v.deviceIntegrity || {};
    if (rd.requestPackageName !== pkg) return false;
    if (Math.abs(Date.now() - Number(rd.timestampMillis || 0)) > 10 * 60e3) return false;
    if (ai.appRecognitionVerdict !== 'PLAY_RECOGNIZED') return false;
    return [].concat(di.deviceRecognitionVerdict || []).includes('MEETS_DEVICE_INTEGRITY');
  } catch (e) { return false; }
}

// Tester gratis sampai 14 Des 2027. Daftar email tester ada di secret TESTER_EMAILS (dipisah koma), tidak pernah di repo.
// App kirim token Google milik akun di HP; server pastikan token itu untuk aplikasi Bisnisku, lalu cocokkan emailnya.
const TESTER_UNTIL = '2027-12-14T23:59:59+07:00';
// Token Android dibuat untuk client ID Android (paket + sidik jari), bukan client ID web. Semua client ID proyek Google Cloud Bisnisku berawalan nomor proyek yang sama.
const TESTER_PROJECT = '647227162060-';

// Gmail mengabaikan titik dan +tambahan di nama akun, jadi dinormalkan sebelum dibandingkan.
export function normEmail(s) {
  const e = String(s || '').trim().toLowerCase();
  const at = e.lastIndexOf('@');
  if (at < 1) return '';
  let local = e.slice(0, at), dom = e.slice(at + 1);
  if (dom === 'googlemail.com') dom = 'gmail.com';
  if (dom === 'gmail.com') local = local.split('+')[0].replace(/\./g, '');
  return local + '@' + dom;
}

function daftarTester(env) {
  return new Set(String(env.TESTER_EMAILS || '').split(/[,;\s]+/).map(normEmail).filter(Boolean));
}

// Pemilik aplikasi: Max tanpa batas waktu praktis (sampai 2099). Bisa diganti lewat secret OWNER_EMAILS.
const OWNER_UNTIL = '2099-12-31T23:59:59+07:00';
const OWNER_EMAILS = ['bisnisku.support@gmail.com'];
function daftarOwner(env) {
  const L = env.OWNER_EMAILS ? String(env.OWNER_EMAILS).split(/[,;\s]+/) : OWNER_EMAILS;
  return new Set(L.map(normEmail).filter(Boolean));
}

// Memeriksa token Google dari aplikasi dan mengambil email pemiliknya. Dipakai cekTester dan trialAkun.
// Mengembalikan { email } atau { res } (jawaban galat siap kirim).
async function emailDariToken(body, fetchFn) {
  const token = String(body.token || '');
  if (token.length < 20 || token.length > 2048 || /[^A-Za-z0-9._\-\/]/.test(token)) return { res: json({ ok: false, code: 'token_tidak_valid' }, 400) };

  // 1. Token harus masih berlaku dan dikeluarkan untuk aplikasi Bisnisku, bukan aplikasi lain.
  let info;
  try {
    const r = await fetchFn('https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=' + encodeURIComponent(token));
    if (!r.ok) return { res: json({ ok: false, code: 'token_ditolak' }, 401) };
    info = await r.json();
  } catch (e) { return { res: json({ ok: false, code: 'google_tidak_bisa' }, 502) }; }
  const dariAppKita = [info.aud, info.azp, info.issued_to].some(x => typeof x === 'string' && x.startsWith(TESTER_PROJECT) && x.endsWith('.apps.googleusercontent.com'));
  if (!dariAppKita || !String(info.scope || '').split(' ').includes('https://www.googleapis.com/auth/drive.appdata')) return { res: json({ ok: false, code: 'token_ditolak' }, 401) };

  // 2. Email akun. tokeninfo hanya memuat email kalau izin email ikut; kalau tidak, minta ke Drive (izin Drive sudah dipakai app).
  let email = '';
  if (info.email && String(info.email_verified) === 'true') email = info.email;
  else {
    try {
      const r = await fetchFn('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', { headers: { authorization: 'Bearer ' + token } });
      if (r.ok) { const j = await r.json(); email = (j.user && j.user.emailAddress) || ''; }
    } catch (e) { }
  }
  if (!normEmail(email)) return { res: json({ ok: false, code: 'email_tidak_ketemu' }, 502), body };
  return { email, body };
}

async function cekTester(req, env, fetchFn) {
  let body;
  try { body = await req.json(); } catch (e) { return json({ ok: false, code: 'format_salah' }, 400); }
  const g = await emailDariToken(body, fetchFn);
  if (g.res) return g.res;
  const email = g.email;

  // 3. Hanya jawaban untuk akun pemilik token ini yang dikirim balik. Token dan email tidak disimpan.
  if (daftarOwner(env).has(normEmail(email))) return json({ ok: true, tester: true, owner: true, until: OWNER_UNTIL });
  if (daftarTester(env).has(normEmail(email))) return json({ ok: true, tester: true, until: TESTER_UNTIL });
  return json({ ok: true, tester: false });
}

async function verify(req, env, fetchFn) {
  let body;
  try { body = await req.json(); } catch (e) { return json({ ok: false, code: 'format_salah' }, 400); }
  const token = String(body.token || ''), product = String(body.product || ''), acct = String(body.acct || '');
  if (!PRODUCTS[product]) return json({ ok: false, code: 'produk_tidak_dikenal' }, 400);
  if (token.length < 10 || token.length > 4096 || /[^A-Za-z0-9._\-]/.test(token)) return json({ ok: false, code: 'token_tidak_valid' }, 400);
  if (!/^[0-9a-f]{64}$/.test(acct)) return json({ ok: false, code: 'akun_tidak_valid' }, 400);

  const sa = readSa(env);
  const at = await googleToken(sa, fetchFn);
  const pkg = env.PACKAGE_NAME || 'com.bisnisku.sempura';
  const r = await fetchFn('https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + encodeURIComponent(pkg) + '/purchases/subscriptionsv2/tokens/' + encodeURIComponent(token), {
    headers: { authorization: 'Bearer ' + at },
  });
  if (r.status === 400 || r.status === 404 || r.status === 410) return json({ ok: false, code: 'token_tidak_dikenal' });
  if (r.status === 401 || r.status === 403) { tokCache = null; return json({ ok: false, code: 'akses_google_ditolak' }, 502); }
  if (!r.ok) return json({ ok: false, code: 'google_error' }, 502);
  const s = await r.json();

  const li = (s.lineItems || []).find(x => x.productId === product);
  if (!li) return json({ ok: false, code: 'produk_beda' });
  const exp = Date.parse(li.expiryTime || '') || 0;
  const st = String(s.subscriptionState || '');
  const now = Date.now();
  const oid = s.externalAccountIdentifiers && s.externalAccountIdentifiers.obfuscatedExternalAccountId;
  if (oid && oid !== acct) return json({ ok: false, code: 'akun_beda' });
  const aktif = (AKTIF.includes(st) || st === 'SUBSCRIPTION_STATE_CANCELED') && exp > now;
  if (!aktif) return json({ ok: false, code: st === 'SUBSCRIPTION_STATE_PENDING' ? 'pending' : 'tidak_aktif', state: st.replace('SUBSCRIPTION_STATE_', '') });

  const ent = JSON.stringify({
    v: 1, a: acct, p: PRODUCTS[product], e: exp, t: now,
    s: st.replace('SUBSCRIPTION_STATE_', ''), r: st !== 'SUBSCRIPTION_STATE_CANCELED',
    b: (li.offerDetails && li.offerDetails.basePlanId) || '', tp: !!s.testPurchase, h: hashHex(token).slice(0, 16),
  });
  return json({ ok: true, ent, sig: signEnt(signingKey(env).priv, ent) });
}


// Masa coba 7 hari: server hanya mengingat tanggal mulai, per akun Google dan per perangkat (keduanya sidik jari, bukan email atau ID asli).
// Tujuannya supaya pasang ulang aplikasi (juga untuk mode tamu) tidak memberi masa coba baru. Tanggal terawal yang berlaku.
async function trialAkun(req, env, fetchFn) {
  let body;
  try { body = await req.json(); } catch (e) { return json({ ok: false, code: 'format_salah' }, 400); }
  if (!body || typeof body !== 'object') return json({ ok: false, code: 'format_salah' }, 400);
  const d = String(body.d || '').toLowerCase(), adaD = /^[0-9a-f]{64}$/.test(d);
  if (body.d && !adaD) return json({ ok: false, code: 'format_salah' }, 400);
  const kunci = [];
  if (body.token) {
    const g = await emailDariToken(body, fetchFn);
    if (g.res) { if (!adaD) return g.res; }
    else kunci.push(hashHex('bisnisku-trial:' + normEmail(g.email)));
  }
  if (adaD) kunci.push(hashHex('bisnisku-trial-dev:' + d));
  if (!kunci.length) return json({ ok: false, code: 'format_salah' }, 400);
  if (!env.TRIAL) return json({ ok: false, code: 'belum_siap' }, 503);
  const l = Number.isFinite(Number(body.l)) ? Number(body.l) : 0;
  const stub = a => env.TRIAL.get(env.TRIAL.idFromName('t-' + a[0]));
  const ts = [];
  for (const a of kunci) ts.push((await kirimDo(stub(a), '/trial', { a, l })).t);
  if (ts.some(t => !(t > 0))) return json({ ok: false, code: 'server_error' }, 500);
  const t = Math.min(...ts);
  // semua kunci disamakan ke tanggal terawal (akun dan perangkat saling mengikat)
  for (let k = 0; k < kunci.length; k++) if (ts[k] > t) await kirimDo(stub(kunci[k]), '/trial', { a: kunci[k], l: t });
  return json({ ok: true, t });
}
// Satu Durable Object (SQLite) per huruf awal sidik jari: tabel trial(a, t). t = awal masa coba (ms), hanya boleh bergeser lebih awal.
export class TrialHub {
  constructor(ctx) { this.sql = (q, ...b) => ctx.storage.sql.exec(q, ...b).toArray(); this.sql('CREATE TABLE IF NOT EXISTS trial (a TEXT PRIMARY KEY, t INTEGER NOT NULL)'); }
  async fetch(req) {
    const b = await req.json();
    if (!/^[0-9a-f]{64}$/.test(String(b.a || ''))) return json({ ok: false, code: 'format_salah' }, 400);
    if (b.cek) return json({ t: (this.sql('SELECT t FROM trial WHERE a = ?', b.a)[0] || { t: 0 }).t }); // hanya melihat, tidak mencatat masa coba baru
    const now = Date.now(), l = b.l > 0 ? Math.min(Math.floor(b.l), now) : now, ada = this.sql('SELECT t FROM trial WHERE a = ?', b.a)[0];
    if (!ada) { this.sql('INSERT INTO trial (a, t) VALUES (?, ?)', b.a, l); return json({ t: l }); }
    if (l < ada.t) { this.sql('UPDATE trial SET t = ? WHERE a = ?', l, b.a); return json({ t: l }); }
    return json({ t: ada.t });
  }
}

// Siapa yang boleh memakai AI: Max (status bertanda tangan), pemilik/tester (token Google), atau masa coba yang masih jalan (perangkat asli lewat Play Integrity).
// Mengembalikan kode acak untuk menghitung jatah, atau '' kalau tidak berhak.
const TRIAL_HARI = 7;
async function hakAi(b, req, env, fetchFn) {
  if (b.ent && b.sig) {
    try {
      const s = String(b.ent), e = JSON.parse(s), h = sha256(new TextEncoder().encode(s));
      if (e.p === 'max' && e.e > Date.now() && e.a && e.a === b.acct && pubList(env).some(pk => { try { return p256.verify(String(b.sig), h, pk); } catch (x) { return false; } })) return hashHex('bisnisku-ai:a:' + e.a);
    } catch (e) { }
  }
  if (typeof b.tok === 'string' && b.tok) {
    const g = await emailDariToken({ token: b.tok }, fetchFn);
    if (!g.res) { const em = normEmail(g.email); if (daftarOwner(env).has(em) || (daftarTester(env).has(em) && Date.now() < Date.parse(TESTER_UNTIL))) return hashHex('bisnisku-ai:e:' + em); }
  }
  const d = String(b.d || '').toLowerCase();
  if (/^[0-9a-f]{64}$/.test(d) && env.TRIAL && await integritasOk(req, env, fetchFn)) {
    const a = hashHex('bisnisku-trial-dev:' + d), t = (await kirimDo(env.TRIAL.get(env.TRIAL.idFromName('t-' + a[0])), '/trial', { a, cek: 1 })).t;
    if (t > 0 && Date.now() < t + TRIAL_HARI * 864e5) return hashHex('bisnisku-ai:d:' + d);
  }
  return '';
}
// POST /v1/ai/paham { t: kalimat, k: [nama kolom], ent, sig, acct, tok, d } -> { ok, cmd, sisa }. Isi kalimat tidak disimpan dan tidak dicatat ke log.
async function aiPaham(req, env, fetchFn) {
  if (+(req.headers.get('content-length') || 0) > 12000) return json({ ok: false, code: 'terlalu_besar' }, 413);
  let b; try { b = await req.json(); } catch (e) { return json({ ok: false, code: 'format_salah' }, 400); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return json({ ok: false, code: 'format_salah' }, 400);
  if (!env.AI || !env.AIHUB) return json({ ok: false, code: 'belum_siap' }, 503);
  const t = String(b.t || '').replace(/\s+/g, ' ').trim(), lihat = b.lihat === 1;
  if (!lihat && (t.length < 2 || t.length > 200)) return json({ ok: false, code: 'format_salah' }, 400);
  const k = await hakAi(b, req, env, fetchFn);
  if (!k) return json({ ok: false, code: 'khusus_max' }, 403);
  const hub = env.AIHUB.get(env.AIHUB.idFromName('ai'));
  if (lihat) { const s = await kirimDo(hub, '/sisa', { k }); return json({ ok: !!s.ok, sisa: s.sisa, batas: BATAS_AKUN }); }
  const j = await kirimDo(hub, '/ambil', { k });
  if (!j.ok) return json({ ok: false, code: j.code || 'server_error', sisa: j.sisa, batas: BATAS_AKUN }, j.code ? 429 : 500);
  const r = await pahami(env.AI, t, kolomRapi(b.k));
  if (!r) { const x = await kirimDo(hub, '/batal', { k, h: j.h }); return json({ ok: false, code: 'ai_sibuk', sisa: x.sisa, batas: BATAS_AKUN }, 503); }
  await kirimDo(hub, '/selesai', { k, h: j.h, unit: r.unit });
  return json({ ok: true, cmd: r.cmd, sisa: j.sisa, batas: BATAS_AKUN });
}

function pubOrNull(env) { const L = pubList(env); return L.length ? L : null; }

// Dijalankan di dalam Durable Object (satu basis data SQLite untuk semua sambungan Telegram).
export async function tgHandle(tg, req, env) {
  const url = new URL(req.url), p = url.pathname;
  try {
    if (p === '/cron') return json({ ok: true, n: await tg.cron() });
    if (p === '/x/stop') { const b0 = await req.json(); return json({ ok: true, n: tg.lepas(String(b0.chat || '')) }); }
    if (p === '/x/say') { const b0 = await req.json(); await tg.kirim(String(b0.chat || ''), String(b0.text || '').slice(0, 1000)); return json({ ok: true }); }
    if (p === '/mig/take') { const b0 = await req.json(); return json(tg.ambil(String(b0.id || ''))); }
    if (p === '/v1/tg/hook') {
      const tok = env.TELEGRAM_BOT_TOKEN;
      if (!tok || req.headers.get('x-telegram-bot-api-secret-token') !== hookSecret(tok)) return json({ ok: false }, 403);
      let u = {}; try { u = await req.json(); } catch (e) { }
      try { await tg.hook(u); } catch (e) { console.log('hook', e && e.message); }
      return json({ ok: true });
    }
    let b; try { const raw = await req.text(); if (raw.length > 1600000) return json({ ok: false, code: 'terlalu_besar' }, 413); b = JSON.parse(raw); } catch (e) { return json({ ok: false, code: 'format_salah' }, 400); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return json({ ok: false, code: 'format_salah' }, 400);
    const pub = pubOrNull(env);
    if (p === '/v1/tg/link') return json(await tg.link(b, pub));
    if (p === '/v1/tg/state') return json(tg.state(b));
    if (p === '/v1/tg/del') return json(await tg.del(b));
    if (p === '/v1/tg/cfg') return json(tg.cfg(b));
    if (p === '/v1/tg/send') return json(await tg.send(b, pub));
    if (p === '/v1/tg/simpan') return json(tg.simpan(b, pub));
    if (p === '/v1/tg/note') return json(await tg.note(b, pub));
    if (p === '/v1/tg/psimpan') return json(tg.psimpan(b, pub));
    if (p === '/v1/tg/psend') return json(await tg.psend(b, pub));
    if (p === '/v1/sup/send') return json(await tg.sup.send(b, pub));
    if (p === '/v1/sup/alarm') return json(await tg.sup.alarm(b));
    if (p === '/v1/sup/list') return json(tg.sup.list(b));
    if (p === '/v1/sup/img') return json(tg.sup.img(b));
    return json({ ok: false, code: 'tidak_ada' }, 404);
  } catch (e) {
    if (e && e.code === 'bot_belum_siap') return json({ ok: false, code: 'bot_belum_siap' }, 503);
    console.log('tg error', e && e.message);
    return json({ ok: false, code: 'server_error' }, 500);
  }
}

// Laporan Telegram dibagi ke 16 Durable Object (menurut huruf pertama id sambungan) supaya antrean tidak menumpuk di satu tempat.
// Sambungan lama yang masih ada di "utama" dipindah otomatis saat pertama kali dipakai.
export class TgHub {
  constructor(ctx, env) { this.env = env; this.ctx = ctx; this.cek = new Set(); this.tg = new Tg((q, ...b) => ctx.storage.sql.exec(q, ...b).toArray(), env, (u, o) => fetch(u, o), undefined, { sup: false }); }
  async fetch(req) {
    const shard = req.headers.get('x-shard') || '';
    if (shard && shard !== 'utama' && req.method === 'POST' && /^\/v1\/tg\/(link|state|del|cfg|send|note|psimpan|psend)$/.test(new URL(req.url).pathname)) {
      try {
        const b = await req.clone().json(), id = String((b && b.id) || '');
        if (/^[0-9a-f]{32}$/.test(id) && !this.cek.has(id) && !this.tg.one('SELECT id FROM link WHERE id=?', id)) {
          this.cek.add(id);
          const lama = await (await this.env.TG.get(this.env.TG.idFromName('utama')).fetch('https://do/mig/take', { method: 'POST', body: JSON.stringify({ id }) })).json();
          if (lama && lama.row) this.tg.taruh(lama);
        }
      } catch (e) { }
    }
    return tgHandle(this.tg, req, this.env);
  }
}
// Chat support punya Durable Object sendiri (terpisah dari laporan)
export class SupHub {
  constructor(ctx, env) { this.env = env; this.tg = new Tg((q, ...b) => ctx.storage.sql.exec(q, ...b).toArray(), env, (u, o) => fetch(u, o), undefined, { sup: true, link: false }); }
  fetch(req) { return supHandle(this.tg, req, pubOrNull(this.env)); }
}
// dipisah supaya bisa dites tanpa Cloudflare
export async function supHandle(tg, req, pub = null) {
  const p = new URL(req.url).pathname;
  try {
    if (p === '/cron') { await tg.sup.cron(); return json({ ok: true }); }
    if (p === '/hook') { const u = await req.json(); const m = u.message || u.edited_message; const ok = m && m.chat ? await tg.sup.hook(m) : false; return json({ ok: true, done: !!ok }); }
    let b; try { const raw = await req.text(); if (raw.length > 1600000) return json({ ok: false, code: 'terlalu_besar' }, 413); b = JSON.parse(raw); } catch (e) { return json({ ok: false, code: 'format_salah' }, 400); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return json({ ok: false, code: 'format_salah' }, 400);
    if (p === '/v1/sup/send') return json(await tg.sup.send(b, pub));
    if (p === '/v1/sup/alarm') return json(await tg.sup.alarm(b));
    if (p === '/v1/sup/list') return json(tg.sup.list(b));
    if (p === '/v1/sup/img') return json(tg.sup.img(b));
    return json({ ok: false, code: 'tidak_ada' }, 404);
  } catch (e) {
    if (e && e.code === 'bot_belum_siap') return json({ ok: false, code: 'bot_belum_siap' }, 503);
    console.log('sup error', e && e.message);
    return json({ ok: false, code: 'server_error' }, 500);
  }
}
export const SHARDS = '0123456789abcdef'.split('');
const shardStub = (env, c) => { const s = SHARDS.includes(c) ? c : '0'; return { s, st: env.TG.get(env.TG.idFromName('tg-' + s)) }; };
const keShard = (env, c, req) => { const { s, st } = shardStub(env, c); const h = new Headers(req.headers); h.set('x-shard', s); return st.fetch(new Request(req, { headers: h })); };
const supStub = env => env.SUP.get(env.SUP.idFromName('sup'));
const legacy = env => env.TG.get(env.TG.idFromName('utama'));
const kirimDo = (st, path, body, hdr = {}) => st.fetch('https://do' + path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...hdr } }).then(r => r.json()).catch(() => ({}));

// pesan masuk dari Telegram: diarahkan ke tempat yang tepat (support / shard sambungan)
async function hookRoute(req, env) {
  const tok = env.TELEGRAM_BOT_TOKEN;
  if (!tok || req.headers.get('x-telegram-bot-api-secret-token') !== hookSecret(tok)) return json({ ok: false }, 403);
  let u = {}; try { u = await req.json(); } catch (e) { }
  const sec = { 'x-telegram-bot-api-secret-token': hookSecret(tok) };
  const keShardU = c => { const { s, st } = shardStub(env, c); return kirimDo(st, '/v1/tg/hook', u, { ...sec, 'x-shard': s }); };
  try {
    if (u.callback_query) { const m = String(u.callback_query.data || '').match(/^rb:([0-9a-f])/); await keShardU(m ? m[1] : '0'); return json({ ok: true }); }
    const mc = u.my_chat_member;
    if (mc && mc.chat) { if (mc.new_chat_member && ['kicked', 'left'].includes(mc.new_chat_member.status)) await Promise.all([...SHARDS.map(c => kirimDo(shardStub(env, c).st, '/x/stop', { chat: String(mc.chat.id) })), kirimDo(legacy(env), '/x/stop', { chat: String(mc.chat.id) })]); return json({ ok: true }); }
    const m = u.message || u.edited_message; if (!m || !m.chat) return json({ ok: true });
    // admin / grup support / /idsaya -> Durable Object support
    if (env.SUP) { const r = await kirimDo(supStub(env), '/hook', u); if (r && r.done) return json({ ok: true }); }
    const t = typeof m.text === 'string' ? m.text.trim() : '';
    const st = t.match(/^\/start(?:@\w+)?\s+([0-9a-f]{24})$/i);
    if (st) { await keShardU(st[1][0].toLowerCase()); return json({ ok: true }); }
    if (/^\/stop(?:@\w+)?$/i.test(t)) {
      const chat = String(m.chat.id), R = await Promise.all([...SHARDS.map(c => kirimDo(shardStub(env, c).st, '/x/stop', { chat })), kirimDo(legacy(env), '/x/stop', { chat })]);
      const n = R.reduce((a, r) => a + ((r && r.n) || 0), 0);
      await kirimDo(shardStub(env, '0').st, '/x/say', { chat, text: n ? 'Selesai. Kamu tidak lagi menerima laporan.' : 'Kamu belum terhubung ke laporan mana pun.' });
      return json({ ok: true });
    }
    await keShardU('0');
  } catch (e) { console.log('hook route', e && e.message); }
  return json({ ok: true });
}

// batas permintaan per alamat IP (Cloudflare Rate Limiting): cegah orang membanjiri server / menghabiskan kuota Google
const BATAS = { '/v1/verify': 'RL_VERIFY', '/v1/tester': 'RL_VERIFY', '/v1/trial': 'RL_VERIFY', '/v1/tg/': 'RL_TG', '/v1/sup/': 'RL_SUP', '/v1/ai/': 'RL_VERIFY' };
// Banyak HP di Indonesia berbagi satu IP operator (CGNAT): batas utama dihitung per IP + id sambungan/akun,
// ditambah batas kasar per IP (jauh lebih longgar) supaya satu sumber tidak bisa membanjiri dengan id acak.
async function kebanyakan(req, env, path) {
  const k = Object.keys(BATAS).find(p => path.startsWith(p)); const rl = k && env[BATAS[k]];
  if (!rl || typeof rl.limit !== 'function') return false;
  try {
    const ip = req.headers.get('cf-connecting-ip') || 'x';
    let sid = '';
    try { const b = await req.clone().json(); sid = String((b && (b.id || b.acct || b.token || b.d || b.tok)) || '').replace(/[^0-9a-zA-Z]/g, '').slice(0, 12); } catch (e) { }
    if (env.RL_IP && typeof env.RL_IP.limit === 'function') { const r0 = await env.RL_IP.limit({ key: ip }); if (!r0.success) return true; }
    const r = await rl.limit({ key: ip + ':' + sid }); return !r.success;
  } catch (e) { return false; }
}

export async function handle(req, env, fetchFn = fetch) {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    if (req.method === 'POST' && url.pathname !== '/v1/tg/hook' && await kebanyakan(req, env, url.pathname)) return json({ ok: false, code: 'terlalu_sering' }, 429);
    if ((url.pathname.startsWith('/v1/tg/') || url.pathname.startsWith('/v1/sup/')) && req.method === 'POST') {
      if (PERLU_ITG.includes(url.pathname) && !(await integritasOk(req, env, fetchFn))) return json({ ok: false, code: 'integritas_gagal' }, 403);
      if (+(req.headers.get('content-length') || 0) > 1600000) return json({ ok: false, code: 'terlalu_besar' }, 413);
      if (url.pathname === '/v1/tg/hook') { if (!env.TG) return json({ ok: false, code: 'bot_belum_siap' }, 503); return await hookRoute(req, env); }
      if (url.pathname.startsWith('/v1/sup/')) { if (!env.SUP) return json({ ok: false, code: 'bot_belum_siap' }, 503); return await supStub(env).fetch(req); }
      if (!env.TG) return json({ ok: false, code: 'bot_belum_siap' }, 503);
      // Pemilik / tester gratis dikenali lewat token Google (tok). Server mengisi `tu`; kiriman `tu` dari klien selalu dibuang.
      let id = '';
      try {
        const b = await req.clone().json();
        if (b && typeof b === 'object' && !Array.isArray(b)) {
          const tok = b.tok; delete b.tok; delete b.tu;
          if (typeof tok === 'string' && tok) {
            const g = await emailDariToken({ token: tok }, fetchFn);
            if (!g.res) { const em = normEmail(g.email); if (daftarOwner(env).has(em)) b.tu = Math.min(Date.parse(OWNER_UNTIL), Date.now() + 3 * 366 * 864e5); else if (daftarTester(env).has(em)) b.tu = Date.parse(TESTER_UNTIL); }
          }
          id = String(b.id || '');
          const h = new Headers(req.headers); h.delete('content-length');
          req = new Request(req.url, { method: 'POST', headers: h, body: JSON.stringify(b) });
        }
      } catch (e) { }
      return await keShard(env, /^[0-9a-f]{32}$/.test(id) ? id[0] : '0', req);
    }
    if (url.pathname === '/v1/verify' && req.method === 'POST') return await verify(req, env, fetchFn);
    if (url.pathname === '/v1/tester' && req.method === 'POST') return await cekTester(req, env, fetchFn);
    if (url.pathname === '/v1/trial' && req.method === 'POST') return await trialAkun(req, env, fetchFn);
    if (url.pathname === '/v1/ai/paham' && req.method === 'POST') return await aiPaham(req, env, fetchFn);
    if (url.pathname === '/v1/pubkey' && req.method === 'GET') { const L = pubList(env); return json({ pub: L[0], pubs: L }); }
    if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, app: 'bisnisku-billing' });
    return json({ ok: false, code: 'tidak_ada' }, 404);
  } catch (e) {
    console.log('error', e && e.message);
    return json({ ok: false, code: 'server_error' }, 500);
  }
}

export default {
  fetch: (req, env) => handle(req, env),
  // tiap menit: kirim laporan tersimpan tepat jam kirim, peringatan laporan belum masuk (per shard, berurutan supaya tidak menabrak batas Telegram) + bersihkan chat support
  scheduled: (ev, env, ctx) => {
    if (!env.TELEGRAM_BOT_TOKEN) return;
    if (env.TG) ctx.waitUntil((async () => { for (const st of [...SHARDS.map(c => shardStub(env, c).st), legacy(env)]) { try { await st.fetch('https://do/cron', { method: 'POST' }); } catch (e) { } } })());
    if (env.SUP) ctx.waitUntil(supStub(env).fetch('https://do/cron', { method: 'POST' }).catch(() => { }));
  },
};

export function _reset() { tokCache = null; keyCache = null; }
