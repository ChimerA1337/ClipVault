// Add/edit account — full page (W-36). Eye toggle + 🎲 generator popover next to
// the password field (W-29/W-32); popover closes on outside tap (W-35);
// generator uses expo-crypto randomness; keyboard-aware; bigger back button.
import { useRef, useState } from "react";
import {
  Dimensions, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVault } from "../viewmodel/VaultContext";
import { generatePassword, MIN_PW_LEN, MAX_PW_LEN } from "../model";
import { usePalette } from "./theme";
import Popover from "./Popover";

export default function AccountFormScreen({ onDone, onToast }) {
  const { editing, addAccount, updateAccount, settings } = useVault();
  const t = usePalette(settings.theme);
  const fs = settings.fontSize;
  const [form, setForm] = useState({
    name: editing?.name || "",
    username: editing?.username || "",
    password: "",
    url: editing?.url || "",
    notes: "",
  });
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [gen, setGen] = useState(null); // {x, y, h, up}
  const [chars, setChars] = useState({ lower: true, upper: true, numbers: true, symbols: false });
  const [len, setLen] = useState(20);
  const genRef = useRef(null);

  function openGen() {
    genRef.current?.measureInWindow((x, y, w, h) => {
      setGen({ x, y, h, up: y > Dimensions.get("window").height * 0.45 });
    });
  }

  function toggleChar(k) {
    const next = { ...chars, [k]: !chars[k] };
    if (!Object.values(next).some(Boolean)) return; // at least one forced (W-32)
    setChars(next);
  }

  async function generate() {
    try {
      const pw = await generatePassword({ length: len, ...chars }); // expo-crypto randomness
      if (pw) {
        setForm({ ...form, password: pw });
        setGen(null);
        onToast(`Generated a ${pw.length}-character password`);
      }
    } catch (e) {
      onToast(`Generator failed: ${e.message || e}`);
    }
  }

  async function save() {
    setError("");
    try {
      if (editing) await updateAccount(editing.name, form);
      else await addAccount(form);
      onDone();
    } catch (e) {
      setError(String(e.message || e));
    }
  }

  const styles = makeStyles(t, fs);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 56 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onDone} testID="back-btn" style={styles.backBtn} hitSlop={12}>
            <Ionicons name="arrow-back" size={fs * 1.35} color={t.text} />
          </TouchableOpacity>
          <Text style={styles.title}>{editing ? "Edit account" : "Add account"}</Text>
        </View>
        <TextInput style={styles.input} placeholder="Name" placeholderTextColor={t.muted} value={form.name}
          onChangeText={(v) => setForm({ ...form, name: v })} scrollEnabled={false} testID="f-name" />
        <TextInput style={styles.input} placeholder="Username / email" placeholderTextColor={t.muted} value={form.username}
          onChangeText={(v) => setForm({ ...form, username: v })} scrollEnabled={false} testID="f-user" />
        <View style={styles.pwRow}>
          <TextInput style={[styles.input, { flex: 1, marginBottom: 0, textAlignVertical: "center" }]} placeholder={editing ? "Leave blank to keep current password" : "Password"}
            placeholderTextColor={t.muted} secureTextEntry={!show} value={form.password}
            onChangeText={(v) => setForm({ ...form, password: v })} scrollEnabled={false} testID="f-pass" />
          <TouchableOpacity onPress={() => setShow((s) => !s)} testID="f-eye" style={styles.miniBtn}>
            <Ionicons name={show ? "eye-off" : "eye"} size={fs * 0.9} color={t.muted} />
          </TouchableOpacity>
          <TouchableOpacity ref={genRef} onPress={openGen} testID="f-gen" style={styles.miniBtn}>
            <Ionicons name="dice" size={fs * 0.9} color={t.muted} />
          </TouchableOpacity>
        </View>
        <TextInput style={styles.input} placeholder="URL (optional)" placeholderTextColor={t.muted} value={form.url}
          onChangeText={(v) => setForm({ ...form, url: v })} scrollEnabled={false} testID="f-url" />
        <TextInput style={[styles.input, { minHeight: fs * 3.2 }]} placeholder="Notes (optional)" placeholderTextColor={t.muted}
          multiline value={form.notes} onChangeText={(v) => setForm({ ...form, notes: v })} testID="f-notes" />
        <Text style={styles.error}>{error}</Text>
        <TouchableOpacity style={styles.saveBtn} onPress={save} testID="save-btn">
          <Text style={styles.saveText}>Save</Text>
        </TouchableOpacity>
      </ScrollView>
      <Popover
        visible={gen !== null}
        onClose={() => setGen(null)}
        x={gen?.x || 8}
        y={gen?.y || 8}
        height={gen?.h || 40}
        up={gen?.up}
        width={250}
        t={t}
      >
        {[["lower", "Lowercase (a–z)"], ["upper", "Uppercase (A–Z)"], ["numbers", "Numbers (0–9)"], ["symbols", "Symbols (!@#$…)"]].map(([k, label]) => (
          <TouchableOpacity key={k} style={styles.checkRow} onPress={() => toggleChar(k)} testID={`g-${k}`}>
            <Ionicons name={chars[k] ? "checkbox" : "square-outline"} size={fs * 0.85} color={t.accent} />
            <Text style={styles.checkText}>{label}</Text>
          </TouchableOpacity>
        ))}
        <View style={styles.sliderRow}>
          <Text style={styles.checkText}>Length {len}</Text>
          <View style={styles.sliderBtns}>
            <TouchableOpacity onPress={() => setLen(Math.max(MIN_PW_LEN, len - 1))} testID="g-len-down"
              style={[styles.lenBtn, { borderColor: t.danger }]}>
              <Text style={[styles.lenBtnText, { color: t.danger }]}>−</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setLen(Math.min(MAX_PW_LEN, len + 1))} testID="g-len-up"
              style={[styles.lenBtn, { borderColor: t.ok }]}>
              <Text style={[styles.lenBtnText, { color: t.ok }]}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
        <TouchableOpacity style={styles.genBtn} onPress={generate} testID="g-go">
          <Text style={styles.genBtnText}>Generate</Text>
        </TouchableOpacity>
      </Popover>
    </KeyboardAvoidingView>
  );
}

