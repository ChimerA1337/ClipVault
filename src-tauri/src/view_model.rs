use crate::clipboard;
use crate::data::VaultStore;
use crate::model::{clamp_ttl, AccountInfo, Entry, DEFAULT_CLIPBOARD_TTL};
use crate::session::Session;
use std::sync::Mutex;
use tauri::State;

pub struct AppState {
    pub store: VaultStore,
    pub session: Mutex<Session>,
}

fn session<'a>(
    state: &'a State<'a, AppState>,
) -> Result<std::sync::MutexGuard<'a, Session>, String> {
    state
        .session
        .lock()
        .map_err(|_| "internal error: session lock poisoned".to_string())
}

#[tauri::command]
pub fn is_unlocked(state: State<AppState>) -> bool {
    state
        .session
        .lock()
        .map(|s| s.is_unlocked())
        .unwrap_or(false)
}

#[tauri::command]
pub fn needs_setup(state: State<AppState>) -> bool {
    !state.store.exists()
}

#[tauri::command]
pub fn has_master_password(state: State<AppState>) -> bool {
    state.store.has_master()
}

#[tauri::command]
pub fn unlock(state: State<AppState>, master: Option<String>) -> Result<bool, String> {
    session(&state)?.unlock(&state.store, master.as_deref())
}

#[tauri::command]
pub fn set_master_password(
    state: State<AppState>,
    new_master: Option<String>,
) -> Result<(), String> {
    session(&state)?.set_master(&state.store, new_master.as_deref())
}

#[tauri::command]
pub fn lock(state: State<AppState>) {
    if let Ok(mut s) = state.session.lock() {
        s.lock();
    }
}

#[tauri::command]
pub fn list_accounts(state: State<AppState>) -> Result<Vec<AccountInfo>, String> {
    session(&state)?.list_accounts().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn add_account(state: State<AppState>, entry: Entry) -> Result<(), String> {
    session(&state)?.add_account(&state.store, entry)
}

#[tauri::command]
pub fn update_account(
    state: State<AppState>,
    old_name: String,
    entry: Entry,
) -> Result<(), String> {
    session(&state)?.update_account(&state.store, &old_name, entry)
}

#[tauri::command]
pub fn delete_account(state: State<AppState>, name: String) -> Result<(), String> {
    session(&state)?.delete_account(&state.store, &name)
}

#[tauri::command]
pub fn reveal_password(state: State<AppState>, name: String) -> Result<String, String> {
    session(&state)?
        .get_password(&name)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn copy_password(state: State<AppState>, name: String) -> Result<u64, String> {
    let (secret, ttl) = session(&state)?
        .copy_secret(&name, false)
        .map_err(|e| e.to_string())?;
    clipboard::copy_with_ttl(&secret, ttl)?;
    Ok(ttl)
}

#[tauri::command]
pub fn copy_username(state: State<AppState>, name: String) -> Result<u64, String> {
    let (secret, ttl) = session(&state)?
        .copy_secret(&name, true)
        .map_err(|e| e.to_string())?;
    clipboard::copy_with_ttl(&secret, ttl)?;
    Ok(ttl)
}

#[tauri::command]
pub fn get_clipboard_ttl(state: State<AppState>) -> u64 {
    state
        .session
        .lock()
        .map(|s| s.clipboard_ttl)
        .unwrap_or(DEFAULT_CLIPBOARD_TTL)
}

#[tauri::command]
pub fn set_clipboard_ttl(state: State<AppState>, ttl_secs: u64) {
    if let Ok(mut s) = state.session.lock() {
        s.clipboard_ttl = clamp_ttl(ttl_secs);
    }
}

#[tauri::command]
pub fn set_always_on_top(app: tauri::AppHandle, on: bool) -> Result<(), String> {
    use tauri::Manager;
    let win = app
        .get_webview_window("main")
        .ok_or_else(|| "main window not found".to_string())?;
    win.set_always_on_top(on).map_err(|e| e.to_string())
}
