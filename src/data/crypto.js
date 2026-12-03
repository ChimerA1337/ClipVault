// Data layer — crypto. RN has no Node crypto and aes-js 3.x has no GCM, so:
// encrypt-then-MAC with AES-256-CTR (aes-js) + HMAC-SHA256 (hash.js),
// verify-before-decrypt with a constant-time compare.
// Randomness: expo-crypto (lazy-required so this module stays importable in tests).
// KDF: PBKDF2-SHA256, 100k iterations (Argon2 via a native module is the
// dev-build upgrade path).
import aesjs from "aes-js";
import { sha256, hmac, pbkdf2 } from "hash.js";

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
  if (!ExpoCrypto) ExpoCrypto = require("expo-crypto");
  return ExpoCrypto;
}

export async function randomBytes(n) {
  const C = await expoCrypto();
  return C.getRandomBytesAsync(n);
}

export async function randomDek() {
  return randomBytes(32);
}

export function deriveKey(master, saltBytes) {
  return Uint8Array.from(pbkdf2.sha256(te.encode(master), saltBytes, 100000, 32));
}

function macKey(dek) {
  return Uint8Array.from(sha256().update(concat(dek, te.encode("mac"))).digest());
}

function hmacSha256(key, data) {
  return Uint8Array.from(hmac(sha256, key).update(data).digest());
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

export async function wrapWithMaster(master, dek) {
  const salt = await randomBytes(16);
  const kek = deriveKey(master, salt);
  const { iv, payload } = await encrypt(kek, encodeB64(dek));
  return { salt: encodeB64(salt), iv: encodeB64(iv), wrappedDek: encodeB64(payload) };
}

export async function unwrapWithMaster(master, env) {
  const kek = deriveKey(master, decodeB64(env.salt));
  const pt = decrypt(decodeB64(env.iv), decodeB64(env.wrappedDek), kek); // throws on wrong master
  return decodeB64(pt);
}

// zeroize helper: overwrite in place
export function zeroize(bytes) {
  if (bytes && bytes.fill) bytes.fill(0);
}
