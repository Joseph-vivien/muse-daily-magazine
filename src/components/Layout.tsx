import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Archive,
  BookOpen,
  Compass,
  Palette,
  Send
} from 'lucide-react';
import type { ThemeId } from '@shared/types';
import { useTheme } from '@/context/ThemeContext';

function formatTodayCn(): string {
  const now = new Date();
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · ${weekdays[now.getDay()]}`;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, setTheme, themes, currentMeta } = useTheme();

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
              <label htmlFor="global-theme-switch" className="sr-only" style={{ display: 'none' }}>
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
            <span className="demo-ribbon" title="内置示例期号均标注演示内容，导入 Muse 内容后将自动转为正式期号">
              演示内容已就绪 · 支持 Muse 导入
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
            <Link to="/interests">推荐算法与画像</Link>
            <Link to="/studio">WhatsApp 推送与 Muse 接入</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