function makeStyles(t, fs) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
    backBtn: { padding: 10 },
    title: { color: t.text, fontWeight: "700", fontSize: fs },
    input: {
      backgroundColor: t.panel, color: t.text, borderRadius: 8, paddingHorizontal: 12,
      height: fs * 2.5, borderWidth: 1, borderColor: t.border, marginBottom: 10, fontSize: fs * 0.6,
    },
    pwRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 },
    miniBtn: {
      height: fs * 2.5, width: fs * 2.5, alignSelf: "center", alignItems: "center", justifyContent: "center",
      backgroundColor: t.panel, borderWidth: 1, borderColor: t.border, borderRadius: 8,
    },
    checkRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
    checkText: { color: t.text, fontSize: fs * 0.68 },
    sliderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
    sliderBtns: { flexDirection: "row", gap: 10 },
    lenBtn: {
      width: fs * 2.1, height: fs * 2.1, borderRadius: 8, borderWidth: 2,
      alignItems: "center", justifyContent: "center", backgroundColor: t.panel,
    },
    lenBtnText: { fontSize: fs * 0.95, fontWeight: "700" },
    genBtn: { backgroundColor: t.accent, borderRadius: 6, paddingVertical: fs * 0.5, alignItems: "center", marginTop: 10 },
    genBtnText: { color: "#fff", fontWeight: "600", fontSize: fs * 0.68 },
    error: { color: t.danger, minHeight: 18, marginTop: 4, fontSize: fs * 0.62 },
    saveBtn: { backgroundColor: t.accent, borderRadius: 8, paddingVertical: fs * 0.8, alignItems: "center", marginTop: 8 },
    saveText: { color: "#fff", fontWeight: "700", fontSize: fs * 0.75 },
  });
}
