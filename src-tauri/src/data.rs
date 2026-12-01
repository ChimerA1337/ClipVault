use crate::model::Vault;
use aes_gcm::aead::rand_core::RngCore;
use aes_gcm::aead::{Aead, KeyInit, OsRng};
use aes_gcm::{Aes256Gcm, Nonce};
use argon2::password_hash::{PasswordHasher, SaltString};
use argon2::Argon2;
use base64::engine::general_purpose::STANDARD;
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

#[derive(Serialize, Deserialize)]
pub struct Envelope {
    pub version: u32,
    pub kdf: String,
    pub salt: String,
    pub nonce: String,
    pub ciphertext: String,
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

    pub fn create(&self, master: &str) -> Result<(Zeroizing<[u8; 32]>, Vec<u8>, Vault), String> {
        let mut salt = vec![0u8; SALT_LEN];
        OsRng.fill_bytes(&mut salt);
        let key = derive_key(master, &salt)?;
        let vault = Vault::new();
        self.save(&key, &salt, &vault)?;
        Ok((key, salt, vault))
    }

    pub fn load(&self, master: &str) -> Result<(Zeroizing<[u8; 32]>, Vec<u8>, Vault), String> {
        let raw = std::fs::read_to_string(&self.path)
            .map_err(|e| format!("cannot read vault file: {e}"))?;
        let env: Envelope =
            serde_json::from_str(&raw).map_err(|e| format!("vault file is corrupted: {e}"))?;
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
        Ok((key, salt, vault))
    }

    pub fn save(
        &self,
        key: &Zeroizing<[u8; 32]>,
        salt: &[u8],
        vault: &Vault,
    ) -> Result<(), String> {
        let plain = serde_json::to_vec(vault).map_err(|e| e.to_string())?;
        let (nonce, ciphertext) = encrypt(key, &plain)?;
        let env = Envelope {
            version: ENVELOPE_VERSION,
            kdf: KDF_LABEL.to_string(),
            salt: STANDARD.encode(salt),
            nonce: STANDARD.encode(&nonce),
            ciphertext: STANDARD.encode(&ciphertext),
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
    fn envelope_base64_fields_round_trip() {
        let key = derive_key("master", &[2u8; SALT_LEN]).unwrap();
        let (nonce, ct) = encrypt(&key, b"payload").unwrap();
        let env = Envelope {
            version: ENVELOPE_VERSION,
            kdf: KDF_LABEL.to_string(),
            salt: STANDARD.encode([2u8; SALT_LEN]),
            nonce: STANDARD.encode(&nonce),
            ciphertext: STANDARD.encode(&ct),
        };
        let json = serde_json::to_string(&env).unwrap();
        let back: Envelope = serde_json::from_str(&json).unwrap();
        assert_eq!(back.version, ENVELOPE_VERSION);
        assert_eq!(STANDARD.decode(&back.salt).unwrap().len(), SALT_LEN);
        assert_eq!(STANDARD.decode(&back.nonce).unwrap().len(), NONCE_LEN);
        let recovered = decrypt(
            &key,
            &STANDARD.decode(&back.nonce).unwrap(),
            &STANDARD.decode(&back.ciphertext).unwrap(),
        )
        .unwrap();
        assert_eq!(recovered, b"payload");
    }

    #[test]
    fn create_then_load_preserves_entries_and_key() {
        let (store, dir) = temp_store("roundtrip");
        let (key, salt, mut vault) = store.create("master").unwrap();
        assert!(store.exists());
        vault.add(sample_entry("GitHub")).unwrap();
        store.save(&key, &salt, &vault).unwrap();

        let (key2, _salt2, vault2) = store.load("master").unwrap();
        assert_eq!(key.as_ref(), key2.as_ref());
        assert_eq!(vault2.get("GitHub").unwrap().password, "s3cret 🔒");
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
        let (key, salt, vault) = store.create("master").unwrap();
        store.save(&key, &salt, &vault).unwrap();
        let entries: Vec<_> = std::fs::read_dir(&dir).unwrap().collect();
        assert_eq!(entries.len(), 1, "only vault.enc should remain");
        assert!(dir.join("vault.enc").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
