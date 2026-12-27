import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ThemeId } from '@shared/types';
import { MAGAZINE_THEMES, THEME_MAP } from '@shared/topics';
import { api } from '@/lib/api';

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => Promise<void>;
  autoSystemDark: boolean;
  setAutoSystemDark: (enabled: boolean) => void;
  themes: typeof MAGAZINE_THEMES;
  currentMeta: (typeof THEME_MAP)[ThemeId];
}

const STORAGE_KEY = 'folio-muse-active-theme';
const LIGHT_PREF_KEY = 'folio-muse-light-theme';
const AUTO_DARK_KEY = 'folio-muse-auto-system-dark';

const THEME_STATUS_BAR_COLORS: Record<ThemeId, { color: string; barStyle: 'default' | 'black-translucent' }> = {
  'vintage-editorial': { color: '#f7f4ee', barStyle: 'default' },
  'minimal-editorial': { color: '#f5f5f7', barStyle: 'default' },
  'dark-gilded': { color: '#0f1014', barStyle: 'black-translucent' },
  'soft-pastel-paper': { color: '#faf6f1', barStyle: 'default' },
  'modern-broadsheet': { color: '#f7f6f2', barStyle: 'default' },
  'travel-journal': { color: '#f4eedf', barStyle: 'default' }
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isValidTheme(val: string | null): val is ThemeId {
  return Boolean(val && val in THEME_MAP);
}

function syncIosStatusBar(theme: ThemeId) {
  if (typeof document === 'undefined') return;
  const meta = THEME_STATUS_BAR_COLORS[theme] || THEME_STATUS_BAR_COLORS['vintage-editorial'];
  const themeColorEl = document.querySelector('meta[name="theme-color"]');
  if (themeColorEl) themeColorEl.setAttribute('content', meta.color);
  const appleBarEl = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (appleBarEl) appleBarEl.setAttribute('content', meta.barStyle);
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [autoSystemDark, setAutoSystemDarkState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(AUTO_DARK_KEY) === 'true';
  });

  const [preferredLightTheme, setPreferredLightTheme] = useState<ThemeId>(() => {
    if (typeof window === 'undefined') return 'vintage-editorial';
    const saved = window.localStorage.getItem(LIGHT_PREF_KEY);
    return isValidTheme(saved) && saved !== 'dark-gilded' ? saved : 'vintage-editorial';
  });

  const [theme, setThemeState] = useState<ThemeId>(() => {
    if (typeof window === 'undefined') return 'vintage-editorial';
    const auto = window.localStorage.getItem(AUTO_DARK_KEY) === 'true';
    if (auto && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark-gilded';
    }
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isValidTheme(saved) ? saved : 'vintage-editorial';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem(STORAGE_KEY, theme);
    syncIosStatusBar(theme);
  }, [theme]);

  // 自动跟随 iPhone 系统浅色/深色外观变化
  useEffect(() => {
    if (!autoSystemDark || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = (isDark: boolean) => {
      setThemeState(isDark ? 'dark-gilded' : preferredLightTheme);
    };
    apply(mq.matches);
    const handler = (e: MediaQueryListEvent) => apply(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [autoSystemDark, preferredLightTheme]);

  useEffect(() => {
    if (autoSystemDark) return;
    api
      .getConfig()
      .then((cfg) => {
        if (isValidTheme(cfg.activeTheme)) {
          setThemeState(cfg.activeTheme);
        }
      })
      .catch(() => {});
  }, [autoSystemDark]);

  const setAutoSystemDark = (enabled: boolean) => {
    setAutoSystemDarkState(enabled);
    window.localStorage.setItem(AUTO_DARK_KEY, enabled ? 'true' : 'false');
    if (enabled && window.matchMedia) {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      setThemeState(isDark ? 'dark-gilded' : preferredLightTheme);
    }
  };

  const setTheme = async (next: ThemeId) => {
    // 手动选主题时记录浅色偏好并关闭自动覆盖，尊重用户当前选择
    if (next !== 'dark-gilded') {
      setPreferredLightTheme(next);
      window.localStorage.setItem(LIGHT_PREF_KEY, next);
    }
    if (autoSystemDark) {
      setAutoSystemDarkState(false);
      window.localStorage.setItem(AUTO_DARK_KEY, 'false');
    }
    setThemeState(next);
    document.documentElement.setAttribute('data-theme', next);
    window.localStorage.setItem(STORAGE_KEY, next);
    syncIosStatusBar(next);
    try {
      await api.updateConfig({ activeTheme: next });
    } catch {
      // ignore
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        autoSystemDark,
        setAutoSystemDark,
        themes: MAGAZINE_THEMES,
        currentMeta: THEME_MAP[theme]
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme 必须在 ThemeProvider 内部调用');
  }
  return ctx;
}
