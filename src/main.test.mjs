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
  MIN_FONT_SIZE,
  MAX_FONT_SIZE,
  DEFAULT_FONT_SIZE,
  MAX_TTL,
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
