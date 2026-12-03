// Domain model + rules. Pure JS — unit-tested with jest (see model.test.js).

export const DEFAULT_CLIPBOARD_TTL = 30;
export const MAX_CLIPBOARD_TTL = 3600;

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
  return Math.min(ttl, MAX_CLIPBOARD_TTL);
}

export function validateEntry(entry) {
  if (!entry.name || !entry.name.trim()) throw domainError("InvalidName");
}

export class Vault {
  constructor(entries = {}) {
    this.entries = entries; // { name: Entry }
  }

  get count() {
    return Object.keys(this.entries).length;
  }

  get(name) {
    return this.entries[name] || null;
  }

  listAccounts() {
    // never exposes passwords
    return Object.values(this.entries)
      .map(({ name, username, url }) => ({ name, username, url }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  add(entry) {
    validateEntry(entry);
    if (this.entries[entry.name]) throw domainError("DuplicateAccount", entry.name);
    this.entries[entry.name] = { ...entry };
  }

  update(oldName, entry) {
    validateEntry(entry);
    const old = this.get(oldName);
    if (!old) throw domainError("AccountNotFound", oldName);
    if (oldName !== entry.name && this.entries[entry.name]) {
      throw domainError("DuplicateAccount", entry.name);
    }
    const next = { ...entry };
    if (!next.password) next.password = old.password; // blank keeps old
    delete this.entries[oldName];
    this.entries[next.name] = next;
  }

  remove(name) {
    if (!this.entries[name]) throw domainError("AccountNotFound", name);
    delete this.entries[name];
  }
}
