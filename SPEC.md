# SPEC.md — ClipVault living requirements

## AI meta-instructions

These instructions govern any AI agent (or human) editing this file:

1. This file is the single source of truth for what ClipVault must do. Code, README, and UI text must trace back to a requirement ID here.
2. Requirement IDs are **permanent**. Never renumber, reuse, or delete an ID. If a requirement is dropped, keep the row and set Status to `Superseded by W-xx` or `Dropped`.
3. New requirements get the next sequential ID (`W-nn`) with Status `Proposed` until accepted in a session.
4. Allowed statuses: `Proposed`, `Planned`, `In progress`, `Done`, `Deferred`, `Superseded`, `Dropped`.
5. Every editing session must append exactly one row to the **end-of-session update log** at the bottom (date UTC, session number, what changed and why). Do not edit old log rows.
6. Never put real passwords, tokens, master passwords, or personal account data in this file — placeholders only.
7. Keep each requirement to one testable sentence. Implementation details belong in README.md unless the requirement is explicitly marked `(impl)`.
8. If two requirements conflict, the more recent update-log entry wins; record the conflict and resolution in that entry.

## Requirements

| ID | Requirement | Status | Notes |
|----|-------------|--------|-------|
| W-01 | The app shall copy any stored account's password to the system clipboard with a single click. | In progress | Implemented via `copy_password`; not yet compiled in this environment. |
| W-02 | The app shall manage multiple accounts (add, edit, delete), each with name, username, password, URL, and notes. | In progress | CRUD in `vault.rs` + `commands.rs`; blank password on edit keeps the old one. |
| W-03 | Access shall be gated by a master password; the app shall start locked. | In progress | `unlock`/`lock` commands; lock screen in `src/index.html`. |
| W-04 | The vault shall be encrypted at rest with AES-256-GCM using a key derived from the master password via Argon2id; no plaintext secrets on disk. | In progress | `vault.rs`; on-disk format is a base64 JSON envelope, never plaintext. |
| W-05 | The clipboard shall be auto-cleared after a configurable TTL (default 30 s), and only if its content is unchanged. | In progress | `clipboard.rs` timer thread; TTL setting in the UI footer (W-05 config). |
| W-06 | The one-click copy path shall never send a password to the frontend JS; in-memory secrets shall be zeroized on lock. | In progress | Backend writes the clipboard directly; `Zeroizing` key in `vault.rs`. Exception: explicit `reveal_password` for manual viewing. |
| W-07 | The app shall be lightweight: Tauri + vanilla JS, no heavy framework, release build optimized for size. | In progress | No npm build step; `opt-level="z"`, LTO, strip in `Cargo.toml`. |
| W-08 | The app shall run on Windows, macOS, and Linux. | Planned | Single cross-platform codebase; needs per-OS testing. |
| W-09 | The user shall be able to lock the vault manually, and re-unlocking shall require the master password. | In progress | Lock button in header. |
| W-10 | The vault shall auto-lock after a configurable idle timeout. | Planned | Not yet implemented. |
| W-11 | The user shall be able to search/filter the account list by name or username. | In progress | Client-side filter in `src/main.js`. |
| W-12 | On first run (no vault file), the app shall offer to create a master password and initialize a new empty vault. | In progress | `needs_setup` command + confirm field on the lock screen. |
| W-13 | The app shall also copy an account's username with one click as a secondary action. | In progress | `copy_username` command + button. |
| W-14 | The app shall surface friendly errors (wrong master password, corrupted vault, duplicate name, missing account) without crashing or leaking secrets. | In progress | Errors returned as strings to the UI and shown in the lock screen / form / toast. |
| W-15 | No secrets shall appear in logs, git history, README.md, SPEC.md, or LLM_PROCESS.md; vault files shall be gitignored. | In progress | `.gitignore` covers `*.enc`; docs use placeholders only. |
| W-16 | The project shall maintain README.md (architecture), SPEC.md (this file), and LLM_PROCESS.md (AI session log). | In progress | All three exist; LLM_PROCESS.md is filled in per session. |
| W-17 | The app shall follow MVVM: the webview frontend (`src/`) is the View, the Tauri commands + `AppState` are the ViewModel, and the domain entities/crypto/rules are the Model; the View shall contain no business logic. | In progress | MVVM over MVC: the webview can only bind to exposed state, so commands expose state instead of handling UI events. |
| W-18 | Concerns shall be separated into distinct, deliberately named layers — persistence (vault file I/O), cryptography (KDF + AES-256-GCM envelope), domain rules, ViewModel state, and UI; networking is out of scope by design (local-only app). | In progress | Adapted from the assignment's "networking" layer: this app has no network by design. |
| W-19 | The project shall ship a built-in test suite runnable via `cargo test` (Rust) and `node --test` (JS), and all tests shall pass on the submitted code. | In progress | |
| W-20 | Test effort shall be split ≈70% Model unit tests, ≈20% data/persistence layer, ≈10% UI/ViewModel. | In progress | |
| W-21 | Model tests shall cover calculations and rules (key derivation, clipboard-TTL clamping, duplicate-name and blank-password-on-edit rules, input validation) plus edge cases (empty vault, wrong master password, corrupted envelope, unicode names/passwords). | In progress | |
| W-22 | Data-layer tests shall cover parsing/mapping round-trips (vault JSON envelope, base64 salt/nonce/ciphertext fields), atomic write-then-rename, and first-run vault creation. | In progress | |
| W-23 | UI/ViewModel tests shall cover UI for a given state (locked screen, empty list, inline errors, toast) and user flows/lifecycle (unlock → search → copy → lock) against a mocked `invoke` bridge. | In progress | |
| W-24 | Async behavior shall be tested: the clipboard auto-clear timer clears only unchanged content and TTL=0 disables clearing; unlock (Argon2 KDF) shall show a busy state and never block the UI. | In progress | No network requests exist, so request cancellation is N/A by design. |
| W-25 | The UI shall be designed, not default: clear hierarchy, a consistent spacing scale, and explicit loading/empty/error states (busy unlock, wrong-password message, empty account list, toast feedback). | In progress | |
| W-26 | Clipboard copy shall work reliably on Linux (Wayland and X11), trying `wl-copy`/`xclip`/`xsel` before arboard, and shall surface clipboard errors in the UI. | In progress | User reported copy not pasting on Arch; fallback chain added, needs desktop verification. |
| W-27 | Each account row shall show "Copy Password" and "Copy Username", or "Copy Email" when the account's username contains '@'. | In progress | `copyLabelFor` in main.js + unit tests. |
| W-28 | A settings screen shall let the user switch theme (light / dark / system) and button size, persisted across restarts. | In progress | localStorage-backed; system theme follows prefers-color-scheme. |
| W-29 | Each account row shall have a "Show" button that reveals the password through the backend (never via list data), in a modal cleared on close. | In progress | `reveal_password` command + pw modal. |
| W-30 | The header lock button shall be labeled "Log out". | In progress | |
| W-31 | Password reveal shall live in the Edit dropdown ("Show password" option) plus an eye toggle next to the password field in the edit form; account rows shall not have a standalone Show button. | Superseded by W-35 | User changed approach after seeing it: eye toggle in the edit form is enough, dropdown removed. |
| W-32 | Settings shall offer a font-size input (range 10–42 px, default 28 px = 2× the original 14 px) that scales all UI text and buttons; the old 3-option button size is removed. | In progress | `parseFontSize` + `--fs` CSS variable, persisted in localStorage. |
| W-33 | The window shall be freely resizable down to a small detached panel (min 280×360), support fullscreen/half-screen via the window manager, and offer an "always on top" toggle; the UI shall adapt to narrow widths. | In progress | `set_always_on_top` command, em-based CSS, wrapping layout. |
| W-34 | Account action buttons shall be equal width/height, laid out in a grid inside the account box that wraps downward, so no button is ever clipped or needs a horizontal scrollbar. | In progress | CSS grid `repeat(auto-fit, minmax(7.5em, 1fr))`, account box is column-direction. |
| W-35 | Password reveal shall be only the eye toggle next to the password field in the edit form (loads the stored password via the backend when editing and the field is blank); no dropdown, no standalone row button. | In progress | `reveal_password` command used by the eye toggle. |
| W-36 | A system clipboard tool shall be a documented dependency: `xclip` on X11, `wl-clipboard` on Wayland (code detects them at runtime and falls back to arboard). | In progress | Added to README prerequisites; user confirmed xclip fixed it on i3. |
| W-37 | The vault shall support a recovery code: generated once at first run (or via Settings for old vaults), shown once, stored only as a key-wrapped blob in the vault envelope; it can reset a forgotten master password. Users are advised to keep it e.g. in their recovery email. A true server-side "recovery email" is intentionally NOT used — the app is local and zero-knowledge. | Dropped | User decided against the recovery feature after implementation. |
| W-38 | The lock screen's master password field shall have an eye toggle to reveal it while typing. | In progress | |
| W-39 | Account deletion shall be confirmed with a custom in-app modal, not the OS `confirm()` dialog. | In progress | |
| W-40 | The project shall ship a designed logo/icon; five candidates are in `logos/`, one to be picked as `src-tauri/icons/icon.png`. | Dropped | User removed the logos/ candidates; the plain generated `icon.png` stays. |
| W-41 | A master password shall be optional: the vault is ALWAYS encrypted at rest with a random DEK (AES-256-GCM); with a master password the DEK is wrapped via Argon2id in the envelope, without one the DEK is stored base64 in the file (screen-peep protection, documented as such). Users can set, change, or remove the master password at any time from Settings; existing v1 vaults still load. | In progress | Envelope v2 with `dek_wrap` plain|argon2id; `has_master_password`/`set_master_password` commands; legacy migration tested. |
| W-42 | Modal popups shall anchor near the control that opened them (dropdown-style, clamped to the window, backdrop click closes), and settings buttons shall have consistent spacing. | In progress | `openNear()` in main.js; `.btn-col` spacing in settings. |
| W-43 | The add/edit account form shall have a generate-password dropdown next to the eye toggle: checkboxes for lowercase/uppercase/numbers/symbols (at least one forced) and a length slider (8–64); Generate fills the password field using crypto-secure randomness. | In progress | `generatePassword` in main.js + unit tests. |
| W-44 | Icon buttons shall use inline SVG icons (Font Awesome-style, vendored — no CDN/emoji), and every checkbox row shall left-align the checkbox with its text beside it. | In progress | eye/eye-off, dice, sliders SVGs; radio rows use a grid with the checkbox flush left and the text following it. |
| W-45 | When the vault has no master password, the "Log out" button shall be hidden (locking is meaningless then), so the lock screen is never shown unprompted. | In progress | `refresh()` toggles the button via `has_master_password`. |
| W-46 | The user shall be able to disable the clipboard auto-clear timer altogether via a "Don't auto-clear clipboard" checkbox (TTL=0), reflected on load. | In progress | Footer checkbox; backend `clear_delay(0)` = no timer (already tested). |

