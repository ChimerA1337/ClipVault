import { useState } from "react";
import { StyleSheet, Text, View, TextInput, FlatList, TouchableOpacity } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";

// Demo data — replace with the ported encrypted vault (see mobile/README.md).
const DEMO_ACCOUNTS = [
  { name: "GitHub", username: "octocat" },
  { name: "Email", username: "me@example.com" },
];

export default function App() {
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState("");

  const filtered = DEMO_ACCOUNTS.filter(
    (a) =>
      a.name.toLowerCase().includes(query.toLowerCase()) ||
      a.username.toLowerCase().includes(query.toLowerCase())
  );

  async function copyDemo(name) {
    await Clipboard.setStringAsync(`demo-password-for-${name}`);
    setToast(`Copied ${name} (demo)`);
    setTimeout(() => setToast(""), 2000);
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.title}>ClipVault</Text>
        <Ionicons name="key" size={24} color="#4f8cff" />
      </View>
      <TextInput
        style={styles.search}
        placeholder="Search accounts…"
        placeholderTextColor="#9aa3b2"
        value={query}
        onChangeText={setQuery}
      />
      <FlatList
        data={filtered}
        keyExtractor={(a) => a.name}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.info}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.username}>{item.username}</Text>
            </View>
            <TouchableOpacity style={styles.copyBtn} onPress={() => copyDemo(item.name)}>
              <Ionicons name="copy" size={18} color="#fff" />
              <Text style={styles.copyText}>Copy</Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No matches.</Text>}
      />
      {toast ? <View style={styles.toast}><Text style={styles.toastText}>{toast}</Text></View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#14171c", paddingTop: 48, paddingHorizontal: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  title: { color: "#e6e9ef", fontSize: 24, fontWeight: "700" },
  search: {
    backgroundColor: "#1d2129", color: "#e6e9ef", borderRadius: 8,
    padding: 10, marginBottom: 12, borderWidth: 1, borderColor: "#2c313c",
  },
  row: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: "#1d2129", borderRadius: 8, padding: 10, marginBottom: 8,
    borderWidth: 1, borderColor: "#2c313c",
  },
  name: { color: "#e6e9ef", fontWeight: "600" },
  username: { color: "#9aa3b2", fontSize: 12 },
  copyBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#4f8cff", borderRadius: 6, paddingVertical: 6, paddingHorizontal: 10,
  },
  copyText: { color: "#fff", fontSize: 13 },
  empty: { color: "#9aa3b2", textAlign: "center", marginTop: 24 },
  toast: {
    position: "absolute", bottom: 24, left: 24, right: 24,
    backgroundColor: "#1d2129", borderColor: "#4f8cff", borderWidth: 1,
    borderRadius: 8, padding: 10,
  },
  toastText: { color: "#e6e9ef", textAlign: "center" },
});
