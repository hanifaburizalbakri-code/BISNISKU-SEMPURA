// Bisnisku — server pemeriksa langganan Google Play.
// POST /v1/verify {token, product, acct} -> status langganan bertanda tangan.
// Tidak menyimpan data apa pun: setiap permintaan langsung ditanyakan ke Google lalu dilupakan.
import { deriveKey, signEnt, hashHex } from './key.js';
import { Tg, hookSecret } from './tg.js';

const PRODUCTS = { bisnisku_pro: 'pro', bisnisku_max: 'max' };
const AKTIF = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD'];
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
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

function signingKey(sa) {
  if (!keyCache || keyCache.src !== sa.private_key_id) keyCache = { src: sa.private_key_id, ...deriveKey(sa.private_key) };
  return keyCache;
}

async function googleToken(sa, fetchFn) {
  const now = Math.floor(Date.now() / 1000);
  if (tokCache && tokCache.email === sa.client_email && tokCache.exp > now + 120) return tokCache.tok;
  const aud = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const te = new TextEncoder();
  const head = b64url(te.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: sa.private_key_id })));
  const claim = b64url(te.encode(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud, iat: now, exp: now + 3600 })));
  const key = await crypto.subtle.importKey('pkcs8', pemToDer(sa.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, te.encode(head + '.' + claim)));
  const r = await fetchFn(aud, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + head + '.' + claim + '.' + b64url(sig),
  });
  if (!r.ok) throw new Error('token Google gagal (' + r.status + ')');
  const j = await r.json();
  tokCache = { email: sa.client_email, tok: j.access_token, exp: now + (j.expires_in || 3600) };
  return tokCache.tok;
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
  return json({ ok: true, ent, sig: signEnt(signingKey(sa).priv, ent) });
}

function pubOrNull(env) { try { return signingKey(readSa(env)).pub; } catch (e) { return null; } }

// Dijalankan di dalam Durable Object (satu basis data SQLite untuk semua sambungan Telegram).
export async function tgHandle(tg, req, env) {
  const url = new URL(req.url), p = url.pathname;
  try {
    if (p === '/cron') return json({ ok: true, n: await tg.cron() });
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
    if (p === '/v1/sup/send') return json(await tg.sup.send(b));
    if (p === '/v1/sup/list') return json(tg.sup.list(b));
    if (p === '/v1/sup/img') return json(tg.sup.img(b));
    return json({ ok: false, code: 'tidak_ada' }, 404);
  } catch (e) {
    if (e && e.code === 'bot_belum_siap') return json({ ok: false, code: 'bot_belum_siap' }, 503);
    console.log('tg error', e && e.message);
    return json({ ok: false, code: 'server_error' }, 500);
  }
}

export class TgHub {
  constructor(ctx, env) { this.env = env; this.tg = new Tg((q, ...b) => ctx.storage.sql.exec(q, ...b).toArray(), env, (u, o) => fetch(u, o)); }
  fetch(req) { return tgHandle(this.tg, req, this.env); }
}
const tgStub = env => env.TG.get(env.TG.idFromName('utama'));

// batas permintaan per alamat IP (Cloudflare Rate Limiting): cegah orang membanjiri server / menghabiskan kuota Google
const BATAS = { '/v1/verify': 'RL_VERIFY', '/v1/tg/': 'RL_TG', '/v1/sup/': 'RL_SUP' };
async function kebanyakan(req, env, path) {
  const k = Object.keys(BATAS).find(p => path.startsWith(p)); const rl = k && env[BATAS[k]];
  if (!rl || typeof rl.limit !== 'function') return false;
  try { const ip = req.headers.get('cf-connecting-ip') || 'x'; const r = await rl.limit({ key: ip }); return !r.success; } catch (e) { return false; }
}

export async function handle(req, env, fetchFn = fetch) {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    if (req.method === 'POST' && url.pathname !== '/v1/tg/hook' && await kebanyakan(req, env, url.pathname)) return json({ ok: false, code: 'terlalu_sering' }, 429);
    if ((url.pathname.startsWith('/v1/tg/') || url.pathname.startsWith('/v1/sup/')) && req.method === 'POST') {
      if (+(req.headers.get('content-length') || 0) > 1600000) return json({ ok: false, code: 'terlalu_besar' }, 413);
      if (!env.TG) return json({ ok: false, code: 'bot_belum_siap' }, 503);
      return await tgStub(env).fetch(req);
    }
    if (url.pathname === '/v1/verify' && req.method === 'POST') return await verify(req, env, fetchFn);
    if (url.pathname === '/v1/pubkey' && req.method === 'GET') return json({ pub: signingKey(readSa(env)).pub });
    if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, app: 'bisnisku-billing' });
    return json({ ok: false, code: 'tidak_ada' }, 404);
  } catch (e) {
    console.log('error', e && e.message);
    return json({ ok: false, code: 'server_error' }, 500);
  }
}

export default {
  fetch: (req, env) => handle(req, env),
  scheduled: (ev, env, ctx) => { if (env.TG && env.TELEGRAM_BOT_TOKEN) ctx.waitUntil(tgStub(env).fetch('https://do/cron', { method: 'POST' })); },
};

export function _reset() { tokCache = null; keyCache = null; }
