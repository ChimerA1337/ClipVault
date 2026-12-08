import test from "node:test";
import assert from "node:assert/strict";
import {
  filterAccounts,
  screenFor,
  parseTtl,
  parseFontSize,
  copyToastMessage,
  buildEntry,
  copyLabelFor,
  resolveTheme,
  generatePassword,
  parseLayout,
  parseColumns,
  parseBoxSize,
  initialsFor,
  boxLabel,
  MIN_FONT_SIZE,
  MAX_FONT_SIZE,
  DEFAULT_FONT_SIZE,
  MAX_TTL,
  MIN_PW_LEN,
  MAX_PW_LEN,
  MIN_COLUMNS,
  MAX_COLUMNS,
  DEFAULT_COLUMNS,
  MIN_BOX_SIZE,
  MAX_BOX_SIZE,
  DEFAULT_BOX_SIZE,
} from "./main.js";

const accounts = [
  { name: "GitHub", username: "octocat", url: "https://github.com" },
  { name: "Email", username: "me@example.com", url: "" },
  { name: "Bank", username: "chimera", url: "https://bank.example" },
];

test("filterAccounts returns all when query is empty or blank", () => {
  assert.equal(filterAccounts(accounts, "").length, 3);
  assert.equal(filterAccounts(accounts, "   ").length, 3);
});

test("filterAccounts matches name case-insensitively", () => {
  assert.deepEqual(
    filterAccounts(accounts, "git").map((a) => a.name),
    ["GitHub"]
  );
});

test("filterAccounts matches username", () => {
  assert.deepEqual(
    filterAccounts(accounts, "EXAMPLE").map((a) => a.name),
    ["Email"]
  );
});

test("filterAccounts returns empty when nothing matches", () => {
  assert.deepEqual(filterAccounts(accounts, "zzz"), []);
});

test("screenFor maps locked/unlocked to lock/main screens", () => {
  assert.equal(screenFor(false), "lock");
  assert.equal(screenFor(true), "main");
});

test("parseTtl accepts the valid range and rejects invalid input", () => {
  assert.equal(parseTtl("30"), 30);
  assert.equal(parseTtl(0), 0);
  assert.equal(parseTtl(String(MAX_TTL)), MAX_TTL);
  assert.equal(parseTtl("-1"), null);
  assert.equal(parseTtl(String(MAX_TTL + 1)), null);
  assert.equal(parseTtl("abc"), null);
  assert.equal(parseTtl(""), null);
});

test("parseFontSize accepts the allowed range and rejects invalid input", () => {
  assert.equal(parseFontSize(String(DEFAULT_FONT_SIZE)), DEFAULT_FONT_SIZE);
  assert.equal(parseFontSize(String(MIN_FONT_SIZE)), MIN_FONT_SIZE);
  assert.equal(parseFontSize(String(MAX_FONT_SIZE)), MAX_FONT_SIZE);
  assert.equal(parseFontSize(String(MIN_FONT_SIZE - 1)), null);
  assert.equal(parseFontSize(String(MAX_FONT_SIZE + 1)), null);
  assert.equal(parseFontSize("abc"), null);
  assert.equal(parseFontSize(""), null);
});

test("copyToastMessage names the copied field and the ttl", () => {
  assert.equal(
    copyToastMessage("copy_password", 30),
    "Copied password — clipboard clears in 30s"
  );
  assert.equal(
    copyToastMessage("copy_username", 5),
    "Copied username — clipboard clears in 5s"
  );
});

test("buildEntry trims text fields but keeps the password verbatim", () => {
  const e = buildEntry({
    name: " GitHub ",
    username: " octo ",
    password: " p@ss word ",
    url: " https://x ",
    notes: " n ",
  });
  assert.equal(e.name, "GitHub");
  assert.equal(e.username, "octo");
  assert.equal(e.password, " p@ss word ");
  assert.equal(e.url, "https://x");
  assert.equal(e.notes, "n");
});

