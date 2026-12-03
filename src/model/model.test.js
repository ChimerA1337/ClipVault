import {
  domainError, clampTtl, clampAutoLock, parseFontSize, validateEntry,
  toAccountInfo, copyLabelFor, generatePassword, assertCanAdd, applyUpdate,
  MAX_CLIPBOARD_TTL, MAX_PW_LEN, MIN_PW_LEN, MIN_FONT_SIZE, MAX_FONT_SIZE, MAX_AUTO_LOCK,
} from "./index";

const entry = (name, password = "pw") => ({ name, username: "user", password, url: "", notes: "" });

describe("calculations & rules", () => {
  it("clampTtl clamps to 0..MAX and rounds", () => {
    expect(clampTtl(0)).toBe(0);
    expect(clampTtl(30)).toBe(30);
    expect(clampTtl(MAX_CLIPBOARD_TTL)).toBe(MAX_CLIPBOARD_TTL);
    expect(clampTtl(99999)).toBe(MAX_CLIPBOARD_TTL);
    expect(clampTtl(-5)).toBe(0);
  });

  it("clampAutoLock clamps to 0..MAX", () => {
    expect(clampAutoLock(0)).toBe(0);
    expect(clampAutoLock(300)).toBe(300);
    expect(clampAutoLock(99999)).toBe(MAX_AUTO_LOCK);
  });

  it("parseFontSize accepts the range, rejects junk", () => {
    expect(parseFontSize("14")).toBe(14);
    expect(parseFontSize(MIN_FONT_SIZE)).toBe(MIN_FONT_SIZE);
    expect(parseFontSize(MAX_FONT_SIZE)).toBe(MAX_FONT_SIZE);
    expect(parseFontSize(MAX_FONT_SIZE + 1)).toBe(MAX_FONT_SIZE);
    expect(parseFontSize("abc")).toBeNull();
    expect(parseFontSize("")).toBeNull();
  });

  it("validateEntry rejects empty/whitespace names, accepts unicode", () => {
    expect(() => validateEntry(entry(""))).toThrow(/must not be empty/);
    expect(() => validateEntry(entry("  "))).toThrow(/must not be empty/);
    expect(() => validateEntry(entry("GitHüb 🔑"))).not.toThrow();
  });

  it("copyLabelFor: @ in username => Copy Email", () => {
    expect(copyLabelFor({ name: "a", username: "octocat", url: "" })).toBe("Copy Username");
    expect(copyLabelFor({ name: "b", username: "me@example.com", url: "" })).toBe("Copy Email");
  });

  it("toAccountInfo strips the password", () => {
    const info = toAccountInfo({ name: "A", username: "u", url: "x", password_enc: "zz", password_iv: "yy" });
    expect(JSON.stringify(info)).not.toContain("password");
    expect(info).toEqual({ name: "A", username: "u", url: "x" });
  });
});

describe("account rules (add/update/remove)", () => {
  it("assertCanAdd rejects duplicates, keeps original", () => {
    const rows = { A: entry("A", "p1") };
    expect(() => assertCanAdd(rows, entry("A", "p2"))).toThrow(/already exists/);
    expect(rows.A.password).toBe("p1");
    expect(() => assertCanAdd(rows, entry("B"))).not.toThrow();
  });

  it("applyUpdate: blank password keeps old, rename rules", () => {
    const rows = { A: entry("A", "secret"), B: entry("B", "2") };
    const next = applyUpdate(rows, "A", entry("A", ""));
    expect(next.password).toBe("secret");
    const renamed = applyUpdate(rows, "A", entry("C", "new"));
    expect(renamed.name).toBe("C");
    expect(renamed.password).toBe("new");
    expect(() => applyUpdate(rows, "A", entry("B", "x"))).toThrow(/already exists/);
    expect(() => applyUpdate(rows, "nope", entry("nope"))).toThrow(/not found/);
  });

  it("domainError carries kind and message", () => {
    const e = domainError("DuplicateAccount", "X");
    expect(e.kind).toBe("DuplicateAccount");
    expect(e.message).toContain("'X'");
  });
});

describe("generatePassword", () => {
  const rand = async (n) => Uint32Array.from({ length: n }, (_, i) => (i * 2654435761) % 4294967296);

  it("respects length and clamps", async () => {
    expect((await generatePassword({ length: 20, lower: true }, rand)).length).toBe(20);
    expect((await generatePassword({ length: 1, lower: true }, rand)).length).toBe(MIN_PW_LEN);
    expect((await generatePassword({ length: 999, lower: true }, rand)).length).toBe(MAX_PW_LEN);
  });

  it("uses only selected charsets and includes each selected one", async () => {
    const pw = await generatePassword({ length: 24, lower: true, upper: false, numbers: true, symbols: true }, rand);
    expect(/[a-z]/.test(pw)).toBe(true);
    expect(/[0-9]/.test(pw)).toBe(true);
    expect(/[!@#$%^&*()\-_=+\[\]{};:,.?]/.test(pw)).toBe(true);
    expect(/[A-Z]/.test(pw)).toBe(false);
  });

  it("returns null when no charset selected", async () => {
    expect(await generatePassword({ length: 20, lower: false, upper: false, numbers: false, symbols: false }, rand)).toBeNull();
  });
});

describe("edge cases", () => {
  const rand = async (n) => Uint32Array.from({ length: n }, (_, i) => (i * 2654435761) % 4294967296);

  it("clampTtl/clampAutoLock treat junk as 0 (disabled) and round floats", () => {
    expect(clampTtl(NaN)).toBe(0);
    expect(clampTtl("abc")).toBe(0);
    expect(clampAutoLock(undefined)).toBe(0);
    expect(clampTtl(30.6)).toBe(31);
    expect(clampAutoLock(299.5)).toBe(300);
  });

  it("parseFontSize clamps outside the range and trims input", () => {
    expect(parseFontSize(1)).toBe(MIN_FONT_SIZE);
    expect(parseFontSize(999)).toBe(MAX_FONT_SIZE);
    expect(parseFontSize(" 24 ")).toBe(24);
    expect(parseFontSize("22.6")).toBe(23);
  });

  it("copyLabelFor handles empty username and uppercase @", () => {
    expect(copyLabelFor({ username: "" })).toBe("Copy Username");
    expect(copyLabelFor({ username: "A@B" })).toBe("Copy Email");
  });

  it("toAccountInfo keeps unicode names intact and drops secrets", () => {
    const info = toAccountInfo({ name: "Büro 🔑", username: "u", url: "x", password: "secret", password_enc: "zz" });
    expect(info).toEqual({ name: "Büro 🔑", username: "u", url: "x" });
  });

  it("assertCanAdd rejects unicode duplicate names", () => {
    const rows = { "Büro 🔑": entry("Büro 🔑") };
    expect(() => assertCanAdd(rows, entry("Büro 🔑"))).toThrow(/already exists/);
  });

  it("generatePassword is deterministic with injected rand; NaN length => null", async () => {
    const a = await generatePassword({ length: 16, lower: true, numbers: true }, rand);
    const b = await generatePassword({ length: 16, lower: true, numbers: true }, rand);
    expect(a).toBe(b);
    expect(a.length).toBe(16);
    expect(await generatePassword({ length: NaN, lower: true }, rand)).toBeNull();
  });

  it("generatePassword with a single charset uses only that charset", async () => {
    const pw = await generatePassword({ length: 64, lower: false, upper: false, numbers: true, symbols: false }, rand);
    expect(/^[0-9]{64}$/.test(pw)).toBe(true);
  });
});
