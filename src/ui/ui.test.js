// UI tests (≈10%): UI for a given state + row labels, against a mocked
// viewmodel (the "invoke bridge" equivalent on mobile) — W-22.
import React from "react";
import { render } from "@testing-library/react-native";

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

import LockScreen from "./LockScreen";
import AccountRow from "./AccountRow";

describe("UI for a given state", () => {
  it("locked state shows the unlock screen with eye toggle", () => {
    const { getByText, getByTestId } = render(<LockScreen />);
    expect(getByText("Unlock ClipVault")).toBeTruthy();
    expect(getByTestId("unlock-btn")).toBeTruthy();
    expect(getByTestId("master-eye")).toBeTruthy();
  });

  it("first-run state offers creating a master password or skipping", () => {
    mockVault.needsSetup = true;
    const { getByText } = render(<LockScreen />);
    expect(getByText("Create a master password")).toBeTruthy();
    expect(getByText("Continue without a master password")).toBeTruthy();
    mockVault.needsSetup = false;
  });

  it("account row labels Copy Email when username contains @", () => {
    const { getByText, getByTestId } = render(
      <AccountRow
        account={{ name: "Email", username: "me@example.com", url: "" }}
        onEdit={jest.fn()}
        onToast={jest.fn()}
      />
    );
    expect(getByText("Copy Email")).toBeTruthy();
    expect(getByTestId("copy-pw-Email")).toBeTruthy();
  });

  it("account row labels Copy Username without @", () => {
    const { getByText } = render(
      <AccountRow
        account={{ name: "GitHub", username: "octocat", url: "" }}
        onEdit={jest.fn()}
        onToast={jest.fn()}
      />
    );
    expect(getByText("Copy Username")).toBeTruthy();
  });
});
