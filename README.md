# ClipVault

A lightweight desktop application that copies a stored account's password to the
system clipboard with **one click**. Built with **Tauri v2**: a Rust backend
running inside a native webview, and a dependency-free vanilla HTML/CSS/JS
frontend (no npm build step). Secrets live in an encrypted vault file on disk —
never in plaintext.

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

Networking is intentionally absent: the app is local-only by design, so the
assignment's "networking" concern maps to the data layer (persistence + crypto).

## File map — what each file is responsible for

| File | Responsibility |
|---|---|
| `src/index.html` | DOM skeleton: lock screen, account list, settings screen, add/edit modal (password field with eye toggle), toast. |
| `src/main.js` | View logic as an ES module. Pure, exported helpers (`filterAccounts`, `screenFor`, `parseTtl`, `copyToastMessage`, `buildEntry`) are unit-tested; DOM wiring lives in `init()`, which only runs inside the Tauri webview. |
| `src/main.test.mjs` | UI/ViewModel tests (`node --test`): state→screen mapping, search filtering, TTL parsing, toast text, form→entry mapping. |
| `src/styles.css` | Themes (dark default, light, system via `prefers-color-scheme`), em-based scaling driven by the `--fs` font-size setting, spacing scale, busy/empty/error states, toast, responsive wrapping layout. |
| `src/package.json` | Marks `src/` as ES modules so Node can run the tests; no dependencies. |
| `src-tauri/Cargo.toml` | Rust dependencies; release profile tuned for a small binary (`opt-level = "z"`, LTO, strip). |
| `src-tauri/build.rs` | Runs `tauri-build`. |
| `src-tauri/tauri.conf.json` | App metadata, window size (resizable, min 280×360 so it can be a small detached panel), `frontendDist: ../src`, `app.withGlobalTauri: true` (exposes `window.__TAURI__`). |
| `src-tauri/capabilities/default.json` | Tauri v2 capability granting the main window `core:default`. |
| `src-tauri/icons/icon.png` | Default icon — required by `tauri::generate_context!()`. |
| `src-tauri/src/main.rs` | Entry point; wires the layers (creates `VaultStore` path, `AppState`, registers commands). |
| `src-tauri/src/view_model.rs` | Tauri command handlers — thin wrappers over `Session`/`clipboard`. |
| `src-tauri/src/session.rs` | `Session`: unlock/lock, key + salt + decrypted vault in memory (zeroized on lock), CRUD orchestration with persistence after each mutation. |
| `src-tauri/src/model.rs` | Domain model: `Entry`, `AccountInfo`, `DomainError`, `Vault` with all business rules. |
| `src-tauri/src/data.rs` | Data layer: Argon2id KDF, AES-256-GCM, base64 envelope parsing/mapping, `VaultStore` (load/create/save, atomic writes). |
| `src-tauri/src/clipboard.rs` | Clipboard service: on Linux tries `wl-copy`/`xclip`/`xsel` before arboard (Wayland-safe), plus pure helpers (`clear_delay`, `should_clear`) covered by tests. |
| `README.md` | This file. |
| `SPEC.md` | Living requirements (W-01…W-25) with AI meta-instructions and a session update log. |
| `LLM_PROCESS.md` | Running log of AI/LLM working sessions. |

## How the layers connect

**One-click copy (W-01):** View click → `invoke("copy_password", { name })` — only
the account *name* crosses the bridge → ViewModel locks the session → `Session`
reads the decrypted entry → `clipboard::copy_with_ttl` writes the OS clipboard
and starts the auto-clear timer → View shows a toast with the TTL.

**Unlock (W-03/W-04):** View → `invoke("unlock", { master })` → `Session::unlock`
→ `VaultStore::load` (Argon2id from the stored salt, AES-256-GCM decrypt) or
`create` on first run → key/vault kept in memory only. The View shows a busy
state while the KDF runs, so the UI never freezes (W-24).

**Every mutation** (add/update/delete) re-encrypts with a fresh nonce and writes
atomically (temp file + rename). **Lock** drops and zeroizes the key and plaintext.

## Security model

- At rest: `vault.enc` is a JSON envelope `{version, kdf, salt, nonce, ciphertext}`, all base64 — never plaintext.
- In memory: key wrapped in `Zeroizing<[u8; 32]>`; `Vault` deliberately has no `Debug` impl so secrets can't leak into logs via `{:?}`.
- Clipboard: the copy path is executed by the Rust backend (the password never enters the webview JS), and the clipboard auto-clears after a configurable TTL (default 30 s), only if unchanged. On Linux the write/read goes through `wl-copy`/`xclip`/`xsel` when available, falling back to arboard.
- No secrets in git/logs/docs; `*.enc` is gitignored.
- **Optional master password (W-41)**: the vault payload is *always* AES-256-GCM-encrypted with a random data-encryption key (DEK). If you set a master password, the DEK is wrapped with an Argon2id-derived key inside `vault.enc` and the app starts locked; if you don't, the DEK is stored base64 in the file — that still encrypts the file at rest, but only protects against someone *reading the file*, not against someone opening the app (the threat model here is shoulder-surfing, not disk theft). You can set, change, or remove the master password at any time in Settings → Master password; old vaults keep working.

## Running and building

Prerequisites: Rust stable, Tauri v2 OS deps (on Arch: `sudo pacman -S --needed
webkit2gtk-4.1 base-devel curl wget file openssl appmenu-gtk-module
libappindicator-gtk3 librsvg xdotool cargo-tauri`, plus rustup), **plus a
clipboard tool**: `xclip` on X11 or `wl-clipboard` on Wayland
(`sudo pacman -S xclip` / `sudo pacman -S wl-clipboard`) — the app uses these to
own the clipboard; without them it falls back to arboard, which is unreliable on
Wayland. Then:

```bash
cd src-tauri
cargo tauri dev     # dev run
cargo build --release   # standalone binary at target/release/clipvault
cargo tauri build   # same binary + bundling (only if bundle.active is enabled)
```

## Installing as a desktop app (Arch / i3 / dmenu)

The release binary is self-contained and can be run from any directory (the vault
path comes from the OS app-data dir, not the cwd):

```bash
cd src-tauri
cargo build --release
install -Dm755 target/release/clipvault ~/.local/bin/clipvault   # ~/.local/bin is on PATH

# register a menu entry so dmenu finds it:
mkdir -p ~/.local/share/applications ~/.local/share/icons/hicolor/128x128/apps
cp packaging/clipvault.desktop ~/.local/share/applications/
install -Dm644 icons/icon.png ~/.local/share/icons/hicolor/128x128/apps/clipvault.png
update-desktop-database ~/.local/share/applications 2>/dev/null || true
```

Then run `clipvault` from a terminal, or pick **ClipVault** in dmenu
(`dmenu_run`). To make a full installer instead (AppImage/.deb with desktop
entry included), set `bundle.active = true` and add bundle icons, then
`cargo tauri build`.

## Tests

```bash
cd src-tauri && cargo test   # model (16) + data (9) + session (6) + clipboard (3) = 34 tests
cd src && node --test        # 8 UI/ViewModel tests
```

Split per W-20: ≈70% model+session logic, ≈20% data layer, ≈10% UI (JS).

## Project layout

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
