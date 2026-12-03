import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

export default function Toast({ message }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!message) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2600);
    return () => clearTimeout(t);
  }, [message]);
  if (!visible || !message) return null;
  return (
    <View style={styles.toast}>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute", bottom: 24, left: 24, right: 24,
    backgroundColor: "#1d2129", borderColor: "#4f8cff", borderWidth: 1,
    borderRadius: 8, padding: 10, zIndex: 100,
  },
  text: { color: "#e6e9ef", textAlign: "center" },
});
