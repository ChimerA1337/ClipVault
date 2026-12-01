use arboard::Clipboard;
use std::thread;
use std::time::Duration;

pub fn copy_with_ttl(text: &str, ttl_secs: u64) -> Result<(), String> {
    let mut clipboard = Clipboard::new().map_err(|e| format!("clipboard unavailable: {e}"))?;
    clipboard
        .set_text(text.to_string())
        .map_err(|e| format!("cannot write to clipboard: {e}"))?;
    if ttl_secs > 0 {
        let expected = text.to_string();
        thread::spawn(move || {
            thread::sleep(Duration::from_secs(ttl_secs));
            if let Ok(mut cb) = Clipboard::new() {
                let unchanged = cb
                    .get_text()
                    .map(|current| current == expected)
                    .unwrap_or(false);
                if unchanged {
                    let _ = cb.set_text(String::new());
                }
            }
        });
    }
    Ok(())
}
