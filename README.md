# ClipVault Mobile

A cross-platform (Android / iOS / web) password-clipboard app built with
**React Native + Expo (SDK 58)**. Store your account logins in an encrypted local
vault and copy a password to the clipboard with **one tap**. The clipboard
auto-clears after a configurable time. A master password is optional.

> The original desktop (Tauri/Rust) version of this project lives on `main` and
> earlier branches — this branch is the React rewrite with the same
> architectural choices.

## Architecture (MVVM-style layers, all in `src/`)

```
┌──────────────────────────────┐
│  UI — src/ui/ (screens,      │  components only; no business logic
│  components) + src/App.js    │
└───────────────┬──────────────┘
                │ hooks / context
┌───────────────▼──────────────┐
│  ViewModel — src/viewmodel/  │  app state: lock/unlock, account list,
│  (React context + hooks)     │  clipboard TTL; calls the model
├──────────────────────────────┤
│  Model — src/model/          │  domain entities + rules: duplicate
│                              │  names, blank-password-on-edit, TTL clamp
│  Data — src/data/            │  expo-sqlite (one encrypted envelope row),
│                              │  PBKDF2-SHA256 KDF + AES-256-CTR/HMAC-SHA256 (aes-js)
│  Service — src/service/      │  clipboard copy + timed auto-clear
└──────────────────────────────┘
```

(Networking is intentionally absent — local-only app, same as the desktop
version.)

## Project layout

```
├── app.json            Expo config (name, icon, splash)
├── index.js            entry point (registerRootComponent)
├── package.json        deps + npm overrides (vulnerability pins) + engines (node >=22.13)
├── assets/icon.png     app icon
├── src/
│   ├── App.js          demo home screen (search, list, copy) — replace with src/ui/
│   ├── model/          (planned) domain + rules + unit tests
│   ├── data/           (planned) crypto + vault storage + tests
│   ├── viewmodel/      (planned) state
│   └── ui/             (planned) screens/components
├── README.md · SPEC.md · LLM_PROCESS.md
└── .gitignore          node_modules/, .expo/, dist/, *.enc, …
```

## Run it (Linux Mint / Ubuntu / Arch)

Expo SDK 58 needs **Node ≥ 22.13**:

- Mint/Ubuntu: `curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs`
- Arch: `sudo pacman -S nodejs-lts-jod`

```bash
git clone https://github.com/ChimerA1337/ClipVault.git ~/ClipVault
cd ~/ClipVault && git checkout mobile/expo
npm install
npx expo install --fix     # one-time: align expo-* packages to the SDK
npx expo start --clear
```

Then scan the QR with **Expo Go** (SDK 58) on your phone, press `w` for web, or
`a` with an Android emulator.

## Tests & audit

```bash
npm test          # jest-expo, once the model/data layers land (see SPEC W-06)
npm audit         # clean — vulnerable transitive build-time deps are pinned via overrides
```

Never run `npm audit fix --force` — it downgrades `expo` and breaks SDK 58.

## Security model

- Vault payload always AES-256-GCM-encrypted with a random DEK; with a master
  password the DEK is wrapped by a KDF-derived key; without one the DEK is stored
  alongside (screen-peep protection, documented in SPEC W-03).
- RN has no Node `crypto`, so `src/data/crypto.js` uses `expo-crypto`
  (randomness), `hash.js` (PBKDF2-SHA256 100k iterations + HMAC-SHA256) and
  `aes-js@3.x` (AES-256-CTR) — encrypt-then-MAC, all pure JS, works in Expo Go
  (aes-js 3.x has no GCM; 4.x doesn't exist on the registry). For stronger
  memory-hard KDF, swap in Argon2 via a native module in a dev build
  (`npx expo prebuild` + `npx expo run:android`).
- **SQLite (SPEC W-16)**: `src/data/db.js` stores exactly one row — the encrypted
  envelope blob. No plaintext secrets in columns. Set `android:allowBackup=false`
  so the DB never leaves the device via backups; DEK goes to `expo-secure-store`
  (Keychain/Keystore) when no master password is set.
- Clipboard copy goes through `expo-clipboard`; auto-clear only if unchanged.
