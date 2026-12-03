// SQLite storage layer (expo-sqlite). IMPORTANT (SPEC W-16): the database file
// is app-sandboxed, but secrets are never stored in plaintext columns — the only
// row holds the AES-256-GCM-encrypted envelope blob.
import * as SQLite from "expo-sqlite";

const db = SQLite.openDatabaseSync("clipvault.db");

export function initDb() {
  db.execSync(
    "CREATE TABLE IF NOT EXISTS vault (id INTEGER PRIMARY KEY CHECK (id = 1), envelope TEXT NOT NULL);"
  );
}

export function loadEnvelope() {
  initDb();
  const row = db.getFirstSync("SELECT envelope FROM vault WHERE id = 1");
  return row ? row.envelope : null;
}

export function saveEnvelope(envelopeJson) {
  initDb();
  db.runSync(
    "INSERT INTO vault (id, envelope) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET envelope = excluded.envelope",
    [envelopeJson]
  );
}
