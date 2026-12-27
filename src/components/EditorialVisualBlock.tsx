import React, { useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import type { Article, ArticleVisual } from '@shared/types';
import { EditorialImage } from '@/components/EditorialImage';

/**
 * 杂志级矢量信息图解库（纯 SVG · 自动继承当前六大杂志主题配色变量！）
 * 解决“光靠文字想象不出来”的核心痛点：一眼看懂流程、空间结构、因果与差异。
 */
const MagazineDiagram: React.FC<{
  diagramKey: NonNullable<ArticleVisual['diagramKey']>;
  article: Article;
}> = ({ diagramKey, article }) => {
  if (diagramKey === 'night-train-journey') {
    return (
      <svg
        viewBox="0 0 760 315"
        role="img"
        aria-label="欧洲夜车与短途航班全流程直观对比图解"
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        {/* 轨道 1：短途航班（看似快、实则碎片折腾） */}
        <text x="16" y="30" fill="var(--ink-muted)" fontSize="12" fontWeight="600" fontFamily="var(--font-ui)">
          对比方案 A · 中短途民航（800 公里 · 约 195 kg CO₂ · 另加市中心酒店一晚）
        </text>
        <g transform="translate(16, 44)">
          <rect x="0" y="0" width="132" height="58" rx="4" fill="var(--bg-subtle)" stroke="var(--border-hairline)" />
          <text x="12" y="24" fill="var(--ink-primary)" fontSize="13" fontWeight="700">① 赶往郊区机场</text>
          <text x="12" y="44" fill="var(--ink-muted)" fontSize="11">车程 50 分钟</text>

          <line x1="136" y1="29" x2="154" y2="29" stroke="var(--ink-muted)" strokeWidth="1.5" strokeDasharray="3 3" />

          <rect x="158" y="0" width="150" height="58" rx="4" fill="var(--bg-subtle)" stroke="var(--border-hairline)" />
          <text x="170" y="24" fill="var(--ink-primary)" fontSize="13" fontWeight="700">② 安检排队候机</text>
          <text x="170" y="44" fill="var(--ink-muted)" fontSize="11">提前 1.5—2 小时</text>

          <line x1="312" y1="29" x2="330" y2="29" stroke="var(--ink-muted)" strokeWidth="1.5" strokeDasharray="3 3" />

          <rect x="334" y="0" width="134" height="58" rx="4" fill="var(--tag-prediction-bg)" stroke="var(--accent-danger)" />
          <text x="346" y="24" fill="var(--accent-danger)" fontSize="13" fontWeight="700">③ 空中飞行</text>
          <text x="346" y="44" fill="var(--ink-secondary)" fontSize="11">1.5 小时 · 高碳排</text>

          <line x1="472" y1="29" x2="490" y2="29" stroke="var(--ink-muted)" strokeWidth="1.5" strokeDasharray="3 3" />

          <rect x="494" y="0" width="234" height="58" rx="4" fill="var(--bg-subtle)" stroke="var(--border-hairline)" />
          <text x="506" y="24" fill="var(--ink-primary)" fontSize="13" fontWeight="700">④ 取行李进城 + 另付酒店</text>
          <text x="506" y="44" fill="var(--ink-muted)" fontSize="11">总耗时 4.5h+ · 另花 120—200€ 住宿</text>
        </g>

        {/* 分隔虚线 */}
        <line x1="16" y1="128" x2="744" y2="128" stroke="var(--border-hairline)" strokeDasharray="4 4" />

        {/* 轨道 2：新一代欧洲夜车 */}
        <text x="16" y="156" fill="var(--accent-primary)" fontSize="12.5" fontWeight="700" fontFamily="var(--font-ui)">
          对比方案 B · 新一代 Nightjet 卧铺夜车（市中心直达市中心 · 仅约 14 kg CO₂ · 省去一晚酒店）
        </text>
        <g transform="translate(16, 170)">
          <rect x="0" y="0" width="166" height="68" rx="4" fill="var(--bg-surface)" stroke="var(--accent-primary)" strokeWidth="1.5" />
          <text x="12" y="26" fill="var(--accent-primary)" fontSize="13" fontWeight="700">20:30 市中心登车</text>
          <text x="12" y="48" fill="var(--ink-secondary)" fontSize="11">免安检排队 · 吃过晚饭出发</text>

          <line x1="170" y1="34" x2="192" y2="34" stroke="var(--accent-primary)" strokeWidth="2" />

          <rect x="196" y="0" width="330" height="68" rx="4" fill="var(--bg-accent-soft)" stroke="var(--accent-primary)" strokeWidth="1.8" />
          <text x="210" y="26" fill="var(--accent-primary)" fontSize="13.5" fontWeight="700">22:00—07:00 单人 Mini Cabin 私密熟睡</text>
          <text x="210" y="48" fill="var(--ink-primary)" fontSize="11.5">独立阅读灯 · 折叠小桌 · 无线充电 · 穿越国境山谷</text>

          <line x1="530" y1="34" x2="552" y2="34" stroke="var(--accent-primary)" strokeWidth="2" />

          <rect x="556" y="0" width="172" height="68" rx="4" fill="var(--bg-surface)" stroke="var(--accent-primary)" strokeWidth="1.5" />
          <text x="568" y="26" fill="var(--accent-primary)" fontSize="13" fontWeight="700">08:00 抵达市中心</text>
          <text x="568" y="48" fill="var(--ink-secondary)" fontSize="11">拉开窗帘看晨雾 · 元气开启一天</text>
        </g>

        {/* 底部结论高亮条 */}
        <rect x="16" y="258" width="728" height="42" rx="4" fill="var(--bg-subtle)" stroke="var(--accent-secondary)" />
        <text x="32" y="284" fill="var(--ink-primary)" fontSize="12.5" fontWeight="600" fontFamily="var(--font-ui)">
          直观结论：夜车把「睡眠时间 + 跨国位移 + 一晚住宿」三合一，碳排放仅为民航的 1/14（最大挑战是夜间施工准点率）。
        </text>
      </svg>
    );
  }

  if (diagramKey === 'ai-workflow-shift') {
    return (
      <svg
        viewBox="0 0 760 270"
        role="img"
        aria-label="两代 AI 创意工具工作流直观对比图解"
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <text x="16" y="28" fill="var(--ink-muted)" fontSize="12" fontWeight="600">
          2023 旧范式 · 「盲盒抽卡式生成」（难改稿、难落地）
        </text>
        <g transform="translate(16, 40)">
          <rect x="0" y="0" width="165" height="54" rx="4" fill="var(--bg-subtle)" stroke="var(--border-hairline)" />
          <text x="14" y="24" fill="var(--ink-primary)" fontSize="12.5" fontWeight="700">输入长提示词</text>
          <text x="14" y="42" fill="var(--ink-muted)" fontSize="11">像写咒语一样碰运气</text>

          <text x="178" y="32" fill="var(--ink-muted)" fontSize="16">→</text>

          <rect x="204" y="0" width="185" height="54" rx="4" fill="var(--tag-prediction-bg)" stroke="var(--accent-danger)" />
          <text x="218" y="24" fill="var(--accent-danger)" fontSize="12.5" fontWeight="700">黑盒吐出不可改整图</text>
          <text x="218" y="42" fill="var(--ink-secondary)" fontSize="11">字距歪斜、无法改组件</text>

          <text x="402" y="32" fill="var(--ink-muted)" fontSize="16">→</text>

          <rect x="428" y="0" width="300" height="54" rx="4" fill="var(--bg-subtle)" stroke="var(--border-hairline)" />
          <text x="442" y="24" fill="var(--ink-primary)" fontSize="12.5" fontWeight="700">设计师被迫推倒重做 / 反复抽卡</text>
          <text x="442" y="42" fill="var(--ink-muted)" fontSize="11">审美雷同，商用交付摩擦巨大</text>
        </g>

        <line x1="16" y1="116" x2="744" y2="116" stroke="var(--border-hairline)" strokeDasharray="4 4" />

        <text x="16" y="142" fill="var(--accent-primary)" fontSize="12.5" fontWeight="700">
          2026 新范式 · 「结构化隐形协作者」（可控、可追溯、保留人类审美主导）
        </text>
        <g transform="translate(16, 156)">
          <rect x="0" y="0" width="210" height="66" rx="4" fill="var(--bg-surface)" stroke="var(--accent-primary)" strokeWidth="1.5" />
          <text x="14" y="26" fill="var(--accent-primary)" fontSize="13" fontWeight="700">① 人类定义审美骨架</text>
          <text x="14" y="47" fill="var(--ink-secondary)" fontSize="11">色板、字体比例、品牌规范</text>

          <text x="223" y="38" fill="var(--accent-primary)" fontSize="16">→</text>

          <rect x="248" y="0" width="236" height="66" rx="4" fill="var(--bg-accent-soft)" stroke="var(--accent-primary)" strokeWidth="1.8" />
          <text x="262" y="26" fill="var(--accent-primary)" fontSize="13" fontWeight="700">② AI 承接结构化变体迭代</text>
          <text x="262" y="47" fill="var(--ink-primary)" fontSize="11">多端响应式重排 · 网格与对比度校验</text>

          <text x="497" y="38" fill="var(--accent-primary)" fontSize="16">→</text>

          <rect x="522" y="0" width="206" height="66" rx="4" fill="var(--bg-surface)" stroke="var(--accent-primary)" strokeWidth="1.5" />
          <text x="536" y="26" fill="var(--accent-primary)" fontSize="13" fontWeight="700">③ 人类终稿精修定调</text>
          <text x="536" y="47" fill="var(--ink-secondary)" fontSize="11">每毫米细节均可精确微调</text>
        </g>

        <text x="16" y="252" fill="var(--ink-muted)" fontSize="11.5">
          核心变化：AI 不再替你决定什么叫美，而是把设计师从重复适配里解放出来，放大判断力。
        </text>
      </svg>
    );
  }

  if (diagramKey === 'tactile-interface-layers') {
    return (
      <svg
        viewBox="0 0 760 250"
        role="img"
        aria-label="20/80 混合触觉交互分层示意图"
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <g transform="translate(16, 16)">
          <rect x="0" y="0" width="340" height="214" rx="6" fill="var(--bg-accent-soft)" stroke="var(--accent-primary)" strokeWidth="1.8" />
          <text x="18" y="32" fill="var(--accent-primary)" fontSize="14" fontWeight="700">高频安全层（20% 核心操控）→ 回归物理实体</text>
          <text x="18" y="54" fill="var(--ink-secondary)" fontSize="11.5">视线零离开 · 靠肌肉记忆 0.4 秒盲操完成</text>

          <circle cx="72" cy="118" r="32" fill="var(--bg-surface)" stroke="var(--accent-primary)" strokeWidth="2.5" />
          <line x1="72" y1="118" x2="72" y2="92" stroke="var(--accent-primary)" strokeWidth="3" />
          <text x="46" y="172" fill="var(--ink-primary)" fontSize="11.5" fontWeight="600">温度/音量旋钮</text>

          <rect x="150" y="96" width="54" height="44" rx="4" fill="var(--bg-surface)" stroke="var(--accent-primary)" strokeWidth="2" />
          <line x1="162" y1="118" x2="192" y2="118" stroke="var(--accent-primary)" strokeWidth="2.5" />
          <text x="148" y="172" fill="var(--ink-primary)" fontSize="11.5" fontWeight="600">警示/除霜键</text>

          <rect x="242" y="90" width="76" height="54" rx="27" fill="var(--bg-surface)" stroke="var(--accent-primary)" strokeWidth="2" />
          <circle cx="292" cy="117" r="18" fill="var(--accent-primary)" />
          <text x="248" y="172" fill="var(--ink-primary)" fontSize="11.5" fontWeight="600">阻尼拨杆</text>

          <rect x="372" y="0" width="356" height="214" rx="6" fill="var(--bg-surface)" stroke="var(--border-hairline)" strokeWidth="1.5" />
          <text x="392" y="32" fill="var(--ink-primary)" fontSize="14" fontWeight="700">低频复杂层（80% 信息设置）→ 留给屏幕</text>
          <text x="392" y="54" fill="var(--ink-muted)" fontSize="11.5">停车或静止时使用 · 保留软件 OTA 升级灵活性</text>

          <rect x="392" y="76" width="148" height="48" rx="4" fill="var(--bg-subtle)" />
          <text x="406" y="105" fill="var(--ink-secondary)" fontSize="12">🗺️ 地图导航路线</text>
          <rect x="556" y="76" width="148" height="48" rx="4" fill="var(--bg-subtle)" />
          <text x="570" y="105" fill="var(--ink-secondary)" fontSize="12">⚙️ 深度偏好配置</text>
          <rect x="392" y="138" width="148" height="48" rx="4" fill="var(--bg-subtle)" />
          <text x="406" y="167" fill="var(--ink-secondary)" fontSize="12">📊 能源与状态统计</text>
          <rect x="556" y="138" width="148" height="48" rx="4" fill="var(--bg-subtle)" />
          <text x="570" y="167" fill="var(--ink-secondary)" fontSize="12">🎵 媒体歌单浏览</text>
        </g>
      </svg>
    );
  }

  // 通用智能图解（自动为任意新文章生成「起因 → 驱动 → 争议 → 影响」一图看懂视觉地图）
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
    <svg
      viewBox="0 0 760 250"
      role="img"
      aria-label={`${article.title} 一图看懂脉络关系图`}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* 第一步：起因与转折 */}
      <rect x="16" y="20" width="166" height="92" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)" />
      <text x="28" y="42" fill="var(--accent-secondary)" fontSize="10.5" fontWeight="700">01 起因与转折</text>
      <text x="28" y="64" fill="var(--ink-primary)" fontSize="12" fontWeight="700">
        {trim(originNode?.date || article.date, 14)}
      </text>
      <text x="28" y="84" fill="var(--ink-secondary)" fontSize="11">
        {trim(turnNode?.title || article.topic, 13)}
      </text>
      <text x="28" y="100" fill="var(--ink-muted)" fontSize="10">
        {trim(turnNode?.date || '', 16)}
      </text>

      <line x1="186" y1="66" x2="210" y2="66" stroke="var(--accent-primary)" strokeWidth="2" />

      {/* 第二步：核心推手 */}
      <rect x="214" y="20" width="172" height="92" rx="4" fill="var(--bg-accent-soft)" stroke="var(--accent-primary)" strokeWidth="1.5" />
      <text x="226" y="42" fill="var(--accent-primary)" fontSize="10.5" fontWeight="700">02 深层推手</text>
      <text x="226" y="65" fill="var(--ink-primary)" fontSize="12" fontWeight="700">
        {trim(topCause?.factor || '底层结构变化', 13)}
      </text>
      <text x="226" y="86" fill="var(--ink-secondary)" fontSize="10.5">
        相关方：{trim(topCause?.stakeholder || '多方利益主体', 11)}
      </text>

      <line x1="390" y1="66" x2="414" y2="66" stroke="var(--accent-primary)" strokeWidth="2" />

      {/* 第三步：两派交锋 */}
      <rect x="418" y="20" width="154" height="42" rx="4" fill="var(--tag-fact-bg)" stroke="var(--accent-positive)" />
      <text x="428" y="45" fill="var(--tag-fact-ink)" fontSize="11.5" fontWeight="700">
        支持：{trim(vpA?.stance || '推进派', 10)}
      </text>
      <rect x="418" y="70" width="154" height="42" rx="4" fill="var(--tag-prediction-bg)" stroke="var(--accent-danger)" />
      <text x="428" y="95" fill="var(--tag-prediction-ink)" fontSize="11.5" fontWeight="700">
        审慎：{trim(vpB?.stance || '审慎派', 10)}
      </text>

      <line x1="576" y1="66" x2="600" y2="66" stroke="var(--accent-primary)" strokeWidth="2" />

      {/* 第四步：未来走向 */}
      <rect x="604" y="20" width="140" height="92" rx="4" fill="var(--bg-surface)" stroke="var(--accent-secondary)" strokeWidth="1.5" />
      <text x="616" y="42" fill="var(--accent-secondary)" fontSize="10.5" fontWeight="700">04 未来走向</text>
      <text x="616" y="64" fill="var(--ink-primary)" fontSize="11.5" fontWeight="700">
        可能性：{topScenario?.likelihood || '中等'}
      </text>
      <text x="616" y="84" fill="var(--ink-secondary)" fontSize="10.5">
        {trim(topScenario?.timeframe || '未来 2-3 年', 12)}
      </text>
      <text x="616" y="100" fill="var(--ink-muted)" fontSize="10">
        {trim(topScenario?.scenario || '', 11)}
      </text>

      {/* 底部横幅：一句话与你何干 */}
      <rect x="16" y="136" width="728" height="96" rx="5" fill="var(--bg-subtle)" stroke="var(--border-hairline)" />
      <text x="30" y="162" fill="var(--accent-primary)" fontSize="11.5" fontWeight="700">
        一图看懂 · 这件事的核心落点（{article.topic} · {article.subtopics.slice(0, 2).join(' / ')}）
      </text>
      <text x="30" y="188" fill="var(--ink-primary)" fontSize="12.5" fontWeight="600">
        {trim(article.whatsappHook || article.summary, 52)}
      </text>
      <text x="30" y="214" fill="var(--ink-secondary)" fontSize="11.5">
        与你何干：{trim(article.sections.impacts.individuals, 54)}
      </text>
    </svg>
  );
};

