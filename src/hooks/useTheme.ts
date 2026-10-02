import { create } from "zustand";

export type Theme = "dark" | "light";

const STORAGE_KEY = "karbala_theme";

interface ThemeState {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  initTheme: () => void;
}

export const useTheme = create<ThemeState>((set, get) => ({
  theme: "dark",

  toggleTheme: () => {
    const newTheme = get().theme === "dark" ? "light" : "dark";
    set({ theme: newTheme });
    localStorage.setItem(STORAGE_KEY, newTheme);
    document.documentElement.setAttribute("data-theme", newTheme);
  },

  setTheme: (theme: Theme) => {
    set({ theme });
    localStorage.setItem(STORAGE_KEY, theme);
    document.documentElement.setAttribute("data-theme", theme);
  },

  initTheme: () => {
    const saved = localStorage.getItem(STORAGE_KEY) as Theme | null;
    const theme = saved || "dark";
    set({ theme });
    document.documentElement.setAttribute("data-theme", theme);
  },
}));