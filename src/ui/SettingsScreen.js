// Settings page: theme (light/dark/system, default system), font size (default
// 22), clipboard TTL + disable checkbox, auto-lock timer, master password
// add/change/remove (W-04). Buttons scale with font size (no button-size option).
import { useEffect, useRef, useState } from "react";
import {
  Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVault } from "../viewmodel/VaultContext";
import { MIN_FONT_SIZE, MAX_FONT_SIZE, MAX_CLIPBOARD_TTL, MAX_AUTO_LOCK } from "../model";
import { usePalette } from "./theme";

export default function SettingsScreen({ onBack, onToast }) {
  const { settings, saveSettings, hasMaster, setMaster, changeMaster, removeMaster } = useVault();
  const t = usePalette(settings.theme);
  const fs = settings.fontSize;
  const [fontSize, setFontSize] = useState(String(settings.fontSize));
  const [ttl, setTtl] = useState(String(settings.ttl));
  const [ttlOff, setTtlOff] = useState(settings.ttl === 0);
  const [autoLock, setAutoLock] = useState(String(settings.autoLockSecs));
  const [mpModal, setMpModal] = useState(null);
  const [mpOld, setMpOld] = useState("");
  const [mpNew, setMpNew] = useState("");
  const [mpConfirm, setMpConfirm] = useState("");
  const [mpError, setMpError] = useState("");
  const scrollRef = useRef(null);
  const [kbH, setKbH] = useState(0); // keyboard height — master-password card scrolls just above it

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", (e) => {
      setKbH(e.endCoordinates.height);
      scrollRef.current?.scrollToEnd({ animated: true }); // reveal Save/Cancel above the keyboard
    });
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKbH(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const master = hasMaster();
  const styles = makeStyles(t, fs);

  function applyNumber(value, setter, key, max) {
    const n = Number(String(value).trim());
    if (String(value).trim() === "" || !Number.isFinite(n) || n < 0 || n > max) {
      onToast(`Enter a value between 0 and ${max}`);
      return;
    }
    try {
      saveSettings({ [key]: Math.round(n) });
      setter(String(Math.round(n)));
      onToast("Saved");
    } catch (e) {
      onToast(String(e.message || e));
    }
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
      <Ionicons name={current === value ? "radio-button-on" : "radio-button-off"} size={fs * 0.85} color={t.accent} />
      <Text style={styles.checkText}>{label}</Text>
    </TouchableOpacity>
  );

  const check = (checked, label, onToggle, testID) => (
    <TouchableOpacity style={styles.checkRow} onPress={onToggle} testID={testID}>
      <Ionicons name={checked ? "checkbox" : "square-outline"} size={fs * 0.85} color={t.accent} />
      <Text style={styles.checkText}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: 56, paddingBottom: 160 + (Platform.OS === "ios" ? 0 : kbH) }}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} testID="back-btn" style={styles.backBtn} hitSlop={12}>
            <Ionicons name="arrow-back" size={fs * 1.35} color={t.text} />
          </TouchableOpacity>
          <Text style={styles.title}>Settings</Text>
        </View>

        <Text style={styles.h3}>Theme</Text>
        {radio("light", "Light", settings.theme, (v) => saveSettings({ theme: v }), "theme-light")}
        {radio("dark", "Dark", settings.theme, (v) => saveSettings({ theme: v }), "theme-dark")}
        {radio("system", "System", settings.theme, (v) => saveSettings({ theme: v }), "theme-system")}

        <Text style={styles.h3}>Font size ({MIN_FONT_SIZE}–{MAX_FONT_SIZE} px) — buttons scale with it</Text>
        <View style={styles.row}>
          <TextInput style={styles.numInput} keyboardType="numeric" value={fontSize}
            onChangeText={setFontSize} scrollEnabled={false} testID="font-size" />
          <TouchableOpacity style={styles.smallBtn} onPress={() => applyNumber(fontSize, setFontSize, "fontSize", MAX_FONT_SIZE)} testID="font-apply">
            <Text style={styles.smallBtnText}>Apply</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.h3}>Clipboard</Text>
        <View style={styles.row}>
          <Text style={styles.checkText}>Clear after</Text>
          <TextInput style={styles.numInput} keyboardType="numeric" value={ttlOff ? "0" : ttl}
            onChangeText={setTtl} editable={!ttlOff} scrollEnabled={false} testID="ttl" />
          <Text style={styles.checkText}>s</Text>
          <TouchableOpacity style={styles.smallBtn} onPress={() => applyNumber(ttlOff ? 0 : ttl, setTtl, "ttl", MAX_CLIPBOARD_TTL)} testID="ttl-save">
            <Text style={styles.smallBtnText}>Save</Text>
          </TouchableOpacity>
        </View>
        {check(ttlOff, "Don't auto-clear clipboard", () => {
          const v = !ttlOff;
          setTtlOff(v);
          try {
            saveSettings({ ttl: v ? 0 : Number(ttl) || 30 });
            onToast(v ? "Auto-clear disabled" : "Auto-clear enabled");
          } catch (e) { onToast(String(e.message || e)); }
        }, "ttl-off")}

        <Text style={styles.h3}>Auto-lock after idle (0 = off, max {MAX_AUTO_LOCK}s)</Text>
        <View style={styles.row}>
          <TextInput style={styles.numInput} keyboardType="numeric" value={autoLock}
            onChangeText={setAutoLock} scrollEnabled={false} testID="autolock" />
          <Text style={styles.checkText}>s</Text>
          <TouchableOpacity style={styles.smallBtn} onPress={() => applyNumber(autoLock, setAutoLock, "autoLockSecs", MAX_AUTO_LOCK)} testID="autolock-save">
            <Text style={styles.smallBtnText}>Save</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.h3}>Master password</Text>
        <Text style={styles.hint}>
          {master
            ? "A master password is set — the vault locks on start and passwords are encrypted in the DB."
            : "No master password — the app opens directly. The DB is still encrypted at rest on this device."}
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
              <TextInput style={styles.input} placeholder="Current master password" placeholderTextColor={t.muted}
                secureTextEntry value={mpOld} onChangeText={setMpOld} scrollEnabled={false}
                onFocus={() => scrollRef.current?.scrollToEnd({ animated: true })} testID="mp-old" />
            ) : null}
            {mpModal.mode !== "remove" ? (
              <>
                <TextInput style={styles.input} placeholder="New master password" placeholderTextColor={t.muted}
                  secureTextEntry value={mpNew} onChangeText={setMpNew} scrollEnabled={false}
                  onFocus={() => scrollRef.current?.scrollToEnd({ animated: true })} testID="mp-new" />
                <TextInput style={styles.input} placeholder="Confirm new master password" placeholderTextColor={t.muted}
                  secureTextEntry value={mpConfirm} onChangeText={setMpConfirm} scrollEnabled={false}
                  onFocus={() => scrollRef.current?.scrollToEnd({ animated: true })} testID="mp-confirm" />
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
    </KeyboardAvoidingView>
  );
}

