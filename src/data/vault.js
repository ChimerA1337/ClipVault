// Vault store: envelope (encrypted blob) in SQLite + domain Vault in memory.
// Mirrors the desktop app's data.rs/session.rs split.
import { loadEnvelope, saveEnvelope } from "./db";
import * as crypto from "./crypto";
import { Vault } from "../model";

const ENVELOPE_VERSION = 2;
const KDF_LABEL = "pbkdf2-sha256-100k-aes256gcm";

export function hasMaster() {
  const raw = loadEnvelope();
  if (!raw) return false;
  try {
    return JSON.parse(raw).dekWrap !== "plain";
  } catch {
    return false;
  }
}

export async function openVault(master) {
  const raw = loadEnvelope();
  if (!raw) {
    const dek = await crypto.randomDek();
    const masterWrap = master ? await crypto.wrapWithMaster(master, dek) : null;
    const handle = new VaultHandle(dek, {}, masterWrap);
    await handle.persist();
    return handle;
  }
  const env = JSON.parse(raw);
  let dek;
  let masterWrap = null;
  if (env.dekWrap === "plain") {
    dek = crypto.decodeB64(env.plainDek);
  } else {
    if (!master) throw new Error("this vault requires a master password");
    dek = await crypto.unwrapWithMaster(master, env);
    masterWrap = { salt: env.salt, nonce: env.wrapNonce, wrappedDek: env.wrapCt };
  }
  const plain = crypto.decrypt(crypto.decodeB64(env.nonce), crypto.decodeB64(env.ciphertext), dek);
  const data = JSON.parse(plain);
  return new VaultHandle(dek, data, masterWrap);
}

export class VaultHandle {
  constructor(dek, entries, masterWrap) {
    this.dek = dek;
    this.vault = new Vault(entries);
    this.masterWrap = masterWrap;
  }

  listAccounts() {
    return this.vault.listAccounts();
  }

  getPassword(name) {
    const e = this.vault.get(name);
    if (!e) throw new Error(`account '${name}' not found`);
    return e.password;
  }

  async add(entry) {
    this.vault.add(entry);
    await this.persist();
  }

  async update(oldName, entry) {
    this.vault.update(oldName, entry);
    await this.persist();
  }

  async remove(name) {
    this.vault.remove(name);
    await this.persist();
  }

  async setMaster(master) {
    this.masterWrap = master ? await crypto.wrapWithMaster(master, this.dek) : null;
    await this.persist();
  }

  async persist() {
    const plain = JSON.stringify(this.vault.entries);
    const { nonce, ciphertext } = await crypto.encrypt(this.dek, plain);
    const env = {
      version: ENVELOPE_VERSION,
      kdf: KDF_LABEL,
      dekWrap: this.masterWrap ? "pbkdf2" : "plain",
      salt: this.masterWrap ? this.masterWrap.salt : undefined,
      wrapNonce: this.masterWrap ? this.masterWrap.nonce : undefined,
      wrapCt: this.masterWrap ? this.masterWrap.wrappedDek : undefined,
      plainDek: this.masterWrap ? undefined : crypto.encodeB64(this.dek),
      nonce: crypto.encodeB64(nonce),
      ciphertext: crypto.encodeB64(ciphertext),
    };
    saveEnvelope(JSON.stringify(env));
  }
}
