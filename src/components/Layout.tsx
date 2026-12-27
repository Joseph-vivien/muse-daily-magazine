import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Archive,
  BookOpen,
  Check,
  Compass,
  Palette,
  Search,
  Send
} from 'lucide-react';
import type { ThemeId } from '@shared/types';
import { useTheme } from '@/context/ThemeContext';
import { SearchModal } from '@/components/SearchModal';

function formatShortDateCn(): string {
  const now = new Date();
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${now.getMonth() + 1}月${now.getDate()}日 ${weekdays[now.getDay()]}`;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, setTheme, themes } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const location = useLocation();

  // 专题阅读页进入纯正「简悦」沉浸模式：隐藏主站顶栏与底部 Tab，把整块手机屏还给文章本身
  const isArticleReader = location.pathname.startsWith('/article/');

  // 全局快捷键 Ctrl+K / Cmd+K 呼出杂志检索浮层
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setThemePickerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // 切换路由时收起换肤弹层
  useEffect(() => {
    setThemePickerOpen(false);
  }, [location.pathname]);

  const navItems = [
    { to: '/', label: '今日', icon: BookOpen, end: true },
    { to: '/archive', label: '往期', icon: Archive, end: false },
    { to: '/interests', label: '收藏', icon: Compass, end: false },
    { to: '/themes', label: '风格', icon: Palette, end: false },
    { to: '/studio', label: '推送', icon: Send, end: false }
  ];

  return (
    <div className={`mag-shell ${isArticleReader ? 'is-reader-mode' : ''}`}>
      {!isArticleReader && (
        <header className="app-topbar">
          <div className="mag-container app-topbar-inner">
            <Link to="/" className="app-brand" aria-label="返回晨刊首页">
              <span className="app-brand-name">晨刊</span>
              <span className="app-brand-date">{formatShortDateCn()}</span>
            </Link>

            {/* 桌面端单行紧凑导航（手机端自动隐藏，改由底部原生 Tab 承载） */}
            <nav className="desktop-inline-nav" aria-label="主导航">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => `desktop-nav-item ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={15} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="app-topbar-actions">
              <button
                type="button"
                className="icon-circle-btn"
                onClick={() => setThemePickerOpen((v) => !v)}
                aria-label="切换杂志配色风格"
                title="快速切换六种纸面配色"
              >
                <Palette size={17} />
              </button>
              <button
                type="button"
                className="icon-circle-btn"
                onClick={() => setSearchOpen(true)}
                aria-label="搜索全部专题"
                title="搜索专题与收藏"
              >
                <Search size={17} />
              </button>
            </div>
          </div>

          {/* 极简一键换肤浮条（点击色点即换，无需笨重下拉框） */}
          {themePickerOpen && (
            <div className="quick-theme-drawer">
              <div className="mag-container">
                <div className="quick-theme-row">
                  {themes.map((t) => {
                    const active = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`quick-theme-chip ${active ? 'active' : ''}`}
                        onClick={() => {
                          void setTheme(t.id as ThemeId);
                          setThemePickerOpen(false);
                        }}
                      >
                        <span
                          className="quick-theme-dot"
                          style={{
                            backgroundColor: t.palette[0]?.hex || '#f5f0e6',
                            borderColor: t.palette[1]?.hex || '#164037'
                          }}
                        >
                          {active && <Check size={10} color={t.id === 'dark-gilded' ? '#dfb972' : '#164037'} />}
                        </span>
                        <span>{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </header>
      )}

      <main className={`mag-container ${isArticleReader ? 'reader-main-container' : 'app-main-container'}`}>
        {children}
      </main>

      {!isArticleReader && (
        <>
          <footer className="mag-footer desktop-only-footer">
            <div className="mag-container mag-footer-inner">
              <span>晨刊 · 私人 AI 每日深度资讯</span>
              <div style={{ display: 'flex', gap: '1.2rem' }}>
                <Link to="/themes">六大配色风格</Link>
                <Link to="/interests">兴趣与同步</Link>
                <Link to="/studio">WhatsApp 推送</Link>
              </div>
            </div>
          </footer>

          {/* 手机端原生固定底部 Tab 栏（拇指单手舒适操作） */}
          <nav className="mobile-bottom-tabbar" aria-label="手机底部导航">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `mobile-tab-item ${isActive ? 'active' : ''}`}
                >
                  <Icon size={20} strokeWidth={1.9} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </>
      )}

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
};
