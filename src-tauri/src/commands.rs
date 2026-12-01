use crate::clipboard;
use crate::vault::{AccountInfo, Entry};
use crate::AppState;
use tauri::State;

fn lock_vault<'a>(
    state: &'a State<'a, AppState>,
) -> Result<std::sync::MutexGuard<'a, crate::vault::VaultState>, String> {
    state
        .vault
        .lock()
        .map_err(|_| "internal error: vault lock poisoned".to_string())
}

#[tauri::command]
pub fn is_unlocked(state: State<AppState>) -> bool {
    state.vault.lock().map(|v| v.is_unlocked()).unwrap_or(false)
}

#[tauri::command]
pub fn needs_setup(state: State<AppState>) -> bool {
    state.vault.lock().map(|v| v.needs_setup()).unwrap_or(true)
}

#[tauri::command]
pub fn unlock(state: State<AppState>, master: String) -> Result<(), String> {
    lock_vault(&state)?.unlock(&master)
}

#[tauri::command]
pub fn lock(state: State<AppState>) {
    if let Ok(mut v) = state.vault.lock() {
        v.lock();
    }
}

#[tauri::command]
pub fn list_accounts(state: State<AppState>) -> Result<Vec<AccountInfo>, String> {
    lock_vault(&state)?.list_accounts()
}

#[tauri::command]
pub fn add_account(state: State<AppState>, entry: Entry) -> Result<(), String> {
    lock_vault(&state)?.add_account(entry)
}

#[tauri::command]
pub fn update_account(state: State<AppState>, old_name: String, entry: Entry) -> Result<(), String> {
    lock_vault(&state)?.update_account(&old_name, entry)
}

#[tauri::command]
pub fn delete_account(state: State<AppState>, name: String) -> Result<(), String> {
    lock_vault(&state)?.delete_account(&name)
}

#[tauri::command]
pub fn reveal_password(state: State<AppState>, name: String) -> Result<String, String> {
    lock_vault(&state)?
        .get_entry(&name)
        .map(|e| e.password)
        .ok_or_else(|| format!("account '{name}' not found"))
}

#[tauri::command]
pub fn copy_password(state: State<AppState>, name: String) -> Result<u64, String> {
    let (password, ttl) = {
        let v = lock_vault(&state)?;
        let entry = v
            .get_entry(&name)
            .ok_or_else(|| format!("account '{name}' not found"))?;
        (entry.password, v.clipboard_ttl)
    };
    clipboard::copy_with_ttl(&password, ttl)?;
    Ok(ttl)
}

#[tauri::command]
pub fn copy_username(state: State<AppState>, name: String) -> Result<u64, String> {
    let (username, ttl) = {
        let v = lock_vault(&state)?;
        let entry = v
            .get_entry(&name)
            .ok_or_else(|| format!("account '{name}' not found"))?;
        (entry.username, v.clipboard_ttl)
    };
    clipboard::copy_with_ttl(&username, ttl)?;
    Ok(ttl)
}

#[tauri::command]
pub fn get_clipboard_ttl(state: State<AppState>) -> u64 {
    state.vault.lock().map(|v| v.clipboard_ttl).unwrap_or(30)
}

#[tauri::command]
pub fn set_clipboard_ttl(state: State<AppState>, ttl_secs: u64) {
    if let Ok(mut v) = state.vault.lock() {
        v.clipboard_ttl = ttl_secs.min(3600);
    }
}
