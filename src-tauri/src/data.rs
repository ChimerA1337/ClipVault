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
const ENVELOPE_VERSION: u32 = 2;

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

pub fn random_dek() -> Zeroizing<[u8; 32]> {
    let mut raw = [0u8; 32];
    OsRng.fill_bytes(&mut raw);
    let mut dek = Zeroizing::new([0u8; 32]);
    dek.copy_from_slice(&raw);
    dek
}

pub struct MasterWrap {
    pub kek: Zeroizing<[u8; 32]>,
    pub salt: Vec<u8>,
    pub nonce: Vec<u8>,
    pub wrapped_dek: Vec<u8>,
}

pub fn wrap_with_master(master: &str, dek: &[u8; 32]) -> Result<MasterWrap, String> {
    let mut salt = vec![0u8; SALT_LEN];
    OsRng.fill_bytes(&mut salt);
    let kek = derive_key(master, &salt)?;
    let (nonce, wrapped_dek) = encrypt(&kek, dek)?;
    Ok(MasterWrap {
        kek,
        salt,
        nonce,
        wrapped_dek,
    })
}

#[derive(Serialize, Deserialize)]
pub struct Envelope {
    pub version: u32,
    pub kdf: String,
    #[serde(default)]
    pub dek_wrap: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub salt: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub wrap_nonce: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub wrap_ciphertext: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub plain_dek: Option<String>,
    pub nonce: String,
    pub ciphertext: String,
}

pub struct OpenedVault {
    pub dek: Zeroizing<[u8; 32]>,
    pub master_wrap: Option<MasterWrap>,
    pub vault: Vault,
    pub has_master: bool,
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

    pub fn has_master(&self) -> bool {
        self.read_envelope()
            .map(|e| e.dek_wrap.as_deref() != Some("plain"))
            .unwrap_or(false)
    }

    pub fn create(&self, master: Option<&str>) -> Result<OpenedVault, String> {
        let dek = random_dek();
        let vault = Vault::new();
        let master_wrap = match master {
            Some(m) if !m.trim().is_empty() => Some(wrap_with_master(m, &dek)?),
            _ => None,
        };
        self.save(&dek, &vault, master_wrap.as_ref())?;
        Ok(OpenedVault {
            dek,
            has_master: master_wrap.is_some(),
            master_wrap,
            vault,
        })
    }

    pub fn load(&self, master: Option<&str>) -> Result<OpenedVault, String> {
        let env = self.read_envelope()?;
        let (dek, master_wrap): (Zeroizing<[u8; 32]>, Option<MasterWrap>) =
            match env.dek_wrap.as_deref() {
                None => {
                    let master = master.ok_or("this vault requires a master password")?;
                    let salt = STANDARD
                        .decode(env.salt.as_deref().ok_or("vault salt is missing")?)
                        .map_err(|e| format!("vault salt is invalid: {e}"))?;
                    if salt.len() != SALT_LEN {
                        return Err("vault salt has unexpected length".to_string());
                    }
                    let kek = derive_key(master, &salt)?;
                    let mw = wrap_with_master(master, &kek)?;
                    (kek, Some(mw))
                }
                Some("argon2id") => {
                    let master = master.ok_or("this vault requires a master password")?;
                    let salt = STANDARD
                        .decode(env.salt.as_deref().ok_or("vault salt is missing")?)
                        .map_err(|e| format!("vault salt is invalid: {e}"))?;
                    let kek = derive_key(master, &salt)?;
                    let wn = STANDARD
                        .decode(env.wrap_nonce.as_deref().ok_or("wrap nonce is missing")?)
                        .map_err(|e| format!("wrap nonce is invalid: {e}"))?;
                    let wc = STANDARD
                        .decode(
                            env.wrap_ciphertext
                                .as_deref()
                                .ok_or("wrap data is missing")?,
                        )
                        .map_err(|e| format!("wrap ciphertext is invalid: {e}"))?;
                    let dek_bytes = decrypt(&kek, &wn, &wc)
                        .map_err(|_| "wrong master password or corrupted vault".to_string())?;
                    if dek_bytes.len() != 32 {
                        return Err("wrapped key has unexpected length".to_string());
                    }
                    let mut dek = Zeroizing::new([0u8; 32]);
                    dek.copy_from_slice(&dek_bytes);
                    (
                        dek,
                        Some(MasterWrap {
                            kek,
                            salt,
                            nonce: wn,
                            wrapped_dek: wc,
                        }),
                    )
                }
                Some("plain") => {
                    let dek_bytes = STANDARD
                        .decode(env.plain_dek.as_deref().ok_or("plain dek is missing")?)
                        .map_err(|e| format!("plain dek is invalid: {e}"))?;
                    if dek_bytes.len() != 32 {
                        return Err("plain dek has unexpected length".to_string());
                    }
                    let mut dek = Zeroizing::new([0u8; 32]);
                    dek.copy_from_slice(&dek_bytes);
                    (dek, None)
                }
                Some(other) => return Err(format!("unknown dek_wrap '{other}'")),
            };
        let nonce = STANDARD
            .decode(&env.nonce)
            .map_err(|e| format!("vault nonce is invalid: {e}"))?;
        let ciphertext = STANDARD
            .decode(&env.ciphertext)
            .map_err(|e| format!("vault ciphertext is invalid: {e}"))?;
        let plain = decrypt(&dek, &nonce, &ciphertext)
            .map_err(|_| "vault content is corrupted".to_string())?;
        let vault: Vault = serde_json::from_slice(&plain)
            .map_err(|e| format!("vault content is corrupted: {e}"))?;
        let has_master = master_wrap.is_some();
        Ok(OpenedVault {
            dek,
            master_wrap,
            has_master,
            vault,
        })
    }

