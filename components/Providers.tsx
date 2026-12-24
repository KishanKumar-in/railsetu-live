"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  translate,
  type I18nKey,
  type Language,
  type TranslationParams,
} from "@/lib/i18n";

export type Theme = "light" | "dark";

export interface AppContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  theme: Theme;
  toggleTheme: () => void;
  t: (key: I18nKey, params?: TranslationParams) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

const LANGUAGE_KEY = "railsetu:language";
const THEME_KEY = "railsetu:theme";
const PREF_EVENT = "railsetu:pref-changed";

const prefMemory = new Map<string, string>();

function readPref(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return prefMemory.get(key) ?? null;
  }
}

function writePref(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    prefMemory.set(key, value);
  }
  window.dispatchEvent(new Event(PREF_EVENT));
}

function subscribePrefs(listener: () => void): () => void {
  window.addEventListener("storage", listener);
  window.addEventListener(PREF_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(PREF_EVENT, listener);
  };
}

export function Providers({ children }: { children: ReactNode }) {
  const storedLanguage = useSyncExternalStore(
    subscribePrefs,
    () => readPref(LANGUAGE_KEY),
    () => null,
  );
  const storedTheme = useSyncExternalStore(
    subscribePrefs,
    () => readPref(THEME_KEY),
    () => null,
  );

  const language: Language = storedLanguage === "hi" ? "hi" : "en";
  const theme: Theme = storedTheme === "dark" ? "dark" : "light";

  const setLanguage = useCallback((next: Language) => {
    writePref(LANGUAGE_KEY, next);
  }, []);

  const toggleTheme = useCallback(() => {
    writePref(THEME_KEY, theme === "light" ? "dark" : "light");
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dataset.theme = theme;
  }, [language, theme]);

  const t = useCallback(
    (key: I18nKey, params?: TranslationParams) => translate(language, key, params),
    [language],
  );

  const value = useMemo<AppContextValue>(
    () => ({ language, setLanguage, theme, toggleTheme, t }),
    [language, setLanguage, theme, toggleTheme, t],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used inside Providers");
  }
  return context;
}
