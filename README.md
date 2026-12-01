# ClipVault

A lightweight desktop application that copies a stored account's password to the
system clipboard with **one click**. Built with **Tauri v2**: a Rust backend
running inside a native webview, and a dependency-free vanilla HTML/CSS/JS
frontend. Secrets live in an encrypted vault file on disk — never in plaintext.

## Architecture at a glance

```
┌────────────────────────────────────────────────┐
│  src/  — frontend (renders inside the webview) │
│  index.html · styles.css · main.js             │
│  Draws the UI; calls the backend only through  │
│  Tauri's invoke() command bridge.              │
└───────────────────────┬────────────────────────┘
                        │  Tauri IPC (JSON command calls, args validated in Rust)
┌───────────────────────▼────────────────────────┐
│  src-tauri/src/commands.rs                     │
│  #[tauri::command] handlers — the ONLY bridge  │
│  between the UI and the secrets.               │
├────────────────────────────────────────────────┤
│  src-tauri/src/vault.rs                        │
│  VaultState: Argon2id master-key derivation,   │
│  AES-256-GCM encrypt/decrypt, account CRUD,    │
│  atomic writes to vault.enc                    │
│  src-tauri/src/clipboard.rs                    │
│  Clipboard write + background timer that      │
│  auto-clears the clipboard after a TTL         │
├────────────────────────────────────────────────┤
│  src-tauri/src/main.rs — entry point: builds    │
│  AppState, registers commands, window config   │
│  lives in src-tauri/tauri.conf.json            │
└───────────────────────┬────────────────────────┘
                        ▼
        OS layer: app-data dir (vault.enc), system clipboard
```

## File map — what each file is responsible for

| File | Responsibility |
|---|---|
| `src/index.html` | DOM skeleton: lock screen, account list, add/edit modal, toast. |
| `src/main.js` | All UI logic. Talks to Rust exclusively via `invoke(...)`; holds no secrets (except the master password field while typing). |
| `src/styles.css` | Dark, compact styling. No framework. |
| `src-tauri/Cargo.toml` | Rust dependencies; release profile tuned for a small binary (`opt-level = "z"`, LTO, strip). |
| `src-tauri/build.rs` | Runs `tauri-build` (codegen for the config/context). |
| `src-tauri/tauri.conf.json` | App metadata, window size, `frontendDist: ../src`, and `app.withGlobalTauri: true` so the frontend can use `window.__TAURI__.core.invoke`. |
| `src-tauri/capabilities/default.json` | Tauri v2 permission capability granting the main window `core:default`. |
| `src-tauri/icons/icon.png` | Default app/window icon — required by `tauri::generate_context!()` even when bundling is off. |
| `src-tauri/src/main.rs` | Entry point. Creates the vault path in the OS app-data dir, wraps `VaultState` in a `Mutex` inside `AppState`, registers all commands. |
| `src-tauri/src/commands.rs` | Tauri command handlers. Thin layer: lock the state, delegate to `vault`/`clipboard`, map errors to strings. |
| `src-tauri/src/vault.rs` | Core domain logic. `Entry`/`AccountInfo` types, key derivation (Argon2id), authenticated encryption (AES-256-GCM), CRUD, lock/unlock, atomic persistence. |
| `src-tauri/src/clipboard.rs` | Writes text to the OS clipboard and spawns a timer thread that clears it after the TTL — but only if the clipboard still holds the same text. |
| `README.md` | This file: architecture overview. |
| `SPEC.md` | Living requirements (W-01, W-02, …) with AI meta-instructions and a session update log. |
| `LLM_PROCESS.md` | Running log of AI/LLM working sessions on this project. |

## How the layers connect

**One-click copy flow** (the core feature, W-01):

1. User clicks "Copy PW" on an account row in `src/main.js`.
2. Frontend calls `invoke("copy_password", { name })` — only the account *name* crosses the bridge, never a password.
3. `commands::copy_password` locks `AppState`, fetches the decrypted entry from `VaultState` in memory, reads the current clipboard TTL.
4. `clipboard::copy_with_ttl` writes the password to the OS clipboard and starts a timer thread.
5. After the TTL the timer clears the clipboard, unless the user has copied something else in the meantime.
6. The frontend shows a toast: "Copied — clipboard clears in Ns".

**Unlock flow** (W-03/W-04):

1. `main.rs` setup computes `<app-data-dir>/clipvault/vault.enc` and constructs the locked `VaultState`.
2. Frontend calls `invoke("unlock", { master })` (on first run `needs_setup` is true and the UI asks to confirm the new master password).
3. `VaultState::unlock` derives a 256-bit key with Argon2id (random 16-byte salt), decrypts `vault.enc` with AES-256-GCM, and keeps key + plaintext entries in memory only. A wrong password fails authentication and returns "wrong master password or corrupted vault".
4. Every mutation (add/update/delete) re-encrypts with a fresh nonce and writes atomically (temp file + rename).

**Lock flow**: `commands::lock` drops the key and decrypted data; in-memory buffers are `Zeroizing` so they are wiped on drop.

## Security model

- **At rest**: `vault.enc` is a JSON envelope `{version, kdf, salt, nonce, ciphertext}` — all crypto material base64-encoded; the payload is AES-256-GCM ciphertext. No plaintext secrets ever hit disk, git, or logs.
- **In memory**: the master key is wrapped in `Zeroizing<[u8; 32]>`; `lock()` wipes key and plaintext entries.
- **Clipboard hygiene**: passwords are written to the clipboard by the Rust backend (the copy path never sends a secret to the webview JS), and the clipboard is auto-cleared after a configurable TTL (default 30 s). The clear only happens if the clipboard content is unchanged, so it never wipes something the user copied afterwards.
- **First run**: if no vault file exists, the first unlock creates one with a fresh salt (W-12).
- Editing an account with a blank password field keeps the existing password.

## Running and building

Prerequisites: Rust stable plus Tauri v2's OS dependencies
(see the [Tauri v2 prerequisites guide](https://v2.tauri.app/start/prerequisites/);
on Debian/Ubuntu: `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libsoup-3.0-dev`, …),
then `cargo install tauri-cli`.

```bash
cd src-tauri
cargo tauri dev     # hot-reload dev run (frontend has no build step)
cargo tauri build   # release binary / installer (add bundle icons first)
```

The frontend is plain files in `src/` — there is no npm/webpack step, which keeps
the whole project lightweight.

## Project layout

```
ClipVault/
├── README.md                  ← you are here
├── SPEC.md                    ← living requirements (W-xx)
├── LLM_PROCESS.md             ← AI session log
├── .gitignore
├── src/                       ← frontend (no build step)
│   ├── index.html
│   ├── main.js
│   └── styles.css
└── src-tauri/                 ← Rust backend
    ├── Cargo.toml
    ├── build.rs
    ├── tauri.conf.json
    ├── capabilities/default.json
    └── src/
        ├── main.rs
        ├── commands.rs
        ├── vault.rs
        └── clipboard.rs
```

Vault data is stored outside the repo, at the OS app-data dir
(e.g. `~/.local/share/com.clipvault.app/clipvault/vault.enc` on Linux),
and `*.enc` is gitignored regardless.
