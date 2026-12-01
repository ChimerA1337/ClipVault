use crate::model::Vault;
use aes_gcm::aead::rand_core::RngCore;
use aes_gcm::aead::{Aead, KeyInit, OsRng};
use aes_gcm::{Aes256Gcm, Nonce};
use argon2::password_hash::{PasswordHasher, SaltString};
use argon2::Argon2;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use zeroize::Zeroizing;

const SALT_LEN: usize = 16;
const NONCE_LEN: usize = 12;
const KDF_LABEL: &str = "argon2id-aes256gcm";
const ENVELOPE_VERSION: u32 = 1;

pub fn derive_key(master: &str, salt: &[u8]) -> Result<Zeroizing<[u8; 32]>, String> {
    let salt_str = SaltString::encode_b64(salt).map_err(|e| e.to_string())?;
    let hash = Argon2::default()
        .hash_password(master.as_bytes(), &salt_str)
        .map_err(|e| format!("key derivation failed: {e}"))?;
    let bytes = hash
        .hash
        .ok_or_else(|| "key derivation produced no output".to_string())?;
    let bytes = bytes.as_bytes();
    if bytes.len() < 32 {
        return Err("key derivation produced a short hash".to_string());
    }
    let mut key = Zeroizing::new([0u8; 32]);
    key.copy_from_slice(&bytes[..32]);
    Ok(key)
}

pub fn encrypt(key: &[u8; 32], plaintext: &[u8]) -> Result<(Vec<u8>, Vec<u8>), String> {
    let cipher = Aes256Gcm::new_from_slice(key).map_err(|e| e.to_string())?;
    let mut nonce = vec![0u8; NONCE_LEN];
    OsRng.fill_bytes(&mut nonce);
    let ciphertext = cipher
        .encrypt(Nonce::from_slice(&nonce), plaintext)
        .map_err(|e| format!("encryption failed: {e}"))?;
    Ok((nonce, ciphertext))
}

pub fn decrypt(key: &[u8; 32], nonce: &[u8], ciphertext: &[u8]) -> Result<Vec<u8>, String> {
    let cipher = Aes256Gcm::new_from_slice(key).map_err(|e| e.to_string())?;
    cipher
        .decrypt(Nonce::from_slice(nonce), ciphertext)
        .map_err(|_| "decryption failed: wrong key or corrupted data".to_string())
}

pub fn generate_recovery_code() -> String {
    let mut raw = [0u8; 24];
    OsRng.fill_bytes(&mut raw);
    let b64 = URL_SAFE_NO_PAD.encode(raw);
    let mut out = String::new();
    for (i, ch) in b64.chars().enumerate() {
        if i > 0 && i % 8 == 0 {
            out.push('-');
        }
        out.push(ch);
    }
    out
}

pub struct RecoveryRecord {
    pub salt: Vec<u8>,
    pub nonce: Vec<u8>,
    pub wrapped_key: Vec<u8>,
}

pub fn wrap_key(recovery_code: &str, key: &[u8; 32]) -> Result<RecoveryRecord, String> {
    let mut rsalt = vec![0u8; SALT_LEN];
    OsRng.fill_bytes(&mut rsalt);
    let rkey = derive_key(recovery_code, &rsalt)?;
    let (nonce, wrapped) = encrypt(&rkey, key)?;
    Ok(RecoveryRecord {
        salt: rsalt,
        nonce,
        wrapped_key: wrapped,
    })
}

#[derive(Serialize, Deserialize)]
pub struct Envelope {
    pub version: u32,
    pub kdf: String,
    pub salt: String,
    pub nonce: String,
    pub ciphertext: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub recovery_salt: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub recovery_nonce: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub recovery_ciphertext: Option<String>,
}

impl Envelope {
    fn recovery_record(&self) -> Option<Result<RecoveryRecord, String>> {
        match (
            &self.recovery_salt,
            &self.recovery_nonce,
            &self.recovery_ciphertext,
        ) {
            (Some(s), Some(n), Some(c)) => Some((|| {
                Ok(RecoveryRecord {
                    salt: STANDARD
                        .decode(s)
                        .map_err(|e| format!("bad recovery salt: {e}"))?,
                    nonce: STANDARD
                        .decode(n)
                        .map_err(|e| format!("bad recovery nonce: {e}"))?,
                    wrapped_key: STANDARD
                        .decode(c)
                        .map_err(|e| format!("bad recovery ciphertext: {e}"))?,
                })
            })()),
            _ => None,
        }
    }
}

