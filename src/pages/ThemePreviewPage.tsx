import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { resolveAssetUrl } from '@/lib/assets';

/**
 * 六大高端数字杂志视觉方案设计预览页
 * 点击任意方案即可实时切换全站并持久化保存，下方附带浓缩杂志画幅对照预览台。
 */
export const ThemePreviewPage: React.FC = () => {
  const { theme, setTheme, themes, currentMeta } = useTheme();

  return (
    <div style={{ padding: '2rem 0 3.5rem' }}>
      <header className="edition-header-bar" style={{ paddingTop: 0 }}>
        <div className="edition-heading-block">
          <div className="kicker">EDITORIAL DESIGN SYSTEM · 六大视觉方案</div>
          <h2>选择你的私人杂志气质</h2>
          <p className="edition-editorial-note">
            六套风格均按高端纸本与数字出版物标准独立定制色彩、字族、框线、纸面纹理与摄影影调，全面适配电脑与手机端阅读。点击任一方案即刻全局生效。
          </p>
        </div>
        <Link to="/" className="btn btn-primary btn-sm">
          以「{currentMeta.name}」阅读今日精选
          <ArrowRight size={14} />
        </Link>
      </header>

      {/* 六种视觉方案标本卡 */}
      <section className="themes-selector-grid" aria-label="六种杂志风格选择器">
        {themes.map((t) => {
          const isSelected = theme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => void setTheme(t.id)}
              className={`theme-specimen-card ${isSelected ? 'selected' : ''}`}
              aria-pressed={isSelected}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <span style={{ fontFamily: 'var(--font-mono-base)', fontSize: '0.82rem', color: 'var(--accent-secondary)' }}>
                  {t.number} · {t.englishName}
                </span>
                {isSelected && (
                  <span className="bucket-badge core" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    <Check size={12} /> 当前启用
                  </span>
                )}
              </div>

              <div>
                <h3 style={{ margin: '0 0 0.2rem', fontFamily: 'var(--font-display)', fontSize: '1.38rem' }}>
                  {t.name}
                </h3>
                <div style={{ fontFamily: 'var(--font-ui)', fontSize: '0.76rem', color: 'var(--accent-primary)' }}>
                  {t.editorialMood}
                </div>
              </div>

              <p style={{ margin: 0, fontFamily: 'var(--font-ui)', fontSize: '0.84rem', lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
                {t.description}
              </p>

              <div className="palette-swatches" title="主题色板标本">
                {t.palette.map((sw) => (
                  <div key={sw.name} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem' }}>
                    <span className="swatch-chip" style={{ backgroundColor: sw.hex }} title={`${sw.name} ${sw.hex}`} />
                    <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.65rem', color: 'var(--ink-muted)' }}>
                      {sw.name}
                    </span>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: 'auto', paddingTop: '0.65rem', borderTop: '1px solid var(--border-hairline)', fontFamily: 'var(--font-ui)', fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                <div>排印：{t.typographyNote}</div>
                <div>灵感：{t.inspiration}</div>
              </div>
            </button>
          );
        })}
      </section>

      {/* 实时同屏杂志样张预览舞台 */}
      <section>
        <div className="section-heading-row">
          <div>
            <div className="kicker">LIVE SPECIMEN · 实时版式样张</div>
            <h3>
              {currentMeta.number} {currentMeta.name} — 跨元素排印与摄影气质预览
            </h3>
          </div>
          <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            点击上方任意主题卡片，此处与全站同步切换
          </span>
        </div>

        <div className="live-preview-stage" style={{ background: 'var(--bg-page)', padding: 'clamp(1.25rem, 3vw, 2.4rem)' }}>
          <div className="lead-story-grid" style={{ marginBottom: '2rem' }}>
            <div className="editorial-photo-frame" style={{ aspectRatio: '16/10' }}>
              <img
                src={resolveAssetUrl('/images/cover-acoustics.jpg')}
                alt="视觉样张摄影"
                className="editorial-photo"
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="kicker">SPECIMEN · 专题样张</span>
                <span className="epistemic-pill fact">已证实事实</span>
                <span className="epistemic-pill analysis">分析观点</span>
                <span className="epistemic-pill prediction">预测展望</span>
              </div>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 'clamp(1.5rem, 2.6vw, 2.2rem)', lineHeight: 1.24 }}>
                建筑师与声学家如何为喧嚣城市「雕琢安静」
              </h2>
              <p className="drop-cap" style={{ margin: 0, fontSize: '0.96rem', color: 'var(--ink-secondary)' }}>
                安静从来不是零分贝的死寂，而是让木材的自然混响、微风与水声柔和地取代低频车流轰鸣。优秀的数字杂志亦然——用克制的留白、恰当的字体比例与诚实的结构，帮你在十分钟内看懂一件复杂的事。
              </p>
              <blockquote className="editorial-quote">
                「我们能闭上眼睛躲避丑陋的招牌，却无法闭上耳朵拒绝刺耳的回声。」
              </blockquote>
            </div>
          </div>

          {/* 样张：时间线 + 交互组件示例 */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem', borderTop: 'var(--section-rule)', paddingTop: '1.5rem' }}>
            <div>
              <div className="kicker" style={{ marginBottom: '0.65rem' }}>
                TIMELINE SPECIMEN · 时间线排印
              </div>
              <div className="editorial-timeline" style={{ marginTop: 0 }}>
                <div className="timeline-node origin">
                  <span className="timeline-dot" />
                  <div className="timeline-date">1970s · 起因</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>声景学概念首次提出</div>
                </div>
                <div className="timeline-node turning_point">
                  <span className="timeline-dot" />
                  <div className="timeline-date">2014 · 关键转折</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>ISO 12913 国际感知标准确立</div>
                </div>
              </div>
            </div>

            <div>
              <div className="kicker" style={{ marginBottom: '0.65rem' }}>
                INTERACTION · 按钮与标签调性
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.8rem' }}>
                <span className="bucket-badge core">核心兴趣 60%</span>
                <span className="bucket-badge adjacent">跨界探索 25%</span>
                <span className="bucket-badge novel">新域发现 15%</span>
              </div>
              <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                <Link to="/article/2026-12-27-urban-soundscape-acoustics" className="btn btn-primary btn-sm">
                  进入完整专题体验此风格
                </Link>
                <Link to="/" className="btn btn-subtle btn-sm">
                  返回首页查看整体版式
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
