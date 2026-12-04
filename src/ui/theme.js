// Theme palette hook: settings.theme (light|dark|system) + useColorScheme.
import { useColorScheme } from "react-native";

export const PALETTES = {
  dark: {
    bg: "#14171c", panel: "#1d2129", border: "#2c313c",
    text: "#e6e9ef", muted: "#9aa3b2", accent: "#4f8cff", danger: "#e5534b", ok: "#3fb968",
    statusBar: "light",
  },
  light: {
    bg: "#f4f6fa", panel: "#ffffff", border: "#d7dde8",
    text: "#1f2430", muted: "#5b6472", accent: "#3b6fe0", danger: "#c93a32", ok: "#1e9e50",
    statusBar: "dark",
  },
};

export function usePalette(themeSetting) {
  const scheme = useColorScheme();
  const name = themeSetting === "system" ? (scheme === "light" ? "light" : "dark") : themeSetting;
  return PALETTES[name] || PALETTES.dark;
}
