use aes_gcm::aead::rand_core::RngCore;
use aes_gcm::aead::{Aead, KeyInit, OsRng};
use aes_gcm::{Aes256Gcm, Nonce};
use argon2::password_hash::{PasswordHasher, SaltString};
use argon2::Argon2;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::PathBuf;
use zeroize::Zeroizing;

#[derive(Clone, Serialize, Deserialize)]
pub struct Entry {
    pub name: String,
    pub username: String,
    pub password: String,
    pub url: String,
    pub notes: String,
}

#[derive(Clone, Serialize)]
pub struct AccountInfo {
    pub name: String,
    pub username: String,
    pub url: String,
}

#[derive(Serialize, Deserialize)]
struct VaultFile {
    version: u32,
    kdf: String,
    salt: String,
    nonce: String,
    ciphertext: String,
}

#[derive(Default, Serialize, Deserialize)]
struct VaultData {
    #[serde(default)]
    entries: BTreeMap<String, Entry>,
}

fn derive_key(master: &str, salt: &[u8]) -> Result<Zeroizing<[u8; 32]>, String> {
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

pub struct VaultState {
    path: PathBuf,
    salt: Option<[u8; 16]>,
    key: Option<Zeroizing<[u8; 32]>>,
    data: Option<VaultData>,
    pub clipboard_ttl: u64,
}

impl VaultState {
    pub fn new(path: PathBuf) -> Self {
        Self {
            path,
            salt: None,
            key: None,
            data: None,
            clipboard_ttl: 30,
        }
    }

    pub fn needs_setup(&self) -> bool {
        !self.path.exists()
    }

    pub fn is_unlocked(&self) -> bool {
        self.key.is_some() && self.data.is_some()
    }

    pub fn unlock(&mut self, master: &str) -> Result<(), String> {
        if self.is_unlocked() {
            return Ok(());
        }
        if !self.path.exists() {
            let mut salt = [0u8; 16];
            OsRng.fill_bytes(&mut salt);
            let key = derive_key(master, &salt)?;
            self.salt = Some(salt);
            self.key = Some(key);
            self.data = Some(VaultData::default());
            return self.persist();
        }
        let raw = std::fs::read_to_string(&self.path)
            .map_err(|e| format!("cannot read vault file: {e}"))?;
        let file: VaultFile =
            serde_json::from_str(&raw).map_err(|e| format!("vault file is corrupted: {e}"))?;
        let salt_raw = STANDARD
            .decode(&file.salt)
            .map_err(|e| format!("vault salt is invalid: {e}"))?;
        if salt_raw.len() != 16 {
            return Err("vault salt has unexpected length".to_string());
        }
        let mut salt = [0u8; 16];
        salt.copy_from_slice(&salt_raw);
        let key = derive_key(master, &salt)?;
        let cipher = Aes256Gcm::new_from_slice(key.as_slice()).map_err(|e| e.to_string())?;
        let nonce_raw = STANDARD
            .decode(&file.nonce)
            .map_err(|e| format!("vault nonce is invalid: {e}"))?;
        let ct = STANDARD
            .decode(&file.ciphertext)
            .map_err(|e| format!("vault ciphertext is invalid: {e}"))?;
        let plain = cipher
            .decrypt(Nonce::from_slice(&nonce_raw), ct.as_ref())
            .map_err(|_| "wrong master password or corrupted vault".to_string())?;
        let data: VaultData = serde_json::from_slice(&plain)
            .map_err(|e| format!("vault content is corrupted: {e}"))?;
        self.salt = Some(salt);
        self.key = Some(key);
        self.data = Some(data);
        Ok(())
    }

    pub fn lock(&mut self) {
        self.key = None;
        self.data = None;
        self.salt = None;
    }

    pub fn list_accounts(&self) -> Result<Vec<AccountInfo>, String> {
        let data = self.data.as_ref().ok_or("vault is locked")?;
        Ok(data
            .entries
            .values()
            .map(|e| AccountInfo {
                name: e.name.clone(),
                username: e.username.clone(),
                url: e.url.clone(),
            })
            .collect())
    }

    pub fn get_entry(&self, name: &str) -> Option<Entry> {
        self.data.as_ref()?.entries.get(name).cloned()
    }

    pub fn add_account(&mut self, entry: Entry) -> Result<(), String> {
        let data = self.data.as_mut().ok_or("vault is locked")?;
        if data.entries.contains_key(&entry.name) {
            return Err(format!("an account named '{}' already exists", entry.name));
        }
        data.entries.insert(entry.name.clone(), entry);
        self.persist()
    }

    pub fn update_account(&mut self, old_name: &str, mut entry: Entry) -> Result<(), String> {
        let data = self.data.as_mut().ok_or("vault is locked")?;
        if !data.entries.contains_key(old_name) {
            return Err(format!("account '{old_name}' not found"));
        }
        if old_name != entry.name && data.entries.contains_key(&entry.name) {
            return Err(format!("an account named '{}' already exists", entry.name));
        }
        if entry.password.is_empty() {
            entry.password = data.entries[old_name].password.clone();
        }
        data.entries.remove(old_name);
        data.entries.insert(entry.name.clone(), entry);
        self.persist()
    }

    pub fn delete_account(&mut self, name: &str) -> Result<(), String> {
        let data = self.data.as_mut().ok_or("vault is locked")?;
        if data.entries.remove(name).is_none() {
            return Err(format!("account '{name}' not found"));
        }
        self.persist()
    }

    fn persist(&self) -> Result<(), String> {
        let key = self.key.as_ref().ok_or("vault is locked")?;
        let salt = self.salt.ok_or("vault is locked")?;
        let data = self.data.as_ref().ok_or("vault is locked")?;
        let plain = serde_json::to_vec(data).map_err(|e| e.to_string())?;
        let cipher = Aes256Gcm::new_from_slice(key.as_slice()).map_err(|e| e.to_string())?;
        let mut nonce_bytes = [0u8; 12];
        OsRng.fill_bytes(&mut nonce_bytes);
        let ct = cipher
            .encrypt(Nonce::from_slice(&nonce_bytes), plain.as_ref())
            .map_err(|e| format!("encryption failed: {e}"))?;
        let file = VaultFile {
            version: 1,
            kdf: "argon2id-aes256gcm".to_string(),
            salt: STANDARD.encode(salt),
            nonce: STANDARD.encode(nonce_bytes),
            ciphertext: STANDARD.encode(ct),
        };
        if let Some(parent) = self.path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("cannot create data dir: {e}"))?;
        }
        let tmp = self.path.with_extension("tmp");
        std::fs::write(&tmp, serde_json::to_string_pretty(&file).map_err(|e| e.to_string())?)
            .map_err(|e| format!("cannot write vault file: {e}"))?;
        std::fs::rename(&tmp, &self.path)
            .map_err(|e| format!("cannot replace vault file: {e}"))?;
        Ok(())
    }
}