function makeStyles(t, fs) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 },
    backBtn: { padding: 10 },
    title: { color: t.text, fontWeight: "700", fontSize: fs },
    h3: { color: t.muted, fontSize: fs * 0.58, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 18, marginBottom: 6 },
    hint: { color: t.muted, fontSize: fs * 0.58, marginBottom: 8 },
    checkRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5 },
    checkText: { color: t.text, fontSize: fs * 0.68 },
    row: { flexDirection: "row", alignItems: "center", gap: 8 },
    numInput: {
      backgroundColor: t.panel, color: t.text, borderRadius: 8, paddingHorizontal: 10,
      height: fs * 2.3, borderWidth: 1, borderColor: t.border, width: fs * 3.6, fontSize: fs * 0.6,
    },
    input: {
      backgroundColor: t.panel, color: t.text, borderRadius: 8, paddingHorizontal: 10,
      height: fs * 2.3, borderWidth: 1, borderColor: t.border, marginBottom: 8, fontSize: fs * 0.6,
    },
    smallBtn: { backgroundColor: t.accent, borderRadius: 6, paddingHorizontal: fs * 0.65, paddingVertical: fs * 0.6 },
    smallBtnText: { color: "#fff", fontWeight: "600", fontSize: fs * 0.62 },
    dangerBtn: { backgroundColor: "transparent", borderWidth: 1, borderColor: t.danger },
    dangerText: { color: t.danger, fontWeight: "600", fontSize: fs * 0.62 },
    mpCard: { marginTop: 10, backgroundColor: t.panel, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: t.border },
    error: { color: t.danger, minHeight: 16, fontSize: fs * 0.6 },
  });
}
