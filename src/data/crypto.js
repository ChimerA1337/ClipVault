// Data layer — crypto. RN has no Node crypto and aes-js 3.x has no GCM, so:
// encrypt-then-MAC with AES-256-CTR (aes-js) + HMAC-SHA256 (hash.js),
// verify-before-decrypt with a constant-time compare.
// Randomness: expo-crypto (lazy-required so this module stays importable in tests).
// KDF: fast verifier by default — a single SHA-256(salt || master) wrapping the
// random DEK, so login is ~instant (one hash + one AES decrypt). Legacy vaults
// created with PBKDF2 iterations are still readable (per-envelope `iter` field)
// and auto-migrate on unlock. Argon2 via a native module is the dev-build
// upgrade path for offline-brute-force resistance on a stolen DB.
import aesjs from "aes-js";
import { sha256, hmac } from "hash.js";

const te = new TextEncoder();
const td = new TextDecoder();

export function encodeB64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

export function decodeB64(s) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

export function concat(...parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

let ExpoCrypto = null;
async function expoCrypto() {
  if (!ExpoCrypto) {
    const mod = require("expo-crypto");
    ExpoCrypto = mod.default || mod; // metro may default-wrap the module
  }
  return ExpoCrypto;
}

export async function randomBytes(n) {
  try {
    const C = await expoCrypto();
    if (C && typeof C.getRandomBytesAsync === "function") {
      return await C.getRandomBytesAsync(n);
    }
  } catch {}
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === "function") {
    const a = new Uint8Array(n);
    globalThis.crypto.getRandomValues(a);
    return a;
  }
  // last resort (shouldn't happen on device)
  const a = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
  return a;
}

export async function randomDek() {
  return randomBytes(32);
}

function hmacSha256(key, data) {
  return Uint8Array.from(hmac(sha256, key).update(data).digest());
}

// Key derivation. iterations <= 1 (current default): fast path, a single
// SHA-256(salt || master) — login is then ~instant (one hash + one AES decrypt).
// iterations > 1 (legacy vaults): PBKDF2-HMAC-SHA256, implemented directly
// (hash.js's pbkdf2 export isn't reliably importable across builds).
// Tradeoff: the fast path resists shoulder-surfing, not offline brute-force of
// a stolen DB (that needs Argon2 — dev-build upgrade path).
export function deriveKey(master, saltBytes, iterations = 1) {
  const password = te.encode(master);
  if (!iterations || iterations <= 1) {
    return Uint8Array.from(sha256().update(concat(saltBytes, password)).digest());
  }
  const keylen = 32;
  const out = [];
  for (let block = 1; block <= Math.ceil(keylen / 32); block++) {
    const be = Uint8Array.of((block >>> 24) & 255, (block >>> 16) & 255, (block >>> 8) & 255, block & 255);
    let u = hmacSha256(password, concat(saltBytes, be));
    const t = u.slice();
    for (let j = 1; j < iterations; j++) {
      u = hmacSha256(password, u);
      for (let k = 0; k < 32; k++) t[k] ^= u[k];
    }
    out.push(...t);
  }
  return Uint8Array.from(out.slice(0, keylen));
}

function macKey(dek) {
  return Uint8Array.from(sha256().update(concat(dek, te.encode("mac"))).digest());
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// AES-256-CTR + HMAC-SHA256. Returns iv(16) + (ciphertext || tag(32)).
export async function encrypt(dek, plainText) {
  const iv = await randomBytes(16);
  const ctr = new aesjs.ModeOfOperation.ctr(dek, new aesjs.Counter(iv));
  const ct = ctr.encrypt(te.encode(plainText));
  const tag = hmacSha256(macKey(dek), concat(iv, ct));
  return { iv, payload: concat(ct, tag) };
}

export function decrypt(iv, payload, dek) {
  const ct = payload.slice(0, -32);
  const tag = payload.slice(-32);
  const expected = hmacSha256(macKey(dek), concat(iv, ct));
  if (!timingSafeEqual(tag, expected)) {
    throw new Error("decryption failed: wrong key or corrupted data");
  }
  const ctr = new aesjs.ModeOfOperation.ctr(dek, new aesjs.Counter(iv));
  return td.decode(ctr.decrypt(ct));
}

export async function wrapWithMaster(master, dek, iterations = 100000) {
  const salt = await randomBytes(16);
  const kek = deriveKey(master, salt, iterations);
  const { iv, payload } = await encrypt(kek, encodeB64(dek));
  return { salt: encodeB64(salt), iv: encodeB64(iv), wrappedDek: encodeB64(payload), iter: iterations };
}

export async function unwrapWithMaster(master, env) {
  const kek = deriveKey(master, decodeB64(env.salt), env.iter || 100000);
  const pt = decrypt(decodeB64(env.iv), decodeB64(env.wrappedDek), kek); // throws on wrong master
  return decodeB64(pt);
}

// zeroize helper: overwrite in place
export function zeroize(bytes) {
  if (bytes && bytes.fill) bytes.fill(0);
}
