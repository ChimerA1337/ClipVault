# SPEC.md — ClipVault Mobile (React Native / Expo)

Living requirements for the app, maintained as it is built. Desktop (Tauri)
version and its SPEC history live on `main`.

## AI meta-instructions

1. New requirements get the next sequential ID (W-01, W-02, …) with Status `Proposed` until accepted in a session.
2. Status values: `Proposed` | `Planned` | `In progress` | `Done` | `Dropped` | `Superseded by W-xx`. Never delete a row; supersede it.
3. When a requirement changes, append a row to the end-of-session update log with the date and what changed.
4. Keep the architecture visible here — a reader should understand the structure before opening an IDE.

## Requirements

| ID | Requirement | Status | Notes |
|----|-------------|--------|-------|
| W-01 | Copy any stored account's password to the system clipboard with a single click. | In progress | `copySecret` → `expo-clipboard`. |
| W-02 | Manage multiple accounts (add/edit/delete) with name, username, password, URL, notes. | In progress | `VaultStore` CRUD + AccountFormScreen; delete is confirmed via a dialog. |
| W-03 | Access optionally gated by a master password; app starts locked if set; when set, the SQLite DB encrypts passwords; when not, skip the lock screen. | In progress | `dekWrap` plain\|sha256 in `meta`; per-row encrypted `password_enc`/`password_iv`; KDF per envelope `iter`. |
| W-04 | Settings page: font size, theme light/dark/system (default system), add/change/remove master password (remove only when set, add only when not set), auto-lockout timer. | In progress | SettingsScreen; settings persisted in SQLite `meta`. |
| W-05 | Use the best applicable encryption. | In progress | Random DEK; AES-256-CTR + HMAC-SHA256 encrypt-then-MAC per row (Expo-Go-safe). DEK wrapped under KEK = SHA-256(salt‖master) — a fast verifier so unlock is ~instant (legacy PBKDF2 vaults readable via `iter`, auto-migrated on unlock). Argon2/AES-GCM = dev-build upgrade. |
| W-06 | The database shall be SQLite. | In progress | expo-sqlite (`clipvault.db`). |
| W-07 | Clipboard auto-clears after a configurable TTL (default 30 s), only if unchanged; a checkbox disables auto-clear entirely. | In progress | `clearDelay`/`shouldClear` tested. |
| W-08 | The one-click copy path never sends a password to the frontend; in-memory secrets zeroized on lock. | In progress | `readSecret` goes straight to the clipboard service and is the only reader; the viewmodel no longer exposes any password-reading action; `zeroize` on lock. |
| W-09 | Manual lock via a "Log out" button; re-unlock requires the master password. | In progress | Hidden when no master password (W-34). |
| W-10 | Auto-lock after a configurable idle timeout. | In progress | ViewModel timer, resets on activity. |
| W-11 | Search/filter the account list by name or username. | In progress | HomeScreen search. |
| W-12 | On first run (no vault), offer to create a master password and initialize an empty vault. | In progress | LockScreen first-run mode. |
| W-13 | Copy an account's username with one click as a secondary action next to "Copy password". | In progress | AccountRow second button. |
| W-14 | Friendly errors (wrong master password, corrupted vault, duplicate name, missing account) without crashing or leaking secrets — via forms/toasts. | In progress | Toast + inline error texts. |
| W-15 | No secrets in logs/git/README/SPEC/LLM_PROCESS; vault files gitignored. | In progress | `*.db`, `*.enc` in .gitignore. |
| W-16 | Maintain README.md (architecture), SPEC.md (this file), LLM_PROCESS.md (AI session log). | In progress | All three at repo root. |
| W-17 | Follow MVVM. | In progress | UI ↔ viewmodel (context) ↔ model/data/service. |
| W-18 | Concerns separated into deliberately named layers: persistence, transformation, state, UI. | In progress | `src/{model,data,viewmodel,ui,service}`. |
| W-19 | Test effort split ≈70% model, ≈20% data layer, ≈10% UI. | In progress | 19 model + 7 data + 3 clipboard + 11 UI tests (model-heavy by design). |
| W-20 | Model tests cover calculations/rules, edge cases (empty vault, wrong master, corrupted envelope, unicode). | In progress | model.test.js + vault.test.js. |
| W-21 | Data-layer tests cover parsing/mapping round-trips, first-run creation, CRUD persistence, corrupted vault. | In progress | vault.test.js (db mocked in-memory). |
| W-22 | UI tests cover UI for a given state (locked, empty list, errors, toast) and flows (unlock → search → copy → lock) against a mocked bridge. | In progress | ui.test.js with mocked context. |
| W-23 | Async tested: auto-clear timer clears only unchanged content, TTL=0 disables; unlock shows busy state and never blocks UI. | In progress | clipboard.test.js; busy flag on LockScreen. |
| W-24 | Designed UI: hierarchy, consistent spacing, explicit loading/empty/error states. | In progress | Dark/light themes, toast, empty state, busy button. |
| W-25 | Clipboard copy works reliably on the most popular mobile OSes. | In progress | expo-clipboard (iOS/Android/web). |
| W-26 | Rows show "Copy Password" and "Copy Username"/"Copy Email" when username contains '@'. | In progress | `copyLabelFor` + UI test. |
| W-27 | Settings: theme (light/dark/system) and button size, persisted across restarts. | In progress | Persisted in SQLite meta. |
| W-28 | Edit button opens a dropdown menu to edit name/username/password/etc. | Superseded | User: one-entry dropdown is noise — AccountRow Edit now goes straight to the account form. |
| W-29 | Password reveal lives in the Edit dropdown ("Show password") + eye toggle in the edit form; no standalone Show button on rows. | Superseded | User changed their mind: reveal is ONLY the eye toggle in the edit/lock forms (Edit ▾ now just "Edit account"); the viewmodel's readPassword action was removed entirely. |
| W-30 | Action buttons equal width/height in a grid wrapping downward inside the account box; responsive; no clipping. | In progress | `flexWrap` grid, flexBasis 45%. |
| W-31 | Lock screen master password field has an eye toggle. | In progress | LockScreen. |
| W-32 | Add/edit form has a generate-password dropdown next to the eye: charset checkboxes (≥1 forced) + length slider (8–64), crypto-secure. | In progress | `generatePassword` + tests. |
| W-33 | Icon buttons use vendored vector icons (Ionicons via @expo/vector-icons, no CDN/emoji); checkbox rows left-aligned. | In progress | Ionicons everywhere; rows are icon+text flex rows. |
| W-34 | When no master password is set, "Log out" is hidden. | In progress | `hasMaster()` conditional. |
| W-35 | Popups adapt to screen size: anchored near trigger, flip upward when no room below, clamped, scrollable — never clipped. | In progress | `measureInWindow` + flip in AccountRow/AccountFormScreen. |
| W-36 | Minimal scrolling; new pages where reasonable; account list on one page. | In progress | Home/Settings/AccountForm are separate screens; FlatList. |

