# ClipVault

A lightweight desktop application that copies a stored account's password to the
system clipboard with **one click**. Built with **Tauri v2**: a Rust backend
running inside a native webview, and a dependency-free vanilla HTML/CSS/JS
frontend (no npm build step). Secrets live in an encrypted vault file on disk —
never in plaintext.

Two layouts are available in Settings: the default **list** (full rows) and **compact** — square account boxes with the name (initials if it doesn't fit) and copy-password / copy-username / edit icons that appear on hover, with 3/4/5 boxes per row configurable.

## Branches

- `main` — this README; kept otherwise empty
- `desktop` — the desktop app (all application code, full README and SPEC.md)
- `mobile/expo` — the mobile (Expo) app

## Features

- One-click copy of a stored password (or username) to the clipboard
- Vault always **AES-256-GCM encrypted at rest**; optional master password (Argon2id key wrapping) that locks the app on start
- Clipboard **auto-clears on a timer** (default 30 s, only if unchanged)
- Built-in password generator
- List and compact layouts, dark / light / system themes
- Local-only by design — no networking

## Architecture: MVVM

```
┌──────────────────────────────────────────────────┐
│  View — src/ (renders inside the webview)        │
│  index.html · styles.css · main.js               │
│  Renders state, calls the backend only via       │
│  invoke(); contains no business logic.           │
│  main.test.mjs — UI/ViewModel tests (node --test)│
└───────────────────────┬──────────────────────────┘
                        │  Tauri IPC (invoke, JSON args)
┌───────────────────────▼──────────────────────────┐
│  ViewModel — src-tauri/src/view_model.rs         │
│  AppState + #[tauri::command] handlers: the ONLY │
│  bridge between View and secrets; thin wrappers  │
│  over Session.                                   │
│  session.rs — Session: unlock/lock lifecycle,    │
│  CRUD orchestration, in-memory key handling      │
├──────────────────────────────────────────────────┤
│  Model — src-tauri/src/model.rs                  │
│  Entry / AccountInfo / DomainError, Vault (pure  │
│  domain CRUD + rules: duplicate names, blank-    │
│  password-on-edit keeps old, TTL clamping)       │
│  Data — src-tauri/src/data.rs                    │
│  Argon2id key derivation, AES-256-GCM encrypt/   │
│  decrypt, base64 envelope, VaultStore with       │
│  atomic write-then-rename persistence            │
│  Service — src-tauri/src/clipboard.rs            │
│  Clipboard write + timed auto-clear (clears only │
│  if content unchanged; TTL=0 disables)           │
├──────────────────────────────────────────────────┤
│  main.rs — wiring only: builds AppState,         │
│  registers commands, window lives in             │
│  tauri.conf.json (+ capabilities/, icons/)       │
└───────────────────────┬──────────────────────────┘
                        ▼
        OS layer: app-data dir (vault.enc), system clipboard
```

## Security model

- At rest: `vault.enc` is a JSON envelope `{version, kdf, salt, nonce, ciphertext}`, all base64 — never plaintext.
- In memory: key wrapped in `Zeroizing<[u8; 32]>`; `Vault` deliberately has no `Debug` impl so secrets can't leak into logs via `{:?}`.
- Clipboard: the copy path is executed by the Rust backend (the password never enters the webview JS), and the clipboard auto-clears after a configurable TTL, only if unchanged. On Linux the write/read goes through `wl-copy`/`xclip`/`xsel` when available, falling back to arboard.
- No secrets in git/logs/docs; `*.enc` is gitignored.
- **Optional master password**: the vault payload is *always* AES-256-GCM-encrypted with a random data-encryption key (DEK). If you set a master password, the DEK is wrapped with an Argon2id-derived key inside `vault.enc` and the app starts locked; if you don't, the DEK is stored base64 in the file — that still encrypts the file at rest, but only protects against someone *reading the file*, not against someone opening the app (the threat model here is shoulder-surfing, not disk theft). You can set, change, or remove the master password at any time in Settings → Master password; old vaults keep working.

## Running and building

Prerequisites: Rust stable (rustup), plus Tauri v2 OS deps and **a clipboard
tool** (`xclip` on X11 / `wl-clipboard` on Wayland — without them the app falls
back to arboard, which is unreliable on Wayland).

- **Arch**: `sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file
  openssl appmenu-gtk-module libappindicator-gtk3 librsvg xdotool xclip`
- **Debian / Ubuntu / Linux Mint**: `sudo apt install -y build-essential curl
  wget file libssl-dev libwebkit2gtk-4.1-dev libgtk-3-dev
  libayatana-appindicator3-dev librsvg2-dev xclip`

Then, on the `desktop` branch:

```bash
cd src-tauri
cargo tauri dev     # dev run
cargo tauri build   # release binary in target/release
```

## Tests

```bash
cd src-tauri && cargo test   # Rust: model + data + session + clipboard tests
cd src && node --test        # UI/ViewModel tests
```

## Project layout (on the `desktop` branch)

```
ClipVault/
├── README.md · SPEC.md · LLM_PROCESS.md · .gitignore
├── src/
│   ├── index.html · main.js · main.test.mjs · styles.css · package.json
└── src-tauri/
    ├── Cargo.toml · Cargo.lock · build.rs · tauri.conf.json
    ├── capabilities/default.json
    ├── icons/icon.png
    └── src/
        ├── main.rs          (wiring)
        ├── view_model.rs    (commands — Tauri glue)
        ├── session.rs       (ViewModel state machine)
        ├── model.rs         (domain + rules + tests)
        ├── data.rs          (crypto + persistence + tests)
        └── clipboard.rs     (clipboard service + tests)
```

Vault data lives outside the repo at the OS app-data dir
(e.g. `~/.local/share/com.clipvault.app/clipvault/vault.enc` on Linux).
