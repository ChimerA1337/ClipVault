// Data layer — SQLite persistence (expo-sqlite).
// Schema:
//   meta(id=1, envelope TEXT, settings TEXT)   — DEK wrap + UI settings
//   accounts(id PK, name UNIQUE, username, url, notes, password_enc, password_iv)
// Passwords are NEVER stored in plaintext columns (SPEC W-03/W-15).
import * as SQLite from "expo-sqlite";

let db = null;

export function initDb() {
  if (!db) {
    db = SQLite.openDatabaseSync("clipvault.db");
    db.execSync(`
      CREATE TABLE IF NOT EXISTS meta (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        envelope TEXT,
        settings TEXT
      );
      CREATE TABLE IF NOT EXISTS accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        username TEXT NOT NULL DEFAULT '',
        url TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        password_enc TEXT NOT NULL,
        password_iv TEXT NOT NULL
      );
    `);
  }
  return db;
}

export function getMeta() {
  const row = initDb().getFirstSync("SELECT envelope, settings FROM meta WHERE id = 1");
  return row || null;
}

export function setMeta(envelopeJson, settingsJson) {
  initDb().runSync(
    "INSERT INTO meta (id, envelope, settings) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET envelope = excluded.envelope, settings = excluded.settings",
    [envelopeJson, settingsJson]
  );
}

export function listAccountRows() {
  // deliberately selects everything EXCEPT the password columns
  return initDb().getAllSync("SELECT name, username, url FROM accounts ORDER BY name COLLATE NOCASE");
}

export function getAccountRow(name) {
  return initDb().getFirstSync(
    "SELECT name, username, url, notes, password_enc, password_iv FROM accounts WHERE name = ?",
    [name]
  );
}

export function insertAccount(row) {
  initDb().runSync(
    "INSERT INTO accounts (name, username, url, notes, password_enc, password_iv) VALUES (?, ?, ?, ?, ?, ?)",
    [row.name, row.username, row.url, row.notes, row.password_enc, row.password_iv]
  );
}

export function updateAccountRow(oldName, row) {
  initDb().runSync(
    "UPDATE accounts SET name = ?, username = ?, url = ?, notes = ?, password_enc = ?, password_iv = ? WHERE name = ?",
    [row.name, row.username, row.url, row.notes, row.password_enc, row.password_iv, oldName]
  );
}

export function deleteAccountRow(name) {
  initDb().runSync("DELETE FROM accounts WHERE name = ?", [name]);
}

export function countAccounts() {
  return initDb().getFirstSync("SELECT COUNT(*) AS c FROM accounts").c;
}