test("copyLabelFor says Copy Email when username contains @, else Copy Username", () => {
  assert.equal(copyLabelFor(accounts[0]), "Copy Username");
  assert.equal(copyLabelFor(accounts[1]), "Copy Email");
  assert.equal(copyLabelFor(accounts[2]), "Copy Username");
});

test("resolveTheme maps choices, with system following the OS preference", () => {
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("dark", false), "dark");
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme("bogus", false), "dark");
});

const ALL_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()-_=+[]{};:,.?";

test("generatePassword respects length and clamps to the allowed range", () => {
  assert.equal(generatePassword({ length: 20, lower: true }).length, 20);
  assert.equal(generatePassword({ length: 1, lower: true }).length, MIN_PW_LEN);
  assert.equal(generatePassword({ length: 999, lower: true }).length, MAX_PW_LEN);
});

test("generatePassword uses only the selected charsets and includes each selected one", () => {
  const pw = generatePassword({ length: 24, lower: true, upper: false, numbers: true, symbols: true });
  assert.ok([...pw].every((c) => ALL_CHARS.includes(c)));
  assert.ok(/[a-z]/.test(pw));
  assert.ok(/[0-9]/.test(pw));
  assert.ok(/[!@#$%^&*()\-_=+\[\]{};:,.?]/.test(pw));
  assert.ok(!/[A-Z]/.test(pw));
});

test("generatePassword returns null when no charset is selected", () => {
  assert.equal(generatePassword({ length: 20, lower: false, upper: false, numbers: false, symbols: false }), null);
});

test("generatePassword produces different values on successive calls", () => {
  const a = generatePassword({ length: 32, lower: true, upper: true, numbers: true, symbols: true });
  const b = generatePassword({ length: 32, lower: true, upper: true, numbers: true, symbols: true });
  assert.notEqual(a, b);
});

test("parseLayout accepts list/compact and defaults to list on junk", () => {
  assert.equal(parseLayout("compact"), "compact");
  assert.equal(parseLayout("list"), "list");
  assert.equal(parseLayout("bogus"), "list");
  assert.equal(parseLayout(null), "list");
  assert.equal(parseLayout(undefined), "list");
});

test("parseColumns clamps to 3..5 and falls back to the default on junk", () => {
  assert.equal(parseColumns("3"), 3);
  assert.equal(parseColumns("4"), DEFAULT_COLUMNS);
  assert.equal(parseColumns("5"), 5);
  assert.equal(parseColumns("1"), MIN_COLUMNS);
  assert.equal(parseColumns("99"), MAX_COLUMNS);
  assert.equal(parseColumns("4.6"), 5);
  assert.equal(parseColumns("abc"), DEFAULT_COLUMNS);
  assert.equal(parseColumns(null), DEFAULT_COLUMNS);
});

test("initialsFor: single word -> first two letters, multi-word -> first letters of first two words", () => {
  assert.equal(initialsFor("GitHub"), "GI");
  assert.equal(initialsFor("bank"), "BA");
  assert.equal(initialsFor("My Bank Account"), "MB");
  assert.equal(initialsFor("  spaced  out  "), "SO");
  assert.equal(initialsFor("Büro"), "BÜ");
  assert.equal(initialsFor("a"), "A");
  assert.equal(initialsFor("   "), "?");
});

test("boxLabel shows the name when it fits, initials when it doesn't", () => {
  assert.equal(boxLabel("GitHub", true), "GitHub");
  assert.equal(boxLabel("Very Long Account Name", false), "VL");
});

test("parseBoxSize clamps to 80..240 and falls back to the default on junk", () => {
  assert.equal(parseBoxSize("96"), 96);
  assert.equal(parseBoxSize("128"), DEFAULT_BOX_SIZE);
  assert.equal(parseBoxSize("160"), 160);
  assert.equal(parseBoxSize("10"), MIN_BOX_SIZE);
  assert.equal(parseBoxSize("9999"), MAX_BOX_SIZE);
  assert.equal(parseBoxSize("abc"), DEFAULT_BOX_SIZE);
  assert.equal(parseBoxSize(null), DEFAULT_BOX_SIZE);
  assert.equal(parseBoxSize(""), DEFAULT_BOX_SIZE);
});
