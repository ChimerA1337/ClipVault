// Data layer — vault store: owns the DEK, the SQLite access, and the master
// password wrap. Mirrors the desktop app's data.rs/session.rs split.
import * as db from "./db";
import * as crypto from "./crypto";
import { domainError, assertCanAdd, applyUpdate, toAccountInfo, DEFAULT_CLIPBOARD_TTL, DEFAULT_FONT_SIZE, DEFAULT_AUTO_LOCK } from "../model";

const KDF_ITERATIONS = 1; // fast verifier: single SHA-256 (see crypto.js); legacy slow vaults auto-migrate on unlock
const KDF_LABEL = "sha256-salt-aes256ctr-hmac";

export const DEFAULT_SETTINGS = {
  theme: "system", // light | dark | system
  fontSize: DEFAULT_FONT_SIZE,
  ttl: DEFAULT_CLIPBOARD_TTL,
  autoLockSecs: DEFAULT_AUTO_LOCK,
};

export class VaultStore {
  constructor() {
    this.dek = null;
    this.masterWrap = null;
    this.settings = { ...DEFAULT_SETTINGS };
  }

  get locked() {
    return this.dek === null;
  }

  hasMaster() {
    const meta = db.getMeta();
    if (!meta || !meta.envelope) return false;
    try {
      return JSON.parse(meta.envelope).dekWrap !== "plain";
    } catch {
      return false;
    }
  }

  // Returns { created: boolean }. Throws on wrong master password / corruption.
  async open(master) {
    db.initDb();
    const meta = db.getMeta();
    if (!meta || !meta.envelope) {
      this.dek = await crypto.randomDek();
      this.masterWrap = master ? await crypto.wrapWithMaster(master, this.dek, KDF_ITERATIONS) : null;
      if (meta && meta.settings) {
        try { this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(meta.settings) }; } catch {}
      }
      this._saveMeta();
      return { created: true };
    }
    let env;
    try {
      env = JSON.parse(meta.envelope);
    } catch {
      throw new Error("vault is corrupted");
    }
    if (meta.settings) {
      try { this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(meta.settings) }; } catch {}
    }
    if (env.dekWrap === "plain") {
      this.dek = crypto.decodeB64(env.plainDek);
      this.masterWrap = null;
    } else {
      if (!master) throw new Error("this vault requires a master password");
      try {
        this.dek = await crypto.unwrapWithMaster(master, env);
      } catch {
        throw new Error("wrong master password or corrupted vault");
      }
      this.masterWrap = { salt: env.salt, iv: env.iv, wrappedDek: env.wrappedDek, iter: env.iter };
      // transparently re-wrap old slow-KDF vaults at the current iteration count
      if ((env.iter || 100000) > KDF_ITERATIONS) {
        this.masterWrap = await crypto.wrapWithMaster(master, this.dek, KDF_ITERATIONS);
        this._saveMeta();
      }
    }
    // verify the DEK against stored data so a corrupted vault fails here, not later
    const rows = db.listAccountRows();
    if (rows.length > 0) {
      const full = db.getAccountRow(rows[0].name);
      try {
        crypto.decrypt(crypto.decodeB64(full.password_iv), crypto.decodeB64(full.password_enc), this.dek);
      } catch {
        throw new Error("vault is corrupted");
      }
    }
    return { created: false };
  }

  lock() {
    if (this.dek) crypto.zeroize(this.dek);
    this.dek = null;
    this.masterWrap = null;
  }

  _saveMeta() {
    const envelope = JSON.stringify({
      version: 2,
      kdf: KDF_LABEL,
      dekWrap: this.masterWrap ? "sha256" : "plain",
      salt: this.masterWrap ? this.masterWrap.salt : undefined,
      iv: this.masterWrap ? this.masterWrap.iv : undefined,
      wrappedDek: this.masterWrap ? this.masterWrap.wrappedDek : undefined,
      iter: this.masterWrap ? this.masterWrap.iter : undefined,
      plainDek: this.masterWrap ? undefined : crypto.encodeB64(this.dek),
    });
    db.setMeta(envelope, JSON.stringify(this.settings));
  }

  async _requireDek() {
    if (!this.dek) throw domainError("VaultLocked");
    return this.dek;
  }

  async _encryptPassword(password) {
    const dek = await this._requireDek();
    const { iv, payload } = await crypto.encrypt(dek, password);
    return { password_enc: crypto.encodeB64(payload), password_iv: crypto.encodeB64(iv) };
  }

  _decryptPassword(row) {
    return crypto.decrypt(crypto.decodeB64(row.password_iv), crypto.decodeB64(row.password_enc), this.dek);
  }

  listAccounts() {
    return db.listAccountRows().map(toAccountInfo);
  }

  async add(entry) {
    await this._requireDek();
    const rows = {};
    for (const r of db.listAccountRows()) rows[r.name] = r;
    assertCanAdd(rows, entry);
    const enc = await this._encryptPassword(entry.password || "");
    db.insertAccount({ ...entry, ...enc });
  }

  async update(oldName, entry) {
    await this._requireDek();
    const rows = {};
    for (const r of db.listAccountRows()) rows[r.name] = r;
    const old = db.getAccountRow(oldName);
    const next = applyUpdate(rows, oldName, entry);
    let enc;
    if (entry.password) {
      enc = await this._encryptPassword(entry.password);
    } else {
      enc = { password_enc: old.password_enc, password_iv: old.password_iv }; // blank keeps old
    }
    db.updateAccountRow(oldName, { name: next.name, username: next.username, url: next.url, notes: next.notes, ...enc });
  }

  remove(name) {
    if (!db.getAccountRow(name)) throw domainError("AccountNotFound", name);
    db.deleteAccountRow(name);
  }

  // Used ONLY by the clipboard service and the reveal modal — never stored in
  // UI state (SPEC W-08).
  async readSecret(name, usernameOnly) {
    await this._requireDek();
    const row = db.getAccountRow(name);
    if (!row) throw domainError("AccountNotFound", name);
    return usernameOnly ? row.username : this._decryptPassword(row);
  }

  async setMaster(master) {
    await this._requireDek();
    if (this.masterWrap) throw new Error("a master password is already set — remove it first");
    this.masterWrap = await crypto.wrapWithMaster(master, this.dek, KDF_ITERATIONS);
    this._saveMeta();
  }

  async changeMaster(oldMaster, newMaster) {
    await this._requireDek();
    if (!this.masterWrap) throw new Error("no master password is set");
    // verify the old one
    await crypto.unwrapWithMaster(oldMaster, {
      salt: this.masterWrap.salt,
      iv: this.masterWrap.iv,
      wrappedDek: this.masterWrap.wrappedDek,
      iter: this.masterWrap.iter,
    }).catch(() => { throw new Error("wrong current master password"); });
    this.masterWrap = await crypto.wrapWithMaster(newMaster, this.dek, KDF_ITERATIONS);
    this._saveMeta();
  }

  async removeMaster(master) {
    await this._requireDek();
    if (!this.masterWrap) throw new Error("no master password is set");
    await crypto.unwrapWithMaster(master, {
      salt: this.masterWrap.salt,
      iv: this.masterWrap.iv,
      wrappedDek: this.masterWrap.wrappedDek,
      iter: this.masterWrap.iter,
    }).catch(() => { throw new Error("wrong master password"); });
    this.masterWrap = null;
    this._saveMeta();
  }

  getSettings() {
    return { ...this.settings };
  }

  saveSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    this._saveMeta();
  }
}
