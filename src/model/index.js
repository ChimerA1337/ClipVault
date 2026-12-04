// Model layer: domain entities, rules, calculations. Pure JS, no RN imports —
// unit-tested with jest (model.test.js).

export const DEFAULT_CLIPBOARD_TTL = 30;
export const MAX_CLIPBOARD_TTL = 3600;
export const MIN_FONT_SIZE = 10;
export const MAX_FONT_SIZE = 42;
export const DEFAULT_FONT_SIZE = 22;
export const MIN_PW_LEN = 8;
export const MAX_PW_LEN = 64;
export const DEFAULT_AUTO_LOCK = 300; // seconds
export const MAX_AUTO_LOCK = 3600;

const MESSAGES = {
  VaultLocked: "vault is locked",
  AccountNotFound: (n) => `account '${n}' not found`,
  DuplicateAccount: (n) => `an account named '${n}' already exists`,
  InvalidName: "account name must not be empty",
};

export function domainError(kind, name = "") {
  const m = MESSAGES[kind];
  const e = new Error(typeof m === "function" ? m(name) : m);
  e.kind = kind;
  return e;
}

export function clampTtl(ttl) {
  const n = Math.round(Number(ttl));
  if (!Number.isFinite(n)) return 0; // junk input => auto-clear disabled
  return Math.min(Math.max(0, n), MAX_CLIPBOARD_TTL);
}

export function clampAutoLock(secs) {
  const n = Math.round(Number(secs));
  if (!Number.isFinite(n)) return 0; // junk input => auto-lock off
  return Math.min(Math.max(0, n), MAX_AUTO_LOCK);
}

export function parseFontSize(value) {
  const n = Math.round(Number(String(value).trim()));
  if (!Number.isFinite(n) || String(value).trim() === "") return null;
  return Math.min(Math.max(n, MIN_FONT_SIZE), MAX_FONT_SIZE);
}

export function validateEntry(entry) {
  if (!entry.name || !entry.name.trim()) throw domainError("InvalidName");
}

// Entry shape: { name, username, password, url, notes }
// AccountInfo (list-safe, no password): { name, username, url }

export function toAccountInfo(row) {
  return { name: row.name, username: row.username, url: row.url };
}

export function copyLabelFor(account) {
  return account.username && account.username.includes("@") ? "Copy Email" : "Copy Username";
}

const CHARSETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  numbers: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?",
};

// Crypto-secure randomness: expo-crypto (Hermes has no globalThis.crypto).
// randAsync is injectable for tests.
export async function generatePassword({ length, lower, upper, numbers, symbols }, randAsync) {
  const sets = [];
  if (lower) sets.push(CHARSETS.lower);
  if (upper) sets.push(CHARSETS.upper);
  if (numbers) sets.push(CHARSETS.numbers);
  if (symbols) sets.push(CHARSETS.symbols);
  const n0 = Math.round(Number(length));
  if (sets.length === 0 || !Number.isFinite(n0)) return null;
  const n = Math.min(MAX_PW_LEN, Math.max(MIN_PW_LEN, n0));
  const randFn =
    randAsync ||
    (async (count) => {
      try {
        const mod = require("expo-crypto");
        const C = mod.default || mod; // metro may default-wrap the CJS module
        if (C && typeof C.getRandomValuesAsync === "function") {
          return await C.getRandomValuesAsync(count);
        }
      } catch {}
      if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === "function") {
        const a = new Uint32Array(count);
        globalThis.crypto.getRandomValues(a);
        return a;
      }
      // last resort (shouldn't happen on device)
      const a = new Uint32Array(count);
      for (let i = 0; i < count; i++) a[i] = Math.floor(Math.random() * 4294967296);
      return a;
    });
  const r = await randFn(n);
  const out = sets.map((s, i) => s[r[i] % s.length]);
  const all = sets.join("");
  for (let i = sets.length; i < n; i++) out.push(all[r[i] % all.length]);
  for (let i = out.length - 1; i > 0; i--) {
    const j = r[i] % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.join("");
}

// Pure domain rules over a plain row map { name: row } — the data layer
// (SQLite) is the source of truth; these functions encode the rules.
export function assertCanAdd(rows, entry) {
  validateEntry(entry);
  if (rows[entry.name]) throw domainError("DuplicateAccount", entry.name);
}

export function applyUpdate(rows, oldName, entry) {
  validateEntry(entry);
  const old = rows[oldName];
  if (!old) throw domainError("AccountNotFound", oldName);
  if (oldName !== entry.name && rows[entry.name]) throw domainError("DuplicateAccount", entry.name);
  const next = { ...entry };
  if (!next.password) next.password = old.password; // blank keeps old
  return next;
}
