// Account row: info + equal-width action button grid that wraps downward (W-30).
// Buttons: Copy Password, Copy Username/Email, Edit ▾ dropdown (Edit / Show
// password), Delete. Dropdown anchors to the Edit button and flips upward when
// there is no room below (W-35).
import { useRef, useState } from "react";
import { Dimensions, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVault } from "../viewmodel/VaultContext";
import { copyLabelFor } from "../model";

export default function AccountRow({ account, onEdit, onToast }) {
  const { copySecret, deleteAccount, readPassword, copyLabelFor: labelFor } = useVault();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuUp, setMenuUp] = useState(false);
  const [reveal, setReveal] = useState(null);
  const editRef = useRef(null);

  async function copy(name, usernameOnly) {
    try {
      const ttl = await copySecret(name, usernameOnly);
      onToast(`Copied — clipboard clears in ${ttl}s`);
    } catch (e) {
      onToast(String(e.message || e));
    }
  }

  function openMenu() {
    editRef.current?.measureInWindow((x, y, w, h) => {
      setMenuUp(y > Dimensions.get("window").height * 0.5);
      setMenuOpen(true);
    });
  }

  async function showPassword() {
    setMenuOpen(false);
    try {
      setReveal(await readPassword(account.name));
    } catch (e) {
      onToast(String(e.message || e));
    }
  }

  async function remove() {
    setMenuOpen(false);
    try {
      await deleteAccount(account.name);
      onToast(`Deleted ${account.name}`);
    } catch (e) {
      onToast(String(e.message || e));
    }
  }

  const label = (labelFor || copyLabelFor)(account);
  const btn = [styles.actionBtn, styles.btnSize];

  return (
    <View style={styles.row}>
      <View style={styles.info}>
        <Text style={styles.name}>{account.name}</Text>
        <Text style={styles.username} numberOfLines={1}>
          {account.username}
          {account.url ? `  ·  ${account.url}` : ""}
        </Text>
      </View>
      <View style={styles.grid}>
        <TouchableOpacity style={[...btn, styles.primary]} onPress={() => copy(account.name, false)} testID={`copy-pw-${account.name}`}>
          <Text style={styles.primaryText}>Copy Password</Text>
        </TouchableOpacity>
        <TouchableOpacity style={btn} onPress={() => copy(account.name, true)} testID={`copy-user-${account.name}`}>
          <Text style={styles.actionText}>{label}</Text>
        </TouchableOpacity>
        <View style={styles.menuWrap}>
          <TouchableOpacity ref={editRef} style={btn} onPress={openMenu} testID={`edit-${account.name}`}>
            <Text style={styles.actionText}>Edit ▾</Text>
          </TouchableOpacity>
          {menuOpen ? (
            <View style={[styles.menu, menuUp ? styles.menuUp : styles.menuDown]}>
              <ScrollView style={{ maxHeight: 140 }}>
                <TouchableOpacity style={styles.menuItem} onPress={() => { setMenuOpen(false); onEdit(account); }}>
                  <Text style={styles.actionText}>Edit account</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.menuItem} onPress={showPassword} testID={`show-pw-${account.name}`}>
                  <Text style={styles.actionText}>Show password</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          ) : null}
        </View>
        <TouchableOpacity style={[...btn, styles.danger]} onPress={remove} testID={`del-${account.name}`}>
          <Ionicons name="trash" size={16} color="#e5534b" />
        </TouchableOpacity>
      </View>
      <Modal visible={reveal !== null} transparent onRequestClose={() => setReveal(null)}>
        <View style={styles.overlay}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{account.name}</Text>
            <Text style={styles.pw} selectable testID="revealed-pw">{reveal}</Text>
            <TouchableOpacity style={[styles.actionBtn, styles.primary]} onPress={() => setReveal(null)}>
              <Text style={styles.primaryText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: "#1d2129", borderRadius: 8, padding: 10, marginBottom: 8,
    borderWidth: 1, borderColor: "#2c313c",
  },
  info: { marginBottom: 8 },
  name: { color: "#e6e9ef", fontWeight: "600" },
  username: { color: "#9aa3b2", fontSize: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  actionBtn: {
    flexGrow: 1, flexBasis: "45%", alignItems: "center", justifyContent: "center",
    paddingVertical: 8, borderRadius: 6, borderWidth: 1, borderColor: "#2c313c",
    backgroundColor: "#14171c", minHeight: 34,
  },
  btnSize: {},
  primary: { backgroundColor: "#4f8cff", borderColor: "#4f8cff" },
  primaryText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  actionText: { color: "#e6e9ef", fontSize: 13 },
  danger: { borderColor: "#e5534b" },
  menuWrap: { flexGrow: 1, flexBasis: "45%", position: "relative" },
  menu: {
    position: "absolute", left: 0, right: 0, zIndex: 50,
    backgroundColor: "#1d2129", borderWidth: 1, borderColor: "#4f8cff",
    borderRadius: 6, overflow: "hidden",
  },
  menuDown: { top: 38 },
  menuUp: { bottom: 38 },
  menuItem: { padding: 10, borderBottomWidth: 1, borderBottomColor: "#2c313c" },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", padding: 24 },
  card: { backgroundColor: "#14171c", borderRadius: 10, padding: 16, borderWidth: 1, borderColor: "#2c313c" },
  cardTitle: { color: "#e6e9ef", fontWeight: "700", marginBottom: 8 },
  pw: {
    backgroundColor: "#1d2129", borderRadius: 6, padding: 10, color: "#e6e9ef",
    marginBottom: 12, fontSize: 13,
  },
});
