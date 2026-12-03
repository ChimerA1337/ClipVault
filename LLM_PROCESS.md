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

## Session 13 — 2026-12-01 — password generator in account form (W-43)

- **Task given to the AI:** Add a dropdown next to the eye button in the add/edit account form that generates a password, with checkboxes for symbols/lowercase/uppercase/numbers (at least one required) and a length slider.
- **What the AI produced:** 🎲 button next to 👁 opens a dropdown with 4 charset checkboxes, a length slider (8–64, default 20), and Generate; the generator is a pure exported `generatePassword()` using `crypto.getRandomValues`, guaranteeing at least one char from each selected set, clamped length, and null when nothing is selected (the UI also blocks unchecking the last box, with a toast). 4 new unit tests.
- **What I kept / changed:** Kept as requested; slider range 8–64 chosen as reasonable.
- **Observations:** Helped: generator is pure and fully unit-tested (length, charset membership, inclusion of each selected set, uniqueness across calls, null-on-empty); `crypto.getRandomValues` is available both in the webview and in Node, so tests run the same code. 15/15 JS tests pass; Rust unchanged (37). No backend changes needed — generation is client-side and the password is stored via the existing encrypted path.

---

## Session 14 — 2026-12-01 — SVG icons, alignment, logout bug (W-44/W-45)

- **Task given to the AI:** (1) left-align checkboxes, right-align their texts; (2) replace emoji buttons with Font Awesome-style icons like the eye; (3) bug: logging out with no master password set still shows the password prompt — hide Log out in that case.
- **What the AI produced:** Emoji buttons (👁🙈🎲⚙) replaced with inline SVG icons (eye, eye-off, dice, sliders) in `currentColor` — vendored inline instead of the FA CDN so the app stays offline and CSP-friendly; radio rows now `space-between` (box left, label right) in both settings and the generator menu; `refresh()` hides the Log out button when `has_master_password` is false, fixing the bug at its root (lock screen can no longer appear for a passwordless vault). SPEC gained W-44/W-45.
- **What I kept / changed:** Used the user's suggested fix (hide Log out) rather than making lock a no-op.
- **Observations:** Helped: the bug's root cause was that `lock` + `refresh` always showed the lock screen; gating on `has_master_password` is cleaner than special-casing. Inline SVG chosen over loading font-awesome from a CDN — a desktop app shouldn't fetch icons at runtime. 15/15 JS tests pass; Rust unchanged (37).

---

## Session 15 — 2026-12-01 — checkbox alignment fix + disable auto-clear (W-46)

- **Task given to the AI:** Checkboxes still not left-aligned (screenshot); add an option to disable the clipboard clear timer entirely.
- **What the AI produced:** Root-caused the alignment: the global `input` rule (`width:100%`, big padding) was overriding the checkbox sizing, so `space-between` didn't pin them left. Radio rows are now CSS grid (`auto 1fr`, input `justify-self: start; padding: 0`, label `text-align: right`). Added a "Don't auto-clear clipboard" checkbox in the footer — checking it sets TTL=0 (backend `clear_delay(0)` already means "never clear", covered by tests), disables the number input, and the state is reflected on load. SPEC gained W-46, W-44 note updated.
- **What I kept / changed:** Reused the existing TTL=0 semantics rather than adding a separate flag — one source of truth.
- **Observations:** The first alignment attempt failed because of CSS specificity (base `input` rule) — the grid fix removes the dependency on width/padding entirely. 15/15 JS tests pass; Rust unchanged (37).

---

## Session 16 — 2026-12-01 — left-align all checkbox rows (W-44 adjustment)

- **Task given to the AI:** Left-align every checkbox and its corresponding text in the program (undo the right-aligned labels).
- **What the AI produced:** Removed `text-align: right` from the shared `.radio` grid rule — checkbox flush left, text immediately after it, everywhere (generator menu, settings, footer).
- **What I kept / changed:** User simplified the alignment preference; the grid layout (which fixed the actual flush-left bug) stays.
- **Observations:** One-line CSS change; 15/15 JS tests still pass. SPEC W-44 reworded + session-16 log row. **Process note:** the first push of this change (a4111fa) accidentally shipped without `styles.css` because the edit and the copy-to-repo ran in the same tool batch — caught via the user's screenshot, fixed in 5d03a9f and verified by diffing the repo file against the workspace file.

---

## Session 17 — 2026-12-01 — popups cut off at small resolutions (W-47)

- **Task given to the AI:** At smaller resolutions the popup menu gets cut off; make it pop at the top or adapt to screen size.
- **What the AI produced:** Root cause: the generator menu was `position: absolute` inside the modal card, which has `overflow-y: auto` — so the card clipped it, and at small heights it dropped off-window. Fix: one shared `placeNear()` helper now positions both modal cards and the generator menu `position: fixed`; popups open below the trigger, flip above it when there's no room, clamp to the window edges (min 8px), get a dynamic `max-height` (window − 16px) with internal scrolling. SPEC gained W-47.
- **What I kept / changed:** User accepted "adapts to screen size" over a fixed top placement — flipping + clamping does that.
- **Observations:** The screenshot wasn't readable from the sandbox this time, so the diagnosis came from the CSS structure (overflow clipping was certain). Learned from session 16: never batch a file edit with the copy-to-repo command — this push was done as a separate verified step. 15/15 JS tests pass.

---

## Session 18 — 2026-12-01 — dmenu/desktop integration instructions

- **Task given to the AI:** How to add the app to dmenu on Arch/i3; is there a standalone executable so `cargo tauri dev` from the right directory isn't needed?
- **What the AI produced:** Confirmed the release binary is standalone (vault path comes from the OS app-data dir, not cwd). Added `packaging/clipvault.desktop` to the repo and a README section with the exact install commands (`cargo build --release`, install binary to `~/.local/bin`, install desktop file + icon, `update-desktop-database`), plus a note on enabling Tauri bundling for AppImage/.deb later.
- **What I kept / changed:** Kept `bundle.active = false` — manual `.desktop` registration is lighter for a personal utility.
- **Observations:** No code change; docs + packaging file only. The app was already cwd-independent by design (path via `app.path().app_data_dir()` in `main.rs`).

---

## Session 19 — 2026-12-01 — merged to main

- **Task given to the AI:** Push the work to `main`.
- **What the AI produced:** `gh pr merge` was blocked by the sandbox proxy, so it did a local `git merge --no-ff` of `vibe/clipvault-scaffold-2461e3` into `main` and pushed; PR #1 is now merged (commit `e57b5a2`).
- **What I kept / changed:** Branch kept (not deleted); PR #1 remains as the review record.
- **Observations:** Direct push to `main` worked — the repo has no branch protection. Final state: 37 Rust + 15 JS tests, SPEC with W-01…W-47, README architecture, this log.

---

## Session template (copy for each new session)

## Session N — YYYY-MM-DD — <short title>

- **Task given to the AI:**
- **What the AI produced:**
- **What I kept / changed:**
- **Observations:**
