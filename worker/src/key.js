// Kunci tanda tangan status langganan.
// Kunci privat diturunkan (HKDF) dari kunci akun layanan Google yang sudah jadi secret,
// jadi tidak perlu secret tambahan. Kunci publiknya ditanam di aplikasi.
import { p256 } from '@noble/curves/p256';
import { hkdf } from '@noble/hashes/hkdf';
import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex } from '@noble/hashes/utils';

const te = new TextEncoder();

export function deriveKey(saPrivatePem) {
  if (!saPrivatePem || saPrivatePem.length < 100) throw new Error('kunci akun layanan kosong');
  const okm = hkdf(sha256, te.encode(saPrivatePem), te.encode('bisnisku'), te.encode('ent-sign-v1'), 48);
  let x = 0n;
  for (const b of okm) x = (x << 8n) | BigInt(b);
  const d = (x % (p256.CURVE.n - 1n)) + 1n;
  const priv = d.toString(16).padStart(64, '0');
  const pub = bytesToHex(p256.getPublicKey(priv, false));
  return { priv, pub };
}

// Tanda tangan ECDSA P-256/SHA-256 format r||s (64 byte, hex) — sama dengan WebCrypto.
export function signEnt(priv, msg) {
  return p256.sign(sha256(te.encode(msg)), priv).toCompactHex();
}

export function hashHex(s) {
  return bytesToHex(sha256(te.encode(s)));
}

// Kunci tanda tangan terpisah (secret ENT_SIGNING_KEY, 64 hex). Kalau belum diisi, pakai kunci turunan lama.
// Dengan kunci terpisah, mengganti akun layanan Google tidak mengubah kunci publik di aplikasi.
export function keyFromHex(hex) {
  const h = String(hex || '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(h)) throw new Error('ENT_SIGNING_KEY tidak valid');
  const d = BigInt('0x' + h);
  if (d <= 0n || d >= p256.CURVE.n) throw new Error('ENT_SIGNING_KEY di luar jangkauan');
  return { priv: h, pub: bytesToHex(p256.getPublicKey(h, false)) };
}
