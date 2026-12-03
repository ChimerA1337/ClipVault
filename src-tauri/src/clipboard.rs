use arboard::Clipboard;
use std::io::Write;
use std::process::{Command, Stdio};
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

fn tool_available(tool: &str) -> bool {
    Command::new("sh")
        .arg("-c")
        .arg(format!("command -v {tool} >/dev/null 2>&1"))
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

fn run_copy_tool(tool: &str, args: &[&str], text: &str) -> Result<(), String> {
    let mut child = Command::new(tool)
        .args(args)
        .stdin(Stdio::piped())
        .spawn()
        .map_err(|e| format!("{tool}: {e}"))?;
    if let Some(mut stdin) = child.stdin.take() {
        stdin
            .write_all(text.as_bytes())
            .map_err(|e| format!("{tool} stdin: {e}"))?;
    }
    let status = child.wait().map_err(|e| format!("{tool}: {e}"))?;
    if status.success() {
        Ok(())
    } else {
        Err(format!("{tool} exited with {status}"))
    }
}

fn linux_write(text: &str) -> Option<Result<(), String>> {
    let wayland = std::env::var_os("WAYLAND_DISPLAY").is_some();
    let x11 = std::env::var_os("DISPLAY").is_some();
    if wayland && tool_available("wl-copy") {
        return Some(run_copy_tool("wl-copy", &[], text));
    }
    if x11 && tool_available("xclip") {
        return Some(run_copy_tool("xclip", &["-selection", "clipboard"], text));
    }
    if tool_available("xsel") {
        return Some(run_copy_tool("xsel", &["--clipboard", "--input"], text));
    }
    None
}

fn linux_read() -> Option<String> {
    let wayland = std::env::var_os("WAYLAND_DISPLAY").is_some();
    let x11 = std::env::var_os("DISPLAY").is_some();
    let (tool, args): (&str, &[&str]) = if wayland && tool_available("wl-paste") {
        ("wl-paste", &["--no-newline"])
    } else if x11 && tool_available("xclip") {
        ("xclip", &["-selection", "clipboard", "-o"])
    } else if tool_available("xsel") {
        ("xsel", &["--clipboard", "--output"])
    } else {
        return None;
    };
    let out = Command::new(tool).args(args).output().ok()?;
    if out.status.success() {
        Some(String::from_utf8_lossy(&out.stdout).into_owned())
    } else {
        None
    }
}

pub fn write_clipboard(text: &str) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    if let Some(res) = linux_write(text) {
        return res;
    }
    let mut clipboard = Clipboard::new().map_err(|e| format!("clipboard unavailable: {e}"))?;
    clipboard
        .set_text(text.to_string())
        .map_err(|e| format!("cannot write to clipboard: {e}"))
}

pub fn read_clipboard() -> Option<String> {
    #[cfg(target_os = "linux")]
    if let Some(text) = linux_read() {
        return Some(text);
    }
    Clipboard::new().ok()?.get_text().ok()
}

pub fn copy_with_ttl(text: &str, ttl_secs: u64) -> Result<(), String> {
    write_clipboard(text)?;
    if let Some(delay) = clear_delay(ttl_secs) {
        let expected = text.to_string();
        thread::spawn(move || {
            thread::sleep(delay);
            if should_clear(read_clipboard(), &expected) {
                let _ = write_clipboard("");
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
