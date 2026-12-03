// Add/edit account — a full page (minimal scrolling, W-36). Password field has
// an eye toggle (W-29/W-31) and a 🎲 generator dropdown next to it (W-32) that
// anchors to the button and flips upward near the bottom (W-35).
import { useRef, useState } from "react";
import {
  Dimensions, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVault } from "../viewmodel/VaultContext";
import { generatePassword, MIN_PW_LEN, MAX_PW_LEN } from "../model";

export default function AccountFormScreen({ onDone, onToast }) {
  const { editing, addAccount, updateAccount, setView, setEditing, settings } = useVault();
  const [form, setForm] = useState({
    name: editing?.name || "",
    username: editing?.username || "",
    password: "",
    url: editing?.url || "",
    notes: "",
  });
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [genOpen, setGenOpen] = useState(false);
  const [genUp, setGenUp] = useState(false);
  const [chars, setChars] = useState({ lower: true, upper: true, numbers: true, symbols: false });
  const [len, setLen] = useState(20);
  const genRef = useRef(null);
  const fs = settings.fontSize;

  function openGen() {
    genRef.current?.measureInWindow((x, y, w, h) => {
      setGenUp(y > Dimensions.get("window").height * 0.45);
      setGenOpen(true);
    });
  }

  function toggleChar(k) {
    const next = { ...chars, [k]: !chars[k] };
    if (!Object.values(next).some(Boolean)) return; // at least one forced (W-32)
    setChars(next);
  }

  function generate() {
    const pw = generatePassword({ length: len, ...chars });
    if (pw) {
      setForm({ ...form, password: pw });
      setGenOpen(false);
      onToast(`Generated a ${pw.length}-character password`);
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

  const input = [styles.input, { fontSize: fs * 0.85 }];

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingTop: 56 }}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onDone} testID="back-btn">
          <Ionicons name="arrow-back" size={22} color="#e6e9ef" />
        </TouchableOpacity>
        <Text style={[styles.title, { fontSize: fs }]}>{editing ? "Edit account" : "Add account"}</Text>
      </View>
      <TextInput style={input} placeholder="Name" placeholderTextColor="#9aa3b2" value={form.name}
        onChangeText={(t) => setForm({ ...form, name: t })} testID="f-name" />
      <TextInput style={input} placeholder="Username / email" placeholderTextColor="#9aa3b2" value={form.username}
        onChangeText={(t) => setForm({ ...form, username: t })} testID="f-user" />
      <View style={styles.pwRow}>
        <TextInput style={[...input, { flex: 1, marginBottom: 0 }]} placeholder={editing ? "Leave blank to keep current password" : "Password"}
          placeholderTextColor="#9aa3b2" secureTextEntry={!show} value={form.password}
          onChangeText={(t) => setForm({ ...form, password: t })} testID="f-pass" />
        <TouchableOpacity onPress={() => setShow((s) => !s)} testID="f-eye" style={styles.miniBtn}>
          <Ionicons name={show ? "eye-off" : "eye"} size={20} color="#9aa3b2" />
        </TouchableOpacity>
        <View style={styles.genWrap}>
          <TouchableOpacity ref={genRef} onPress={openGen} testID="f-gen" style={styles.miniBtn}>
            <Ionicons name="dice" size={20} color="#9aa3b2" />
          </TouchableOpacity>
          {genOpen ? (
            <View style={[styles.genMenu, genUp ? styles.genUp : styles.genDown]}>
              <ScrollView style={{ maxHeight: Dimensions.get("window").height * 0.45 }}>
                {[["lower", "Lowercase (a–z)"], ["upper", "Uppercase (A–Z)"], ["numbers", "Numbers (0–9)"], ["symbols", "Symbols (!@#$…)"]].map(([k, label]) => (
                  <TouchableOpacity key={k} style={styles.checkRow} onPress={() => toggleChar(k)} testID={`g-${k}`}>
                    <Ionicons name={chars[k] ? "checkbox" : "square-outline"} size={18} color="#4f8cff" />
                    <Text style={[styles.checkText, { fontSize: fs * 0.8 }]}>{label}</Text>
                  </TouchableOpacity>
                ))}
                <View style={styles.sliderRow}>
                  <Text style={[styles.checkText, { fontSize: fs * 0.8 }]}>Length {len}</Text>
                  <View style={styles.sliderBtns}>
                    <TouchableOpacity onPress={() => setLen(Math.max(MIN_PW_LEN, len - 1))}><Text style={styles.sliderBtn}>−</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => setLen(Math.min(MAX_PW_LEN, len + 1))}><Text style={styles.sliderBtn}>+</Text></TouchableOpacity>
                  </View>
                </View>
                <TouchableOpacity style={styles.genBtn} onPress={generate} testID="g-go">
                  <Text style={styles.genBtnText}>Generate</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          ) : null}
        </View>
      </View>
      <TextInput style={[...input, { marginTop: 10 }]} placeholder="URL (optional)" placeholderTextColor="#9aa3b2" value={form.url}
        onChangeText={(t) => setForm({ ...form, url: t })} testID="f-url" />
      <TextInput style={[...input, { marginTop: 10, minHeight: 60 }]} placeholder="Notes (optional)" placeholderTextColor="#9aa3b2"
        multiline value={form.notes} onChangeText={(t) => setForm({ ...form, notes: t })} testID="f-notes" />
      <Text style={styles.error}>{error}</Text>
      <TouchableOpacity style={styles.saveBtn} onPress={save} testID="save-btn">
        <Text style={styles.saveText}>Save</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#14171c" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  title: { color: "#e6e9ef", fontWeight: "700" },
  input: {
    backgroundColor: "#1d2129", color: "#e6e9ef", borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 9, borderWidth: 1, borderColor: "#2c313c", marginBottom: 10,
  },
  pwRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  miniBtn: { backgroundColor: "#1d2129", borderWidth: 1, borderColor: "#2c313c", borderRadius: 8, padding: 9, marginTop: 0 },
  genWrap: { position: "relative" },
  genMenu: {
    position: "absolute", right: 0, width: 230, zIndex: 60,
    backgroundColor: "#1d2129", borderWidth: 1, borderColor: "#4f8cff", borderRadius: 8, padding: 10,
  },
  genDown: { top: 46 },
  genUp: { bottom: 46 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5 },
  checkText: { color: "#e6e9ef" },
  sliderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  sliderBtns: { flexDirection: "row", gap: 8 },
  sliderBtn: { color: "#4f8cff", fontSize: 18, paddingHorizontal: 8 },
  genBtn: { backgroundColor: "#4f8cff", borderRadius: 6, padding: 8, alignItems: "center", marginTop: 10 },
  genBtnText: { color: "#fff", fontWeight: "600" },
  error: { color: "#e5534b", minHeight: 18, marginTop: 4, fontSize: 13 },
  saveBtn: { backgroundColor: "#4f8cff", borderRadius: 8, padding: 12, alignItems: "center", marginTop: 8 },
  saveText: { color: "#fff", fontWeight: "700" },
});