interface EditorialVisualBlockProps {
  visual: ArticleVisual;
  article: Article;
}

/**
 * 正文图文穿插模块：支持单张高清场景实景图、双图对照画廊、SVG 杂志矢量图解，以及点击放大灯箱
 */
export const EditorialVisualBlock: React.FC<EditorialVisualBlockProps> = ({ visual, article }) => {
  const [lightboxImg, setLightboxImg] = useState<{ src: string; caption: string } | null>(null);

  if (visual.kind === 'diagram') {
    return (
      <figure className="inline-visual-box">
        <div className="inline-visual-head">
          <span className="kicker">VISUAL EXPLAINER · 一图看懂</span>
          <h4 className="inline-visual-title">{visual.title}</h4>
        </div>
        <div className="inline-diagram-canvas">
          <MagazineDiagram diagramKey={visual.diagramKey || 'auto-flow'} article={article} />
        </div>
        <figcaption className="inline-visual-caption">
          <span>{visual.caption}</span>
          {visual.credit && <span>{visual.credit}</span>}
        </figcaption>
      </figure>
    );
  }

  const isTriptych = Boolean(visual.imageUrl && visual.secondaryImageUrl && visual.tertiaryImageUrl);
  const isDualGallery = !isTriptych && Boolean(visual.imageUrl && visual.secondaryImageUrl);
  const isSplitLayout = !isTriptych && !isDualGallery && visual.layout === 'split';

  return (
    <>
      <figure className="inline-visual-box">
        {!isSplitLayout && (
          <div className="inline-visual-head">
            <span className="kicker">
              {isTriptych
                ? 'PHOTO ESSAY · 三联实景画廊'
                : isDualGallery
                  ? 'DUAL PLATE · 双图实景对照'
                  : 'FIELD PHOTOGRAPH · 场景实景'}
            </span>
            <h4 className="inline-visual-title">{visual.title}</h4>
          </div>
        )}

        {isTriptych ? (
          <div className="inline-triptych-gallery">
            {[
              { src: visual.imageUrl!, cap: visual.caption },
              { src: visual.secondaryImageUrl!, cap: visual.secondaryCaption || visual.caption },
              { src: visual.tertiaryImageUrl!, cap: visual.tertiaryCaption || visual.caption }
            ].map((item, idx) => (
              <div key={idx} className="inline-photo-item">
                <div
                  className="editorial-photo-frame inline-photo-clickable"
                  style={{ aspectRatio: '4/3' }}
                  onClick={() => setLightboxImg({ src: item.src, caption: item.cap })}
                  title="点击查看大图"
                >
                  <EditorialImage src={item.src} alt={item.cap} topic={article.topic} loading="lazy" />
                  <span className="photo-zoom-chip">
                    <Maximize2 size={11} /> 放大
                  </span>
                </div>
                <div className="inline-sub-caption">{item.cap}</div>
              </div>
            ))}
          </div>
        ) : isSplitLayout && visual.imageUrl ? (
          <div className="inline-split-feature">
            <div
              className="editorial-photo-frame inline-photo-clickable"
              style={{ aspectRatio: '16/11' }}
              onClick={() => setLightboxImg({ src: visual.imageUrl!, caption: visual.caption })}
              title="点击查看大图"
            >
              <EditorialImage
                src={visual.imageUrl}
                alt={visual.title}
                topic={article.topic}
                loading="lazy"
              />
              <span className="photo-zoom-chip">
                <Maximize2 size={11} /> 放大
              </span>
            </div>
            <div className="inline-split-copy">
              <span className="kicker">VISUAL FOCUS · 图解实景</span>
              <h4 className="inline-visual-title" style={{ marginTop: '0.35rem' }}>
                {visual.title}
              </h4>
              <p style={{ margin: '0.6rem 0 0', fontFamily: 'var(--font-ui)', fontSize: '0.86rem', lineHeight: 1.72, color: 'var(--ink-secondary)' }}>
                {visual.caption}
              </p>
              {visual.credit && (
                <div style={{ marginTop: '0.7rem', fontFamily: 'var(--font-mono-base)', fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
                  {visual.credit}
                </div>
              )}
            </div>
          </div>
        ) : isDualGallery ? (
          <div className="inline-dual-gallery">
            <div className="inline-photo-item">
              <div
                className="editorial-photo-frame inline-photo-clickable"
                style={{ aspectRatio: '16/10' }}
                onClick={() =>
                  visual.imageUrl &&
                  setLightboxImg({ src: visual.imageUrl, caption: visual.caption })
                }
                title="点击查看大图"
              >
                <EditorialImage
                  src={visual.imageUrl!}
                  alt={visual.title}
                  topic={article.topic}
                  loading="lazy"
                />
                <span className="photo-zoom-chip">
                  <Maximize2 size={11} /> 放大
                </span>
              </div>
              <div className="inline-sub-caption">{visual.caption}</div>
            </div>

            <div className="inline-photo-item">
              <div
                className="editorial-photo-frame inline-photo-clickable"
                style={{ aspectRatio: '16/10' }}
                onClick={() =>
                  visual.secondaryImageUrl &&
                  setLightboxImg({
                    src: visual.secondaryImageUrl,
                    caption: visual.secondaryCaption || visual.caption
                  })
                }
                title="点击查看大图"
              >
                <EditorialImage
                  src={visual.secondaryImageUrl!}
                  alt={visual.secondaryCaption || visual.title}
                  topic={article.topic}
                  loading="lazy"
                />
                <span className="photo-zoom-chip">
                  <Maximize2 size={11} /> 放大
                </span>
              </div>
              <div className="inline-sub-caption">{visual.secondaryCaption || visual.caption}</div>
            </div>
          </div>
        ) : (
          visual.imageUrl && (
            <div
              className="editorial-photo-frame inline-photo-clickable"
              style={{ aspectRatio: '16/9' }}
              onClick={() =>
                setLightboxImg({ src: visual.imageUrl!, caption: visual.caption })
              }
              title="点击查看大图"
            >
              <EditorialImage
                src={visual.imageUrl}
                alt={visual.title}
                topic={article.topic}
                loading="lazy"
              />
              <span className="photo-zoom-chip">
                <Maximize2 size={12} /> 点击查看大图
              </span>
            </div>
          )
        )}

        {!isDualGallery && !isTriptych && !isSplitLayout && (
          <figcaption className="inline-visual-caption">
            <span>{visual.caption}</span>
            {visual.credit && <span>{visual.credit}</span>}
          </figcaption>
        )}
      </figure>

      {/* 点击放大高清灯箱 */}
      {lightboxImg && (
        <div
          className="mag-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="高清场景图片预览"
          onClick={() => setLightboxImg(null)}
        >
          <div
            style={{
              maxWidth: '960px',
              width: '100%',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              padding: '0.9rem'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
              <span className="kicker">高清场景大图</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label="关闭大图预览"
                onClick={() => setLightboxImg(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ maxHeight: '72vh', overflow: 'hidden' }}>
              <EditorialImage
                src={lightboxImg.src}
                alt={lightboxImg.caption}
                topic={article.topic}
                style={{ maxHeight: '72vh', objectFit: 'contain', width: '100%' }}
              />
            </div>
            <p style={{ margin: '0.7rem 0 0', fontFamily: 'var(--font-ui)', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              {lightboxImg.caption}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
