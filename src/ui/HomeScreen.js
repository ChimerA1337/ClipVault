// Home: search + account list (fits one page, FlatList), header actions.
import { useState } from "react";
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVault } from "../viewmodel/VaultContext";
import AccountRow from "./AccountRow";
import Toast from "./Toast";

export default function HomeScreen() {
  const { accounts, settings, setView, setEditing, lock, hasMaster, copyLabelFor } = useVault();
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState("");

  const q = query.trim().toLowerCase();
  const filtered = q
    ? accounts.filter(
        (a) => a.name.toLowerCase().includes(q) || a.username.toLowerCase().includes(q)
      )
    : accounts;

  const fs = settings.fontSize;
  const btnPad = settings.btnSize === "sm" ? 5 : settings.btnSize === "lg" ? 11 : 8;

  return (
    <View style={[styles.container, { paddingTop: 48 }]}>
      <View style={[styles.header, { paddingVertical: btnPad }]}>
        <TextInput
          style={[styles.search, { fontSize: fs * 0.85 }]}
          placeholder="Search accounts…"
          placeholderTextColor="#9aa3b2"
          value={query}
          onChangeText={setQuery}
          testID="search"
        />
        <TouchableOpacity style={[styles.iconBtn, { padding: btnPad }]} onPress={() => { setEditing(null); setView("account"); }} testID="add-btn">
          <Ionicons name="add" size={20} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity style={[styles.iconBtn, { padding: btnPad }]} onPress={() => setView("settings")} testID="settings-btn">
          <Ionicons name="settings" size={18} color="#e6e9ef" />
        </TouchableOpacity>
        {hasMaster() ? (
          <TouchableOpacity style={[styles.iconBtn, { padding: btnPad }]} onPress={lock} testID="logout-btn">
            <Ionicons name="log-out" size={18} color="#e6e9ef" />
            <Text style={[styles.logoutText, { fontSize: fs * 0.8 }]}>Log out</Text>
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
          <Text style={[styles.empty, { fontSize: fs * 0.9 }]}>
            {accounts.length === 0 ? "No accounts yet. Tap + to add one." : "No matches."}
          </Text>
        }
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 16 }}
      />
      <Toast message={toast} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#14171c" },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: "#2c313c" },
  search: {
    flex: 1, backgroundColor: "#1d2129", color: "#e6e9ef", borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: "#2c313c",
  },
  iconBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "#1d2129", borderRadius: 6, borderWidth: 1, borderColor: "#2c313c",
  },
  logoutText: { color: "#e6e9ef" },
  empty: { color: "#9aa3b2", textAlign: "center", marginTop: 24 },
});
