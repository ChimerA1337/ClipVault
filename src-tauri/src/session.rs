use crate::data::{RecoveryRecord, VaultStore};
use crate::model::{AccountInfo, DomainError, Entry, Vault, DEFAULT_CLIPBOARD_TTL};
use serde::Serialize;
use zeroize::Zeroizing;

#[derive(Serialize)]
pub struct UnlockOutcome {
    pub created: bool,
    pub recovery_code: Option<String>,
}

pub struct Session {
    key: Option<Zeroizing<[u8; 32]>>,
    salt: Option<Vec<u8>>,
    vault: Option<Vault>,
    recovery: Option<RecoveryRecord>,
    pub clipboard_ttl: u64,
}

impl Session {
    pub fn new() -> Self {
        Self {
            key: None,
            salt: None,
            vault: None,
            recovery: None,
            clipboard_ttl: DEFAULT_CLIPBOARD_TTL,
        }
    }

    pub fn is_unlocked(&self) -> bool {
        self.key.is_some() && self.vault.is_some()
    }

    pub fn unlock(&mut self, store: &VaultStore, master: &str) -> Result<UnlockOutcome, String> {
        if self.is_unlocked() {
            return Ok(UnlockOutcome {
                created: false,
                recovery_code: None,
            });
        }
        let created = !store.exists();
        let opened = if created {
            store.create(master)?
        } else {
            store.load(master)?
        };
        let outcome = UnlockOutcome {
            created,
            recovery_code: opened.recovery_code.clone(),
        };
        self.key = Some(opened.key);
        self.salt = Some(opened.salt);
        self.vault = Some(opened.vault);
        self.recovery = opened.recovery;
        Ok(outcome)
    }

    pub fn recover(
        &mut self,
        store: &VaultStore,
        code: &str,
        new_master: &str,
    ) -> Result<(), String> {
        let opened = store.recover(code, new_master)?;
        self.key = Some(opened.key);
        self.salt = Some(opened.salt);
        self.vault = Some(opened.vault);
        self.recovery = opened.recovery;
        Ok(())
    }

    pub fn setup_recovery(&mut self, store: &VaultStore) -> Result<String, String> {
        if self.recovery.is_some() {
            return Err("a recovery code is already set for this vault".to_string());
        }
        let key = self.key.as_ref().ok_or("vault is locked")?.clone();
        let code = crate::data::generate_recovery_code();
        let rec = crate::data::wrap_key(&code, &key)?;
        self.persist_with(store, Some(&rec))?;
        self.recovery = Some(rec);
        Ok(code)
    }

    pub fn lock(&mut self) {
        self.key = None;
        self.salt = None;
        self.vault = None;
        self.recovery = None;
    }

    fn vault(&self) -> Result<&Vault, DomainError> {
        self.vault.as_ref().ok_or(DomainError::VaultLocked)
    }

    fn vault_mut(&mut self) -> Result<&mut Vault, DomainError> {
        self.vault.as_mut().ok_or(DomainError::VaultLocked)
    }

    fn persist(&self, store: &VaultStore) -> Result<(), String> {
        self.persist_with(store, self.recovery.as_ref())
    }

    fn persist_with(
        &self,
        store: &VaultStore,
        recovery: Option<&RecoveryRecord>,
    ) -> Result<(), String> {
        let key = self.key.as_ref().ok_or("vault is locked")?;
        let salt = self.salt.as_ref().ok_or("vault is locked")?;
        let vault = self.vault.as_ref().ok_or("vault is locked")?;
        store.save(key, salt, vault, recovery)
    }

    pub fn list_accounts(&self) -> Result<Vec<AccountInfo>, DomainError> {
        Ok(self.vault()?.list_accounts())
    }

    pub fn get_password(&self, name: &str) -> Result<String, DomainError> {
        self.vault()?
            .get(name)
            .map(|e| e.password.clone())
            .ok_or_else(|| DomainError::AccountNotFound(name.to_string()))
    }

    pub fn copy_secret(
        &self,
        name: &str,
        username_only: bool,
    ) -> Result<(String, u64), DomainError> {
        let vault = self.vault()?;
        let entry = vault
            .get(name)
            .ok_or_else(|| DomainError::AccountNotFound(name.to_string()))?;
        let secret = if username_only {
            entry.username.clone()
        } else {
            entry.password.clone()
        };
        Ok((secret, self.clipboard_ttl))
    }

    pub fn add_account(&mut self, store: &VaultStore, entry: Entry) -> Result<(), String> {
        self.vault_mut()
            .map_err(|e| e.to_string())?
            .add(entry)
            .map_err(|e| e.to_string())?;
        self.persist(store)
    }

    pub fn update_account(
        &mut self,
        store: &VaultStore,
        old_name: &str,
        entry: Entry,
    ) -> Result<(), String> {
        self.vault_mut()
            .map_err(|e| e.to_string())?
            .update(old_name, entry)
            .map_err(|e| e.to_string())?;
        self.persist(store)
    }

    pub fn delete_account(&mut self, store: &VaultStore, name: &str) -> Result<(), String> {
        self.vault_mut()
            .map_err(|e| e.to_string())?
            .remove(name)
            .map_err(|e| e.to_string())?;
        self.persist(store)
    }
}

