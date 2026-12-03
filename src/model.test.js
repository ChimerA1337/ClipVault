import { Vault, clampTtl, validateEntry, domainError, MAX_CLIPBOARD_TTL } from "./model";

const entry = (name, password = "pw") => ({
  name,
  username: "user",
  password,
  url: "",
  notes: "",
});

describe("clampTtl", () => {
  it("clamps to the max and passes small values", () => {
    expect(clampTtl(0)).toBe(0);
    expect(clampTtl(30)).toBe(30);
    expect(clampTtl(MAX_CLIPBOARD_TTL)).toBe(MAX_CLIPBOARD_TTL);
    expect(clampTtl(999999)).toBe(MAX_CLIPBOARD_TTL);
  });
});

describe("validateEntry", () => {
  it("rejects empty/whitespace names, accepts unicode", () => {
    expect(() => validateEntry(entry(""))).toThrow(/must not be empty/);
    expect(() => validateEntry(entry("   "))).toThrow(/must not be empty/);
    expect(() => validateEntry(entry("GitHüb 🔑"))).not.toThrow();
  });
});

describe("Vault rules", () => {
  it("adds and counts entries", () => {
    const v = new Vault();
    v.add(entry("GitHub", "p1"));
    expect(v.count).toBe(1);
    expect(v.get("GitHub").password).toBe("p1");
  });

  it("rejects duplicate names and keeps the original", () => {
    const v = new Vault();
    v.add(entry("GitHub", "p1"));
    expect(() => v.add(entry("GitHub", "p2"))).toThrow(/already exists/);
    expect(v.get("GitHub").password).toBe("p1");
  });

  it("update with blank password keeps the old one", () => {
    const v = new Vault();
    v.add(entry("A", "secret"));
    v.update("A", entry("A", ""));
    expect(v.get("A").password).toBe("secret");
  });

  it("update can rename, and rename-to-existing fails", () => {
    const v = new Vault();
    v.add(entry("A", "1"));
    v.add(entry("B", "2"));
    v.update("A", entry("C", "1"));
    expect(v.get("A")).toBeNull();
    expect(v.get("C").password).toBe("1");
    expect(() => v.update("C", entry("B", "x"))).toThrow(/already exists/);
  });

  it("update/remove of a missing account fails", () => {
    const v = new Vault();
    expect(() => v.update("nope", entry("nope"))).toThrow(/not found/);
    expect(() => v.remove("nope")).toThrow(/not found/);
  });

  it("listAccounts sorts by name and never exposes passwords", () => {
    const v = new Vault();
    v.add(entry("Bank", "x"));
    v.add(entry("Email", "y"));
    const list = v.listAccounts();
    expect(list.map((a) => a.name)).toEqual(["Bank", "Email"]);
    expect(JSON.stringify(list)).not.toContain('"password"');
  });

  it("unicode names and passwords round-trip", () => {
    const v = new Vault();
    const e = { ...entry("GitHüb 🔑", "pässwörd 🔒"), username: "m€" };
    v.add(e);
    expect(v.get("GitHüb 🔑")).toEqual(e);
  });

  it("domainError carries the kind", () => {
    const e = domainError("DuplicateAccount", "X");
    expect(e.kind).toBe("DuplicateAccount");
    expect(e.message).toContain("'X'");
  });
});