pub struct OpenedVault {
    pub key: Zeroizing<[u8; 32]>,
    pub salt: Vec<u8>,
    pub vault: Vault,
    pub recovery: Option<RecoveryRecord>,
    pub recovery_code: Option<String>,
}

pub struct VaultStore {
    path: PathBuf,
}

impl VaultStore {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }

    pub fn exists(&self) -> bool {
        self.path.exists()
    }

    fn read_envelope(&self) -> Result<Envelope, String> {
        let raw = std::fs::read_to_string(&self.path)
            .map_err(|e| format!("cannot read vault file: {e}"))?;
        serde_json::from_str(&raw).map_err(|e| format!("vault file is corrupted: {e}"))
    }

    pub fn has_recovery(&self) -> bool {
        self.read_envelope()
            .map(|e| e.recovery_salt.is_some())
            .unwrap_or(false)
    }

    pub fn create(&self, master: &str) -> Result<OpenedVault, String> {
        let mut salt = vec![0u8; SALT_LEN];
        OsRng.fill_bytes(&mut salt);
        let key = derive_key(master, &salt)?;
        let vault = Vault::new();
        let code = generate_recovery_code();
        let recovery = wrap_key(&code, &key)?;
        self.save(&key, &salt, &vault, Some(&recovery))?;
        Ok(OpenedVault {
            key,
            salt,
            vault,
            recovery: Some(recovery),
            recovery_code: Some(code),
        })
    }

    pub fn load(&self, master: &str) -> Result<OpenedVault, String> {
        let env = self.read_envelope()?;
        let salt = STANDARD
            .decode(&env.salt)
            .map_err(|e| format!("vault salt is invalid: {e}"))?;
        if salt.len() != SALT_LEN {
            return Err("vault salt has unexpected length".to_string());
        }
        let key = derive_key(master, &salt)?;
        let nonce = STANDARD
            .decode(&env.nonce)
            .map_err(|e| format!("vault nonce is invalid: {e}"))?;
        let ciphertext = STANDARD
            .decode(&env.ciphertext)
            .map_err(|e| format!("vault ciphertext is invalid: {e}"))?;
        let plain = decrypt(&key, &nonce, &ciphertext)
            .map_err(|_| "wrong master password or corrupted vault".to_string())?;
        let vault: Vault = serde_json::from_slice(&plain)
            .map_err(|e| format!("vault content is corrupted: {e}"))?;
        let recovery = env.recovery_record().transpose()?;
        Ok(OpenedVault {
            key,
            salt,
            vault,
            recovery,
            recovery_code: None,
        })
    }

    pub fn recover(&self, code: &str, new_master: &str) -> Result<OpenedVault, String> {
        let env = self.read_envelope()?;
        let rec = env
            .recovery_record()
            .ok_or_else(|| "no recovery code is set for this vault".to_string())??;
        let rkey = derive_key(code, &rec.salt)?;
        let vault_key_bytes = decrypt(&rkey, &rec.nonce, &rec.wrapped_key)
            .map_err(|_| "wrong recovery code".to_string())?;
        if vault_key_bytes.len() != 32 {
            return Err("recovery record is corrupted".to_string());
        }
        let mut vault_key = Zeroizing::new([0u8; 32]);
        vault_key.copy_from_slice(&vault_key_bytes);
        let nonce = STANDARD
            .decode(&env.nonce)
            .map_err(|e| format!("vault nonce is invalid: {e}"))?;
        let ciphertext = STANDARD
            .decode(&env.ciphertext)
            .map_err(|e| format!("vault ciphertext is invalid: {e}"))?;
        let plain = decrypt(&vault_key, &nonce, &ciphertext)
            .map_err(|_| "vault content is corrupted".to_string())?;
        let vault: Vault = serde_json::from_slice(&plain)
            .map_err(|e| format!("vault content is corrupted: {e}"))?;
        let mut salt = vec![0u8; SALT_LEN];
        OsRng.fill_bytes(&mut salt);
        let new_key = derive_key(new_master, &salt)?;
        let (rnonce, wrapped) = encrypt(&rkey, new_key.as_slice())?;
        let recovery = RecoveryRecord {
            salt: rec.salt,
            nonce: rnonce,
            wrapped_key: wrapped,
        };
        self.save(&new_key, &salt, &vault, Some(&recovery))?;
        Ok(OpenedVault {
            key: new_key,
            salt,
            vault,
            recovery: Some(recovery),
            recovery_code: None,
        })
    }

    pub fn save(
        &self,
        key: &Zeroizing<[u8; 32]>,
        salt: &[u8],
        vault: &Vault,
        recovery: Option<&RecoveryRecord>,
    ) -> Result<(), String> {
        let plain = serde_json::to_vec(vault).map_err(|e| e.to_string())?;
        let (nonce, ciphertext) = encrypt(key, &plain)?;
        let env = Envelope {
            version: ENVELOPE_VERSION,
            kdf: KDF_LABEL.to_string(),
            salt: STANDARD.encode(salt),
            nonce: STANDARD.encode(&nonce),
            ciphertext: STANDARD.encode(&ciphertext),
            recovery_salt: recovery.map(|r| STANDARD.encode(&r.salt)),
            recovery_nonce: recovery.map(|r| STANDARD.encode(&r.nonce)),
            recovery_ciphertext: recovery.map(|r| STANDARD.encode(&r.wrapped_key)),
        };
        if let Some(parent) = self.path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| format!("cannot create data dir: {e}"))?;
        }
        let tmp = self.path.with_extension("tmp");
        std::fs::write(
            &tmp,
            serde_json::to_string_pretty(&env).map_err(|e| e.to_string())?,
        )
        .map_err(|e| format!("cannot write vault file: {e}"))?;
        std::fs::rename(&tmp, &self.path).map_err(|e| format!("cannot replace vault file: {e}"))?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::Entry;
    use std::sync::atomic::{AtomicU32, Ordering};

    static COUNTER: AtomicU32 = AtomicU32::new(0);

    fn temp_store(tag: &str) -> (VaultStore, PathBuf) {
        let n = COUNTER.fetch_add(1, Ordering::SeqCst);
        let dir = std::env::temp_dir().join(format!(
            "clipvault-test-{}-{}-{}",
            std::process::id(),
            tag,
            n
        ));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        (VaultStore::new(dir.join("vault.enc")), dir)
    }

    fn sample_entry(name: &str) -> Entry {
        Entry {
            name: name.to_string(),
            username: "user".to_string(),
            password: "s3cret 🔒".to_string(),
            url: "https://example.com".to_string(),
            notes: String::new(),
        }
    }

    #[test]
    fn derive_key_is_deterministic_for_same_inputs() {
        let salt = [7u8; SALT_LEN];
        let k1 = derive_key("master", &salt).unwrap();
        let k2 = derive_key("master", &salt).unwrap();
        assert_eq!(k1.as_ref(), k2.as_ref());
    }

    #[test]
    fn derive_key_differs_for_different_salt_or_master() {
        let salt = [7u8; SALT_LEN];
        let other_salt = [8u8; SALT_LEN];
        let k1 = derive_key("master", &salt).unwrap();
        let k2 = derive_key("master", &other_salt).unwrap();
        let k3 = derive_key("other", &salt).unwrap();
        assert_ne!(k1.as_ref(), k2.as_ref());
        assert_ne!(k1.as_ref(), k3.as_ref());
    }

    #[test]
    fn encrypt_decrypt_round_trip() {
        let key = derive_key("master", &[1u8; SALT_LEN]).unwrap();
        let plaintext = b"hello vault";
        let (nonce, ct) = encrypt(&key, plaintext).unwrap();
        assert_eq!(nonce.len(), NONCE_LEN);
        let back = decrypt(&key, &nonce, &ct).unwrap();
        assert_eq!(back, plaintext);
    }

    #[test]
    fn decrypt_with_wrong_key_fails() {
        let key = derive_key("master", &[1u8; SALT_LEN]).unwrap();
        let wrong = derive_key("wrong", &[1u8; SALT_LEN]).unwrap();
        let (nonce, ct) = encrypt(&key, b"data").unwrap();
        assert!(decrypt(&wrong, &nonce, &ct).is_err());
    }

    #[test]
    fn recovery_code_format_is_grouped() {
        let code = generate_recovery_code();
        assert_eq!(code.chars().filter(|c| *c == '-').count(), 3);
        assert_eq!(code.len(), 35);
        let other = generate_recovery_code();
        assert_ne!(code, other);
    }

    #[test]
    fn create_then_load_preserves_entries_and_key() {
        let (store, dir) = temp_store("roundtrip");
        let opened = store.create("master").unwrap();
        assert!(store.exists());
        assert!(store.has_recovery());
        assert!(opened.recovery_code.is_some());
        let mut vault = opened.vault;
        vault.add(sample_entry("GitHub")).unwrap();
        store
            .save(&opened.key, &opened.salt, &vault, opened.recovery.as_ref())
            .unwrap();

        let loaded = store.load("master").unwrap();
        assert_eq!(opened.key.as_ref(), loaded.key.as_ref());
        assert!(loaded.recovery.is_some());
        assert!(loaded.recovery_code.is_none());
        assert_eq!(loaded.vault.get("GitHub").unwrap().password, "s3cret 🔒");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn recover_with_code_resets_master_password() {
        let (store, dir) = temp_store("recover");
        let opened = store.create("old-master").unwrap();
        let code = opened.recovery_code.clone().unwrap();
        let mut vault = opened.vault;
        vault.add(sample_entry("Bank")).unwrap();
        store
            .save(&opened.key, &opened.salt, &vault, opened.recovery.as_ref())
            .unwrap();

        let recovered = store.recover(&code, "new-master").unwrap();
        assert_eq!(recovered.vault.get("Bank").unwrap().password, "s3cret 🔒");
        let loaded = store.load("new-master").unwrap();
        assert!(loaded.vault.get("Bank").is_some());
        assert!(store.load("old-master").is_err());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn recover_with_wrong_code_fails() {
        let (store, dir) = temp_store("recoverwrong");
        store.create("master").unwrap();
        let err = store.recover("wrong-code", "new").err().unwrap();
        assert!(err.contains("wrong recovery code"), "unexpected: {err}");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn v1_envelope_without_recovery_still_loads() {
        let (store, dir) = temp_store("v1");
        let opened = store.create("master").unwrap();
        let mut vault = opened.vault;
        vault.add(sample_entry("A")).unwrap();
        store.save(&opened.key, &opened.salt, &vault, None).unwrap();
        assert!(!store.has_recovery());
        let loaded = store.load("master").unwrap();
        assert!(loaded.recovery.is_none());
        assert!(loaded.vault.get("A").is_some());
        let err = store.recover("anything", "x").err().unwrap();
        assert!(err.contains("no recovery code"), "unexpected: {err}");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn load_with_wrong_password_fails() {
        let (store, dir) = temp_store("wrongpw");
        store.create("master").unwrap();
        let err = store.load("wrong").err().unwrap();
        assert!(err.contains("wrong master password"), "unexpected: {err}");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn load_missing_file_fails() {
        let dir =
            std::env::temp_dir().join(format!("clipvault-test-{}-missing", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let store = VaultStore::new(dir.join("vault.enc"));
        assert!(!store.exists());
        assert!(store.load("x").is_err());
    }

    #[test]
    fn load_corrupted_file_fails() {
        let (store, dir) = temp_store("corrupt");
        std::fs::write(&store.path, "not json at all").unwrap();
        let err = store.load("master").err().unwrap();
        assert!(err.contains("corrupted"), "unexpected: {err}");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn save_is_atomic_and_leaves_no_tmp_file() {
        let (store, dir) = temp_store("atomic");
        let opened = store.create("master").unwrap();
        store
            .save(&opened.key, &opened.salt, &opened.vault, None)
            .unwrap();
        let entries: Vec<_> = std::fs::read_dir(&dir).unwrap().collect();
        assert_eq!(entries.len(), 1, "only vault.enc should remain");
        assert!(dir.join("vault.enc").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
