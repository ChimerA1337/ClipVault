// UI tests (≈10%): UI for a given state + row labels, against a mocked
// viewmodel (the "invoke bridge" equivalent on mobile) — W-22.
// Uses react-test-renderer (bundled with jest-expo) — no extra dep needed.
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Text } from "react-native";

const mockVault = {
  unlocked: false,
  needsSetup: false,
  busy: false,
  error: "",
  accounts: [],
  settings: { theme: "system", fontSize: 14, btnSize: "md", ttl: 30, autoLockSecs: 300 },
  view: "home",
  setView: jest.fn(),
  editing: null,
  setEditing: jest.fn(),
  unlock: jest.fn(),
  createVault: jest.fn(),
  lock: jest.fn(),
  addAccount: jest.fn(),
  updateAccount: jest.fn(),
  deleteAccount: jest.fn(),
  copySecret: jest.fn(),
  saveSettings: jest.fn(),
  setMaster: jest.fn(),
  changeMaster: jest.fn(),
  removeMaster: jest.fn(),
  hasMaster: jest.fn(() => true),
  copyLabelFor: (a) => (a.username.includes("@") ? "Copy Email" : "Copy Username"),
  setError: jest.fn(),
};

jest.mock("../viewmodel/VaultContext", () => ({
  useVault: () => mockVault,
  VaultProvider: ({ children }) => children,
}));

jest.mock("@expo/vector-icons", () => {
  const React = require("react");
  const { Text } = require("react-native");
  const Icon = (props) => React.createElement(Text, props, props.name || "icon");
  return { Ionicons: Icon };
});

import LockScreen from "./LockScreen";
import HomeScreen from "./HomeScreen";
import SettingsScreen from "./SettingsScreen";
import AccountRow from "./AccountRow";

function render(el) {
  let r;
  act(() => {
    r = TestRenderer.create(el);
  });
  return r;
}

function allText(r) {
  return r.root
    .findAllByType(Text)
    .map((t) => t.props.children)
    .flat(Infinity)
    .join(" ");
}

describe("UI for a given state", () => {
  it("locked state shows the unlock screen with eye toggle", () => {
    const r = render(<LockScreen />);
    expect(allText(r)).toContain("Unlock ClipVault");
    expect(r.root.findByProps({ testID: "unlock-btn" })).toBeTruthy();
    expect(r.root.findByProps({ testID: "master-eye" })).toBeTruthy();
  });

  it("first-run state offers creating a master password or skipping", () => {
    mockVault.needsSetup = true;
    const r = render(<LockScreen />);
    expect(allText(r)).toContain("Create a master password");
    expect(allText(r)).toContain("Continue without a master password");
    mockVault.needsSetup = false;
  });

  it("account row labels Copy Email when username contains @", () => {
    const r = render(
      <AccountRow
        account={{ name: "Email", username: "me@example.com", url: "" }}
        onEdit={jest.fn()}
        onToast={jest.fn()}
      />
    );
    expect(allText(r)).toContain("Copy Email");
    expect(r.root.findByProps({ testID: "copy-pw-Email" })).toBeTruthy();
  });

  it("account row labels Copy Username without @", () => {
    const r = render(
      <AccountRow
        account={{ name: "GitHub", username: "octocat", url: "" }}
        onEdit={jest.fn()}
        onToast={jest.fn()}
      />
    );
    expect(allText(r)).toContain("Copy Username");
  });
});

describe("flows: search, edit, delete-confirm, errors, settings", () => {
  it("home shows the empty state when the vault has no accounts", () => {
    mockVault.accounts = [];
    const r = render(<HomeScreen />);
    expect(allText(r)).toContain("No accounts yet");
  });

  it("search filters the account list by name or username", () => {
    mockVault.accounts = [
      { name: "GitHub", username: "octocat", url: "" },
      { name: "Mail", username: "me@example.com", url: "" },
    ];
    const r = render(<HomeScreen />);
    act(() => { r.root.findByProps({ testID: "search" }).props.onChangeText("git"); });
    const txt = allText(r);
    expect(txt).toContain("GitHub");
    expect(txt).not.toContain("Mail");
    mockVault.accounts = [];
  });

  it("Edit button opens the edit form directly (no dropdown)", () => {
    const onEdit = jest.fn();
    const account = { name: "GitHub", username: "octocat", url: "" };
    const r = render(<AccountRow account={account} onEdit={onEdit} onToast={jest.fn()} />);
    act(() => { r.root.findByProps({ testID: "edit-GitHub" }).props.onPress(); });
    expect(onEdit).toHaveBeenCalledWith(account);
  });

  it("trash asks for confirmation; only confirm deletes", async () => {
    mockVault.deleteAccount.mockClear();
    const account = { name: "Old", username: "u", url: "" };
    const r = render(<AccountRow account={account} onEdit={jest.fn()} onToast={jest.fn()} />);
    act(() => { r.root.findByProps({ testID: "del-Old" }).props.onPress(); });
    expect(allText(r)).toContain("Delete Old?");
    act(() => { r.root.findByProps({ testID: "confirm-cancel" }).props.onPress(); });
    expect(mockVault.deleteAccount).not.toHaveBeenCalled();
    act(() => { r.root.findByProps({ testID: "del-Old" }).props.onPress(); });
    await act(async () => { r.root.findByProps({ testID: "confirm-ok" }).props.onPress(); });
    expect(mockVault.deleteAccount).toHaveBeenCalledWith("Old");
  });

  it("lock screen surfaces a friendly error (wrong master password)", () => {
    mockVault.error = "wrong master password or corrupted vault";
    const r = render(<LockScreen />);
    expect(allText(r)).toContain("wrong master password");
    mockVault.error = "";
  });

  it("eye toggle reveals the master password field while typing", () => {
    const r = render(<LockScreen />);
    expect(r.root.findByProps({ testID: "master-input" }).props.secureTextEntry).toBe(true);
    act(() => { r.root.findByProps({ testID: "master-eye" }).props.onPress(); });
    expect(r.root.findByProps({ testID: "master-input" }).props.secureTextEntry).toBe(false);
  });

  it("settings shows theme radios and the right master-password actions", () => {
    mockVault.hasMaster.mockReturnValue(true);
    const r = render(<SettingsScreen onBack={jest.fn()} onToast={jest.fn()} />);
    expect(r.root.findByProps({ testID: "theme-light" })).toBeTruthy();
    expect(r.root.findByProps({ testID: "theme-dark" })).toBeTruthy();
    expect(r.root.findByProps({ testID: "theme-system" })).toBeTruthy();
    expect(allText(r)).toContain("Change master password");
    expect(allText(r)).toContain("Remove master password");
    mockVault.hasMaster.mockReturnValue(false);
    const r2 = render(<SettingsScreen onBack={jest.fn()} onToast={jest.fn()} />);
    expect(allText(r2)).toContain("Set master password");
    mockVault.hasMaster.mockReturnValue(true);
  });
});
