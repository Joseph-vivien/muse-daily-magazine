import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Archive,
  BookOpen,
  Compass,
  Palette,
  Search,
  Send
} from 'lucide-react';
import type { ThemeId } from '@shared/types';
import { useTheme } from '@/context/ThemeContext';
import { SearchModal } from '@/components/SearchModal';

function formatTodayCn(): string {
  const now = new Date();
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · ${weekdays[now.getDay()]}`;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, setTheme, themes, currentMeta } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);

  // 全局快捷键 Ctrl+K / Cmd+K 呼出杂志检索浮层
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="mag-shell">
      <header className="masthead-wrap">
        <div className="mag-container">
          <div className="masthead-meta-bar">
            <span>{formatTodayCn()}</span>
            <span>PRIVATE AI CURATED EDITION · 每日五篇深度专刊</span>
            <span>当前视觉：{currentMeta.number} {currentMeta.name}</span>
          </div>

          <div className="masthead-brand-band">
            <div className="masthead-left-note">
              <div>事实、脉络、多方观点与未来推演</div>
              <div>可解释个性化推荐 · 面向 Muse 每日研究</div>
            </div>

            <div className="masthead-center">
              <Link to="/" aria-label="返回晨刊首页">
                <h1 className="masthead-title">晨刊 · FOLIO MUSE</h1>
                <p className="masthead-subtitle">The Private Curated Daily Journal</p>
              </Link>
            </div>

            <div className="masthead-right-tools">
              <button
                type="button"
                className="btn btn-subtle btn-sm"
                onClick={() => setSearchOpen(true)}
                aria-label="全站搜索专题"
                title="搜索所有历史专题与收藏（快捷键 Ctrl+K）"
              >
                <Search size={14} />
                搜索
              </button>
              <label htmlFor="global-theme-switch" style={{ display: 'none' }}>
                切换视觉风格
              </label>
              <select
                id="global-theme-switch"
                className="theme-quick-select"
                value={theme}
                onChange={(e) => void setTheme(e.target.value as ThemeId)}
                aria-label="切换六种视觉风格"
              >
                {themes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.number} {t.name}
                  </option>
                ))}
              </select>
              <Link to="/themes" className="btn btn-subtle btn-sm">
                <Palette size={14} />
                六种风格
              </Link>
            </div>
          </div>

          <nav className="masthead-nav" aria-label="主导航">
            <div className="nav-links">
              <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <BookOpen size={15} />
                今日精选
              </NavLink>
              <NavLink to="/archive" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Archive size={15} />
                历史日报
              </NavLink>
              <NavLink to="/interests" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Compass size={15} />
                兴趣与收藏
              </NavLink>
              <NavLink to="/themes" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Palette size={15} />
                视觉设计预览
              </NavLink>
              <NavLink to="/studio" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Send size={15} />
                WhatsApp & Muse 工坊
              </NavLink>
            </div>
            <span className="demo-ribbon" title="支持零服务器 GitHub Pages 托管与 Muse 每日更新">
              演示内容已就绪 · 支持 GitHub Pages
            </span>
          </nav>
        </div>
      </header>

      <main className="mag-container" style={{ flex: 1 }}>
        {children}
      </main>

      <footer className="mag-footer">
        <div className="mag-container mag-footer-inner">
          <div>
            <strong style={{ color: 'var(--ink-primary)' }}>晨刊 · FOLIO MUSE</strong> · 私人 AI 每日深度资讯杂志系统
          </div>
          <div style={{ display: 'flex', gap: '1.2rem', flexWrap: 'wrap' }}>
            <Link to="/themes">六大杂志主题</Link>
            <Link to="/interests">推荐算法与云同步</Link>
            <Link to="/studio">WhatsApp 模拟器与 Muse 交接</Link>
          </div>
        </div>
      </footer>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
};
