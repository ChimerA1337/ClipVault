# ClipVault Mobile

A cross-platform (Android / iOS / web) password-clipboard app built with
**React Native + Expo (SDK 58)**. Store account logins in an encrypted local
**SQLite** database and copy a password to the clipboard with **one tap**. The
clipboard auto-clears after a configurable TTL. A master password is optional.

> The original desktop (Tauri/Rust) version lives on `main`; this branch
> (`mobile/expo`) is the React rewrite.

## Architecture (MVVM, all under `src/`)

```
┌──────────────────────────────┐
│  UI — src/ui/                │  LockScreen, HomeScreen, AccountRow,
│  + src/App.js                │  AccountFormScreen, SettingsScreen, Toast
└───────────────┬──────────────┘
                │  useVault() context
┌───────────────▼──────────────┐
│  ViewModel — src/viewmodel/  │  VaultContext: unlocked/busy/accounts/
│                              │  settings state, actions, auto-lock timer
├──────────────────────────────┤
│  Model — src/model/          │  rules & calculations: validation,
│                              │  duplicate/blank-password rules, TTL and
│                              │  auto-lock clamping, copyLabelFor,
│                              │  generatePassword (pure, unit-tested)
│  Data — src/data/            │  db.js (expo-sqlite schema + queries),
│                              │  crypto.js (SHA-256 verifier + AES-256-CTR/
│                              │  HMAC-SHA256 encrypt-then-MAC), vault.js
│                              │  (VaultStore: DEK, master-password wrap, CRUD)
│  Service — src/service/      │  clipboard.js: copy + timed auto-clear
└──────────────────────────────┘
```

The one-click copy path reads the password inside `VaultStore.readSecret` and
hands it straight to `expo-clipboard` — it never enters React state. On lock,
the in-memory DEK is zeroized.

## Project layout

```
├── app.json · index.js · package.json   (Expo config; engines node>=22.13; overrides)
├── assets/icon.png
├── src/
│   ├── App.js                 screen switch + theme wrapper
│   ├── model/index.js + model.test.js
│   ├── data/{db,crypto,vault}.js + vault.test.js
│   ├── service/clipboard.js + clipboard.test.js
│   ├── viewmodel/VaultContext.js
│   └── ui/{LockScreen,HomeScreen,AccountRow,AccountFormScreen,SettingsScreen,Toast}.js + ui.test.js
├── README.md · SPEC.md · LLM_PROCESS.md
└── .gitignore                 node_modules/, .expo/, *.db, *.enc, …
```

## Run (Linux Mint / Ubuntu / Arch)

Expo SDK 58 needs **Node ≥ 22.13**:

- Mint/Ubuntu: `curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs`
- Arch: `sudo pacman -S nodejs-lts-jod`

```bash
git clone https://github.com/ChimerA1337/ClipVault.git ~/ClipVault
cd ~/ClipVault && git checkout mobile/expo
npm install
npx expo install --fix     # align expo-* packages to the SDK
# if versions ever skew again, re-sync the renderer to react exactly:
# npm i -D react-test-renderer@"$(node -p "require('react/package.json').version")"
npm test                   # jest-expo: model + data + clipboard + UI tests
npx expo start --clear     # scan QR with Expo Go (SDK 58), or press w/a
```

## Resetting the vault data

`npx expo start --clear` only clears the Metro bundler cache — it does NOT
delete app data. To start over with an empty vault:

- Expo Go on Android: `adb shell pm clear host.exp.exponent`
  (or phone Settings → Apps → Expo Go → Storage → Clear data), or uninstall Expo Go.
- Or delete just the DB: the file is `clipvault.db` in the app sandbox.

## Installing on your phone permanently (standalone APK)

Expo Go is only a viewer — to get ClipVault as a real installed app, build a
standalone APK with EAS Build (free expo.dev account, no Android SDK needed on
the PC):

