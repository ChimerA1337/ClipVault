// Crypto layer for React Native / Expo Go (no Node crypto available).
// - randomness: expo-crypto
// - KDF: PBKDF2-SHA256 (hash.js, 100k iterations) — swap for Argon2 in a dev
//   build (react-native-argon2) for stronger memory hardness.
// - AEAD: AES-256-GCM (aes-js, pure JS, works in Expo Go).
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

function concat(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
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

// AES-256-GCM; returns nonce + (ciphertext||tag)
export async function encrypt(dek, plainText) {
  const nonce = await randomBytes(12);
  const gcm = new aesjs.ModeOfOperation.gcm(dek, nonce);
  const ct = gcm.encrypt(te.encode(plainText));
  return { nonce, ciphertext: concat(ct, gcm.getTag()) };
}

export function decrypt(nonce, ctWithTag, dek) {
  const ct = ctWithTag.slice(0, -16);
  const tag = ctWithTag.slice(-16);
  const gcm = new aesjs.ModeOfOperation.gcm(dek, nonce, tag);
  return td.decode(gcm.decrypt(ct));
}

export async function wrapWithMaster(master, dek) {
  const salt = await randomBytes(16);
  const kek = deriveKey(master, salt);
  const { nonce, ciphertext } = await encrypt(kek, encodeB64(dek));
  return {
    salt: encodeB64(salt),
    nonce: encodeB64(nonce),
    wrappedDek: encodeB64(ciphertext),
  };
}

export async function unwrapWithMaster(master, env) {
  const kek = deriveKey(master, decodeB64(env.salt));
  const pt = decrypt(decodeB64(env.wrapNonce), decodeB64(env.wrapCt), kek);
  return decodeB64(pt); // the DEK
}
