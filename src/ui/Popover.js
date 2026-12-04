// Anchored, backdrop-closable popup (W-35): opens below the trigger, flips up
// when there's no room, clamps to the window, scrolls when tall. Tapping the
// backdrop (anywhere outside the box) closes it.
import { Dimensions, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";

export default function Popover({ visible, onClose, x = 8, y = 8, height = 40, up = false, width = 240, maxHeight, t, children }) {
  const W = Dimensions.get("window").width;
  const H = Dimensions.get("window").height;
  const left = Math.min(Math.max(8, x), Math.max(8, W - width - 8));
  const cardStyle = [
    styles.card,
    { left, width, backgroundColor: t.panel, borderColor: t.accent },
    up ? { bottom: Math.max(8, H - y) } : { top: Math.min(y + height, H - 80) },
  ];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} testID="popover-backdrop">
        <View style={cardStyle}>
          <ScrollView style={{ maxHeight: maxHeight || H * 0.5 }}>{children}</ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  card: {
    position: "absolute", borderWidth: 1, borderRadius: 8, padding: 6,
    shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 8, elevation: 8,
  },
});
