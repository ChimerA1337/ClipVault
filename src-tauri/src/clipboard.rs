use arboard::Clipboard;
use std::thread;
use std::time::Duration;

pub fn clear_delay(ttl_secs: u64) -> Option<Duration> {
    if ttl_secs == 0 {
        None
    } else {
        Some(Duration::from_secs(ttl_secs))
    }
}

pub fn should_clear(current: Option<String>, expected: &str) -> bool {
    current.map(|c| c == expected).unwrap_or(false)
}

pub fn copy_with_ttl(text: &str, ttl_secs: u64) -> Result<(), String> {
    let mut clipboard = Clipboard::new().map_err(|e| format!("clipboard unavailable: {e}"))?;
    clipboard
        .set_text(text.to_string())
        .map_err(|e| format!("cannot write to clipboard: {e}"))?;
    if let Some(delay) = clear_delay(ttl_secs) {
        let expected = text.to_string();
        thread::spawn(move || {
            thread::sleep(delay);
            if let Ok(mut cb) = Clipboard::new() {
                if should_clear(cb.get_text().ok(), &expected) {
                    let _ = cb.set_text(String::new());
                }
            }
        });
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ttl_zero_disables_clearing() {
        assert_eq!(clear_delay(0), None);
    }

    #[test]
    fn positive_ttl_sets_delay() {
        assert_eq!(clear_delay(30), Some(Duration::from_secs(30)));
        assert_eq!(clear_delay(1), Some(Duration::from_secs(1)));
    }

    #[test]
    fn should_clear_only_when_clipboard_unchanged() {
        assert!(should_clear(Some("pw".to_string()), "pw"));
        assert!(!should_clear(Some("other".to_string()), "pw"));
        assert!(!should_clear(None, "pw"));
    }
}
