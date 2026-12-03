// Account row: info + equal-width action button grid wrapping downward (W-30).
// Buttons: Copy Password, Copy Username/Email, Edit (goes straight to the edit
// form — a dropdown with a single entry would be noise, W-28), Delete.
// Password reveal lives only as the eye toggle in the edit form (W-29).
import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVault } from "../viewmodel/VaultContext";
import { copyLabelFor } from "../model";
import { usePalette } from "./theme";
import ConfirmDialog from "./ConfirmDialog";

export default function AccountRow({ account, onEdit, onToast }) {
  const { copySecret, deleteAccount, settings } = useVault();
  const t = usePalette(settings.theme);
  const fs = settings.fontSize;
  const [confirmDel, setConfirmDel] = useState(false);

  async function copy(name, usernameOnly) {
    try {
      const ttl = await copySecret(name, usernameOnly);
      onToast(`Copied — clipboard clears in ${ttl}s`);
    } catch (e) {
      onToast(String(e.message || e));
    }
  }

  async function remove() {
    setConfirmDel(false);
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
        <TouchableOpacity style={styles.actionBtn} onPress={() => onEdit(account)} testID={`edit-${account.name}`}>
          <Text style={styles.actionText}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.danger]} onPress={() => setConfirmDel(true)} testID={`del-${account.name}`}>
          <Ionicons name="trash" size={fs * 0.8} color={t.danger} />
        </TouchableOpacity>
      </View>
      <ConfirmDialog
        visible={confirmDel}
        title={`Delete ${account.name}?`}
        message="This cannot be undone — the stored password will be gone for good."
        okLabel="Delete"
        onOk={remove}
        onCancel={() => setConfirmDel(false)}
        t={t}
        fs={fs}
      />
    </View>
  );
}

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
  });
}
