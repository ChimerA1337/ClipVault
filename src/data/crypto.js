// Crypto layer for React Native / Expo Go (no Node crypto, and aes-js 3.x has
// no GCM) — so we use encrypt-then-MAC: AES-256-CTR (aes-js) + HMAC-SHA256
// (hash.js), which is a sound AEAD construction when the tag is verified before
// decrypting.
// - randomness: expo-crypto
// - KDF: PBKDF2-SHA256 (hash.js, 100k iterations) — swap for Argon2 in a dev
//   build (react-native-argon2) for stronger memory hardness.
import * as ExpoCrypto from "expo-crypto";
import aesjs from "aes-js";
import hash from "hash.js";

const te = new TextEncoder();
const td = new TextDecoder();

export function encodeB64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

export function decodeB64(s) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

function concat(...parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function macKey(dek) {
  return Uint8Array.from(hash.sha256.array(concat(dek, te.encode("mac"))));
}

function hmac(key, data) {
  return Uint8Array.from(hash.hmac.sha256(key, data));
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function randomBytes(n) {
  return ExpoCrypto.getRandomBytesAsync(n);
}

export async function randomDek() {
  return randomBytes(32);
}

export function deriveKey(master, saltBytes) {
  return Uint8Array.from(hash.pbkdf2.sha256(te.encode(master), saltBytes, 100000, 32));
}

// returns iv (16 bytes) + (ciphertext || tag(32))
export async function encrypt(dek, plainText) {
  const iv = await randomBytes(16);
  const ctr = new aesjs.ModeOfOperation.ctr(dek, new aesjs.Counter(iv));
  const ct = ctr.encrypt(te.encode(plainText));
  const tag = hmac(macKey(dek), concat(iv, ct));
  return { iv, payload: concat(ct, tag) };
}

export function decrypt(iv, payload, dek) {
  const ct = payload.slice(0, -32);
  const tag = payload.slice(-32);
  const expected = hmac(macKey(dek), concat(iv, ct));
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
  return {
    salt: encodeB64(salt),
    iv: encodeB64(iv),
    wrappedDek: encodeB64(payload),
  };
}

export async function unwrapWithMaster(master, env) {
  const kek = deriveKey(master, decodeB64(env.salt));
  const pt = decrypt(decodeB64(env.wrapIv), decodeB64(env.wrapCt), kek);
  return decodeB64(pt); // the DEK
}
