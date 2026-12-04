// Lock / first-run screen. Eye toggle on the master password (W-31),
// keyboard-aware so the submit button is never covered, properly sized inputs.
import { useState } from "react";
import {
  KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVault } from "../viewmodel/VaultContext";
import { usePalette } from "./theme";

export default function LockScreen() {
  const { needsSetup, busy, error, unlock, createVault, setError, settings } = useVault();
  const t = usePalette(settings.theme);
  const fs = settings.fontSize;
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
      await createVault(master);
    } else {
      if (!master) {
        setLocalError("Enter the master password.");
        return;
      }
      await unlock(master);
    }
  }

  const styles = makeStyles(t, fs);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: t.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.header}>
        <Ionicons name="key" size={fs} color={t.accent} />
        <Text style={styles.title}>{needsSetup ? "Create a master password" : "Unlock ClipVault"}</Text>
      </View>
      <Text style={styles.hint}>
        {needsSetup
          ? "Optional. With a password the vault locks on start; without one the app just opens."
          : "Your vault is encrypted on this device. Enter the master password to open it."}
      </Text>
      <View style={styles.pwRow}>
        <TextInput
          style={[styles.input, { marginBottom: 0 }]}
          placeholder="Master password"
          placeholderTextColor={t.muted}
          secureTextEntry={!show}
          value={master}
          onChangeText={setMaster}
          onSubmitEditing={submit}
          editable={!busy}
          scrollEnabled={false}
          testID="master-input"
        />
        <TouchableOpacity onPress={() => setShow((s) => !s)} testID="master-eye" style={styles.eyeBtn}>
          <Ionicons name={show ? "eye-off" : "eye"} size={fs} color={t.muted} />
        </TouchableOpacity>
      </View>
      {needsSetup ? (
        <TextInput
          style={styles.input}
          placeholder="Confirm master password"
          placeholderTextColor={t.muted}
          secureTextEntry={!show}
          value={confirm}
          onChangeText={setConfirm}
          onSubmitEditing={submit}
          editable={!busy}
          scrollEnabled={false}
          testID="master-confirm"
        />
      ) : null}
      <TouchableOpacity
        style={[styles.btn, busy && styles.btnDisabled]}
        onPress={submit}
        disabled={busy}
        testID="unlock-btn"
      >
        <Text style={styles.btnText}>{busy ? "Unlocking…" : needsSetup ? "Create vault" : "Unlock"}</Text>
      </TouchableOpacity>
      {needsSetup ? (
        <TouchableOpacity onPress={() => createVault("")} disabled={busy}>
          <Text style={styles.link}>Continue without a master password</Text>
        </TouchableOpacity>
      ) : null}
      <Text style={styles.error}>{localError || error}</Text>
    </KeyboardAvoidingView>
  );
}

function makeStyles(t, fs) {
  return StyleSheet.create({
    container: { flex: 1, padding: 24, justifyContent: "center" },
    header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
    title: { color: t.text, fontSize: fs * 0.95, fontWeight: "700" },
    hint: { color: t.muted, marginBottom: 16, fontSize: fs * 0.62 },
    pwRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
    input: {
      flex: 1, height: Math.max(56, fs * 2.4), backgroundColor: t.panel, color: t.text, borderRadius: 8,
      paddingHorizontal: 12, marginBottom: 10, borderWidth: 1, borderColor: t.border, fontSize: fs * 0.6,
      textAlignVertical: "center",
    },
    eyeBtn: {
      height: Math.max(56, fs * 2.4), width: Math.max(56, fs * 2.4), alignSelf: "center", alignItems: "center", justifyContent: "center",
      backgroundColor: t.panel, borderWidth: 1, borderColor: t.border, borderRadius: 8,
    },
    btn: { backgroundColor: t.accent, borderRadius: 8, paddingVertical: fs * 0.65, alignItems: "center", marginTop: 4 },
    btnDisabled: { opacity: 0.6 },
    btnText: { color: "#fff", fontWeight: "600", fontSize: fs * 0.75 },
    link: { color: t.accent, marginTop: 14, textAlign: "center", fontSize: fs * 0.62 },
    error: { color: t.danger, marginTop: 10, minHeight: 18, fontSize: fs * 0.62 },
  });
}
