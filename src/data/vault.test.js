// Data-layer tests: the SQLite db module is mocked with an in-memory fake;
// expo-crypto is mocked with node:crypto. Covers envelope round-trips,
// first-run creation, wrong-master, corrupted vault, CRUD persistence (W-21).
import { VaultStore, DEFAULT_SETTINGS } from "./vault";

jest.mock("expo-crypto", () => ({
  getRandomBytesAsync: async (n) => {
    const { randomBytes } = require("node:crypto");
    return new Uint8Array(randomBytes(n));
  },
}));

const mem = { meta: null, accounts: [] };
jest.mock("./db", () => ({
  initDb: jest.fn(),
  getMeta: jest.fn(() => mem.meta),
  setMeta: jest.fn((env, settings) => { mem.meta = { envelope: env, settings }; }),
  listAccountRows: jest.fn(() => mem.accounts.map(({ name, username, url }) => ({ name, username, url }))),
  getAccountRow: jest.fn((name) => mem.accounts.find((a) => a.name === name) || null),
  insertAccount: jest.fn((row) => { mem.accounts.push(row); }),
  updateAccountRow: jest.fn((oldName, row) => {
    const i = mem.accounts.findIndex((a) => a.name === oldName);
    if (i >= 0) mem.accounts[i] = row;
  }),
  deleteAccountRow: jest.fn((name) => { mem.accounts = mem.accounts.filter((a) => a.name !== name); }),
  countAccounts: jest.fn(() => mem.accounts.length),
}));

beforeEach(() => {
  mem.meta = null;
  mem.accounts = [];
});

describe("VaultStore", () => {
  it("first run creates an empty vault without a master password", async () => {
    const s = new VaultStore();
    const r = await s.open(null);
    expect(r.created).toBe(true);
    expect(s.locked).toBe(false);
    expect(s.hasMaster()).toBe(false);
    expect(s.listAccounts()).toEqual([]);
    expect(s.getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("CRUD persists and passwords never appear in list output", async () => {
    const s = new VaultStore();
    await s.open(null);
    await s.add({ name: "GitHub", username: "octo", password: "s3cret 🔒", url: "https://github.com", notes: "" });
    expect(s.listAccounts()).toEqual([{ name: "GitHub", username: "octo", url: "https://github.com" }]);
    expect(await s.readSecret("GitHub", false)).toBe("s3cret 🔒");
    expect(await s.readSecret("GitHub", true)).toBe("octo");

    const s2 = new VaultStore();
    await s2.open(null);
    expect(await s2.readSecret("GitHub", false)).toBe("s3cret 🔒");

    await s2.update("GitHub", { name: "GitHub", username: "octo", password: "", url: "", notes: "" });
    const s3 = new VaultStore();
    await s3.open(null);
    expect(await s3.readSecret("GitHub", false)).toBe("s3cret 🔒"); // blank keeps old

    await s3.remove("GitHub");
    const s4 = new VaultStore();
    await s4.open(null);
    expect(s4.listAccounts()).toEqual([]);
  });

  it("duplicate and missing-account rules surface as domain errors", async () => {
    const s = new VaultStore();
    await s.open(null);
    await s.add({ name: "A", username: "u", password: "p", url: "", notes: "" });
    await expect(s.add({ name: "A", username: "u", password: "p2", url: "", notes: "" })).rejects.toThrow(/already exists/);
    expect(() => s.remove("nope")).toThrow(/not found/);
    await expect(s.readSecret("nope", false)).rejects.toThrow(/not found/);
  });

  it("master password gates the vault; wrong password is a friendly error", async () => {
    const s = new VaultStore();
    await s.open("master");
    expect(s.hasMaster()).toBe(true);
    await s.add({ name: "A", username: "u", password: "pw", url: "", notes: "" });
    s.lock();

    const wrong = new VaultStore();
    await expect(wrong.open("nope")).rejects.toThrow(/wrong master password/);
    expect(wrong.locked).toBe(true);

    const ok = new VaultStore();
    const r = await ok.open("master");
    expect(r.created).toBe(false);
    expect(await ok.readSecret("A", false)).toBe("pw");
  });

  it("set/change/remove master password round-trip", async () => {
    const s = new VaultStore();
    await s.open(null);
    await s.add({ name: "A", username: "u", password: "pw", url: "", notes: "" });
    await s.setMaster("m1");
    expect(s.hasMaster()).toBe(true);

    const s2 = new VaultStore();
    await expect(s2.open(null)).rejects.toThrow(/requires a master password/);
    await s2.open("m1");
    await s2.changeMaster("m1", "m2");

    const s3 = new VaultStore();
    await expect(s3.open("m1")).rejects.toThrow();
    await s3.open("m2");
    await s3.removeMaster("m2");
    expect(s3.hasMaster()).toBe(false);

    const s4 = new VaultStore();
    await s4.open(null); // no password needed anymore
    expect(await s4.readSecret("A", false)).toBe("pw");
  });

  it("corrupted envelope fails cleanly", async () => {
    const s = new VaultStore();
    await s.open(null);
    mem.meta = { envelope: "not json{{{", settings: null };
    const s2 = new VaultStore();
    await expect(s2.open(null)).rejects.toThrow(/corrupted/);
  });

  it("settings persist across reopen", async () => {
    const s = new VaultStore();
    await s.open(null);
    s.saveSettings({ theme: "light", fontSize: 20, ttl: 0, autoLockSecs: 60 });
    const s2 = new VaultStore();
    await s2.open(null);
    expect(s2.getSettings().theme).toBe("light");
    expect(s2.getSettings().ttl).toBe(0);
  });
});
