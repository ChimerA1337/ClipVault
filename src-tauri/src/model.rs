use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fmt;

pub const DEFAULT_CLIPBOARD_TTL: u64 = 30;
pub const MAX_CLIPBOARD_TTL: u64 = 3600;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Entry {
    pub name: String,
    pub username: String,
    pub password: String,
    pub url: String,
    pub notes: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct AccountInfo {
    pub name: String,
    pub username: String,
    pub url: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum DomainError {
    VaultLocked,
    AccountNotFound(String),
    DuplicateAccount(String),
    InvalidName,
}

impl fmt::Display for DomainError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            DomainError::VaultLocked => write!(f, "vault is locked"),
            DomainError::AccountNotFound(n) => write!(f, "account '{n}' not found"),
            DomainError::DuplicateAccount(n) => write!(f, "an account named '{n}' already exists"),
            DomainError::InvalidName => write!(f, "account name must not be empty"),
        }
    }
}

pub fn clamp_ttl(ttl: u64) -> u64 {
    ttl.min(MAX_CLIPBOARD_TTL)
}

pub fn validate_entry(entry: &Entry) -> Result<(), DomainError> {
    if entry.name.trim().is_empty() {
        return Err(DomainError::InvalidName);
    }
    Ok(())
}

#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Vault {
    entries: BTreeMap<String, Entry>,
}

impl Vault {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn entry_count(&self) -> usize {
        self.entries.len()
    }

    pub fn list_accounts(&self) -> Vec<AccountInfo> {
        self.entries
            .values()
            .map(|e| AccountInfo {
                name: e.name.clone(),
                username: e.username.clone(),
                url: e.url.clone(),
            })
            .collect()
    }

    pub fn get(&self, name: &str) -> Option<&Entry> {
        self.entries.get(name)
    }

    pub fn add(&mut self, entry: Entry) -> Result<(), DomainError> {
        validate_entry(&entry)?;
        if self.entries.contains_key(&entry.name) {
            return Err(DomainError::DuplicateAccount(entry.name));
        }
        self.entries.insert(entry.name.clone(), entry);
        Ok(())
    }

    pub fn update(&mut self, old_name: &str, mut entry: Entry) -> Result<(), DomainError> {
        validate_entry(&entry)?;
        let old = self
            .entries
            .get(old_name)
            .ok_or_else(|| DomainError::AccountNotFound(old_name.to_string()))?;
        if old_name != entry.name && self.entries.contains_key(&entry.name) {
            return Err(DomainError::DuplicateAccount(entry.name));
        }
        if entry.password.is_empty() {
            entry.password = old.password.clone();
        }
        self.entries.remove(old_name);
        self.entries.insert(entry.name.clone(), entry);
        Ok(())
    }

    pub fn remove(&mut self, name: &str) -> Result<(), DomainError> {
        if self.entries.remove(name).is_none() {
            return Err(DomainError::AccountNotFound(name.to_string()));
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(name: &str, password: &str) -> Entry {
        Entry {
            name: name.to_string(),
            username: "user".to_string(),
            password: password.to_string(),
            url: String::new(),
            notes: String::new(),
        }
    }

    #[test]
    fn clamp_ttl_boundaries() {
        assert_eq!(clamp_ttl(0), 0);
        assert_eq!(clamp_ttl(30), 30);
        assert_eq!(clamp_ttl(MAX_CLIPBOARD_TTL), MAX_CLIPBOARD_TTL);
        assert_eq!(clamp_ttl(u64::MAX), MAX_CLIPBOARD_TTL);
    }

    #[test]
    fn validate_rejects_empty_and_whitespace_names() {
        assert_eq!(
            validate_entry(&entry("", "x")),
            Err(DomainError::InvalidName)
        );
        assert_eq!(
            validate_entry(&entry("   ", "x")),
            Err(DomainError::InvalidName)
        );
    }

    #[test]
    fn validate_accepts_normal_and_unicode_names() {
        assert!(validate_entry(&entry("GitHub", "x")).is_ok());
        assert!(validate_entry(&entry("GitHüb 🔑", "x")).is_ok());
    }

    #[test]
    fn add_stores_entry_and_counts() {
        let mut v = Vault::new();
        assert_eq!(v.entry_count(), 0);
        v.add(entry("GitHub", "p1")).unwrap();
        assert_eq!(v.entry_count(), 1);
        assert_eq!(v.get("GitHub").unwrap().password, "p1");
    }

    #[test]
    fn add_duplicate_fails_and_keeps_original() {
        let mut v = Vault::new();
        v.add(entry("GitHub", "p1")).unwrap();
        assert_eq!(
            v.add(entry("GitHub", "p2")),
            Err(DomainError::DuplicateAccount("GitHub".to_string()))
        );
        assert_eq!(v.entry_count(), 1);
        assert_eq!(v.get("GitHub").unwrap().password, "p1");
    }

    #[test]
    fn get_missing_returns_none() {
        let v = Vault::new();
        assert!(v.get("nope").is_none());
    }

    #[test]
    fn list_accounts_is_sorted_and_hides_password() {
        let mut v = Vault::new();
        v.add(entry("Bank", "x")).unwrap();
        v.add(entry("Email", "y")).unwrap();
        let list = v.list_accounts();
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].name, "Bank");
        assert_eq!(list[1].name, "Email");
        assert_eq!(list[0].username, "user");
    }

