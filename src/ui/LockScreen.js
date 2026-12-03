// Lock / first-run screen. Eye toggle on the master password field (W-31).
import { useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVault } from "../viewmodel/VaultContext";

export default function LockScreen() {
  const { needsSetup, busy, error, unlock, createVault, setError } = useVault();
  const [master, setMaster] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [localError, setLocalError] = useState("");

  async function submit() {
    setLocalError("");
    setError("");
    if (needsSetup) {
      if (master && master !== confirm) {
        setLocalError("Passwords do not match.");
        return;
      }
      await createVault(master); // empty string -> no master password
    } else {
      if (!master) {
        setLocalError("Enter the master password.");
        return;
      }
      await unlock(master);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Ionicons name="key" size={28} color="#4f8cff" />
        <Text style={styles.title}>{needsSetup ? "Create a master password" : "Unlock ClipVault"}</Text>
      </View>
      <Text style={styles.hint}>
        {needsSetup
          ? "Optional. With a password the vault locks on start; without one the app just opens."
          : "Your vault is encrypted on this device. Enter the master password to open it."}
      </Text>
      <View style={styles.pwRow}>
        <TextInput
          style={styles.input}
          placeholder="Master password"
          placeholderTextColor="#9aa3b2"
          secureTextEntry={!show}
          value={master}
          onChangeText={setMaster}
          onSubmitEditing={submit}
          editable={!busy}
          testID="master-input"
        />
        <TouchableOpacity onPress={() => setShow((s) => !s)} testID="master-eye">
          <Ionicons name={show ? "eye-off" : "eye"} size={22} color="#9aa3b2" />
        </TouchableOpacity>
      </View>
      {needsSetup ? (
        <TextInput
          style={styles.input}
          placeholder="Confirm master password"
          placeholderTextColor="#9aa3b2"
          secureTextEntry={!show}
          value={confirm}
          onChangeText={setConfirm}
          onSubmitEditing={submit}
          editable={!busy}
        />
      ) : null}
      <TouchableOpacity style={[styles.btn, busy && styles.btnDisabled]} onPress={submit} disabled={busy} testID="unlock-btn">
        <Text style={styles.btnText}>{busy ? "Unlocking…" : needsSetup ? "Create vault" : "Unlock"}</Text>
      </TouchableOpacity>
      {needsSetup ? (
        <TouchableOpacity onPress={() => createVault("")} disabled={busy}>
          <Text style={styles.link}>Continue without a master password</Text>
        </TouchableOpacity>
      ) : null}
      <Text style={styles.error}>{localError || error}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#14171c", padding: 24, justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  title: { color: "#e6e9ef", fontSize: 22, fontWeight: "700" },
  hint: { color: "#9aa3b2", marginBottom: 16, fontSize: 13 },
  pwRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: {
    flex: 1, backgroundColor: "#1d2129", color: "#e6e9ef", borderRadius: 8,
    padding: 10, marginBottom: 10, borderWidth: 1, borderColor: "#2c313c",
  },
  btn: { backgroundColor: "#4f8cff", borderRadius: 8, padding: 12, alignItems: "center", marginTop: 4 },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: "#fff", fontWeight: "600" },
  link: { color: "#4f8cff", marginTop: 14, textAlign: "center", fontSize: 13 },
  error: { color: "#e5534b", marginTop: 10, minHeight: 18, fontSize: 13 },
});
