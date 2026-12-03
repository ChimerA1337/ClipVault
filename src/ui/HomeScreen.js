// Home: search + account list (one page), header actions. Buttons scale with
// the font size (no separate button-size option).
import { useState } from "react";
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVault } from "../viewmodel/VaultContext";
import { usePalette } from "./theme";
import AccountRow from "./AccountRow";
import Toast from "./Toast";

export default function HomeScreen() {
  const { accounts, settings, setView, setEditing, lock, hasMaster } = useVault();
  const t = usePalette(settings.theme);
  const fs = settings.fontSize;
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState("");

  const q = query.trim().toLowerCase();
  const filtered = q
    ? accounts.filter(
        (a) => a.name.toLowerCase().includes(q) || a.username.toLowerCase().includes(q)
      )
    : accounts;

  const styles = makeStyles(t, fs);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TextInput
          style={styles.search}
          placeholder="Search accounts…"
          placeholderTextColor={t.muted}
          value={query}
          onChangeText={setQuery}
          scrollEnabled={false}
          testID="search"
        />
        <TouchableOpacity style={styles.iconBtn} onPress={() => { setEditing(null); setView("account"); }} testID="add-btn">
          <Ionicons name="add" size={fs} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.iconBtn} onPress={() => setView("settings")} testID="settings-btn">
          <Ionicons name="settings" size={fs * 0.85} color={t.text} />
        </TouchableOpacity>
        {hasMaster() ? (
          <TouchableOpacity style={styles.iconBtn} onPress={lock} testID="logout-btn">
            <Ionicons name="log-out" size={fs * 0.85} color={t.text} />
            <Text style={styles.logoutText}>Log out</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(a) => a.name}
        renderItem={({ item }) => (
          <AccountRow
            account={item}
            onEdit={(a) => { setEditing(a); setView("account"); }}
            onToast={setToast}
          />
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {accounts.length === 0 ? "No accounts yet. Tap + to add one." : "No matches."}
          </Text>
        }
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 16 }}
      />
      <Toast message={toast} />
    </View>
  );
}

function makeStyles(t, fs) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg, paddingTop: 48 },
    header: {
      flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12,
      paddingVertical: fs * 0.35, borderBottomWidth: 1, borderBottomColor: t.border,
    },
    search: {
      flex: 1, backgroundColor: t.panel, color: t.text, borderRadius: 8,
      paddingHorizontal: 10, height: fs * 1.7, borderWidth: 1, borderColor: t.border, fontSize: fs * 0.72,
    },
    iconBtn: {
      flexDirection: "row", alignItems: "center", gap: 4,
      backgroundColor: t.panel, borderRadius: 6, borderWidth: 1, borderColor: t.border,
      paddingHorizontal: fs * 0.4, height: fs * 1.7,
    },
    logoutText: { color: t.text, fontSize: fs * 0.62 },
    empty: { color: t.muted, textAlign: "center", marginTop: 24, fontSize: fs * 0.7 },
  });
}