    #[test]
    fn update_with_blank_password_keeps_old() {
        let mut v = Vault::new();
        v.add(entry("A", "secret")).unwrap();
        v.update("A", entry("A", "")).unwrap();
        assert_eq!(v.get("A").unwrap().password, "secret");
    }

    #[test]
    fn update_with_new_password_changes_it() {
        let mut v = Vault::new();
        v.add(entry("A", "old")).unwrap();
        v.update("A", entry("A", "new")).unwrap();
        assert_eq!(v.get("A").unwrap().password, "new");
    }

    #[test]
    fn update_can_rename() {
        let mut v = Vault::new();
        v.add(entry("A", "pw")).unwrap();
        v.update("A", entry("B", "pw")).unwrap();
        assert!(v.get("A").is_none());
        assert_eq!(v.get("B").unwrap().password, "pw");
    }

    #[test]
    fn update_rename_to_existing_fails() {
        let mut v = Vault::new();
        v.add(entry("A", "1")).unwrap();
        v.add(entry("B", "2")).unwrap();
        assert_eq!(
            v.update("A", entry("B", "x")),
            Err(DomainError::DuplicateAccount("B".to_string()))
        );
    }

    #[test]
    fn update_missing_account_fails() {
        let mut v = Vault::new();
        assert_eq!(
            v.update("nope", entry("nope", "x")),
            Err(DomainError::AccountNotFound("nope".to_string()))
        );
    }

    #[test]
    fn remove_works_and_missing_fails() {
        let mut v = Vault::new();
        v.add(entry("A", "pw")).unwrap();
        v.remove("A").unwrap();
        assert_eq!(v.entry_count(), 0);
        assert_eq!(
            v.remove("A"),
            Err(DomainError::AccountNotFound("A".to_string()))
        );
    }

    #[test]
    fn unicode_names_and_passwords_round_trip() {
        let mut v = Vault::new();
        let e = Entry {
            name: "GitHüb 🔑".to_string(),
            username: "m€".to_string(),
            password: "pässwörd 🔒".to_string(),
            url: String::new(),
            notes: "nötës".to_string(),
        };
        v.add(e.clone()).unwrap();
        assert_eq!(v.get("GitHüb 🔑"), Some(&e));
    }

    #[test]
    fn domain_error_display_messages() {
        assert_eq!(DomainError::VaultLocked.to_string(), "vault is locked");
        assert_eq!(
            DomainError::AccountNotFound("X".to_string()).to_string(),
            "account 'X' not found"
        );
        assert_eq!(
            DomainError::DuplicateAccount("X".to_string()).to_string(),
            "an account named 'X' already exists"
        );
        assert_eq!(
            DomainError::InvalidName.to_string(),
            "account name must not be empty"
        );
    }
}