## End-of-session update log

| Session | Date (UTC) | Changes |
|---------|------------|---------|
| 1 | 2026-12-01 | Initial SPEC created with W-01…W-16 after stack decision (Tauri v2 chosen over Python/Tkinter). Most items marked "In progress" because the scaffold was written but could not be compiled inside the sandbox (no system webkit/GTK libs); verification on a real desktop is the next step. |
| 2 | 2026-12-01 | GitHub connected via the session's `github_app` connector; project delivered to `ChimerA1337/ClipVault` on branch `vibe/clipvault-scaffold-2461e3` with a draft PR. No requirement changes. |
| 3 | 2026-12-01 | Fixed `tauri.conf.json` after a desktop run failed: in current Tauri v2 the `withGlobalTauri` option lives under `app`, not `build` (the schema rejects it under `build`). No requirement changes. |
| 4 | 2026-12-01 | Fixed two desktop compile errors: added the required `src-tauri/icons/icon.png` (`generate_context!` panics without it) and explicit lifetimes on the `lock_vault` helper in `commands.rs` (E0106). No requirement changes. |
| 5 | 2026-12-01 | Drafted W-17…W-25 as **Proposed** per the updated assignment (MVVM structure, layer separation, built-in tests with 70/20/10 split and required coverage areas, async/cancellation, designed UI). Presented to the user for review — no app-code changes until accepted. |
| 6 | 2026-12-01 | User approved W-17…W-25. Restructured backend into MVVM layers (model.rs / data.rs / session.rs / view_model.rs, clipboard.rs service); added test suite: 34 Rust tests (16 model, 9 data, 6 session, 3 clipboard) verified passing in-sandbox via a scratch crate, 8 JS UI tests passing via `node --test`; UI busy/error/empty states per W-25. Only the thin Tauri glue (view_model.rs/main.rs) is unverified here — full `cargo test` to run on desktop. |
| 7 | 2026-12-01 | User reported clipboard copy not pasting on Arch (Wayland) and requested UI changes. Added W-26…W-30: Linux clipboard fallback chain (wl-copy/xclip/xsel before arboard), Copy Password / Copy Username-or-Email labels, settings screen (light/dark/system theme + button size, persisted), per-account Show-password button, "Log out" label. JS tests now 11, all passing in-sandbox; Rust suite re-verified (34 passing). |
| 8 | 2026-12-01 | User on X11/i3 still reports no paste (debug steps given: check toast text, `command -v xclip`, `xclip -o` after copy). Added W-31…W-33: Show-password moved into the Edit dropdown + eye toggle in the form, button-size replaced by a 10–42 px font-size setting (default 28) scaling all UI via `--fs`, responsive window (min 280×360, always-on-top toggle). JS tests now 12, all passing. |
| 9 | 2026-12-01 | Clipboard fixed on user's machine — root cause was missing `xclip`; documented as a system dependency (W-36). Layout changes: W-31 superseded by W-35 (eye toggle only, dropdown removed); added W-34 (equal-width buttons in a downward-wrapping grid inside each expanded account box). JS tests 11 passing; Rust unchanged (34 passing). |
| 10 | 2026-12-01 | Added W-37…W-40: recovery code (reset forgotten master password; zero-knowledge — no server email, code stored wrapped in the vault, user keeps it e.g. in their email), login eye toggle (W-38), custom delete-confirm modal replacing `confirm()` (W-39), five logo candidates in `logos/` (W-40). Rust tests now 41 passing (recovery round-trips incl. v1 migration); JS tests 11 passing. |
| 11 | 2026-12-01 | User dropped W-37 (recovery) and W-40 (logos) — removed from code and repo. Added W-41: optional master password; vault always encrypted with a random DEK, password only wraps the DEK (argon2id) and can be set/changed/removed anytime from Settings; legacy v1 vaults still load. Rust tests now 37 passing; JS 11 passing. |
| 12 | 2026-12-01 | Added W-42: settings master-password buttons got a spaced button column; modals changed from centered/bottom overlays to popovers anchored near the triggering button (backdrop click closes). JS tests 11 passing; Rust unchanged (37). |
| 13 | 2026-12-01 | Added W-43: password generator dropdown in the account form (charset checkboxes with at-least-one enforced, length slider 8–64, crypto.getRandomValues). JS tests now 15, all passing. |
| 14 | 2026-12-01 | Added W-44/W-45: emoji buttons replaced with inline SVG icons (eye, eye-off, dice, sliders); checkbox rows left-align boxes / right-align labels; "Log out" hidden when no master password is set (fixes the lock-screen-after-logout bug). JS tests 15 passing; Rust unchanged (37). |
| 15 | 2026-12-01 | Fixed checkbox alignment properly (grid rows: checkbox flush left, text right; base input padding no longer offsets them). Added W-46: "Don't auto-clear clipboard" checkbox (TTL=0 disables the timer). JS tests 15 passing; Rust unchanged (37). |
| 16 | 2026-12-01 | W-44 adjusted per user: every checkbox and its text are now simply left-aligned (grid rows, no right alignment). No code-behavior change. |
