import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';

import { GlassDark, GlassLight, GlassTheme } from '@/constants/glass-theme';

export type ThemeMode = 'dark' | 'light';

export interface ThemeContextType {
  theme: ThemeMode;
  isDark: boolean;
  colors: GlassTheme;
  glass: GlassTheme;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
}

const STORAGE_KEY = 'cc_theme_mode';

const ThemeContext = createContext<ThemeContextType>({
  theme: 'dark',
  isDark: true,
  colors: GlassDark,
  glass: GlassDark,
  toggleTheme: () => {},
  setTheme: () => {},
});

function getInitialWebTheme(): ThemeMode {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch {}
  }
  return 'dark';
}

function syncDomTheme(mode: ThemeMode) {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const root = document.documentElement;
    const body = document.body;
    const appRoot = document.getElementById('root');
    const isDark = mode === 'dark';
    const bg = isDark ? GlassDark.bg : GlassLight.bg;
    const text = isDark ? GlassDark.text : GlassLight.text;

    root.classList.toggle('dark-theme', isDark);
    root.classList.toggle('light-theme', !isDark);
    body.classList.toggle('dark-theme', isDark);
    body.classList.toggle('light-theme', !isDark);
    root.setAttribute('data-theme', mode);
    root.style.backgroundColor = bg;
    body.style.backgroundColor = bg;
    body.style.color = text;
    if (appRoot) {
      appRoot.style.backgroundColor = bg;
      appRoot.style.color = text;
    }
  }
}

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialWebTheme);

  const applyTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    syncDomTheme(mode);
  };

  // Sync DOM and load saved AsyncStorage theme on mount
  useEffect(() => {
    syncDomTheme(theme);
    (async () => {
      try {
        let saved: string | null = null;
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
          saved = window.localStorage.getItem(STORAGE_KEY);
        } else {
          saved = await AsyncStorage.getItem(STORAGE_KEY);
        }

        if (saved === 'dark' || saved === 'light') {
          applyTheme(saved as ThemeMode);
        }
      } catch (e) {
        console.warn('Error loading theme:', e);
      }
    })();
  }, []);

  const setTheme = async (mode: ThemeMode) => {
    applyTheme(mode);
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, mode);
      }
      await AsyncStorage.setItem(STORAGE_KEY, mode);
    } catch {}
  };

  const toggleTheme = () => {
    const nextMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextMode);
  };

  const isDark = theme === 'dark';
  const currentGlass = isDark ? GlassDark : GlassLight;

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark,
        colors: currentGlass,
        glass: currentGlass,
        toggleTheme,
        setTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export const useAppTheme = () => useContext(ThemeContext);
