// Account row: info + equal-width action button grid wrapping downward (W-30).
// Buttons: Copy Password, Copy Username/Email, Edit ▾ (popover with Edit /
// Show password), Delete. The popover closes on outside tap (W-35).
import { useRef, useState } from "react";
import { Dimensions, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVault } from "../viewmodel/VaultContext";
import { copyLabelFor } from "../model";
import { usePalette } from "./theme";
import Popover from "./Popover";

export default function AccountRow({ account, onEdit, onToast }) {
  const { copySecret, deleteAccount, readPassword, settings } = useVault();
  const t = usePalette(settings.theme);
  const fs = settings.fontSize;
  const [menu, setMenu] = useState(null); // {x, y, h, up}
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
      setMenu({ x, y, h, up: y > Dimensions.get("window").height * 0.5 });
    });
  }

  async function showPassword() {
    setMenu(null);
    try {
      setReveal(await readPassword(account.name));
    } catch (e) {
      onToast(String(e.message || e));
    }
  }

  async function remove() {
    setMenu(null);
    try {
      await deleteAccount(account.name);
      onToast(`Deleted ${account.name}`);
    } catch (e) {
      onToast(String(e.message || e));
    }
  }

  const styles = makeStyles(t, fs);
  const label = copyLabelFor(account);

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
        <TouchableOpacity style={[styles.actionBtn, styles.primary]} onPress={() => copy(account.name, false)} testID={`copy-pw-${account.name}`}>
          <Text style={styles.primaryText}>Copy Password</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => copy(account.name, true)} testID={`copy-user-${account.name}`}>
          <Text style={styles.actionText}>{label}</Text>
        </TouchableOpacity>
        <TouchableOpacity ref={editRef} style={styles.actionBtn} onPress={openMenu} testID={`edit-${account.name}`}>
          <Text style={styles.actionText}>Edit ▾</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.danger]} onPress={remove} testID={`del-${account.name}`}>
          <Ionicons name="trash" size={fs * 0.8} color={t.danger} />
        </TouchableOpacity>
      </View>
      <Popover
        visible={menu !== null}
        onClose={() => setMenu(null)}
        x={menu?.x || 8}
        y={menu?.y || 8}
        height={menu?.h || 40}
        up={menu?.up}
        width={220}
        t={t}
      >
        <TouchableOpacity style={styles.menuItem} onPress={() => { setMenu(null); onEdit(account); }}>
          <Text style={styles.actionText}>Edit account</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.menuItem} onPress={showPassword} testID={`show-pw-${account.name}`}>
          <Text style={styles.actionText}>Show password</Text>
        </TouchableOpacity>
      </Popover>
      <Modal visible={reveal !== null} transparent onRequestClose={() => setReveal(null)}>
        <PressableWrap onClose={() => setReveal(null)} t={t}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{account.name}</Text>
            <Text style={styles.pw} selectable testID="revealed-pw">{reveal}</Text>
            <TouchableOpacity style={[styles.actionBtn, styles.primary]} onPress={() => setReveal(null)}>
              <Text style={styles.primaryText}>Close</Text>
            </TouchableOpacity>
          </View>
        </PressableWrap>
      </Modal>
    </View>
  );
}

function PressableWrap({ onClose, t, children }) {
  return (
    <Pressable style={[styles2.overlay, { backgroundColor: "rgba(0,0,0,0.55)" }]} onPress={onClose}>
      <View>{children}</View>
    </Pressable>
  );
}
const styles2 = StyleSheet.create({ overlay: { flex: 1, justifyContent: "center", padding: 24 } });

function makeStyles(t, fs) {
  return StyleSheet.create({
    row: { backgroundColor: t.panel, borderRadius: 8, padding: fs * 0.45, marginBottom: 8, borderWidth: 1, borderColor: t.border },
    info: { marginBottom: 8 },
    name: { color: t.text, fontWeight: "600", fontSize: fs * 0.8 },
    username: { color: t.muted, fontSize: fs * 0.58 },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    actionBtn: {
      flexGrow: 1, flexBasis: "45%", alignItems: "center", justifyContent: "center",
      paddingVertical: fs * 0.38, borderRadius: 6, borderWidth: 1,
      borderColor: t.border, backgroundColor: t.bg, minHeight: fs * 1.5,
    },
    primary: { backgroundColor: t.accent, borderColor: t.accent },
    primaryText: { color: "#fff", fontSize: fs * 0.62, fontWeight: "600" },
    actionText: { color: t.text, fontSize: fs * 0.62 },
    danger: { borderColor: t.danger },
    menuItem: { padding: 10, borderBottomWidth: 1, borderBottomColor: t.border },
    card: { backgroundColor: t.panel, borderRadius: 10, padding: 16, borderWidth: 1, borderColor: t.border },
    cardTitle: { color: t.text, fontWeight: "700", marginBottom: 8, fontSize: fs * 0.8 },
    pw: { backgroundColor: t.bg, borderRadius: 6, padding: 10, color: t.text, marginBottom: 12, fontSize: fs * 0.62 },
  });
}
