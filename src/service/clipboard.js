// Service layer — clipboard with timed auto-clear.
// Pure helpers are exported for tests; expo-clipboard is lazy-required so this
// module stays importable in plain node/jest without RN.

export function clearDelay(ttlSecs) {
  return ttlSecs === 0 ? null : ttlSecs * 1000; // TTL=0 disables clearing
}

export function shouldClear(current, expected) {
  return current === expected; // clear only if unchanged
}

export async function copyWithTtl(text, ttlSecs) {
  const Clipboard = require("expo-clipboard");
  await Clipboard.setStringAsync(text);
  const delay = clearDelay(ttlSecs);
  if (delay !== null) {
    setTimeout(async () => {
      try {
        const cur = await Clipboard.getStringAsync();
        if (shouldClear(cur, text)) await Clipboard.setStringAsync("");
      } catch {
        // clipboard unavailable at clear time — ignore
      }
    }, delay);
  }
}
