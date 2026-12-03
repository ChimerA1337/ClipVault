// App root: theme wrapper + screen switch (lock → home → settings/account).
// Minimal scrolling: list, settings and the account form are separate pages (W-36).
import { useEffect, useState } from "react";
import { useColorScheme, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { VaultProvider, useVault } from "./viewmodel/VaultContext";
import LockScreen from "./ui/LockScreen";
import HomeScreen from "./ui/HomeScreen";
import SettingsScreen from "./ui/SettingsScreen";
import AccountFormScreen from "./ui/AccountFormScreen";
import Toast from "./ui/Toast";

const THEMES = {
  dark: { bg: "#14171c", panel: "#1d2129", border: "#2c313c", text: "#e6e9ef", muted: "#9aa3b2" },
  light: { bg: "#f4f6fa", panel: "#ffffff", border: "#d7dde8", text: "#1f2430", muted: "#5b6472" },
};

function Shell() {
  const { unlocked, view, setView, setEditing, settings } = useVault();
  const [toast, setToast] = useState("");
  const scheme = useColorScheme();
  const themeName = settings.theme === "system" ? scheme : settings.theme;
  const t = THEMES[themeName === "light" ? "light" : "dark"];

  useEffect(() => {
    // re-render on theme change is automatic via settings
  }, [settings.theme]);

  if (!unlocked) return <LockScreen />;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={themeName === "light" ? "dark" : "light"} />
      {view === "settings" ? (
        <SettingsScreen onBack={() => setView("home")} onToast={setToast} />
      ) : view === "account" ? (
        <AccountFormScreen
          onDone={() => { setView("home"); setEditing(null); }}
          onToast={setToast}
        />
      ) : (
        <HomeScreen />
      )}
      <Toast message={toast} />
    </View>
  );
}

export default function App() {
  return (
    <VaultProvider>
      <Shell />
    </VaultProvider>
  );
}
