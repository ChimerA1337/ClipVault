mod clipboard;
mod data;
mod model;
mod session;
mod view_model;

use crate::session::Session;
use std::sync::Mutex;
use tauri::Manager;
use view_model::AppState;

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let mut dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
            dir.push("clipvault");
            std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            app.manage(AppState {
                store: data::VaultStore::new(dir.join("vault.enc")),
                session: Mutex::new(Session::new()),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            view_model::is_unlocked,
            view_model::needs_setup,
            view_model::unlock,
            view_model::recover_master,
            view_model::has_recovery,
            view_model::setup_recovery,
            view_model::copy_text,
            view_model::lock,
            view_model::list_accounts,
            view_model::add_account,
            view_model::update_account,
            view_model::delete_account,
            view_model::reveal_password,
            view_model::copy_password,
            view_model::copy_username,
            view_model::get_clipboard_ttl,
            view_model::set_clipboard_ttl,
            view_model::set_always_on_top,
        ])
        .run(tauri::generate_context!())
        .expect("error while running ClipVault");
}
