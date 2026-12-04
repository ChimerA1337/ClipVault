import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useVault } from "../viewmodel/VaultContext";
import { usePalette } from "./theme";

export default function Toast({ message }) {
  const { settings } = useVault();
  const t = usePalette(settings.theme);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!message) return;
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 2600);
    return () => clearTimeout(timer);
  }, [message]);
  if (!visible || !message) return null;
  return (
    <View style={[styles.toast, { backgroundColor: t.panel, borderColor: t.accent }]}>
      <Text style={[styles.text, { color: t.text, fontSize: settings.fontSize * 0.62 }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute", bottom: 24, left: 24, right: 24,
    borderWidth: 1, borderRadius: 8, padding: 10, zIndex: 100,
  },
  text: { textAlign: "center" },
});
