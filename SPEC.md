# SPEC.md — ClipVault Mobile (React Native / Expo)

Living requirements for the mobile app, maintained as it is built. This branch is
the React/Expo rewrite of the project; the desktop (Tauri) version and its SPEC
history live on `main` and earlier branches. The architectural choices are the
same as the desktop version.

## AI meta-instructions

1. New requirements get the next sequential ID (W-01, W-02, …) with Status `Proposed` until accepted in a session.
2. Status values: `Proposed` | `Planned` | `In progress` | `Done` | `Dropped` | `Superseded by W-xx`. Never delete a row; supersede it.
3. When a requirement changes, append a row to the end-of-session update log with the date and what changed.
4. Keep the architecture visible here — a reader should understand the structure before opening an IDE.

## Requirements

| ID | Requirement | Status | Notes |
|----|-------------|--------|-------|
| W-01 | The app shall copy a stored account's password (or username/email) to the system clipboard with one tap, via `expo-clipboard`, with toast feedback. | In progress | Demo copy in `src/App.js`. |
| W-02 | The vault shall always be encrypted at rest (AES-256-CTR + HMAC-SHA256 (encrypt-then-MAC, aes-js 3.x) under a random DEK), stored in SQLite via expo-sqlite as one encrypted envelope row; KDF via PBKDF2-SHA256 (hash.js, Expo-Go-safe) with Argon2 as a dev-build upgrade. | In progress | `src/data/crypto.js`, `src/data/db.js`, `src/data/vault.js`. |
| W-03 | A master password shall be optional: with one, the DEK is KDF-wrapped and the app starts locked; without one, the app opens directly (screen-peep protection only, documented). It can be set/changed/removed in Settings at any time. | Proposed | Same model as the desktop app. |
| W-04 | The clipboard shall auto-clear after a configurable TTL (default 30 s), only if unchanged, and the user can disable auto-clear entirely. | Proposed | expo-clipboard + timer. |
| W-05 | The code shall be organized in MVVM-style layers under `src/`: `model.js` (domain + rules), `data/` (SQLite + crypto + vault store), `ui` in `App.js`; components contain no business logic. | In progress | Layers implemented; viewmodel/ui split lands with screens. |
| W-06 | Tests (jest-expo) shall be split ≈70% model logic, ≈20% data layer, ≈10% UI, covering calculations/rules, parsing/mapping, state changes, edge cases, async/cancellation (auto-clear timer), UI-for-a-given-state, and user flows (unlock → list → copy → lock). All must pass. | In progress | `src/model.test.js` (9 tests) verified in-sandbox; data-layer tests next. | |
| W-07 | The UI shall be designed, not default: clear hierarchy, consistent spacing scale, explicit loading/empty/error states, dark/light theme following the system, and a font-size setting. | Proposed | |
| W-08 | Account forms shall have a password generator dropdown: charset checkboxes (lowercase/uppercase/numbers/symbols, at least one forced) + length slider (8–64), using crypto-secure randomness (expo-crypto). | Proposed | Port `generatePassword` from the desktop app. |
| W-09 | Accounts shall support add/edit/delete with rules: name required, duplicate names rejected, blank password on edit keeps the old one; list is searchable by name/username. | Proposed | Port `model` rules. |
| W-10 | Password reveal shall be an eye toggle in the edit form (never list data). | Proposed | |
| W-11 | The app shall run on Android, iOS and web via Expo Go, and adapt to different phone sizes. | In progress | Expo Go SDK 58 verified by user. |
| W-12 | No failure may crash or silently blank the screen: wrong master password, corrupted vault, and clipboard errors all produce meaningful UI messages. | Proposed | |
| W-13 | No secrets in git or logs; the vault file is gitignored; secrets are never logged. | In progress | `.gitignore` covers `*.enc`, `node_modules/`, `.expo/`. |
| W-14 | README.md shall document the architecture before any IDE is opened. | In progress | Done for the scaffold; update as layers land. |
| W-15 | Build/run instructions for Linux (Mint/Ubuntu/Arch) with Node ≥ 22.13 shall be documented, including the npm-audit/overrides policy (never `--force`). | In progress | README covers it. |

| W-16 | Account storage shall use expo-sqlite (app-sandboxed DB) but secrets shall never be stored in plaintext columns: either one AES-256-GCM-encrypted blob row (desktop envelope approach) or per-field encryption, with the DEK in expo-secure-store (Keychain/Keystore) or KDF-wrapped by the optional master password; Android backups shall exclude the DB (`allowBackup=false` / backup rules), iOS files shall use the default data-protection class. | In progress | Implemented: expo-sqlite, one encrypted envelope row; DEK via expo-secure-store/master password next. SQLCipher only in a dev build (not Expo Go). |

## End-of-session update log

| # | Date | Change |
|---|------|--------|
| 4 | 2026-12-01 | `aes-js@^4.0.0` and `^4.5.0` don't exist on the registry (3.x latest, no GCM) — switched the mobile crypto to AES-256-CTR + HMAC-SHA256 encrypt-then-MAC (aes-js ^3.1.2 + hash.js), envelope fields renamed to iv/wrapIv/wrapCt. `crypto.js` rewritten accordingly. |
| 3 | 2026-12-01 | Implemented SQLite storage (W-16): expo-sqlite `vault` table holds a single AES-256-GCM envelope row (no plaintext secrets); crypto via aes-js + PBKDF2-SHA256 (hash.js) + expo-crypto randomness; model rules ported to `src/model.js` with 9 jest tests (verified passing in-sandbox); App.js wired to the real vault store. Desktop stays on the envelope file (no reason against SQLite there either, but no benefit for a single-blob vault and it would need a migration). |
| 2 | 2026-12-01 | Added W-16 after the user asked whether SQLite is unsafe for storing accounts/passwords: SQLite is safe inside the app sandbox; the risks are plaintext-at-rest, backups and key handling — hence encrypted-blob storage, secure-store DEK, backup exclusion. |
| 1 | 2026-12-01 | SPEC rewritten for the React/Expo app on `mobile/expo`: desktop files (`src/`, `src-tauri/`, `packaging/`) removed from this branch (they remain on `main`); app code moved to `src/`, icon to `assets/`. Same architectural choices as the desktop version: layered model/data/viewmodel/ui, always-encrypted vault, optional master password, auto-clearing clipboard, 70/20/10 test split, designed UI. |
