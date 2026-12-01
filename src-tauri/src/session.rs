use crate::data::{MasterWrap, VaultStore};
use crate::model::{AccountInfo, DomainError, Entry, Vault, DEFAULT_CLIPBOARD_TTL};
use zeroize::Zeroizing;

pub struct Session {
    dek: Option<Zeroizing<[u8; 32]>>,
    master_wrap: Option<MasterWrap>,
    vault: Option<Vault>,
    pub has_master: bool,
    pub clipboard_ttl: u64,
}

impl Session {
    pub fn new() -> Self {
        Self {
            dek: None,
            master_wrap: None,
            vault: None,
            has_master: false,
            clipboard_ttl: DEFAULT_CLIPBOARD_TTL,
        }
    }

    pub fn is_unlocked(&self) -> bool {
        self.dek.is_some() && self.vault.is_some()
    }

    pub fn unlock(&mut self, store: &VaultStore, master: Option<&str>) -> Result<bool, String> {
        if self.is_unlocked() {
            return Ok(false);
        }
        let created = !store.exists();
        let opened = if created {
            store.create(master)?
        } else {
            store.load(master)?
        };
        self.dek = Some(opened.dek);
        self.master_wrap = opened.master_wrap;
        self.vault = Some(opened.vault);
        self.has_master = opened.has_master;
        Ok(created)
    }

    pub fn set_master(
        &mut self,
        store: &VaultStore,
        new_master: Option<&str>,
    ) -> Result<(), String> {
        let dek = self.dek.clone().ok_or("vault is locked")?;
        let vault = self.vault.clone().ok_or("vault is locked")?;
        let mw = match new_master {
            Some(m) if !m.trim().is_empty() => Some(crate::data::wrap_with_master(m, &dek)?),
            _ => None,
        };
        store.save(&dek, &vault, mw.as_ref())?;
        self.has_master = mw.is_some();
        self.master_wrap = mw;
        Ok(())
    }

    pub fn lock(&mut self) {
        self.dek = None;
        self.master_wrap = None;
        self.vault = None;
    }

    fn vault(&self) -> Result<&Vault, DomainError> {
        self.vault.as_ref().ok_or(DomainError::VaultLocked)
    }

    fn vault_mut(&mut self) -> Result<&mut Vault, DomainError> {
        self.vault.as_mut().ok_or(DomainError::VaultLocked)
    }

    fn persist(&self, store: &VaultStore) -> Result<(), String> {
        let dek = self.dek.as_ref().ok_or("vault is locked")?;
        let vault = self.vault.as_ref().ok_or("vault is locked")?;
        store.save(dek, vault, self.master_wrap.as_ref())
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
    fn unlock_creates_vault_when_missing() {
        let (store, dir) = temp_store("create");
        let mut s = Session::new();
        assert!(!s.is_unlocked());
        let created = s.unlock(&store, Some("master")).unwrap();
        assert!(created);
        assert!(s.is_unlocked());
        assert!(s.has_master);
        assert!(store.exists());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn unlock_without_password_when_no_master_set() {
        let (store, dir) = temp_store("plain");
        let mut s1 = Session::new();
        s1.unlock(&store, None).unwrap();
        let mut s2 = Session::new();
        let created = s2.unlock(&store, None).unwrap();
        assert!(!created);
        assert!(!s2.has_master);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn unlock_with_wrong_password_fails_and_stays_locked() {
        let (store, dir) = temp_store("wrongpw");
        let mut s1 = Session::new();
        s1.unlock(&store, Some("master")).unwrap();
        let mut s2 = Session::new();
        let err = s2.unlock(&store, Some("wrong")).err().unwrap();
        assert!(err.contains("wrong master password"), "unexpected: {err}");
        assert!(!s2.is_unlocked());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn set_and_remove_master_password_roundtrip() {
        let (store, dir) = temp_store("toggle");
        let mut s = Session::new();
        s.unlock(&store, None).unwrap();
        assert!(!s.has_master);
        s.add_account(&store, sample_entry("A", "pw")).unwrap();

        s.set_master(&store, Some("newpw")).unwrap();
        assert!(s.has_master);
        assert!(store.has_master());
        let mut s2 = Session::new();
        assert!(s2.unlock(&store, None).is_err());
        s2.unlock(&store, Some("newpw")).unwrap();
        assert_eq!(s2.get_password("A").unwrap(), "pw");

        let mut s3 = Session::new();
        s3.unlock(&store, Some("newpw")).unwrap();
        s3.set_master(&store, None).unwrap();
        assert!(!store.has_master());
        let mut s4 = Session::new();
        s4.unlock(&store, None).unwrap();
        assert_eq!(s4.get_password("A").unwrap(), "pw");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn lock_clears_session_and_blocks_operations() {
        let (store, dir) = temp_store("lock");
        let mut s = Session::new();
        s.unlock(&store, None).unwrap();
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
        s1.unlock(&store, None).unwrap();
        s1.add_account(&store, sample_entry("GitHub", "pw1"))
            .unwrap();
        s1.update_account(&store, "GitHub", sample_entry("GitHub", ""))
            .unwrap();
        s1.delete_account(&store, "GitHub").unwrap();
        s1.add_account(&store, sample_entry("Bank", "pw2")).unwrap();

        let mut s2 = Session::new();
        s2.unlock(&store, None).unwrap();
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
        s.unlock(&store, None).unwrap();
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
        s.unlock(&store, None).unwrap();
        assert_eq!(
            s.copy_secret("nope", false),
            Err(DomainError::AccountNotFound("nope".to_string()))
        );
        let _ = std::fs::remove_dir_all(&dir);
    }
}
