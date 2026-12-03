// App root: theme wrapper + screen switch (lock → home → settings/account).
import { View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { VaultProvider, useVault } from "./viewmodel/VaultContext";
import { usePalette } from "./ui/theme";
import LockScreen from "./ui/LockScreen";
import HomeScreen from "./ui/HomeScreen";
import SettingsScreen from "./ui/SettingsScreen";
import AccountFormScreen from "./ui/AccountFormScreen";
import Toast from "./ui/Toast";
import { useState } from "react";

function Shell() {
  const { unlocked, view, setView, setEditing, settings } = useVault();
  const [toast, setToast] = useState("");
  const t = usePalette(settings.theme);

  if (!unlocked) return <LockScreen />;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.statusBar} />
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
