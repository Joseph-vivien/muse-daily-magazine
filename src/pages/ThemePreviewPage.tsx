import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { EditorialImage } from '@/components/EditorialImage';

/**
 * 六大高端数字杂志视觉方案设计预览页
 * 点击任意方案即可实时切换全站并持久化保存，下方附带浓缩杂志画幅对照预览台。
 */
export const ThemePreviewPage: React.FC = () => {
  const { theme, setTheme, themes, currentMeta } = useTheme();

  return (
    <div style={{ padding: '14px 0 28px' }}>
      <header className="edition-header-bar" style={{ paddingTop: 0 }}>
        <div className="edition-heading-block">
          <div className="kicker">六大杂志配色</div>
          <h2>选择最舒服的阅读纸面</h2>
          <p className="edition-editorial-note">
            专为 iPhone 视网膜屏调校，白天暖纸与夜间深色均可一键切换，点击任意方案即刻全局生效。
          </p>
        </div>
        <Link to="/" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>
          以「{currentMeta.name}」看今日精选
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
            <div className="kicker">实时版式样张</div>
            <h3>
              {currentMeta.number} {currentMeta.name}
            </h3>
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            点击上方色卡实时切换
          </span>
        </div>

        <div className="live-preview-stage" style={{ background: 'var(--bg-surface)', padding: '18px', boxShadow: 'var(--card-shadow)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
            <div className="editorial-photo-frame" style={{ aspectRatio: '16/10' }}>
              <EditorialImage
                src="/images/cover-acoustics.jpg"
                alt="视觉样张摄影"
                topic="声音与影像"
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="kicker">专题样张</span>
                <span className="epistemic-pill fact">已证实事实</span>
                <span className="epistemic-pill analysis">分析观点</span>
                <span className="epistemic-pill prediction">预测展望</span>
              </div>
              <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, lineHeight: 1.38 }}>
                建筑师与声学家如何为喧嚣城市「雕琢安静」
              </h2>
              <p style={{ margin: 0, fontSize: '0.96rem', lineHeight: 1.82, color: 'var(--ink-secondary)' }}>
                安静从来不是零分贝的死寂，而是让木材的自然混响、微风与水声柔和地取代低频车流轰鸣。优秀的数字阅读亦然——用克制的留白与<mark className="hl-concept">「清晰的荧光重点」</mark>，帮你在 <span className="hl-number">5 分钟</span> 内看懂一件复杂的事。
              </p>
              <blockquote className="editorial-quote">
                「我们能闭上眼睛躲避丑陋的招牌，却无法闭上耳朵拒绝刺耳的回声。」
              </blockquote>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', borderTop: '0.5px solid var(--border-hairline)', paddingTop: '16px' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <Link to="/article/2026-12-27-urban-soundscape-acoustics" className="btn btn-primary btn-sm">
                进入专题体验此配色
              </Link>
              <Link to="/" className="btn btn-subtle btn-sm">
                返回今日精选
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
