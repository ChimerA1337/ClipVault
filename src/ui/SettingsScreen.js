// Settings page: theme (light/dark/system, default system), font size, button
// size, clipboard TTL + disable checkbox, auto-lock timer, master password
// add/change/remove (W-04). Persisted in the SQLite meta row.
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVault } from "../viewmodel/VaultContext";
import { MIN_FONT_SIZE, MAX_FONT_SIZE, MAX_CLIPBOARD_TTL, MAX_AUTO_LOCK } from "../model";

export default function SettingsScreen({ onBack, onToast }) {
  const { settings, saveSettings, setView, hasMaster, setMaster, changeMaster, removeMaster } = useVault();
  const [fontSize, setFontSize] = useState(String(settings.fontSize));
  const [ttl, setTtl] = useState(String(settings.ttl));
  const [ttlOff, setTtlOff] = useState(settings.ttl === 0);
  const [autoLock, setAutoLock] = useState(String(settings.autoLockSecs));
  const [mpModal, setMpModal] = useState(null); // {mode: 'set'|'change'|'remove'}
  const [mpOld, setMpOld] = useState("");
  const [mpNew, setMpNew] = useState("");
  const [mpConfirm, setMpConfirm] = useState("");
  const [mpError, setMpError] = useState("");
  const fs = settings.fontSize;

  const master = hasMaster();

  function applyNumber(value, setter, key, max) {
    const n = Number(String(value).trim());
    if (String(value).trim() === "" || !Number.isFinite(n) || n < 0 || n > max) {
      onToast(`Enter a value between 0 and ${max}`);
      return;
    }
    try { saveSettings({ [key]: Math.round(n) }); setter(String(Math.round(n))); onToast("Saved"); }
    catch (e) { onToast(String(e.message || e)); }
  }

  async function submitMaster() {
    setMpError("");
    try {
      if (mpModal.mode === "set") {
        if (!mpNew) throw new Error("Enter a password");
        if (mpNew !== mpConfirm) throw new Error("Passwords do not match");
        await setMaster(mpNew);
      } else if (mpModal.mode === "change") {
        if (mpNew !== mpConfirm) throw new Error("Passwords do not match");
        await changeMaster(mpOld, mpNew);
      } else {
        await removeMaster(mpOld);
      }
      setMpModal(null);
      onToast("Master password updated");
    } catch (e) {
      setMpError(String(e.message || e));
    }
  }

  const radio = (value, label, current, onPick, testID) => (
    <TouchableOpacity style={styles.checkRow} onPress={() => onPick(value)} testID={testID}>
      <Ionicons name={current === value ? "radio-button-on" : "radio-button-off"} size={18} color="#4f8cff" />
      <Text style={[styles.checkText, { fontSize: fs * 0.85 }]}>{label}</Text>
    </TouchableOpacity>
  );

  const check = (checked, label, onToggle, testID) => (
    <TouchableOpacity style={styles.checkRow} onPress={onToggle} testID={testID}>
      <Ionicons name={checked ? "checkbox" : "square-outline"} size={18} color="#4f8cff" />
      <Text style={[styles.checkText, { fontSize: fs * 0.85 }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingTop: 56 }}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} testID="back-btn">
          <Ionicons name="arrow-back" size={22} color="#e6e9ef" />
        </TouchableOpacity>
        <Text style={[styles.title, { fontSize: fs }]}>Settings</Text>
      </View>

      <Text style={styles.h3}>Theme</Text>
      {radio("light", "Light", settings.theme, (v) => saveSettings({ theme: v }), "theme-light")}
      {radio("dark", "Dark", settings.theme, (v) => saveSettings({ theme: v }), "theme-dark")}
      {radio("system", "System", settings.theme, (v) => saveSettings({ theme: v }), "theme-system")}

      <Text style={styles.h3}>Font size ({MIN_FONT_SIZE}–{MAX_FONT_SIZE} px)</Text>
      <View style={styles.row}>
        <TextInput style={[styles.numInput, { fontSize: fs * 0.85 }]} keyboardType="numeric" value={fontSize}
          onChangeText={setFontSize} testID="font-size" />
        <TouchableOpacity style={styles.smallBtn} onPress={() => applyNumber(fontSize, setFontSize, "fontSize", MAX_FONT_SIZE)} testID="font-apply">
          <Text style={styles.smallBtnText}>Apply</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.h3}>Button size</Text>
      {radio("sm", "Small", settings.btnSize, (v) => saveSettings({ btnSize: v }), "btn-sm")}
      {radio("md", "Medium", settings.btnSize, (v) => saveSettings({ btnSize: v }), "btn-md")}
      {radio("lg", "Large", settings.btnSize, (v) => saveSettings({ btnSize: v }), "btn-lg")}

      <Text style={styles.h3}>Clipboard</Text>
      <View style={styles.row}>
        <Text style={[styles.checkText, { fontSize: fs * 0.85 }]}>Clear after</Text>
        <TextInput style={[styles.numInput, { width: 70 }]} keyboardType="numeric" value={ttlOff ? "0" : ttl}
          onChangeText={setTtl} editable={!ttlOff} testID="ttl" />
        <Text style={[styles.checkText, { fontSize: fs * 0.85 }]}>s</Text>
        <TouchableOpacity style={styles.smallBtn} onPress={() => applyNumber(ttlOff ? 0 : ttl, setTtl, "ttl", MAX_CLIPBOARD_TTL)} testID="ttl-save">
          <Text style={styles.smallBtnText}>Save</Text>
        </TouchableOpacity>
      </View>
      {check(ttlOff, "Don't auto-clear clipboard", () => {
        const v = !ttlOff;
        setTtlOff(v);
        try { saveSettings({ ttl: v ? 0 : Number(ttl) || 30 }); onToast(v ? "Auto-clear disabled" : "Auto-clear enabled"); } catch (e) { onToast(String(e.message || e)); }
      }, "ttl-off")}

      <Text style={styles.h3}>Auto-lock after idle (0 = off, max {MAX_AUTO_LOCK}s)</Text>
      <View style={styles.row}>
        <TextInput style={[styles.numInput, { width: 70, fontSize: fs * 0.85 }]} keyboardType="numeric" value={autoLock}
          onChangeText={setAutoLock} testID="autolock" />
        <Text style={[styles.checkText, { fontSize: fs * 0.85 }]}>s</Text>
        <TouchableOpacity style={styles.smallBtn} onPress={() => applyNumber(autoLock, setAutoLock, "autoLockSecs", MAX_AUTO_LOCK)} testID="autolock-save">
          <Text style={styles.smallBtnText}>Save</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.h3}>Master password</Text>
      <Text style={styles.hint}>
        {master
          ? "A master password is set — the vault locks on start and in the DB the passwords are encrypted."
          : "No master password — the app opens directly. The vault file is still encrypted at rest on this device."}
      </Text>
      {!master ? (
        <TouchableOpacity style={styles.smallBtn} onPress={() => setMpModal({ mode: "set" })} testID="mp-set">
          <Text style={styles.smallBtnText}>Set master password</Text>
        </TouchableOpacity>
      ) : (
        <View style={{ gap: 8 }}>
          <TouchableOpacity style={styles.smallBtn} onPress={() => setMpModal({ mode: "change" })} testID="mp-change">
            <Text style={styles.smallBtnText}>Change master password</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.smallBtn, styles.dangerBtn]} onPress={() => setMpModal({ mode: "remove" })} testID="mp-remove">
            <Text style={styles.dangerText}>Remove master password</Text>
          </TouchableOpacity>
        </View>
      )}

      {mpModal ? (
        <View style={styles.mpCard}>
          <Text style={styles.h3}>
            {mpModal.mode === "set" ? "Set master password" : mpModal.mode === "change" ? "Change master password" : "Remove master password"}
          </Text>
          {mpModal.mode !== "set" ? (
            <TextInput style={styles.input} placeholder="Current master password" placeholderTextColor="#9aa3b2"
              secureTextEntry value={mpOld} onChangeText={setMpOld} testID="mp-old" />
          ) : null}
          {mpModal.mode !== "remove" ? (
            <>
              <TextInput style={styles.input} placeholder="New master password" placeholderTextColor="#9aa3b2"
                secureTextEntry value={mpNew} onChangeText={setMpNew} testID="mp-new" />
              <TextInput style={styles.input} placeholder="Confirm new master password" placeholderTextColor="#9aa3b2"
                secureTextEntry value={mpConfirm} onChangeText={setMpConfirm} testID="mp-confirm" />
            </>
          ) : null}
          <Text style={styles.error}>{mpError}</Text>
          <View style={styles.row}>
            <TouchableOpacity style={styles.smallBtn} onPress={submitMaster} testID="mp-submit">
              <Text style={styles.smallBtnText}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.smallBtn} onPress={() => setMpModal(null)}>
              <Text style={styles.checkText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#14171c" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 },
  title: { color: "#e6e9ef", fontWeight: "700" },
  h3: { color: "#9aa3b2", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 18, marginBottom: 6 },
  hint: { color: "#9aa3b2", fontSize: 12, marginBottom: 8 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5 },
  checkText: { color: "#e6e9ef" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  numInput: {
    backgroundColor: "#1d2129", color: "#e6e9ef", borderRadius: 8, paddingHorizontal: 10,
    paddingVertical: 7, borderWidth: 1, borderColor: "#2c313c", width: 90,
  },
  input: {
    backgroundColor: "#1d2129", color: "#e6e9ef", borderRadius: 8, paddingHorizontal: 10,
    paddingVertical: 9, borderWidth: 1, borderColor: "#2c313c", marginBottom: 8,
  },
  smallBtn: { backgroundColor: "#4f8cff", borderRadius: 6, paddingHorizontal: 12, paddingVertical: 8 },
  smallBtnText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  dangerBtn: { backgroundColor: "transparent", borderWidth: 1, borderColor: "#e5534b" },
  dangerText: { color: "#e5534b", fontWeight: "600", fontSize: 13 },
  mpCard: { marginTop: 10, backgroundColor: "#1d2129", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: "#2c313c" },
  error: { color: "#e5534b", minHeight: 16, fontSize: 13 },
});
