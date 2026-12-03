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
  readPassword: jest.fn(),
  saveSettings: jest.fn(),
  setMaster: jest.fn(),
  changeMaster: jest.fn(),
  removeMaster: jest.fn(),
  hasMaster: () => true,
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