impl Default for Session {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicU32, Ordering};

    static COUNTER: AtomicU32 = AtomicU32::new(0);

    fn temp_store(tag: &str) -> (VaultStore, PathBuf) {
        let n = COUNTER.fetch_add(1, Ordering::SeqCst);
        let dir = std::env::temp_dir().join(format!(
            "clipvault-vm-test-{}-{}-{}",
            std::process::id(),
            tag,
            n
        ));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        (VaultStore::new(dir.join("vault.enc")), dir)
    }

    fn sample_entry(name: &str, password: &str) -> Entry {
        Entry {
            name: name.to_string(),
            username: "user".to_string(),
            password: password.to_string(),
            url: String::new(),
            notes: String::new(),
        }
    }

    #[test]
    fn unlock_creates_vault_when_missing_and_returns_code() {
        let (store, dir) = temp_store("create");
        let mut s = Session::new();
        assert!(!s.is_unlocked());
        let out = s.unlock(&store, "master").unwrap();
        assert!(out.created);
        assert!(out.recovery_code.is_some());
        assert!(s.is_unlocked());
        assert!(store.exists());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn unlock_existing_vault_has_no_new_code() {
        let (store, dir) = temp_store("existing");
        let mut s1 = Session::new();
        s1.unlock(&store, "master").unwrap();
        let mut s2 = Session::new();
        let out = s2.unlock(&store, "master").unwrap();
        assert!(!out.created);
        assert!(out.recovery_code.is_none());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn unlock_with_wrong_password_fails_and_stays_locked() {
        let (store, dir) = temp_store("wrongpw");
        let mut s1 = Session::new();
        s1.unlock(&store, "master").unwrap();
        let mut s2 = Session::new();
        let err = s2.unlock(&store, "wrong").err().unwrap();
        assert!(err.contains("wrong master password"), "unexpected: {err}");
        assert!(!s2.is_unlocked());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn recover_resets_master_password() {
        let (store, dir) = temp_store("recover");
        let mut s1 = Session::new();
        let out = s1.unlock(&store, "old").unwrap();
        let code = out.recovery_code.unwrap();
        s1.add_account(&store, sample_entry("Bank", "pw")).unwrap();

        let mut s2 = Session::new();
        s2.recover(&store, &code, "new").unwrap();
        assert!(s2.is_unlocked());
        assert_eq!(s2.get_password("Bank").unwrap(), "pw");

        let mut s3 = Session::new();
        assert!(s3.unlock(&store, "old").is_err());
        assert!(s3.unlock(&store, "new").is_ok());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn setup_recovery_fails_when_already_set() {
        let (store, dir) = temp_store("setuprec");
        let mut s = Session::new();
        s.unlock(&store, "master").unwrap();
        let err = s.setup_recovery(&store).err().unwrap();
        assert!(err.contains("already set"), "unexpected: {err}");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn setup_recovery_enables_recover_on_v1_vault() {
        let (store, dir) = temp_store("v1rec");
        let opened = store.create("master").unwrap();
        let mut vault = opened.vault;
        vault.add(sample_entry("A", "pw")).unwrap();
        store.save(&opened.key, &opened.salt, &vault, None).unwrap();
        assert!(!store.has_recovery());

        let mut s = Session::new();
        s.unlock(&store, "master").unwrap();
        let code = s.setup_recovery(&store).unwrap();
        assert!(store.has_recovery());

        let mut s2 = Session::new();
        s2.recover(&store, &code, "new").unwrap();
        assert_eq!(s2.get_password("A").unwrap(), "pw");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn lock_clears_session_and_blocks_operations() {
        let (store, dir) = temp_store("lock");
        let mut s = Session::new();
        s.unlock(&store, "master").unwrap();
        s.lock();
        assert!(!s.is_unlocked());
        assert_eq!(s.list_accounts(), Err(DomainError::VaultLocked));
        assert_eq!(s.get_password("A"), Err(DomainError::VaultLocked));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn crud_persists_across_sessions() {
        let (store, dir) = temp_store("crud");
        let mut s1 = Session::new();
        s1.unlock(&store, "master").unwrap();
        s1.add_account(&store, sample_entry("GitHub", "pw1"))
            .unwrap();
        s1.update_account(&store, "GitHub", sample_entry("GitHub", ""))
            .unwrap();
        s1.delete_account(&store, "GitHub").unwrap();
        s1.add_account(&store, sample_entry("Bank", "pw2")).unwrap();

        let mut s2 = Session::new();
        s2.unlock(&store, "master").unwrap();
        let names: Vec<String> = s2
            .list_accounts()
            .unwrap()
            .into_iter()
            .map(|a| a.name)
            .collect();
        assert_eq!(names, vec!["Bank".to_string()]);
        assert_eq!(s2.get_password("Bank").unwrap(), "pw2");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn copy_secret_returns_password_or_username_with_ttl() {
        let (store, dir) = temp_store("copy");
        let mut s = Session::new();
        s.unlock(&store, "master").unwrap();
        s.add_account(&store, sample_entry("A", "secret")).unwrap();
        assert_eq!(
            s.copy_secret("A", false).unwrap(),
            ("secret".to_string(), DEFAULT_CLIPBOARD_TTL)
        );
        assert_eq!(
            s.copy_secret("A", true).unwrap(),
            ("user".to_string(), DEFAULT_CLIPBOARD_TTL)
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn copy_secret_unknown_account_fails() {
        let (store, dir) = temp_store("copymissing");
        let mut s = Session::new();
        s.unlock(&store, "master").unwrap();
        assert_eq!(
            s.copy_secret("nope", false),
            Err(DomainError::AccountNotFound("nope".to_string()))
        );
        let _ = std::fs::remove_dir_all(&dir);
    }
}
