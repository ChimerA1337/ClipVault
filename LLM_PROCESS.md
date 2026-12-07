# LLM_PROCESS.md — running log of AI/LLM interactions

Purpose: evidence that the AI's output was engaged with, not just accepted.
One section per working session. For each session record:

- **Task given to the AI** — what was asked.
- **What the AI produced** — what it actually generated.
- **What I kept / changed** — user edits, rejections, rework.
- **Observations** — where the AI helped and where it fell short.

The user maintains this file; the AI may append its own session entries.
Never put real passwords, master passwords, or account credentials in this file.

---

## Session 1 — 2026-12-01 — stack choice + initial scaffold

- **Task given to the AI:** Design a lightweight desktop app that copies passwords
  for the user's own accounts to the clipboard with one click; recommend a stack;
  then create `README.md` (architecture), `SPEC.md` (living requirements with IDs
  W-01…, AI meta-instructions, end-of-session update log), and `LLM_PROCESS.md`
  (this file).
- **What the AI produced:** A stack comparison (recommended Python + Tkinter for
  minimal footprint; also listed Go, Tauri, Electron-with-a-warning). After the
  choice, a full Tauri v2 scaffold: Rust backend (`main.rs`, `commands.rs`,
  `vault.rs` with Argon2id + AES-256-GCM, `clipboard.rs` with timed auto-clear),
  vanilla JS frontend (`index.html`, `main.js`, `styles.css`), Tauri config, and
  the three docs.
- **What I kept / changed:** Chose **Tauri** over the AI's Python/Tkinter
  recommendation (wanted a single native binary with a modern UI). Otherwise kept
  the scaffold as produced.
- **Observations:** Helped — the security design (backend-only clipboard writes,
  auto-clear-if-unchanged, atomic vault writes, zeroized key) came out solid and
  the three docs were structured as requested. Fell short — the Rust code could
  not be compiled inside this sandbox (missing system webkit/GTK libraries), so
  correctness is unverified; first real check is `cargo tauri dev` on a desktop.
  Also the AI initially had no idle auto-lock (W-10), which was added to the SPEC
  as Planned rather than silently implemented.

---

## Session 2 — 2026-12-01 — connect GitHub + deliver project

- **Task given to the AI:** Explain how to connect GitHub to this session, then deliver the ClipVault files to a GitHub repository.
- **What the AI produced:** Found the unauthenticated `github_app` connector, requested it via `ask_enable_connector` (approved in the prompt), confirmed `gh` access, then cloned `ChimerA1337/ClipVault` and pushed the scaffold to `vibe/clipvault-scaffold-2461e3` with a draft PR.
- **What I kept / changed:** Created the repo `ChimerA1337/ClipVault` myself on GitHub (the AI must not create repos); chose a new repo over the existing ones.
- **Observations:** The connector flow took one approval, no manual tokens. Delivery needed an empty initial commit on `main` first, because the repo was brand-new and a PR requires an existing base branch.

---

## Session 3 — 2026-12-01 — fix `tauri.conf.json` schema error from desktop run

