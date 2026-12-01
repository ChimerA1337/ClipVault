mod clipboard;
mod commands;
mod vault;

use std::sync::Mutex;
use tauri::Manager;

pub struct AppState {
    pub vault: Mutex<vault::VaultState>,
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let mut dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
            dir.push("clipvault");
            std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            let vault_path = dir.join("vault.enc");
            app.manage(AppState {
                vault: Mutex::new(vault::VaultState::new(vault_path)),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::is_unlocked,
            commands::needs_setup,
            commands::unlock,
            commands::lock,
            commands::list_accounts,
            commands::add_account,
            commands::update_account,
            commands::delete_account,
            commands::reveal_password,
            commands::copy_password,
            commands::copy_username,
            commands::get_clipboard_ttl,
            commands::set_clipboard_ttl,
        ])
        .run(tauri::generate_context!())
        .expect("error while running ClipVault");
}
