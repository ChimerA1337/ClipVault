import { useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  FlatList,
  TouchableOpacity,
  Modal,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { openVault, hasMaster } from "./data/vault";

const TTL_SECONDS = 30;

export default function App() {
  const [handle, setHandle] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", username: "", password: "" });
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const h = await openVault(null); // no master password yet (W-03)
        setHandle(h);
        setAccounts(h.listAccounts());
      } catch (e) {
        setError(String(e.message || e));
      }
    })();
  }, []);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2000);
  }

  const filtered = accounts.filter(
    (a) =>
      a.name.toLowerCase().includes(query.toLowerCase()) ||
      a.username.toLowerCase().includes(query.toLowerCase())
  );

  async function copyPassword(name) {
    try {
      const pw = handle.getPassword(name);
      await Clipboard.setStringAsync(pw);
      notify(`Copied password — clears in ${TTL_SECONDS}s`);
      setTimeout(async () => {
        const cur = await Clipboard.getStringAsync();
        if (cur === pw) await Clipboard.setStringAsync("");
      }, TTL_SECONDS * 1000);
    } catch (e) {
      notify(String(e.message || e));
    }
  }

  async function saveAccount() {
    try {
      await handle.add({ ...form, url: "", notes: "" });
      setAccounts(handle.listAccounts());
      setShowForm(false);
      setForm({ name: "", username: "", password: "" });
      notify("Account added");
    } catch (e) {
      setError(String(e.message || e));
    }
  }

  async function removeAccount(name) {
    try {
      await handle.remove(name);
      setAccounts(handle.listAccounts());
      notify(`Deleted ${name}`);
    } catch (e) {
      notify(String(e.message || e));
    }
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.title}>ClipVault</Text>
        <Ionicons name="key" size={24} color="#4f8cff" />
        <View style={{ flex: 1 }} />
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowForm(true)}>
          <Ionicons name="add" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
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
            <TouchableOpacity style={styles.copyBtn} onPress={() => copyPassword(item.name)}>
              <Ionicons name="copy" size={18} color="#fff" />
              <Text style={styles.copyText}>Copy</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => removeAccount(item.name)}>
              <Ionicons name="trash" size={18} color="#e5534b" />
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {handle ? "No accounts yet. Tap + to add one." : "Opening vault…"}
          </Text>
        }
      />
      <Modal visible={showForm} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add account</Text>
            <TextInput style={styles.input} placeholder="Name" placeholderTextColor="#9aa3b2"
              value={form.name} onChangeText={(t) => setForm({ ...form, name: t })} />
            <TextInput style={styles.input} placeholder="Username / email" placeholderTextColor="#9aa3b2"
              value={form.username} onChangeText={(t) => setForm({ ...form, username: t })} />
            <TextInput style={styles.input} placeholder="Password" placeholderTextColor="#9aa3b2"
              secureTextEntry value={form.password} onChangeText={(t) => setForm({ ...form, password: t })} />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.copyBtn} onPress={saveAccount}>
                <Text style={styles.copyText}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowForm(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {toast ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#14171c", paddingTop: 48, paddingHorizontal: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  title: { color: "#e6e9ef", fontSize: 24, fontWeight: "700" },
  addBtn: { backgroundColor: "#4f8cff", borderRadius: 6, padding: 6 },
  error: { color: "#e5534b", marginBottom: 8 },
  search: {
    backgroundColor: "#1d2129", color: "#e6e9ef", borderRadius: 8,
    padding: 10, marginBottom: 12, borderWidth: 1, borderColor: "#2c313c",
  },
  row: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "#1d2129", borderRadius: 8, padding: 10, marginBottom: 8,
    borderWidth: 1, borderColor: "#2c313c",
  },
  info: { flex: 1 },
  name: { color: "#e6e9ef", fontWeight: "600" },
  username: { color: "#9aa3b2", fontSize: 12 },
  copyBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#4f8cff", borderRadius: 6, paddingVertical: 6, paddingHorizontal: 10,
  },
  copyText: { color: "#fff", fontSize: 13 },
  empty: { color: "#9aa3b2", textAlign: "center", marginTop: 24 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", padding: 16 },
  modalCard: { backgroundColor: "#14171c", borderRadius: 10, padding: 16, borderWidth: 1, borderColor: "#2c313c" },
  modalTitle: { color: "#e6e9ef", fontSize: 18, fontWeight: "700", marginBottom: 12 },
  input: {
    backgroundColor: "#1d2129", color: "#e6e9ef", borderRadius: 8,
    padding: 10, marginBottom: 8, borderWidth: 1, borderColor: "#2c313c",
  },
  modalActions: { flexDirection: "row", gap: 12, marginTop: 8, alignItems: "center" },
  cancelText: { color: "#9aa3b2" },
  toast: {
    position: "absolute", bottom: 24, left: 24, right: 24,
    backgroundColor: "#1d2129", borderColor: "#4f8cff", borderWidth: 1,
    borderRadius: 8, padding: 10,
  },
  toastText: { color: "#e6e9ef", textAlign: "center" },
});