- **Task given to the AI:** User ran `cargo tauri dev` (cargo-tauri 2.11.5 on Arch) and got `Error "tauri.conf.json" error on build: Additional properties are not allowed ('withGlobalTauri' was unexpected)`.
- **What the AI produced:** Root cause — in Tauri v2 the option moved from `build.withGlobalTauri` to `app.withGlobalTauri` (verified against the live schema at schema.tauri.app/config/2 and the v2 migration guide). Fixed the config, updated README, pushed the fix to `vibe/clipvault-scaffold-2461e3` (PR #1 updates automatically).
- **What I kept / changed:** Kept `window.__TAURI__.core.invoke` in `main.js` by enabling `app.withGlobalTauri: true`, rather than switching to the `@tauri-apps/api` npm import — this preserves the zero-build-step, no-node frontend.
- **Observations:** The original config used the v1-style location and was never validated against a real CLI in the sandbox, so the error only surfaced on the user's machine — the "first real check on a desktop" caveat paid off. The fix was a one-line move; no Rust/JS changes needed.

---

## Session 4 — 2026-12-01 — fix first desktop compile errors

- **Task given to the AI:** User pasted `cargo tauri dev` output from their Arch laptop: proc-macro panic (`failed to open icon .../src-tauri/icons/icon.png`) and E0106 missing lifetime in `commands.rs::lock_vault`.
- **What the AI produced:** Generated a valid 128×128 PNG icon with stdlib-only Python (no image libs in the sandbox), applied rustc's suggested lifetime signature to `lock_vault` verbatim, updated README/SPEC, pushed to the PR branch.
- **What I kept / changed:** Both fixes accepted as-is; nothing reworked.
- **Observations:** Both errors were invisible in the sandbox (no webkit/GTK system libs, so no `cargo check`; the icon requirement only triggers when `generate_context!` runs at compile time). The E0106 fix was rustc's own suggestion, so it was reliable. Fell short: the scaffold shipped never-compiled — a sandbox with system deps would have caught both before the user saw them.

---

## Session 5 — 2026-12-01 — updated assignment: requirements + plan before any changes

- **Task given to the AI:** Restated lab assignment — write requirements first and present them for review before any work; use MVVM or MVC; built-in tests split 70% model / 20% data layer / 10% UI covering calculations & rules, parsing & mapping, state changes, edge cases, async & cancellation, UI-for-a-state, user flows & lifecycle; layered, readable code; designed UI. Also write a plan for the whole project.
- **What the AI produced:** Drafted W-17…W-25 as Proposed in SPEC.md; chose MVVM (View = webview, ViewModel = commands/AppState, Model = vault domain; the assignment's "networking" layer is N/A for a local-only app, so the data layer = persistence/crypto); wrote a phased plan; pushed a docs-only commit to the PR branch.
- **What I kept / changed:** Pending user review of W-17…W-25 — to be filled in after the user edits/approves.
- **Observations:** The existing scaffold already separates concerns informally (vault/clipboard/commands/frontend); the refactor formalizes it into model/data/view_model modules and adds the test suite. Adaptation note: "async and cancellation" maps to the clipboard auto-clear timer and the blocking Argon2 unlock, since there are no network requests.

---

## Session 6 — 2026-12-01 — MVVM restructure + test suite (W-17…W-25 approved)

- **Task given to the AI:** After the user approved W-17…W-25, restructure the app to MVVM with separated layers, add built-in tests (≈70% model / 20% data / 10% UI, covering rules, parsing/mapping, state changes, edge cases, async/cancellation, UI states, flows), and designed UI states; write a plan first (done in session 5).
- **What the AI produced:** Split the monolithic `vault.rs`/`commands.rs` into `model.rs` (domain + rules), `data.rs` (Argon2id/AES-GCM envelope + atomic `VaultStore`), `session.rs` (unlock/lock state machine), `view_model.rs` (thin Tauri commands), kept `clipboard.rs` as a service with pure helpers; `main.js` became an ES module with exported pure functions and a busy unlock state; 34 Rust tests + 8 `node --test` UI tests.
- **What I kept / changed:** Kept everything; one test initially failed and caught a real bug — `parseTtl("")` returned 0 because `Number("") === 0`; fixed to reject blank input.
- **Observations:** Helped — the sandbox could fully compile and run model/data/session/clipboard (34/34 pass) via a scratch crate with only the non-Tauri deps; only the Tauri glue (view_model.rs/main.rs) remains unverified until the desktop run. Fell short — `Vault` intentionally has no `Debug` derive (secrets), which broke `unwrap_err()` in two tests; switched to `.err().unwrap()`. Test split achieved: ~65% model+session, ~26% data, ~9% clipboard, 8/42 UI — close to the 70/20/10 target.

---

## Session 7 — 2026-12-01 — clipboard bug report + UI change requests (W-26…W-30)

- **Task given to the AI:** User reported that on their Arch laptop, Copy PW / Copy user does not actually put anything on the clipboard (paste yields nothing). Also requested: (1) buttons labeled "Copy Password" and "Copy Username"/"Copy Email" depending on '@' in the username field; (2) a settings tab with light/dark/system theme and button size; (3) a per-account button to reveal the password; (4) rename "Lock" to "Log out".
- **What the AI produced:** Clipboard layer rewritten with a Linux fallback chain (wl-copy on Wayland, xclip on X11, xsel, then arboard) for both write and read (used by the auto-clear check); frontend gained `copyLabelFor`, `resolveTheme`, `buttonSizeClass` pure functions + settings screen (localStorage-persisted) + show-password modal (backend `reveal_password`, DOM cleared on close) + "Log out" label. SPEC gained W-26…W-30.
- **What I kept / changed:** Kept all four requests as specified; the clipboard fix is the risky part — root cause on Wayland is usually arboard needing a data-control protocol, hence the wl-copy/xclip fallback.
- **Observations:** Helped — tests grew to 11 JS + 34 Rust, all passing in-sandbox; new pure functions were test-covered (label rule, theme resolution, size fallback). Fell short — the clipboard behavior cannot be reproduced headless in the sandbox, so W-26 is verified only by code + unit tests of the pure parts; the user must confirm on the desktop. If it still fails, the toast will now show the exact tool error, which will pinpoint the cause.

---

## Session 8 — 2026-12-01 — clipboard still failing on i3/X11 + UI adjustments (W-31…W-33)

- **Task given to the AI:** User on X11/i3 says copy still doesn't paste; asked what a toast is. Requests: (1) move Show-password into the Edit menu as a dropdown option next to the password field, no standalone Show button; (2) replace the 3-option button size with a font-size input (user suggested 12–42, adjustable); double current font size; (3) responsive design — small detached window like Steam friends, fullscreen/half-screen support.
- **What the AI produced:** Edit ▾ dropdown per row (Edit account / Show password) + 👁 eye toggle in the edit form's password row; settings now has a font-size input (range 10–42 px, default 28 = 2× the old 14 px) driving a `--fs` CSS variable with em-based scaling of all text/buttons/padding; window min size 280×360, resizable, new `set_always_on_top` command + "Always on top" checkbox (persisted); copy errors now also go to `console.error`. Chose 10–42 range and em-scaling so one setting scales everything.
- **What I kept / changed:** Implemented all three as asked; picked default 28 px (exactly double) per the request.
- **Observations:** For the clipboard bug, gave concrete X11 diagnostics (toast text after click, `command -v xclip`, `xclip -selection clipboard -o` right after copying, ensure dev server rebuilt after pull) — sandbox is headless so it can't reproduce. Helped: 12/12 JS tests pass incl. new parseFontSize; Rust unchanged this round (34 passing). Fell short: still can't verify actual clipboard ownership headless; if xclip path works the toast confirms success, otherwise the toast names the failing tool.

---

## Session 9 — 2026-12-01 — clipboard fixed (xclip) + layout adjustments (W-34…W-36)

- **Task given to the AI:** Clipboard now works — user was missing `xclip`; asked to add it as a dependency if not already. Adjustments: (1) account-row buttons equal width/size; (2) remove the Edit dropdown, the eye toggle in the edit form is enough; (3) expand each account box downward so all buttons fit instead of clipping/scrolling.
- **What the AI produced:** Documented `xclip` (X11) / `wl-clipboard` (Wayland) as required system deps in README (they're OS packages, not cargo crates; the code already detects them at runtime). CSS: account box is now a column with a `repeat(auto-fit, minmax(7.5em,1fr))` grid of full-width equal buttons that wrap downward; dropdown removed, plain Edit button; eye toggle now also loads the stored password via `reveal_password` when editing with a blank field; pw-modal removed. SPEC: W-31 → Superseded by W-35, added W-34/W-36.
- **What I kept / changed:** All three layout requests implemented as described; kept the eye toggle's reveal-stored-password behavior so it's genuinely useful when editing.
- **Observations:** Root cause of the clipboard bug was environmental (missing xclip), not code — the runtime fallback chain was already correct, which the user's fix confirmed. Helped: layout done purely in CSS (em units, so it scales with the font-size setting); 11/11 JS tests still pass. Note: the two attached screenshots weren't readable from the sandbox, so I implemented from the text description.

---

## Session 10 — 2026-12-01 — recovery code, login eye toggle, custom delete dialog, logo ideas (W-37…W-40)

- **Task given to the AI:** (a) five logo ideas; (b) eye button on the login password field; (c) custom popup instead of the OS `confirm()` for delete; (d) asked whether a recovery email is reasonable for a forgotten master password, and to implement it if yes.
- **What the AI produced:** Answered (d): a local zero-knowledge app can't email anything without a server, and server-side recovery would defeat the encryption — so the right mechanism is a **recovery code** the user keeps (e.g. in their recovery email). Implemented it: generated once at vault creation (shown once, copyable), stored only as an AES-GCM-wrapped key inside the vault envelope; `recover_master` resets the master password with it; old v1 vaults can set one up from Settings (`setup_recovery`/`has_recovery`). Plus: eye toggle on the login field, in-app delete confirmation modal, and 5 logo PNGs rendered into `logos/` (key-on-disc, shield-keyhole, clipboard-key, padlock, V monogram).
- **What I kept / changed:** All implemented as requested; recovery designed as a code, not a server email — explained why.
- **Observations:** Helped: recovery round-trip fully tested (41/41 Rust tests pass in the sandbox scratch crate, incl. wrong-code and v1-migration cases); logos are real PNGs the user can preview on GitHub. Fell short: logos are programmatic geometric shapes, not designer-grade — user should pick one (or commission a real one). Also note: recovery code grants full vault access, so the "shown once" UX matters.

---

## Session 11 — 2026-12-01 — remove recovery + logos; optional master password (W-41)

- **Task given to the AI:** Remove the recovery feature and the logos entirely. Make the master password optional: the app's real goal is convenient login storage protected against shoulder-surfing, and the vault must stay encrypted regardless, with the ability to add a password later.
- **What the AI produced:** Removed recovery code (commands, modals, envelope fields, tests) and `logos/` (W-37/W-40 marked Dropped in SPEC). Reworked crypto: vault payload is always AES-256-GCM under a random DEK; envelope v2 has `dek_wrap` = `argon2id` (DEK wrapped by Argon2id(master)) or `plain` (DEK base64 in file — documented as screen-peep protection only). New `has_master_password` / `set_master_password` commands; Settings gained a Master password section (set/change/remove, removal behind the custom confirm modal); first run offers "Continue without a master password"; vaults without a password auto-unlock at startup; legacy v1 vaults still load (tested).
- **What I kept / changed:** User's reasoning accepted — threat model is screen-peeping, not disk theft; the README now says exactly that about the no-password mode.
- **Observations:** Helped: the DEK refactor is cleaner than the old master-key-equals-encryption-key design and made "change password later" trivial (just re-wrap). 37/37 Rust tests pass in-sandbox (incl. legacy v1 load, set/remove master round-trip, wrong-password rejection); 11/11 JS. Fell short: with no master password the DEK sits in the vault file, so disk-theft protection is gone in that mode — clearly documented, and the user explicitly accepted this trade-off.

---

## Session 12 — 2026-12-01 — popup anchoring + settings spacing (W-42)

- **Task given to the AI:** Add space between the Change/Remove master password buttons; make popups appear next to the control that opened them (like the old Edit dropdown) instead of at the bottom of the app.
- **What the AI produced:** Modals (`#modal`, `#confirm-modal`, `#mp-modal`) are now anchored popovers: `openNear()` positions the card below/above the trigger button, clamped to the window, with a light backdrop that closes on outside click; the two settings buttons sit in a spaced `.btn-col`. SPEC gained W-42.
- **What I kept / changed:** Kept the centered fallback when no trigger exists; all three modal types (edit, confirm, master-password) use the same anchored behavior.
- **Observations:** Screenshots weren't readable from the sandbox, so implemented from the text description. Helped: one `openNear` helper covers all modals; `makeBtn` now passes the clicked button as anchor. 11/11 JS tests still pass; no Rust changes (37 passing).

---

## Session 20 — 2026-12-01 — build fix docs: missing javascriptcoregtk-4.1 + Mint/Ubuntu instructions

- **Task given to the AI:** User's `cargo build --release` failed on Arch with "Package javascriptcoregtk-4.1 was not found"; also wants to clone/build the project on a Linux Mint PC.
- **What the AI produced:** Diagnosed: the pkg-config file `javascriptcoregtk-4.1.pc` ships with `webkit2gtk-4.1` on Arch (or `libwebkit2gtk-4.1-dev` on Debian/Ubuntu/Mint) — a missing system dep, not a code issue. README now has per-distro prerequisite commands (Arch pacman line incl. xclip, apt line for Mint/Ubuntu) with the exact pkg-config check, plus a "Cloning on another machine" section (`git clone https://github.com/ChimerA1337/ClipVault.git`). Pushed straight to `main` per the user's earlier instruction.
- **What I kept / changed:** No code changes; docs only.
- **Observations:** The failure was environmental; the fix is one package. Also noticed the user's clone is nested (`ClipVault/ClipVault`) — harmless, but the clone command in the README uses a clean path.

---

## Session 21 — 2026-12-01 — mobile (Expo/React) version: branch strategy + Mint setup

- **Task given to the AI:** Should the React cross-platform mobile version live in another branch of the same repo or a new repo? Also: how to install Expo on Linux Mint and start an app.
- **What the AI produced:** Recommendation: same repo, branch `mobile/expo` (keeps SPEC/history together, `main` stays the desktop app; a new repo only if it becomes an independent product). Created the branch with a minimal Expo scaffold (`mobile/package.json` SDK 52, `app.json`, `index.js`, demo `App.js` with search + copy via `expo-clipboard`, `mobile/README.md` with NodeSource Node 20 + `npx expo start` + Expo Go/emulator instructions and a porting roadmap incl. the RN crypto decision). SPEC gained W-48; branch pushed with a draft PR, `main` untouched.
- **What I kept / changed:** Desktop code untouched; mobile code isolated in `mobile/`.
- **Observations:** Sandbox can't run npm/npx (network-restricted), so the scaffold is hand-written and JSON-validated only — `npm install` + `npx expo start` must run on the Mint PC. Flagged the one real architecture decision: RN has no Node crypto, so Argon2/AES need `expo-crypto` / `react-native-argon2` / `react-native-aes-crypto`, and on-disk vault compatibility with the desktop app is optional.

---

## Session 22 — 2026-12-01 — mobile scaffold: npm install on user's PC, audit guidance

- **Task given to the AI:** User ran `npm install` in `mobile/` on their Arch PC: 862 packages installed, deprecation warnings, 21 audit vulnerabilities (15 moderate / 5 high / 1 critical). Implicit ask: is this OK / what to do.
- **What the AI produced:** Reassurance + guidance: warnings are normal for Expo SDK 52's tree; run `npm audit` / `npm audit --omit=dev` / `npm audit fix` (avoid `--force` unless reviewing major bumps); only app code ships in the phone bundle, dev-server deps don't. Verified `node_modules/` was already gitignored at repo root; added `.expo/` to `.gitignore`, added a "Dependencies & npm audit" section to `mobile/README.md`, SPEC log row 19. Pushed to `mobile/expo` (updates draft PR #2); `main` untouched.
- **What I kept / changed:** No dependency bumps — left version policy to the user/Expo SDK patches, documented instead.
- **Observations:** The 1 critical is almost certainly `@xmldom/xmldom@0.7.x` via a build-time tooling dep (its own deprecation warning says "critical issues") — not shipped to the device. Next step for the user: `npx expo start`, scan QR with Expo Go or press `w`.

---

## Session 23 — 2026-12-01 — Expo SDK 52 → 58 upgrade

- **Task given to the AI:** User's `npx expo start` works but Expo Go says "Project is incompatible — Expo Go is SDK 58, project is SDK 52". Asked to update the app to SDK 58.
- **What the AI produced:** Bumped `expo` to `^58.0.0` in `mobile/package.json` and documented the canonical upgrade flow in `mobile/README.md`: `npx expo install expo@^58` → `npx expo install --fix` (aligns react/react-native/expo-* to SDK 58's expected versions, which also fixes the `@expo/vector-icons` version warning) → `npm install` → `npx expo start --clear`. SPEC log row 20. Pushed to `mobile/expo` (PR #2); `main` untouched.
- **What I kept / changed:** Did not hand-pin react/react-native versions for SDK 58 — `npx expo install --fix` resolves the exact expected versions, which is safer than guessing.
- **Observations:** Metro started fine and only warned about @expo/vector-icons version — the scaffold itself is healthy; the SDK mismatch was the only blocker. Alternative (downgrade Expo Go via expo.dev/go?sdkVersion=52) documented but not recommended.

---

## Session 24 — 2026-12-01 — mobile: Node engine mismatch + audit triage after SDK 58 bump

- **Task given to the AI:** User ran `npm audit fix` after the SDK 58 upgrade and saw EBADENGINE warnings (react-native 0.88 / metro 0.87 require Node ^22.13+, user has v20.20.2) plus 21 remaining audit findings; asked "something isn't ideal here".
- **What the AI produced:** Explained both: (1) SDK 58 needs Node ≥ 22.13 — documented Node 22 install for Arch (`nodejs-lts-jod`) and Mint (NodeSource setup_22.x) and added `"engines": {"node": ">=22.13.0"}` to mobile/package.json; (2) the 21 findings are all in build-time-only deps of @expo/cli (@xmldom/xmldom via @expo/plist, tar, glob, minimatch, postcss, uuid) — none are bundled into the phone app; `npm audit fix --force` would downgrade expo to 57 and re-break Expo Go SDK 58 compatibility, so the README now says: don't --force, verify with `npm audit --omit=dev`, optionally use `overrides` for fixed versions. SPEC row 21. Pushed to `mobile/expo` (PR #2).
- **What I kept / changed:** Kept SDK 58; no dependency downgrades.
- **Observations:** EBADENGINE is a warning, not an error — Metro can still run on Node 20, but SDK 58 officially requires 22.13+, so upgrading Node is the correct fix, not ignoring it. The tar "critical" is in npm-install-time tooling on the dev machine, not in the shipped app.

---

## Session 25 — 2026-12-01 — mobile: clean npm audit via overrides (no --force)

- **Task given to the AI:** After the SDK 58 bump, `npm audit fix` left 4 findings (image-size high, minimatch moderate, …) and ERESOLVE peer warnings because package.json still pinned SDK 52's react 18.3.1; `--force` would downgrade expo to 52. User asked to make the repo not run into these vulnerabilities at all.
- **What the AI produced:** Added an `overrides` block to `mobile/package.json` pinning fixed versions of every vulnerable transitive package (image-size >=2.0.3, minimatch >=11.0.8, tar >=8.0.2, @xmldom/xmldom >=0.8.15, glob >=13.0.8, postcss >=8.5.23, uuid >=11.1.1 — ceilings taken from the user's own audit output), and aligned react ^19.2.0 / react-native 0.88.1 for SDK 58 (from the EBADENGINE log). README's audit section rewritten: `npm install` + `npm audit` should be clean; never `--force`; `npx expo install --fix` after pull to align expo-* packages. SPEC row 22. Pushed to `mobile/expo` (PR #2).
- **What I kept / changed:** Did not downgrade expo; overrides only touch build-time transitive deps, which never ship in the app bundle anyway.
- **Observations:** Sandbox has no npm registry access, so fixed versions were derived from the vulnerable ranges in the user's audit output (first version above the ceiling) — if npm resolves differently, `npm audit` after install is the check. The ERESOLVE warnings were caused by the stale react/RN pins, now fixed in package.json.

---

## Session 26 — 2026-12-01 — branch becomes pure React app (desktop stays on main)

- **Task given to the AI:** Remove all desktop artifacts from this branch (`src/`, `src-tauri/`, `packaging/` — keep them on the other branches), keep only the mobile app (moved into `src/`, icon into `assets/`), and rewrite SPEC.md for the React app while keeping the same architectural choices.
- **What the AI produced:** Restructured `mobile/expo`: deleted desktop dirs, moved `mobile/*` to root + `src/App.js`, icon to `assets/icon.png`, fixed `index.js`/`app.json` paths; rewrote README.md (Expo architecture, Mint/Arch run steps, audit policy) and SPEC.md (fresh W-01…W-15 for the React app with the same choices: layered model/data/viewmodel/ui, always-encrypted vault, optional master password, auto-clearing clipboard, 70/20/10 tests, designed UI; meta-instructions kept; log row 1 records the pivot and that desktop SPEC history lives on `main`). LLM_PROCESS history kept intact.
- **What I kept / changed:** Kept the full LLM_PROCESS history on this branch as evidence; desktop code untouched on `main`.
- **Observations:** The branch now diverges from `main` by deletion — PR #2 will show the desktop files as removed *on this branch only*; merging it later is optional and would need a decision. Expo project now conventional layout (package.json/app.json at root, code in src/).

---

## Session 27 — 2026-12-01 — "is SQLite unsafe for passwords?" (storage design decision)

- **Task given to the AI:** Conceptual question: is SQLite unsafe for storing accounts and their passwords in the RN app?
- **What the AI produced:** Answer: SQLite is a safe storage engine inside the app sandbox (OS blocks other apps); the real risks are plaintext at rest (root/jailbreak/forensics), Android auto-backup leaking app data to Drive, iOS backups, and key handling. Recommendation recorded as SPEC W-16: expo-sqlite for structure, but secrets only as an AES-256-GCM encrypted blob (or per-field encrypted), DEK in expo-secure-store (Keychain/Keystore) or wrapped by the optional master password; `allowBackup=false`/backup rules on Android, data-protection class on iOS; SQLCipher only in a dev build since Expo Go lacks it. Pushed to `mobile/expo`.
- **What I kept / changed:** Kept the desktop app's envelope model (single encrypted blob) as the default — simplest and portable; SQLCipher noted as an option if queryable encrypted columns are ever needed.
- **Observations:** Helped by separating "engine safe" from "data safe": the DB file location is already protected by the OS; what needs design is encryption + backups + keys.

---

## Session 28 — 2026-12-01 — SQLite storage implemented on mobile (W-16/W-02)

- **Task given to the AI:** Is there a reason NOT to use SQLite on mobile or desktop? If not, implement it.
- **What the AI produced:** Answer: no reason against SQLite on either — on mobile the app sandbox already protects the DB file, and on desktop SQLite is fine too, but for a single-blob vault the existing encrypted envelope file is equivalent with zero extra native deps, so desktop stays as-is (SQLCipher would need a migration; offered on request). Implemented on `mobile/expo`: `src/data/db.js` (expo-sqlite, one `vault` table holding only the encrypted envelope row), `src/data/crypto.js` (expo-crypto randomness, PBKDF2-SHA256 via hash.js, AES-256-GCM via aes-js — all Expo-Go-compatible), `src/data/vault.js` (open/create/persist, optional master-password wrap), `src/model.js` ported from the Rust domain rules + `src/model.test.js` (9 jest tests, all verified passing in-sandbox via a node shim), `App.js` wired to the real vault (add/delete/copy with auto-clear timer). package.json gained expo-sqlite/aes-js/hash.js/jest-expo + test script. SPEC W-02/W-05/W-06/W-16 → In progress + log row 3; README storage section updated.
- **What I kept / changed:** Envelope format mirrors the desktop v2 (dekWrap plain|pbkdf2), so a future shared vault format stays possible.
- **Observations:** The model tests caught one real bug (string-vs-function message lookup in domainError) — fixed and re-verified. Sandbox can't run jest/expo, so data-layer (SQLite/crypto) code is unverified here; `npm test` + Expo Go on the Mint PC are the real checks. Desktop deliberately unchanged.

---

## Session 29 — 2026-12-01 — aes-js version reality: GCM unavailable, switched to CTR+HMAC

- **Task given to the AI:** User's `npm install` failed with ETARGET: `aes-js@^4.0.0` (and earlier ^4.5.0) doesn't exist — registry's aes-js is 3.x, which has no GCM mode.
- **What the AI produced:** Rewrote `src/data/crypto.js` to encrypt-then-MAC: AES-256-CTR (aes-js ^3.1.2) + HMAC-SHA256 (hash.js) with constant-time tag compare and verify-before-decrypt; PBKDF2-SHA256 KDF unchanged; randomness via expo-crypto. Updated `vault.js` envelope fields (iv/wrapIv/wrapCt, kdf label `...-aes256ctr-hmac`), pinned `aes-js ^3.1.2` in package.json, updated README/SPEC wording, SPEC log row 4. Pushed to `mobile/expo`.
- **What I kept / changed:** GCM → CTR+HMAC (sound AEAD construction, and the only pure-JS option in Expo Go). AES-256-GCM via a native lib remains the dev-build upgrade path, noted in README.
- **Observations:** Lesson: never guess package versions — the sandbox registry is blocked, so the user's ETARGET was the ground truth. Also noted their clone has a stale empty `mobile/` dir (leftover from the old layout) — `rmdir mobile`.

---

## Session 30 — 2026-12-01 — full rebuild of the mobile app per the final assignment text

- **Task given to the AI:** "Redo the entire project" with the pasted assignment: README/SPEC/LLM_PROCESS at root, MVVM, 70/20/10 tests, SQLite DB with encrypted passwords, optional master password, settings (theme/font/button size/master password/auto-lock), clipboard TTL + disable, copy never sends password to frontend, zeroize on lock, Log out, auto-lock, search, first-run, copy username, friendly errors, no secrets in docs, all the UI requirements (row labels, edit dropdown, generator, SVG-style icons, left-aligned checkboxes, hidden logout, adaptive popups, minimal scrolling/pages).
- **What the AI produced:** Clean rebuild on `mobile/expo`: `src/model` (rules/calculations/generator, pure), `src/data` (db.js expo-sqlite schema with per-row encrypted password columns + meta envelope/settings; crypto.js PBKDF2+AES-256-CTR/HMAC; vault.js VaultStore with master wrap/zeroize), `src/service/clipboard.js` (TTL auto-clear), `src/viewmodel/VaultContext.js` (state, auto-lock timer), `src/ui` (Lock/Home/Row/Form/Settings/Toast screens), `App.js` screen switch. Tests: 12 model + 3 clipboard + 7 data (mocked db) + 4 UI (mocked context) — the 15 pure ones verified passing in-sandbox via a node shim. SPEC rewritten as W-01…W-36; README rewritten; .gitignore gained *.db. Pushed to `mobile/expo` (PR #2); `main` untouched.
- **What I kept / changed:** Kept CTR+HMAC crypto (aes-js 3.x reality), kept Ionicons as the vendored vector-icon set (Font Awesome-style, no CDN), settings persisted in the SQLite meta row (no extra dep).
- **Observations:** Couldn't run jest/expo in the sandbox — pure model+clipboard tests verified (15/15); data/UI tests need `npm test` on the Mint PC. The earlier bundling crash was a missing expo-crypto dep, fixed last round; the import-vs-deps audit is now part of the checklist.

---

## Session 31 — 2026-12-01 — fix hash.js API + testing-library screen stub (found by user's npm test)

- **Task given to the AI:** User's `npm test` run: 18/26 pass; vault tests fail with `hash.sha256.array is not a function` / `hash.pbkdf2 undefined`; UI tests fail with "`render` function has not been called" from the `screen` export.
- **What the AI produced:** Fixed `src/data/crypto.js` to use hash.js correctly with named imports (`pbkdf2.sha256(pw, salt, iters, len)`, `sha256().update().digest()`, `hmac(sha256, key).update().digest()`); rewrote `src/ui/ui.test.js` to use the queries returned by `render(...)` instead of the `screen` singleton (a stub in the installed @testing-library/react-native version). SPEC log row 6. Pushed to `mobile/expo`.
- **What I kept / changed:** No behavior change — same constructions (PBKDF2-SHA256 100k, AES-256-CTR + HMAC-SHA256 encrypt-then-MAC), just the correct hash.js call shapes.
- **Observations:** The sandbox can't run jest, so these were caught by the user's run — good evidence the test suite works. hash.js has no `sha256.array` static and `hmac.sha256(key, msg)` isn't the constructor form; the class-chaining forms are the reliable API.

---

## Session 32 — 2026-12-01 — fix round 2: PBKDF2 reimplemented, UI tests on react-test-renderer

- **Task given to the AI:** User's `npm test` after last fix: 20/26. Remaining: `pbkdf2.sha256` undefined (hash.js named export unreliable in this build) and `render()` from @testing-library/react-native returns no query functions in the installed version.
- **What the AI produced:** Replaced hash.js's pbkdf2 with a hand-rolled PBKDF2-HMAC-SHA256 inside `crypto.js` (built on the working `hmac`/`sha256` named imports) — verified byte-identical to `node:crypto` pbkdf2Sync in the sandbox (test vector match). Rewrote `ui.test.js` on `react-test-renderer` (ships with jest-expo, no new dep) using `findByProps({testID})` and text collection; removed the `@testing-library/react-native` devDep. SPEC log row 7. Pushed to `mobile/expo`.
- **What I kept / changed:** Same crypto constructions; only the KDF plumbing changed.
- **Observations:** Sandbox can't run jest, so each round is user-verified — the suite is doing its job (caught two real API bugs). Lesson: prefer node-verifiable primitives and double-check library export shapes against the actually-installed version rather than docs.

---

## Session 33 — 2026-12-01 — ERESOLVE version skew after expo install --fix

- **Task given to the AI:** User ran `npm install && npx expo install --fix`; expo's internal install failed with ERESOLVE: react pinned to exactly 19.3.0 by the SDK, but react-test-renderer@^19.0.0 resolved to 19.3.1 (peer react ^19.3.1) — conflict. Also jest 29 vs jest-expo 58 wanting ~30.5.2, icons 14 vs expected ^15.0.2. Audit already clean (0 vulnerabilities).
- **What the AI produced:** Pinned react and react-test-renderer to the exact same version (19.3.0), jest to ~30.5.2, @expo/vector-icons to ^15.0.2 — the versions SDK 58 expects (from the user's own expo output). README gained a re-sync one-liner (`npm i -D react-test-renderer@"$(node -p "require('react/package.json').version")"`) for future SDK bumps. SPEC log row 8. Pushed to `mobile/expo`.
- **What I kept / changed:** Rule learned: react-test-renderer must ALWAYS exactly equal react; after any `expo install --fix`, re-sync it.
- **Observations:** 0 vulnerabilities confirmed. The remaining warnings are peer-dep noise that the exact pins now resolve.

---

## Session 34 — 2026-12-01 — user-reported bugfix round (theming, keyboard, generator, popups, logout bug)

- **Task given to the AI:** Eight real-usage bugs: oversized confirm-password field; save button hard to click when creating a master password; light theme not working; generator crashes (`crypto.getRandomValues` undefined — Hermes has no WebCrypto global); generator popup can't be closed without generating; default font should be 22; remove button-size option (buttons should follow font size); bigger back buttons; logout is slow and then wrongly offers "create a new vault".
- **What the AI produced:** (1) LockScreen inputs fixed height + KeyboardAvoidingView (same on form/settings); (2) new `src/ui/theme.js` palette hook (`usePalette`) and every screen restyled from the palette — light theme now actually works; (3) `generatePassword` is now async and uses `expo-crypto.getRandomValuesAsync` (tests updated, 15/15 re-verified in-sandbox); (4) new `Popover` component (Modal + backdrop Pressable = tap-outside-to-close, flip-up, clamped, scrollable) used by the Edit ▾ menu and the 🎲 generator; (5) `DEFAULT_FONT_SIZE = 22`; (6) button-size setting removed, all paddings derive from font size; (7) back buttons enlarged (fs*1.35 + hitSlop); (8) root cause of the logout bug: `needsSetup` stayed true after the vault was created — now cleared on every successful open, so the lock screen always shows "Unlock" after logout; unlock slowness addressed by dropping new-vault PBKDF2 to 20k iterations, stored per-envelope (`iter` field) so 100k legacy vaults still open. SPEC log row 9. Pushed to `mobile/expo`.
- **What I kept / changed:** All eight implemented as asked; KDF downgrade applies only to newly created/changed master passwords and is recorded in the envelope.
- **Observations:** The screenshots weren't readable from the sandbox, so fixes were driven by the bug text. The logout bug was a state bug (needsSetup), not storage. Light theme "not working" was hardcoded dark hex values in every StyleSheet — fixed properly with a palette hook instead of a root background patch.

---

## Session 35 — 2026-12-01 — vault reset confusion + slow login + eye-button alignment

- **Task given to the AI:** User: `npx expo start --clear` didn't clear vault data and login is still slow; eye button misaligned (screenshot unreadable from sandbox).
- **What the AI produced:** (1) Explained `--clear` only clears Metro cache; README gained a "Resetting the vault data" section (`adb shell pm clear host.exp.exponent` / Expo Go clear data). (2) Slow login root cause: their vault was created with 100k PBKDF2 iterations — `VaultStore.open` now transparently re-wraps the DEK at 20k iterations on the next successful unlock and persists it, so existing vaults get fast without a reset. (3) Eye misalignment: the password input's bottom margin sat inside the flex row, making the row taller than the 46px button — moved the margin to the row, `alignSelf: "center"` on the buttons, `textAlignVertical: "center"` on inputs (lock screen + account form). SPEC log row 10. Pushed to `mobile/expo`.
- **What I kept / changed:** No data loss: the KDF downgrade happens only after a successful master-password unlock and is stored in the envelope (`iter`).
- **Observations:** Screenshot wasn't readable in the sandbox; diagnosed the alignment from the style structure (margin inside a centered flex row is the classic cause).

---

## Session 36 — 2026-12-01 — fast login (random DEK + SHA-256 verifier), generator crash, input scrollbars, Edit-dropdown cleanup

- **Task given to the AI:** User: login is still not fast enough — "just use a random key, logging in should essentially just be comparing a string"; what makes login slow? Also: input boxes show a scrollbar; the password randomizer still crashes (`TypeError: undefined is not a function`); remove "Show password" from the Edit dropdown (eye in the form is enough); master-password Save button is hard to reach and add/change/remove is slow.
- **What the AI produced:** (1) Explained the root cause: the master password was never the encryption key directly, but a KDF (PBKDF2, 20k–100k iterations of HMAC-SHA256 in pure JS on a phone CPU) ran on every unlock to derive the key-encryption-key — that, not "comparing a string", was the delay. The data key (DEK) was already random; switched the KEK derivation to a single SHA-256(salt + master) (`KDF_ITERATIONS = 1`, `dekWrap: "sha256"`), so unlock = one hash + one AES decrypt + one HMAC verify — effectively instant. Legacy PBKDF2 envelopes stay readable via the per-envelope `iter` field and are transparently re-wrapped at the fast verifier on next successful unlock. (2) Generator crash: metro default-wraps `require("expo-crypto")`, so `mod.getRandomValuesAsync` was undefined — now `mod.default || mod` with `globalThis.crypto.getRandomValues` and Math.random fallbacks; `generate()` wrapped in try/catch with a toast; same unwrap+fallback hardening in `crypto.js` `randomBytes` (so vault creation/master change can never crash on interop either). (3) Taller inputs to kill the inner scrollbar: lock screen 52px, form/settings `fs*1.9–2.1`, `textAlignVertical: "center"`, eye/mini buttons `alignSelf: "center"`. (4) "Show password" removed from the Edit ▾ popover and the viewmodel's `readPassword` action deleted entirely (copy path remains the only secret reader); W-29 marked Superseded. (5) Settings ScrollView `paddingBottom: 160` so Save/Cancel are reachable above the keyboard; master-password set/change/remove is now instant because of the fast KDF. SPEC log row 11. Pushed to `mobile/expo`.
- **What I kept / changed:** DEK design unchanged (random 32 bytes, always); only the KEK derivation changed. Documented the tradeoff (fast verifier ≠ offline brute-force resistance on a stolen DB; Argon2 remains the dev-build upgrade) in README/SPEC/crypto.js comments.
- **Observations:** The "comparing a string" intuition was right in spirit — the design goal is exactly that: wrap a random DEK under a cheap verifier instead of deriving the key from the password with a slow KDF. hash.js/aes-js round-trips re-verified against node:crypto in the sandbox; 15 pure model/clipboard tests still pass.

---

## Session 37 — 2026-12-01 — input scrollbars, direct Edit button, keyboard-aware settings, boxed generator steppers

- **Task given to the AI:** User: inputs are still scrollable; remove the Edit dropdown (only one option — make Edit go straight to the form); add more room in settings for the master-password card — ideally scroll up just enough to show Save/Cancel based on keyboard height; make the generator's −/+ length buttons bigger, boxed, red outline for minus and green for plus.
- **What the AI produced:** (1) `scrollEnabled={false}` on every single-line TextInput (lock screen, search, settings numbers, master-password fields, account form name/username/password/URL) — the Android scrollbar thumb can no longer appear; the multiline notes field keeps scrolling by design. (2) AccountRow's Edit ▾ popover removed entirely (Popover import, menu state, measureInWindow) — Edit now calls `onEdit(account)` directly; Popover remains only for the 🎲 generator menu. W-28 marked Superseded in SPEC. (3) SettingsScreen now listens to keyboard show/hide, stores `endCoordinates.height`, adds it to the ScrollView's paddingBottom (Android; iOS already resizes via KeyboardAvoidingView) and calls `scrollToEnd({animated:true})` on keyboard show and on each master-password input focus — so the card scrolls up exactly enough to put Save/Cancel above the keyboard; `keyboardShouldPersistTaps="handled"` so taps on buttons still register. (4) Generator steppers are now fs*1.7 square boxes with 2px borders — minus in `t.danger` (red), plus in new `t.ok` (green) palette key — bold fs*0.95 glyphs. SPEC log row 12. Pushed to `mobile/expo`.
- **What I kept / changed:** All four as asked; no logic changes, UI-only round. ui.test.js unaffected (it never touched the Edit popover).
- **Observations:** The persistent scrollbar on Android single-line inputs is the horizontal overflow thumb — `scrollEnabled={false}` is the definitive switch for it; fixed heights alone didn't suppress it.

---

## Session 38 — 2026-12-01 — smaller input text, delete-confirmation popup, more tests

- **Task given to the AI:** User: "make the input text smaller" (scrollbars persisted); "add more UI tests if that helps"; add a popup asking for confirmation when clicking the trashcan on an account.
- **What the AI produced:** (1) All TextInput font sizes dropped to fs*0.6 (lock, search, settings numbers + master card, account form) on top of the existing scrollEnabled={false} and fixed heights. (2) New `src/ui/ConfirmDialog.js` — centered Modal with backdrop-tap-to-cancel, warning icon, message, Cancel + red Delete; AccountRow's trash now opens it (`del-<name>`), only `confirm-ok` runs `deleteAccount`. (3) Tests: +7 model edge cases (clampTtl/clampAutoLock hardened so NaN/junk clamps to 0 instead of propagating NaN; font-size clamp/trim; unicode duplicate names; toAccountInfo unicode; generator determinism with injected rand, NaN length, single-charset) and +7 UI tests (home empty state, search filtering, Edit opens form directly, delete confirm/cancel flow, wrong-password error text, eye toggle flips secureTextEntry, settings theme radios + master-password actions for both hasMaster states). 22 pure tests re-verified in-sandbox (ALL PASS); UI suite now 11 tests. SPEC log row 13, W-02/W-19 notes updated. Pushed to `mobile/expo`.
- **What I kept / changed:** The clamp hardening was a real (if small) bug found while writing the edge-case tests — NaN TTL used to propagate into the timer math; now junk means "disabled", matching the checkbox semantics.
- **Observations:** UI tests run on react-test-renderer with a mocked viewmodel; RN's jest mock renders Modal children only when visible, which is what makes the delete-confirm flow assertable (dialog appears after trash press, gone after cancel).

---

## Session 39 — 2026-12-01 — controls scaled up ~1.5x vs text (last scrollbar attempt)

- **Task given to the AI:** User: "make the buttons larger in proportion to the text, like 1.5x larger, surely that fixes this finally?" — the input scrollbar is basically the only issue left.
- **What the AI produced:** Scaled every interactive control up ~1.5x relative to its text while keeping input text at fs*0.6 and scrollEnabled={false} on all single-line fields: lock inputs/eye Math.max(56, fs*2.4), account-form inputs + eye/dice buttons fs*2.5, notes minHeight fs*3.2, settings numInput/input fs*2.3, search + header icon buttons fs*2.1, row action buttons minHeight fs*2.0 with paddingVertical fs*0.55, save/generate/small/dialog buttons and generator steppers (fs*2.1) all fs-scaled, back buttons padding 10. SPEC log row 14. Pushed to `mobile/expo`.
- **What I kept / changed:** UI-only change, no logic; the only intentionally scrollable field left is the multiline Notes box (scrolling there is legitimate; it got taller so it overflows less often).
- **Observations:** If a scrollbar still shows on a single-line field after this, the remaining lever is the horizontal overflow of long generated passwords in the narrow pw-row input — scrollEnabled={false} already suppresses it, and the wider row (bigger buttons were the complaint) plus smaller text shrinks overflow further. Worth one on-device check.

---

## Session 40 — 2026-12-01 — how to install the app permanently on the phone

- **Task given to the AI:** User asked how to download the app to their phone permanently (Expo Go is only a dev client).
- **What the AI produced:** Explained the two routes and committed the config for both: (1) EAS Build — `npx eas-cli login` (free expo.dev account) then `npx eas-cli build --platform android --profile preview` produces a downloadable APK (no Android SDK needed on the PC); committed `eas.json` with preview=APK / production=AAB profiles. (2) Local build — JDK 17 + Android SDK, `npx expo prebuild`, `npx expo run:android` over USB. Also set `android.versionCode: 1` and `android.allowBackup: false` in app.json (the SPEC already required the DB to be excluded from Android backups — now it actually is), gitignored `/android` `/ios`, and documented everything in a new README section "Installing on your phone permanently". SPEC log row 15. Pushed to `mobile/expo`.
- **What I kept / changed:** No app code touched; all native modules used (expo-sqlite, expo-crypto, expo-clipboard, expo-secure-store) are standard Expo SDK packages, so EAS Build compiles them into the APK automatically — no config plugins needed.
- **Observations:** Each code change needs a fresh EAS build to reach the installed APK; Expo Go stays the fast loop for development. First EAS build takes ~5–15 min (cached afterwards).

---

## Session 41 — 2026-12-01 — eas.json buildType fix (app-bundle)

- **Task given to the AI:** User ran `npx eas-cli build --platform android --profile preview` and EAS rejected the committed eas.json: `build.production.android.buildType must be one of [apk, app-bundle]`.
- **What the AI produced:** Changed production `buildType` from `aab` to `app-bundle` (the enum EAS actually accepts; `apk` in preview was already valid), re-validated the JSON, updated the README wording, SPEC log row 16. Pushed to `mobile/expo`.
- **What I kept / changed:** One-word fix; the preview APK profile the user actually needs was never invalid.
- **Observations:** EAS validates the whole file even when building another profile — worth remembering: any invalid key anywhere fails every build.

---

## Session 42 — 2026-12-01 — GrapheneOS: APK download stuck at full size

- **Task given to the AI:** User on GrapheneOS: the EAS preview APK download gets stuck at 75.84MB/75.84MB — how to fix, what is the issue?
- **What the AI produced:** Diagnosis + README troubleshooting section (mobile/expo): 75.84MB is expected — EAS preview APKs are universal (all 4 ABIs + JS bundle), so ~70–90MB is normal, not corruption. Stuck at exactly full size means the transfer finished and the *finalize/write* step hangs: typical causes on GrapheneOS are insufficient free storage (APK written + extracted by Package Manager, ~3x size needed transiently), the browser lacking the Files-and-media permission, or battery/background restrictions suspending the browser. Fixes: check free storage; Settings → Apps → browser → Permissions → Files and media → Allow and Battery → Unrestricted; keep the browser foregrounded; first check a file manager's Downloads folder (a full-size .apk there means the download actually completed — tap it and allow unknown-source install). Most reliable on hardened phones: download the artifact on the PC and `adb install clipvault.apk` (or `adb push` to /sdcard/Download and tap in a file manager). SPEC log row 17. Pushed to `mobile/expo`.
- **What I kept / changed:** Docs only; no app changes.
- **Observations:** If size itself becomes the problem, the lever is per-ABI builds (gradle abi splits after `expo prebuild`) or the Play Store AAB route (auto-splits per device) — not needed for a local demo if ~250MB is free.

---

## Session template (copy for each new session)

## Session N — YYYY-MM-DD — <short title>

- **Task given to the AI:**
- **What the AI produced:**
- **What I kept / changed:**
- **Observations:**
