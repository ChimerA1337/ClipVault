# ClipVault Mobile (Expo / React Native)

Cross-platform mobile port of the ClipVault desktop app (Tauri). Lives on the
`mobile/expo` branch in this repo; the desktop app stays on `main`.

## Install Expo on Linux Mint

Expo SDK 58 needs **Node.js ≥ 22.13** (SDK 52 needed ≥ 20). Install a new enough Node:

- **Linux Mint / Ubuntu**: `curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs`
- **Arch**: `sudo pacman -S nodejs-lts-jod` (Node 22 LTS; plain `nodejs` is even newer)

Then `node -v` should print v22.13+ or newer. If you see `EBADENGINE` warnings mentioning
`required: { node: '^22.13.0 ...' }`, your Node is too old — upgrade it.

Then get the project and start it:

```bash
git clone https://github.com/ChimerA1337/ClipVault.git ~/ClipVault
cd ~/ClipVault && git checkout mobile/expo
cd mobile
npm install
npx expo start
```

- **Phone**: install **Expo Go** from the Play Store, scan the QR code.
- **Web preview**: press `w` in the terminal (opens in the browser).
- **Android emulator**: install Android Studio + KVM
  (`sudo apt install -y qemu-kvm`, add yourself to the `kvm` group, re-login),
  create a device, then press `a`.

Alternative scaffold instead of this folder:
`npx create-expo-app@latest ClipVaultMobile` (then port the vault code in).

## Upgrading the Expo SDK (e.g. to SDK 58)

If your Expo Go app is newer than the project (e.g. "Project is incompatible with
this version of Expo Go"), upgrade the project instead of downgrading the app:

```bash
cd mobile
git pull                       # get the bumped package.json
npx expo install expo@^58     # bump the expo package
npx expo install --fix         # align react, react-native and all expo-* deps to SDK 58
npm install
npx expo start --clear         # clear Metro cache and restart
```

Then scan the QR again with the same Expo Go. (The reverse — installing an older
Expo Go — is possible via https://expo.dev/go?sdkVersion=52 but not recommended.)

## Dependencies & npm audit

`npm install` prints deprecation warnings and an audit summary — that's normal
for Expo's large tree. Check what's actually vulnerable:

```bash
npm audit              # full list
npm audit --omit=dev   # production deps only (what can ship in the app bundle)
npm audit fix          # apply non-breaking fixes
```

Avoid `npm audit fix --force`: with SDK 58 it wants to *downgrade* `expo` to 57
(a breaking change that would again mismatch your Expo Go app). Note that only
your app code is bundled into the phone app; the expo CLI / metro / plist / tar
deps where the remaining findings live are build-time only — confirm with
`npm audit --omit=dev` (should report 0 production vulnerabilities). If you
still want them gone, pin fixed versions via `overrides` in package.json
(e.g. `"tar": "^8.0.2"`, `"@xmldom/xmldom": "^0.8.15"`) and re-run `npm audit`.

## Structure

- `app.json` — Expo config (name, icon, splash; reuses the desktop icon).
- `index.js` — entry point (`registerRootComponent`).
- `App.js` — demo home screen: search + account list + copy button via
  `expo-clipboard`. Replace `DEMO_ACCOUNTS` with the real vault.

## Porting roadmap (from the desktop app)

1. **Vault format**: reuse the same envelope idea, but note React Native has no
   Node `crypto` — use `expo-crypto` for randomness/hashing, and a native Argon2
   module (e.g. `react-native-argon2`) or derive keys with PBKDF2 via
   `expo-crypto`. AES-256-GCM: use a JS lib like `react-native-aes-crypto` or a
   native module. Decision needed — keep the on-disk format compatible if you
   want both apps to read the same `vault.enc`.
2. **Layers**: port `model.rs` rules → `src/model.js`, persistence → AsyncStorage
   or expo-file-system, state → React context/hooks (the ViewModel), UI → screens.
3. **Clipboard auto-clear**: `expo-clipboard` + `setTimeout` (clear only if unchanged).
4. **Tests**: `jest-expo` for the model layer.

## Requirements

Tracked as W-48 in the repo-root `SPEC.md`.
