import React, { useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import type { Article, ArticleVisual } from '@shared/types';
import { EditorialImage } from '@/components/EditorialImage';

/**
 * 移动端原生响应式「一图看懂」结构化图解卡片
 * 彻底取代固定 760px 宽的桌面 SVG（解决在手机上缩成 4px 蚂蚁字的问题），
 * 使用与正文统一的清晰中文字体与 13px–14px 舒适字号，在任何手机上 3 秒扫懂全局。
 */
const MobileVisualExplainer: React.FC<{
  diagramKey: NonNullable<ArticleVisual['diagramKey']>;
  article: Article;
}> = ({ diagramKey, article }) => {
  if (diagramKey === 'night-train-journey') {
    return (
      <div className="explainer-stack" role="region" aria-label="欧洲夜车与短途民航全流程直观对比">
        <div className="explainer-block">
          <div className="explainer-block-head">
            <span>方案 A · 中短途民航（800 公里）</span>
            <span className="epistemic-pill prediction">约 195 kg 碳排</span>
          </div>
          <div className="explainer-steps">
            <div className="explainer-step-chip">
              <div className="explainer-step-title">1. 赶往郊区机场</div>
              <div className="explainer-step-sub">往返车程约 50 分钟</div>
            </div>
            <div className="explainer-step-chip">
              <div className="explainer-step-title">2. 安检排队候机</div>
              <div className="explainer-step-sub">需提前 1.5—2 小时</div>
            </div>
            <div className="explainer-step-chip">
              <div className="explainer-step-title">3. 空中飞行</div>
              <div className="explainer-step-sub">飞行 1.5 小时 · 高碳排</div>
            </div>
            <div className="explainer-step-chip">
              <div className="explainer-step-title">4. 进城 + 另付酒店</div>
              <div className="explainer-step-sub">总耗 4.5 小时 + 120—200 欧住宿</div>
            </div>
          </div>
        </div>

        <div className="explainer-block highlight">
          <div className="explainer-block-head">
            <span style={{ color: 'var(--accent-primary)' }}>方案 B · 新一代卧铺夜车（市中心直达）</span>
            <span className="epistemic-pill fact">仅 14 kg 碳排</span>
          </div>
          <div className="explainer-steps">
            <div className="explainer-step-chip">
              <div className="explainer-step-title">20:30 市中心登车</div>
              <div className="explainer-step-sub">免安检排队，晚饭后从容出发</div>
            </div>
            <div className="explainer-step-chip">
              <div className="explainer-step-title">22:00—07:00 私密熟睡</div>
              <div className="explainer-step-sub">单人独立舱 · 充电小桌阅读灯</div>
            </div>
            <div className="explainer-step-chip">
              <div className="explainer-step-title">08:00 抵达市中心</div>
              <div className="explainer-step-sub">睁眼看晨雾，直接开启行程</div>
            </div>
            <div className="explainer-step-chip">
              <div className="explainer-step-title">省去一晚酒店费</div>
              <div className="explainer-step-sub">唯一短板：夜间修路易晚点</div>
            </div>
          </div>
        </div>

        <div className="explainer-conclusion">
          核心结论：夜车把「睡眠 + 跨城交通 + 一晚酒店」三合一，碳排放只有民航的 1/14。
        </div>
      </div>
    );
  }

  if (diagramKey === 'ai-workflow-shift') {
    return (
      <div className="explainer-stack" role="region" aria-label="两代 AI 创意工具演进对比">
        <div className="explainer-block">
          <div className="explainer-block-head">
            <span>2023 旧模式 · 抽卡盲盒式生成</span>
            <span className="epistemic-pill prediction">难改稿</span>
          </div>
          <div className="explainer-steps">
            <div className="explainer-step-chip">
              <div className="explainer-step-title">写长提示词碰运气</div>
              <div className="explainer-step-sub">黑盒吐出不可编辑的整图</div>
            </div>
            <div className="explainer-step-chip">
              <div className="explainer-step-title">商用落地成本高</div>
              <div className="explainer-step-sub">细节歪斜，设计师被迫重做</div>
            </div>
          </div>
        </div>

        <div className="explainer-block highlight">
          <div className="explainer-block-head">
            <span style={{ color: 'var(--accent-primary)' }}>2026 新模式 · 结构化隐形协作者</span>
            <span className="epistemic-pill fact">人类定调</span>
          </div>
          <div className="explainer-steps">
            <div className="explainer-step-chip">
              <div className="explainer-step-title">1. 人类定审美骨架</div>
              <div className="explainer-step-sub">先定色板、字距与品牌规范</div>
            </div>
            <div className="explainer-step-chip">
              <div className="explainer-step-title">2. AI 做多端变体适配</div>
              <div className="explainer-step-sub">自动校验对比度与网格层级</div>
            </div>
          </div>
        </div>

        <div className="explainer-conclusion">
          核心变化：AI 不再替你决定什么叫美，而是接管重复劳动，把设计师的判断力放大。
        </div>
      </div>
    );
  }

  if (diagramKey === 'tactile-interface-layers') {
    return (
      <div className="explainer-stack" role="region" aria-label="20/80 混合触觉交互分层示意图">
        <div className="explainer-block highlight">
          <div className="explainer-block-head">
            <span style={{ color: 'var(--accent-primary)' }}>高频安全层（20% 核心操控）→ 回归实体</span>
            <span className="epistemic-pill fact">0.4 秒盲操</span>
          </div>
          <div className="explainer-steps">
            <div className="explainer-step-chip">
              <div className="explainer-step-title">空调 / 音量旋钮</div>
              <div className="explainer-step-sub">清晰刻度阻尼，视线不用离开路面</div>
            </div>
            <div className="explainer-step-chip">
              <div className="explainer-step-title">警示 / 除霜实体键</div>
              <div className="explainer-step-sub">靠肌肉记忆零失误一键触发</div>
            </div>
          </div>
        </div>

        <div className="explainer-block">
          <div className="explainer-block-head">
            <span>低频复杂层（80% 信息设置）→ 留给屏幕</span>
            <span className="epistemic-pill analysis">灵活扩展</span>
          </div>
          <div className="explainer-steps">
            <div className="explainer-step-chip">
              <div className="explainer-step-title">地图导航与歌单</div>
              <div className="explainer-step-sub">静止时浏览，保留软件升级空间</div>
            </div>
            <div className="explainer-step-chip">
              <div className="explainer-step-title">深度偏好与能耗图</div>
              <div className="explainer-step-sub">信息量大，适合大屏直观呈现</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 通用「四步一图看懂脉络卡」：自动适配全站任意文章与 Muse 每日新稿
  const originNode = article.sections.timeline[0];
  const turnNode =
    article.sections.timeline.find((t) => t.significance === 'turning_point') ||
    article.sections.timeline[article.sections.timeline.length - 1];
  const topCause = article.sections.deepCauses[0];
  const vpA = article.sections.perspectives.viewpoints[0];
  const vpB = article.sections.perspectives.viewpoints[1];
  const topScenario = article.sections.futureOutlook.scenarios[0];

  const trim = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

  return (
    <div className="explainer-stack" role="region" aria-label="本篇专题四步脉络图">
      <div className="explainer-steps">
        <div className="explainer-step-chip">
          <div className="kicker" style={{ fontSize: '0.7rem', marginBottom: '3px' }}>
            01 起因与转折
          </div>
          <div className="explainer-step-title">{trim(turnNode?.title || article.topic, 18)}</div>
          <div className="explainer-step-sub">
            {originNode?.date || article.date} → {turnNode?.date || '近期'}
          </div>
        </div>

        <div className="explainer-step-chip">
          <div className="kicker" style={{ fontSize: '0.7rem', marginBottom: '3px' }}>
            02 核心推手
          </div>
          <div className="explainer-step-title">{trim(topCause?.factor || '底层结构变化', 18)}</div>
          <div className="explainer-step-sub">
            关键方：{trim(topCause?.stakeholder || '多方利益主体', 16)}
          </div>
        </div>

        <div className="explainer-step-chip">
          <div className="kicker" style={{ fontSize: '0.7rem', marginBottom: '3px' }}>
            03 核心分歧
          </div>
          <div className="explainer-step-title">
            {trim(vpA?.stance || '推进派', 9)} vs {trim(vpB?.stance || '审慎派', 9)}
          </div>
          <div className="explainer-step-sub">
            {trim(article.sections.perspectives.controversySummary, 24)}
          </div>
        </div>

        <div className="explainer-step-chip">
          <div className="kicker" style={{ fontSize: '0.7rem', marginBottom: '3px' }}>
            04 未来走向
          </div>
          <div className="explainer-step-title">
            {topScenario ? `${topScenario.timeframe} · 可能性${topScenario.likelihood}` : '持续演进中'}
          </div>
          <div className="explainer-step-sub">{trim(topScenario?.scenario || article.summary, 24)}</div>
        </div>
      </div>

      <div className="explainer-conclusion">
        与你何干：{trim(article.sections.impacts.individuals, 72)}
      </div>
    </div>
  );
};

interface EditorialVisualBlockProps {
  visual: ArticleVisual;
  article: Article;
}

/**
 * 手机端正文视觉穿插模块：
 * - 单图：全宽清晰实景图 + 简明图注 + 点击放大；
 * - 多图（双图/三联）：手机上支持横向丝滑翻页画册（scroll-snap），告别冗长竖向堆图；
 * - 图解：清晰移动端原生卡片流，彻底消灭蚂蚁字。
 */
export const EditorialVisualBlock: React.FC<EditorialVisualBlockProps> = ({ visual, article }) => {
  const [lightboxImg, setLightboxImg] = useState<{ src: string; caption: string } | null>(null);

  if (visual.kind === 'diagram') {
    return (
      <figure className="inline-visual-box">
        <div className="inline-visual-head">
          <div>
            <span className="kicker">一图看懂</span>
            <h4 className="inline-visual-title">{visual.title}</h4>
          </div>
        </div>
        <MobileVisualExplainer diagramKey={visual.diagramKey || 'auto-flow'} article={article} />
        <figcaption className="inline-visual-caption">{visual.caption}</figcaption>
      </figure>
    );
  }

  const slides: Array<{ src: string; cap: string }> = [];
  if (visual.imageUrl) slides.push({ src: visual.imageUrl, cap: visual.caption });
  if (visual.secondaryImageUrl) {
    slides.push({
      src: visual.secondaryImageUrl,
      cap: visual.secondaryCaption || visual.caption
    });
  }
  if (visual.tertiaryImageUrl) {
    slides.push({
      src: visual.tertiaryImageUrl,
      cap: visual.tertiaryCaption || visual.caption
    });
  }

  const isMulti = slides.length > 1;

  return (
    <>
      <figure className="inline-visual-box">
        <div className="inline-visual-head">
          <div>
            <span className="kicker">
              {slides.length === 3 ? '实景画廊' : slides.length === 2 ? '实景对照' : '现场实景'}
            </span>
            <h4 className="inline-visual-title">{visual.title}</h4>
          </div>
          {isMulti && <span className="swipe-hint-pill">左滑看 {slides.length} 张 →</span>}
        </div>

        {isMulti ? (
          <div className="mobile-photo-carousel" role="region" aria-label={visual.title}>
            {slides.map((item, idx) => (
              <div key={idx} className="mobile-photo-slide">
                <div
                  className="editorial-photo-frame inline-photo-clickable"
                  style={{ aspectRatio: '16 / 10' }}
                  onClick={() => setLightboxImg({ src: item.src, caption: item.cap })}
                  title="点击查看大图"
                >
                  <EditorialImage src={item.src} alt={item.cap} topic={article.topic} loading="lazy" />
                  <span className="photo-zoom-chip">
                    <Maximize2 size={11} /> {idx + 1}/{slides.length}
                  </span>
                </div>
                <div className="inline-sub-caption">{item.cap}</div>
              </div>
            ))}
          </div>
        ) : (
          slides[0] && (
            <>
              <div
                className="editorial-photo-frame inline-photo-clickable"
                style={{ aspectRatio: '16 / 10' }}
                onClick={() => setLightboxImg({ src: slides[0].src, caption: slides[0].cap })}
                title="点击查看大图"
              >
                <EditorialImage
                  src={slides[0].src}
                  alt={visual.title}
                  topic={article.topic}
                  loading="lazy"
                />
                <span className="photo-zoom-chip">
                  <Maximize2 size={11} /> 放大
                </span>
              </div>
              <figcaption className="inline-visual-caption">{slides[0].cap}</figcaption>
            </>
          )
        )}
      </figure>

      {/* 全屏高清看图灯箱 */}
      {lightboxImg && (
        <div
          className="mag-modal-backdrop"
          style={{ alignItems: 'center', padding: '14px' }}
          role="dialog"
          aria-modal="true"
          aria-label="高清场景图片预览"
          onClick={() => setLightboxImg(null)}
        >
          <div
            style={{
              maxWidth: '720px',
              width: '100%',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-hairline)',
              borderRadius: 'var(--radius-md)',
              padding: '12px'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span className="kicker">高清实景大图</span>
              <button
                type="button"
                className="icon-circle-btn"
                aria-label="关闭大图预览"
                onClick={() => setLightboxImg(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ maxHeight: '72vh', overflow: 'hidden', borderRadius: 'var(--radius-sm)' }}>
              <EditorialImage
                src={lightboxImg.src}
                alt={lightboxImg.caption}
                topic={article.topic}
                style={{ maxHeight: '72vh', objectFit: 'contain', width: '100%' }}
              />
            </div>
            <p style={{ margin: '10px 0 2px', fontSize: '0.86rem', lineHeight: 1.55, color: 'var(--ink-secondary)' }}>
              {lightboxImg.caption}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
