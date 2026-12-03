// Centered confirmation dialog for destructive actions (delete account, W-02/W-14).
// Backdrop tap = cancel; explicit Cancel and a red confirm button. Scales with fs.
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function ConfirmDialog({ visible, title, message, okLabel = "Delete", onOk, onCancel, t, fs }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel} testID="confirm-backdrop">
        <View style={[styles.card, { backgroundColor: t.panel, borderColor: t.border }]}>
          <View style={styles.head}>
            <Ionicons name="warning" size={fs * 1.1} color={t.danger} />
            <Text style={[styles.title, { color: t.text, fontSize: fs * 0.8 }]}>{title}</Text>
          </View>
          {message ? (
            <Text style={[styles.message, { color: t.muted, fontSize: fs * 0.62 }]}>{message}</Text>
          ) : null}
          <View style={styles.btns}>
            <TouchableOpacity onPress={onCancel} style={[styles.btn, { borderColor: t.border, paddingVertical: fs * 0.55, paddingHorizontal: fs * 0.9 }]} testID="confirm-cancel">
              <Text style={{ color: t.text, fontSize: fs * 0.65 }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onOk}
              style={[styles.btn, { backgroundColor: t.danger, borderColor: t.danger, paddingVertical: fs * 0.55, paddingHorizontal: fs * 0.9 }]}
              testID="confirm-ok"
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: fs * 0.65 }}>{okLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center", justifyContent: "center", padding: 24,
  },
  card: { width: "100%", maxWidth: 360, borderWidth: 1, borderRadius: 12, padding: 16 },
  head: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  title: { fontWeight: "700", flex: 1 },
  message: { marginBottom: 14 },
  btns: { flexDirection: "row", justifyContent: "flex-end", gap: 10 },
  btn: { borderWidth: 1, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 20 },
});
