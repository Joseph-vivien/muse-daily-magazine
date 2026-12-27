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

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isValidTheme(val: string | null): val is ThemeId {
  return Boolean(val && val in THEME_MAP);
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    return isValidTheme(saved) ? saved : 'vintage-editorial';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    // 启动时从后端配置同步主题（保持多端一致）
    api
      .getConfig()
      .then((cfg) => {
        if (isValidTheme(cfg.activeTheme)) {
          setThemeState(cfg.activeTheme);
        }
      })
      .catch(() => {
        // 离线或初始化期间使用本地缓存即可
      });
  }, []);

  const setTheme = async (next: ThemeId) => {
    setThemeState(next);
    document.documentElement.setAttribute('data-theme', next);
    window.localStorage.setItem(STORAGE_KEY, next);
    try {
      await api.updateConfig({ activeTheme: next });
    } catch {
      // 忽略网络保存异常，已同步至 localStorage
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