    pub fn save(
        &self,
        dek: &Zeroizing<[u8; 32]>,
        vault: &Vault,
        master_wrap: Option<&MasterWrap>,
    ) -> Result<(), String> {
        let plain = serde_json::to_vec(vault).map_err(|e| e.to_string())?;
        let (nonce, ciphertext) = encrypt(dek, &plain)?;
        let (dek_wrap, salt, wrap_nonce, wrap_ciphertext, plain_dek) = match master_wrap {
            Some(w) => (
                "argon2id",
                Some(STANDARD.encode(&w.salt)),
                Some(STANDARD.encode(&w.nonce)),
                Some(STANDARD.encode(&w.wrapped_dek)),
                None,
            ),
            None => (
                "plain",
                None,
                None,
                None,
                Some(STANDARD.encode(dek.as_slice())),
            ),
        };
        let env = Envelope {
            version: ENVELOPE_VERSION,
            kdf: KDF_LABEL.to_string(),
            dek_wrap: Some(dek_wrap.to_string()),
            salt,
            wrap_nonce,
            wrap_ciphertext,
            plain_dek,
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
    fn create_without_master_loads_without_password() {
        let (store, dir) = temp_store("plain");
        let opened = store.create(None).unwrap();
        assert!(!opened.has_master);
        assert!(!store.has_master());
        let mut vault = opened.vault;
        vault.add(sample_entry("GitHub")).unwrap();
        store.save(&opened.dek, &vault, None).unwrap();
        let loaded = store.load(None).unwrap();
        assert!(!loaded.has_master);
        assert_eq!(loaded.vault.get("GitHub").unwrap().password, "s3cret 🔒");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn create_with_master_requires_password_to_load() {
        let (store, dir) = temp_store("master");
        let opened = store.create(Some("master")).unwrap();
        assert!(opened.has_master);
        assert!(store.has_master());
        let mut vault = opened.vault;
        vault.add(sample_entry("Bank")).unwrap();
        store
            .save(&opened.dek, &vault, opened.master_wrap.as_ref())
            .unwrap();

        assert!(store.load(None).is_err());
        let err = store.load(Some("wrong")).err().unwrap();
        assert!(err.contains("wrong master password"), "unexpected: {err}");
        let loaded = store.load(Some("master")).unwrap();
        assert!(loaded.has_master);
        assert!(loaded.vault.get("Bank").is_some());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn set_master_on_plain_vault_then_remove_again() {
        let (store, dir) = temp_store("toggle");
        let opened = store.create(None).unwrap();
        let mut vault = opened.vault;
        vault.add(sample_entry("A")).unwrap();

        let mw = wrap_with_master("newpw", &opened.dek).unwrap();
        store.save(&opened.dek, &vault, Some(&mw)).unwrap();
        assert!(store.has_master());
        assert!(store.load(None).is_err());
        assert!(store.load(Some("newpw")).is_ok());

        store.save(&opened.dek, &vault, None).unwrap();
        assert!(!store.has_master());
        let loaded = store.load(None).unwrap();
        assert!(loaded.vault.get("A").is_some());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn legacy_v1_envelope_still_loads() {
        let (store, dir) = temp_store("legacy");
        let salt = vec![9u8; SALT_LEN];
        let kek = derive_key("oldmaster", &salt).unwrap();
        let mut vault = Vault::new();
        vault.add(sample_entry("Legacy")).unwrap();
        let (nonce, ct) = encrypt(&kek, &serde_json::to_vec(&vault).unwrap()).unwrap();
        let legacy = serde_json::json!({
            "version": 1,
            "kdf": KDF_LABEL,
            "salt": STANDARD.encode(&salt),
            "nonce": STANDARD.encode(&nonce),
            "ciphertext": STANDARD.encode(&ct),
        });
        std::fs::write(&store.path, legacy.to_string()).unwrap();
        assert!(store.has_master());
        let loaded = store.load(Some("oldmaster")).unwrap();
        assert!(loaded.has_master);
        assert_eq!(loaded.vault.get("Legacy").unwrap().password, "s3cret 🔒");
        assert!(store.load(Some("nope")).is_err());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn load_missing_file_fails() {
        let dir =
            std::env::temp_dir().join(format!("clipvault-test-{}-missing", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let store = VaultStore::new(dir.join("vault.enc"));
        assert!(!store.exists());
        assert!(store.load(None).is_err());
    }

    #[test]
    fn load_corrupted_file_fails() {
        let (store, dir) = temp_store("corrupt");
        std::fs::write(&store.path, "not json at all").unwrap();
        let err = store.load(None).err().unwrap();
        assert!(err.contains("corrupted"), "unexpected: {err}");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn save_is_atomic_and_leaves_no_tmp_file() {
        let (store, dir) = temp_store("atomic");
        let opened = store.create(None).unwrap();
        store.save(&opened.dek, &opened.vault, None).unwrap();
        let entries: Vec<_> = std::fs::read_dir(&dir).unwrap().collect();
        assert_eq!(entries.len(), 1, "only vault.enc should remain");
        assert!(dir.join("vault.enc").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
