import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ThemeId } from '@shared/types';
import { MAGAZINE_THEMES, THEME_MAP } from '@shared/topics';
import { api } from '@/lib/api';

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => Promise<void>;
  themes: typeof MAGAZINE_THEMES;
  currentMeta: (typeof THEME_MAP)[ThemeId];
}

const STORAGE_KEY = 'folio-muse-active-theme';

// 同步 iPhone Safari 顶部状态栏与底部地址栏主题色，实现真正原生一体化观感
const THEME_STATUS_BAR_COLORS: Record<ThemeId, { color: string; barStyle: 'default' | 'black-translucent' }> = {
  'vintage-editorial': { color: '#f7f4ee', barStyle: 'default' },
  'minimal-editorial': { color: '#f7f7f5', barStyle: 'default' },
  'dark-gilded': { color: '#0f1014', barStyle: 'black-translucent' },
  'soft-pastel-paper': { color: '#faf6f0', barStyle: 'default' },
  'modern-broadsheet': { color: '#f8f7f3', barStyle: 'default' },
  'travel-journal': { color: '#f3ecda', barStyle: 'default' }
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isValidTheme(val: string | null): val is ThemeId {
  return Boolean(val && val in THEME_MAP);
}

function syncIosStatusBar(theme: ThemeId) {
  if (typeof document === 'undefined') return;
  const meta = THEME_STATUS_BAR_COLORS[theme] || THEME_STATUS_BAR_COLORS['vintage-editorial'];
  const themeColorEl = document.querySelector('meta[name="theme-color"]');
  if (themeColorEl) {
    themeColorEl.setAttribute('content', meta.color);
  }
  const appleBarEl = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (appleBarEl) {
    appleBarEl.setAttribute('content', meta.barStyle);
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    return isValidTheme(saved) ? saved : 'vintage-editorial';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem(STORAGE_KEY, theme);
    syncIosStatusBar(theme);
  }, [theme]);

  useEffect(() => {
    api
      .getConfig()
      .then((cfg) => {
        if (isValidTheme(cfg.activeTheme)) {
          setThemeState(cfg.activeTheme);
        }
      })
      .catch(() => {
        // 离线或初始化期间使用本地缓存
      });
  }, []);

  const setTheme = async (next: ThemeId) => {
    setThemeState(next);
    document.documentElement.setAttribute('data-theme', next);
    window.localStorage.setItem(STORAGE_KEY, next);
    syncIosStatusBar(next);
    try {
      await api.updateConfig({ activeTheme: next });
    } catch {
      // 忽略网络保存异常
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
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