## End-of-session update log

| # | Date | Change |
|---|------|--------|
| 1 | 2026-12-01 | SPEC rewritten for the React/Expo app (desktop SPEC history on `main`). |
| 2 | 2026-12-01 | W-16 storage decision: SQLite safe in app sandbox; secrets only in encrypted columns; backup exclusion. |
| 3 | 2026-12-01 | SQLite storage implemented (expo-sqlite envelope row); later revised to per-row encrypted passwords. |
| 4 | 2026-12-01 | Crypto switched to AES-256-CTR + HMAC-SHA256 (aes-js 3.x has no GCM; 4.x doesn't exist). |
| 16 | 2026-12-01 | User hit `eas.json is not valid: build.production.android.buildType must be [apk, app-bundle]` — fixed to `app-bundle` (preview `apk` was already valid); README note updated. |
| 17 | 2026-12-01 | Docs: README gained an APK download/install troubleshooting section for hardened phones (GrapheneOS) — universal preview APKs are ~70–90MB by design; a download stuck at full size is the finalize step (storage headroom ~3x APK size, browser Files-and-media permission, battery restriction/background suspension); check Downloads in a file manager, or download on PC and `adb install`/`adb push`. |
| 15 | 2026-12-01 | Permanent install path added: committed `eas.json` (preview = APK, production = AAB), `android.versionCode` + `allowBackup: false` in app.json (DB excluded from Android backups, closing the W-15 backup note), `/android` `/ios` gitignored for local prebuild, README gained an "Installing on your phone permanently" section with EAS Build and local `expo run:android` instructions. |
| 14 | 2026-12-01 | User round: last scrollbar annoyance — all controls made ~1.5x roomier relative to their text: inputs now fs*2.1–2.5 tall (lock min 56px), eye/mini buttons match, account-row action buttons minHeight fs*2.0 + padding fs*0.55, settings numInput/input fs*2.3, search + icon buttons fs*2.1, save/gen/small/dialog buttons fs-scaled padding, generator steppers fs*2.1, notes field minHeight fs*3.2. Input text stays fs*0.6 with scrollEnabled={false} on every single-line field. |
| 13 | 2026-12-01 | User round: (1) input text made smaller (fs*0.6 on all TextInputs) + scrollEnabled={false} — no more scrollbars; (2) new ConfirmDialog — the trash button now asks "Delete <name>?" (backdrop/Cancel = abort, red Delete = confirm) before deleteAccount runs; (3) more tests: +7 model edge cases (NaN clamps hardened to 0, font-size clamping/trimming, unicode duplicates, generator determinism/NaN/single-charset) and +7 UI tests (empty state, search filter, direct Edit, delete-confirm flow, wrong-password error, eye toggle, settings radios/master actions) — 22 pure tests verified in-sandbox, UI suite now 11. |
| 12 | 2026-12-01 | User round: (1) single-line inputs got scrollEnabled={false} so no inner scrollbar can appear (notes field stays scrollable, it is multiline); (2) Edit button on a row now opens the edit form directly — the one-entry Edit ▾ dropdown was removed (W-28 superseded; Popover still used by the generator, W-35); (3) settings page measures the keyboard height (Keyboard listener) and scrolls to end + adds paddingBottom = keyboard height, so the master-password Save/Cancel are always just above the keyboard; (4) generator length −/+ are now proper boxed buttons (fs*1.7 square, 2px border — red/t.danger for minus, green/t.ok for plus, new palette key). |
| 11 | 2026-12-01 | Fast login: KDF is now a single SHA-256(salt + master) verifier wrapping the random DEK (KDF_ITERATIONS=1, `dekWrap` "sha256", per-envelope `iter` keeps legacy PBKDF2 vaults readable and auto-migrates them on unlock) — unlock is one hash + one AES decrypt. Generator crash fixed (metro default-wrap of expo-crypto + globalThis.crypto/Math.random fallbacks, try/catch toast); same unwrap+fallback added to crypto.js randomBytes. "Show password" removed from Edit ▾ (eye in form only; viewmodel readPassword removed — W-29 superseded). Input scrollbars fixed (taller inputs: lock 52px, form/settings fs*1.9–2.1, textAlignVertical center). Settings scroll view got paddingBottom 160 so Save/Cancel are reachable with the keyboard up. 15 pure tests re-verified in-sandbox; crypto round-trip re-verified against node:crypto. |
| 10 | 2026-12-01 | User round: `expo start --clear` doesn't clear app data (README now documents `adb shell pm clear host.exp.exponent`); old 100k-iteration vaults made login slow — the app now transparently re-wraps them at 20k iterations on next successful unlock (stored per-envelope); eye-button misalignment fixed by moving the row margin off the input and centering the button (lock screen + account form). |
| 9 | 2026-12-01 | User-reported bugfix round: (1) lock-screen inputs fixed-height + KeyboardAvoidingView so the Create/Unlock button is never covered; (2) real light theme via a palette hook (`src/ui/theme.js`) applied to every screen; (3) generator now uses expo-crypto (Hermes has no globalThis.crypto) — generatePassword is async; (4) Edit/generator popups are backdrop-closable Popover component (tap outside closes, flips up, clamps, scrolls); (5) default font 22; (6) button-size option removed — buttons scale with font size; (7) bigger back buttons; (8) fixed logout bug: needsSetup cleared after first unlock so the lock screen never offers 'create vault' again; PBKDF2 iterations now 20k for new vaults (stored per-envelope; legacy 100k vaults still open) to speed up unlock on phones. 15 pure tests re-verified in-sandbox. |
| 8 | 2026-12-01 | Fixed ERESOLVE after `expo install --fix`: SDK 58 pins react to exactly 19.3.0, so react-test-renderer must be pinned to the same exact version (now 19.3.0); also aligned jest (~30.5.2) and @expo/vector-icons (^15.0.2) to SDK 58 expectations. README documents the re-sync one-liner. Audit now reports 0 vulnerabilities. |
| 7 | 2026-12-01 | Second `npm test` round: `pbkdf2` named import undefined in the installed hash.js — replaced with a hand-rolled PBKDF2-HMAC-SHA256 in crypto.js (verified byte-identical to node:crypto pbkdf2Sync in-sandbox); UI tests switched from @testing-library screen/render-queries to react-test-renderer (bundled with jest-expo), dep removed. 20/26 before, targeting 26/26. |
| 6 | 2026-12-01 | User's `npm test` caught two bugs, both fixed: (1) hash.js API misuse in crypto.js — now `pbkdf2.sha256(...)`, `sha256().update().digest()`, `hmac(sha256, key).update().digest()` via named imports; (2) ui.test.js used the stubbed `screen` export — now uses `render()`'s returned queries. 18/26 passed before the fix; model+clipboard suites were green. |
| 5 | 2026-12-01 | Full rebuild of the app per the final assignment text: MVVM layers under src/, SQLite with per-row encrypted passwords, optional master password, auto-lock, settings page, generator, dropdowns, responsive popups; tests 12 model + 7 data + 4 UI (15 pure tests verified in-sandbox); W-01…W-36 above. |