```bash
cd ~/Desktop/expo/ClipVault        # on the mobile/expo branch
npm install -g eas-cli             # or prefix every command with npx
npx eas-cli login                  # create/login at expo.dev (free)
npx eas-cli build --platform android --profile preview
# wait ~5-15 min, then open the printed URL / scan the QR ON YOUR PHONE,
# download the .apk, allow "install from unknown sources" for your browser,
# and install. The app then lives in your app drawer permanently.
```

`eas.json` is committed: `preview` builds a directly installable APK,
`production` builds an app-bundle (AAB) for the Play Store (`app-bundle`, not `aab` — EAS rejects the latter). Every code change needs a new
build to reach the installed app (for day-to-day development keep using Expo Go
as before).

Alternative without the cloud: a local build needs the Android SDK + JDK 17
(`sudo apt install openjdk-17-jdk`, Android Studio or `sdkmanager`), then
`ANDROID_HOME=... npx expo prebuild && npx expo run:android` with the phone
plugged in via USB (USB debugging on). The `/android` and `/ios` folders from
`prebuild` are gitignored.

### Troubleshooting the APK download/install (e.g. GrapheneOS)

- A preview APK is ~70–90 MB: EAS builds a *universal* APK with native libs
  for all CPU architectures (arm64/arm32/x86/x86_64) plus the JS bundle. That
  size is normal, not corruption.
- "Stuck at 75.84MB/75.84MB" means the transfer finished but finalizing the
  file hangs. Usual causes: not enough free storage (the APK is written AND
  extracted by the package manager — keep ~3× the APK size free), the
  browser missing the "Files and media" permission, or the browser being
  battery-restricted/backgrounded (GrapheneOS suspends background apps).
  Fixes: Settings → Storage (free space); Settings → Apps → browser →
  Permissions → Files and media → Allow; same app → Battery → Unrestricted;
  keep the browser in the foreground while downloading.
- Check a file manager's Downloads folder first: if the .apk is there at full
  size, the download actually completed — tap it, allow "install unknown
  apps" for that app, and install.
- Most reliable on hardened phones: download on the PC and install via ADB:
  get the artifact URL from the EAS build page, save it as clipvault.apk on the
  PC, then run `adb install clipvault.apk` (phone: Developer options → USB
  debugging on), or `adb push clipvault.apk /sdcard/Download/` and tap the file
  in a file manager.

## Security model

- SQLite file lives in the app sandbox; **password columns are always encrypted**
  (AES-256-CTR + HMAC-SHA256 under a random DEK) — never plaintext.
- With a master password, the DEK is wrapped under a key derived from the
  master password with a single SHA-256(salt + master) — a fast verifier, so
  unlocking is effectively instant (one hash + one AES decrypt) — stored in the
  `meta` table, and the app starts locked. Vaults created by older versions
  with PBKDF2 iterations remain readable (per-envelope `iter` field) and are
  transparently re-wrapped at the fast verifier on the next successful unlock.
  Tradeoff: the fast verifier resists shoulder-surfing, not offline brute-force
  of a stolen DB file (that needs Argon2 — see below).
- Without a master password the DEK is stored in `meta` (device-local; protects
  the file at rest on this device, not against someone opening the app).
- `allowBackup: false` in `app.json`, so the Android backup system excludes the
  DB; no secrets in logs, git, or docs (`*.db` gitignored).
- RN has no Node crypto: `expo-crypto` (randomness), `hash.js` (SHA-256/HMAC),
  `aes-js@3.x` (AES-CTR). Argon2 (stronger master-password KDF) / AES-GCM via a
  native module is the dev-build upgrade path (`npx expo prebuild` +
  `npx expo run:android`).

## Dependencies & audit

`package.json` carries an `overrides` block pinning fixed versions of vulnerable
transitive build-time deps, so `npm install && npm audit` is clean. Never
`npm audit fix --force` (it downgrades expo and breaks the SDK match).
