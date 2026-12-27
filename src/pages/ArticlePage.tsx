import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Globe2,
  Headphones,
  Info,
  List,
  Share2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  X,
  Zap
} from 'lucide-react';
import type { Article, ArticleVisual, EpistemicTag, ThemeId } from '@shared/types';
import { buildEnrichedArticleVisuals, resolveSmartCoverImage } from '@shared/visualEnricher';
import { api, type ArticleDetailResponse } from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { renderHighlightedText, splitMobileParagraphs } from '@/lib/editorialHighlight';
import { EditorialImage } from '@/components/EditorialImage';
import { EditorialVisualBlock } from '@/components/EditorialVisualBlock';
import { AudioBriefPlayer } from '@/components/AudioBriefPlayer';
import { FeedbackActions } from '@/components/FeedbackActions';
import { QuoteCardModal } from '@/components/QuoteCardModal';

const EPISTEMIC_META: Record<EpistemicTag, { label: string; className: string }> = {
  fact: { label: '事实', className: 'fact' },
  analysis: { label: '分析', className: 'analysis' },
  prediction: { label: '展望', className: 'prediction' }
};

const SOURCE_TYPE_LABELS: Record<string, string> = {
  official: '官方资料',
  academic: '学术研究',
  media: '主流媒体',
  report: '权威报告',
  reference: '延伸参考'
};

const SIGNIFICANCE_LABELS: Record<string, string> = {
  origin: '起源',
  turning_point: '关键转折',
  milestone: '里程碑',
  recent: '最新进展'
};

const LIKELIHOOD_PERCENT: Record<string, number> = {
  较高: 78,
  中等: 52,
  较低: 26,
  不确定: 40
};

function formatShortArticleDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  return `${parts[1]}月${parts[2]}日`;
}

/** 从多方观点中挑出最具感染力的一句金句，用于杂志中段呼吸断点 */
function pickFeaturedQuote(article: Article): { text: string; holder: string; stance: string } {
  const withQuote = article.sections.perspectives.viewpoints.find((v) => v.quote && v.quote.trim());
  if (withQuote && withQuote.quote) {
    return {
      text: withQuote.quote,
      holder: withQuote.holder,
      stance: withQuote.stance
    };
  }
  return {
    text: `「${article.whatsappHook || article.summary}」`,
    holder: '晨刊编辑部提炼',
    stance: article.topic
  };
}

export const ArticlePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { theme, setTheme, themes } = useTheme();

  const [detail, setDetail] = useState<ArticleDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showExplore, setShowExplore] = useState(false);

  // 简悦沉浸阅读交互状态
  const [readMode, setReadMode] = useState<'full' | 'skim'>('full');
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('folio-muse-font-size') : null;
    return saved === 'sm' || saved === 'lg' ? saved : 'md';
  });
  const [expandedEvidence, setExpandedEvidence] = useState<Record<number, boolean>>({});
  const [showTocDrawer, setShowTocDrawer] = useState(false);
  const [showReaderSettings, setShowReaderSettings] = useState(false);
  const [showShareSheet, setShowShareSheet] = useState(false);
  const [showAudioPlayer, setShowAudioPlayer] = useState(false);
  const [quoteCardTarget, setQuoteCardTarget] = useState<{ text: string; source?: string } | null>(null);
  const [dockFeedbackBusy, setDockFeedbackBusy] = useState(false);

  const maxScrollRef = useRef(0);
  const accumulatedSecRef = useRef(0);
  const markedReadRef = useRef(false);

  useEffect(() => {
    window.localStorage.setItem('folio-muse-font-size', fontSize);
  }, [fontSize]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setExpandedEvidence({});
    setShowTocDrawer(false);
    setShowReaderSettings(false);
    setShowShareSheet(false);
    window.scrollTo({ top: 0 });
    api
      .getArticle(id)
      .then((res) => {
        setDetail(res);
        document.title = `${res.article.title} — 晨刊`;
      })
      .catch((err) => setError(err instanceof Error ? err.message : '加载专题失败'))
      .finally(() => setLoading(false));

    return () => {
      document.title = '晨刊 · 私人 AI 每日深度资讯';
    };
  }, [id]);

  // 阅读进度与弱信号阅读时长
  useEffect(() => {
    if (!id) return;
    maxScrollRef.current = 0;
    accumulatedSecRef.current = 0;
    markedReadRef.current = false;

    const flushSignal = (force = false) => {
      if (accumulatedSecRef.current >= 15 || (force && maxScrollRef.current >= 0.55)) {
        const delta = Math.max(accumulatedSecRef.current, force ? 25 : 15);
        accumulatedSecRef.current = 0;
        void api.recordReadingSignal(id, delta, maxScrollRef.current).catch(() => {});
      }
    };

    const onScroll = () => {
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable));
      setReadProgress(Math.round(ratio * 100));
      if (ratio > maxScrollRef.current) {
        maxScrollRef.current = ratio;
      }
      if (ratio >= 0.55 && !markedReadRef.current) {
        markedReadRef.current = true;
        flushSignal(true);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        accumulatedSecRef.current += 5;
        if (accumulatedSecRef.current >= 25 && !markedReadRef.current) {
          markedReadRef.current = true;
          flushSignal(false);
        }
      }
    }, 5000);

    const onUnload = () => flushSignal(false);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('beforeunload', onUnload);
      window.clearInterval(interval);
      flushSignal(false);
    };
  }, [id]);

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleQuickDockFeedback = async (action: 'like' | 'dislike' | 'bookmark') => {
    if (!detail || dockFeedbackBusy) return;
    setDockFeedbackBusy(true);
    try {
      const res = await api.submitFeedback({
        articleId: detail.article.id,
        action,
        scope: 'article'
      });
      setDetail((prev) => (prev ? { ...prev, userState: { ...prev.userState, ...res.userState } } : prev));
    } finally {
      setDockFeedbackBusy(false);
    }
  };

  const featuredQuote = useMemo(() => (detail ? pickFeaturedQuote(detail.article) : null), [detail]);
  const resolvedVisuals = useMemo(
    () => (detail ? buildEnrichedArticleVisuals(detail.article) : []),
    [detail]
  );
  const visualsAt = (placement: ArticleVisual['placement']) =>
    resolvedVisuals.filter((v) => v.placement === placement);

  if (loading) {
    return (
      <div style={{ padding: '4rem 0', textAlign: 'center', color: 'var(--ink-muted)' }}>
        正在展开深度专题……
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div style={{ padding: '4rem 0', textAlign: 'center' }}>
        <p style={{ color: 'var(--accent-danger)' }}>{error || '专题不存在'}</p>
        <Link to="/" className="btn btn-primary">
          返回今日精选
        </Link>
      </div>
    );
  }

  const { article, recommendation, related, issueNavigation, userState } = detail;
  const sec = article.sections;
  const maxChartVal =
    sec.deepHighlights.chart?.data.reduce((m, d) => Math.max(m, Math.abs(d.value)), 0) || 1;

  const autoProfileMetrics = [
    {
      label: '信源可靠度',
      value: Math.round(
        article.sources.reduce((a, s) => a + s.reliabilityScore, 0) / Math.max(1, article.sources.length)
      ),
      unit: '分'
    },
    { label: '分析深度', value: article.qualityScore, unit: '分' },
    { label: '视角新颖度', value: article.noveltyHint ?? 82, unit: '分' },
    { label: '与你的兴趣匹配', value: Math.round(recommendation?.scoreBreakdown.interestMatch ?? 76), unit: '分' }
  ];

  const tocItems = [
    { href: '#section-facts', label: '01 到底发生了什么' },
    { href: '#section-timeline', label: '02 完整来龙去脉' },
    { href: '#section-causes', label: '03 深层推动原因' },
    { href: '#section-perspectives', label: '04 正反交锋观点' },
    { href: '#section-highlights', label: '05 关键细节与数据' },
    { href: '#section-impacts', label: '06 与你何干' },
    { href: '#section-outlook', label: '07 未来走向展望' },
    { href: '#section-sources', label: '08 核验信息来源' }
  ];

  const issueLabel =
    issueNavigation && issueNavigation.currentIndex > 0
      ? `${article.topic} · 第 ${issueNavigation.currentIndex}/${issueNavigation.totalInIssue} 篇`
      : article.topic;

  return (
    <article>
      {/* 顶部细阅读进度条 */}
      <div className="reading-progress-bar" style={{ width: `${readProgress}%` }} />

      {/* 纯正「简悦」52px 吸顶阅读栏（无臃肿报头，全屏聚焦阅读） */}
      <header className="zen-reader-topbar">
        <Link to="/" className="zen-back-btn" aria-label="返回今日精选">
          <ArrowLeft size={18} />
          <span>今日</span>
        </Link>

        <div className="zen-topbar-center">{issueLabel}</div>

        <div className="zen-topbar-right">
          <button
            type="button"
            className={`zen-tool-btn ${showAudioPlayer ? 'active' : ''}`}
            onClick={() => setShowAudioPlayer((v) => !v)}
            aria-label="语音听本篇重点"
          >
            <Headphones size={14} />
            <span>听</span>
          </button>
          <button
            type="button"
            className="zen-tool-btn"
            onClick={() => setShowReaderSettings(true)}
            aria-label="字号与主题配色设置"
          >
            Aa
          </button>
        </div>
      </header>

      {/* 语音播报条（按需展开） */}
      {showAudioPlayer && (
        <div style={{ marginTop: '12px' }}>
          <AudioBriefPlayer article={article} onClose={() => setShowAudioPlayer(false)} />
        </div>
      )}

      {/* 1. 干净利落的专题标题区（左对齐，拒绝电脑式居中折行） */}
      <header className="zen-article-header">
        <div className="zen-meta-badges">
          <span className="kicker">{article.topic}</span>
          {recommendation && (
            <span className={`bucket-badge ${recommendation.bucket}`}>{recommendation.bucketLabel}</span>
          )}
          <span>{formatShortArticleDate(article.date)}</span>
          <span>·</span>
          <span>深读约 {article.readingTimeMinutes} 分钟</span>
          {article.isDemo && <span className="demo-ribbon">演示</span>}
        </div>

        <h1 className="zen-article-title">{article.title}</h1>
        {article.subtitle && <p className="zen-article-subtitle">{article.subtitle}</p>}
      </header>

      {/* 满宽高清杂志封面 */}
      <figure className="zen-cover-figure">
        <div className="zen-cover-frame">
          <EditorialImage
            src={resolveSmartCoverImage(article)}
            alt={article.title}
            topic={article.topic}
          />
        </div>
        {article.coverCaption && (
          <figcaption className="zen-cover-caption">
            <span>{article.coverCaption}</span>
          </figcaption>
        )}
      </figure>

      {/* 2. 【核心重点导读卡】—— 进文章 15 秒先抓 100% 重点！ */}
      <section className="tldr-brief-card" aria-label="核心重点导读">
        <div className="tldr-header">
          <span className="tldr-badge">
            <Sparkles size={15} />
            30 秒先抓核心重点
          </span>
          <span className="epistemic-pill fact">{article.sources.length} 份核验信源</span>
        </div>

        <p className="tldr-one-liner">
          {renderHighlightedText(article.whatsappHook || article.summary)}
        </p>

        <div className="tldr-bullets">
          {sec.whatHappened.keyFacts.slice(0, 3).map((fact, idx) => (
            <div key={idx} className="tldr-bullet-row">
              <span className="tldr-bullet-num">{idx + 1}</span>
              <div>{renderHighlightedText(fact)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 极简两段式阅读模式切换 */}
      <div className="mode-switch-bar" role="tablist" aria-label="切换阅读深度">
        <button
          type="button"
          role="tab"
          aria-selected={readMode === 'skim'}
          className={`mode-switch-tab ${readMode === 'skim' ? 'active' : ''}`}
          onClick={() => setReadMode('skim')}
        >
          <Zap size={15} />
          <span>2 分钟极速看重点</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={readMode === 'full'}
          className={`mode-switch-tab ${readMode === 'full' ? 'active' : ''}`}
          onClick={() => setReadMode('full')}
        >
          <BookOpen size={15} />
          <span>完整图文深读</span>
        </button>
      </div>

      {/* ========================= 模式 A：2 分钟极速看重点 ========================= */}
      {readMode === 'skim' ? (
        <div className="skim-mode-container">
          {resolvedVisuals[0] && <EditorialVisualBlock visual={resolvedVisuals[0]} article={article} />}

          <section className="skim-card">
            <div className="zen-chapter-head" style={{ marginBottom: '10px' }}>
              <span className="kicker">核心争议 · 两派怎么看</span>
              <span className="epistemic-pill analysis">观点交锋</span>
            </div>
            <div className="chapter-takeaway-strip">
              {renderHighlightedText(sec.perspectives.controversySummary)}
            </div>
            <div className="vs-arena-grid">
              {sec.perspectives.viewpoints.slice(0, 2).map((vp, idx) => (
                <React.Fragment key={idx}>
                  {idx === 1 && (
                    <div className="vs-badge-col">
                      <span className="vs-circle">VS</span>
                    </div>
                  )}
                  <div className={`arena-side ${idx === 0 ? 'side-a' : 'side-b'}`}>
                    <div className="kicker">{vp.stance}</div>
                    {vp.quote && <blockquote className="editorial-quote">{vp.quote}</blockquote>}
                    <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
                      {renderHighlightedText(vp.argument)}
                    </p>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </section>

          <section className="skim-card">
            <div className="zen-chapter-head" style={{ marginBottom: '10px' }}>
              <span className="kicker">这件事与你何干</span>
              <span className="epistemic-pill prediction">行动参考</span>
            </div>
            <div className="impact-you-card" style={{ marginTop: 0, marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: 'var(--accent-primary)', marginBottom: '6px', fontSize: '0.9rem' }}>
                <UserCheck size={16} />
                对普通人的直接影响
              </div>
              <p style={{ margin: 0, fontSize: '0.96rem', lineHeight: 1.75 }}>
                {renderHighlightedText(sec.impacts.individuals)}
              </p>
            </div>
            {sec.futureOutlook.scenarios[0] && (
              <div className="scenario-card" style={{ marginBottom: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                  <strong style={{ fontSize: '0.96rem' }}>{sec.futureOutlook.scenarios[0].scenario}</strong>
                  <span className="epistemic-pill prediction">
                    {sec.futureOutlook.scenarios[0].timeframe} · 可能性{sec.futureOutlook.scenarios[0].likelihood}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.68, color: 'var(--ink-secondary)' }}>
                  {renderHighlightedText(sec.futureOutlook.scenarios[0].description)}
                </p>
              </div>
            )}
          </section>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => setReadMode('full')}>
              <BookOpen size={15} />
              展开完整九章图文深读
            </button>
          </div>
        </div>
      ) : (
        /* ========================= 模式 B：手机「简悦」完整图文深读 ========================= */
        <div className={`zen-article-body font-${fontSize}`}>
          {/* 01 到底发生了什么 */}
          <section id="section-facts" className="zen-chapter">
            <div className="zen-chapter-head">
              <h2 className="zen-chapter-title">
                <span className="zen-chapter-num">01</span>
                <span>到底发生了什么</span>
              </h2>
              <span className="epistemic-pill fact">已证实事实</span>
            </div>

            <div className="chapter-takeaway-strip">
              <strong>一句话脉络：</strong>
              {renderHighlightedText(article.summary)}
            </div>

            {splitMobileParagraphs(sec.whatHappened.lead).map((para, idx) => (
              <p key={idx}>{renderHighlightedText(para)}</p>
            ))}

            <div className="facts-card-grid">
              {sec.whatHappened.keyFacts.map((fact, idx) => (
                <div key={idx} className="fact-numbered-card">
                  <span className="fact-big-num">0{idx + 1}</span>
                  <div style={{ fontSize: '0.94em', lineHeight: 1.72 }}>
                    {renderHighlightedText(fact)}
                  </div>
                </div>
              ))}
            </div>

            {visualsAt('after_facts').map((v, i) => (
              <EditorialVisualBlock key={`af-${i}`} visual={v} article={article} />
            ))}
          </section>

          {/* 02 完整来龙去脉 */}
          <section id="section-timeline" className="zen-chapter">
            <div className="zen-chapter-head">
              <h2 className="zen-chapter-title">
                <span className="zen-chapter-num">02</span>
                <span>完整来龙去脉</span>
              </h2>
              <span className="epistemic-pill fact">关键转折</span>
            </div>

            <div className="editorial-timeline">
              {sec.timeline.map((node, idx) => {
                const ep = node.epistemic ? EPISTEMIC_META[node.epistemic] : null;
                return (
                  <div key={idx} className={`timeline-node ${node.significance || ''}`}>
                    <span className="timeline-dot" aria-hidden="true" />
                    <div className="timeline-date">
                      <span>{node.date}</span>
                      {node.significance && (
                        <span className={`bucket-badge ${node.significance === 'turning_point' ? 'adjacent' : ''}`}>
                          {SIGNIFICANCE_LABELS[node.significance] || node.significance}
                        </span>
                      )}
                      {ep && <span className={`epistemic-pill ${ep.className}`}>{ep.label}</span>}
                    </div>
                    <h3 className="timeline-title">{node.title}</h3>
                    <p className="timeline-desc">{renderHighlightedText(node.description)}</p>
                  </div>
                );
              })}
            </div>

            {visualsAt('after_timeline').map((v, i) => (
              <EditorialVisualBlock key={`at-${i}`} visual={v} article={article} />
            ))}
          </section>

          {/* 03 深层原因 */}
          <section id="section-causes" className="zen-chapter">
            <div className="zen-chapter-head">
              <h2 className="zen-chapter-title">
                <span className="zen-chapter-num">03</span>
                <span>背后的深层推手</span>
              </h2>
              <span className="epistemic-pill analysis">分析观点</span>
            </div>

            <div className="causes-stack">
              {sec.deepCauses.map((cause, idx) => (
                <div key={idx} className="cause-block">
                  <div className="cause-head">
                    <h4>
                      <span style={{ color: 'var(--accent-primary)', marginRight: '6px' }}>0{idx + 1}</span>
                      {cause.factor}
                    </h4>
                    {cause.stakeholder && <span className="bucket-badge">关键方：{cause.stakeholder}</span>}
                  </div>
                  {splitMobileParagraphs(cause.explanation).map((para, pIdx) => (
                    <p key={pIdx} style={{ margin: pIdx === 0 ? '0 0 0.6em' : 0, fontSize: '0.94em', color: 'var(--ink-secondary)' }}>
                      {renderHighlightedText(para)}
                    </p>
                  ))}
                </div>
              ))}
            </div>

            {visualsAt('after_causes').map((v, i) => (
              <EditorialVisualBlock key={`ac-${i}`} visual={v} article={article} />
            ))}
          </section>

          {/* 中场呼吸金句 */}
          {featuredQuote && (
            <aside className="editorial-interlude" aria-label="核心金句">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <span className="kicker">一句点破</span>
                <button
                  type="button"
                  className="btn btn-subtle btn-sm"
                  onClick={() =>
                    setQuoteCardTarget({
                      text: featuredQuote.text,
                      source: `${featuredQuote.stance} · ${featuredQuote.holder}`
                    })
                  }
                >
                  <Sparkles size={13} />
                  做金句图
                </button>
              </div>
              <blockquote className="editorial-interlude-quote">{featuredQuote.text}</blockquote>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                —— {featuredQuote.stance} · {featuredQuote.holder}
              </div>
            </aside>
          )}

          {/* 04 多方观点 */}
          <section id="section-perspectives" className="zen-chapter" style={{ borderTop: 'none', paddingTop: '6px' }}>
            <div className="zen-chapter-head">
              <h2 className="zen-chapter-title">
                <span className="zen-chapter-num">04</span>
                <span>正反交锋怎么看</span>
              </h2>
              <span className="epistemic-pill analysis">多方立场</span>
            </div>

            <div className="chapter-takeaway-strip">
              <strong>争议核心：</strong>
              {renderHighlightedText(sec.perspectives.controversySummary)}
            </div>

            <div className="vs-arena-grid">
              {sec.perspectives.viewpoints.slice(0, 2).map((vp, idx) => {
                const isOpen = Boolean(expandedEvidence[idx]);
                return (
                  <React.Fragment key={idx}>
                    {idx === 1 && (
                      <div className="vs-badge-col">
                        <span className="vs-circle">VS</span>
                      </div>
                    )}
                    <div className={`arena-side ${idx === 0 ? 'side-a' : 'side-b'}`}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="kicker">{vp.stance}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{vp.holder}</span>
                      </div>
                      {vp.quote && <blockquote className="editorial-quote">{vp.quote}</blockquote>}
                      <p style={{ margin: 0, fontSize: '0.94em' }}>{renderHighlightedText(vp.argument)}</p>

                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ alignSelf: 'flex-start', paddingLeft: 0, color: 'var(--accent-primary)' }}
                        onClick={() => setExpandedEvidence((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                      >
                        {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        {isOpen ? '收起支撑证据' : '查看支撑证据'}
                      </button>

                      {isOpen && (
                        <div
                          style={{
                            padding: '10px 12px',
                            background: 'var(--bg-page)',
                            border: '1px solid var(--border-hairline)',
                            borderRadius: 'var(--radius-sm)',
                            fontSize: '0.84rem',
                            lineHeight: 1.65,
                            color: 'var(--ink-secondary)'
                          }}
                        >
                          <strong>关键证据：</strong>
                          {renderHighlightedText(vp.evidence)}
                        </div>
                      )}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>

            {visualsAt('after_perspectives').map((v, i) => (
              <EditorialVisualBlock key={`ap-${i}`} visual={v} article={article} />
            ))}
          </section>

          {/* 05 深度盘点与数据 */}
          <section id="section-highlights" className="zen-chapter">
            <div className="zen-chapter-head">
              <h2 className="zen-chapter-title">
                <span className="zen-chapter-num">05</span>
                <span>容易忽略的细节</span>
              </h2>
              <span className="epistemic-pill analysis">关键洞察</span>
            </div>

            <div className="facts-card-grid" style={{ marginTop: 0 }}>
              {sec.deepHighlights.items.map((item, idx) => (
                <div key={idx} className="fact-numbered-card">
                  <span className="fact-big-num">0{idx + 1}</span>
                  <div>
                    <h4 style={{ margin: '0 0 5px', fontSize: '1rem', fontWeight: 700, lineHeight: 1.4 }}>
                      {item.title}
                    </h4>
                    <p style={{ margin: 0, fontSize: '0.92em', color: 'var(--ink-secondary)' }}>
                      {renderHighlightedText(item.detail)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* 清晰上下排布的数据对比条 */}
            {sec.deepHighlights.chart ? (
              <div className="article-chart-box">
                <div className="kicker">核心数据对比</div>
                <h4 style={{ margin: '4px 0 4px', fontSize: '1.04rem', fontWeight: 700 }}>
                  {sec.deepHighlights.chart.title}
                </h4>
                {sec.deepHighlights.chart.subtitle && (
                  <p style={{ margin: '0 0 8px', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                    {sec.deepHighlights.chart.subtitle}
                  </p>
                )}
                {sec.deepHighlights.chart.data.map((pt) => (
                  <div key={pt.label} className="chart-row">
                    <div className="chart-row-head">
                      <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{pt.label}</span>
                      <strong style={{ color: 'var(--accent-primary)' }}>
                        {pt.value}
                        {pt.unit || ''}
                      </strong>
                    </div>
                    <div className="chart-bar-bg">
                      <div
                        className="chart-bar-fg"
                        style={{ width: `${Math.max(6, (Math.abs(pt.value) / maxChartVal) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
                {sec.deepHighlights.chart.sourceNote && (
                  <p style={{ margin: '10px 0 0', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                    {sec.deepHighlights.chart.sourceNote}
                  </p>
                )}
              </div>
            ) : (
              <div className="article-chart-box">
                <div className="kicker">本篇维度评估</div>
                {autoProfileMetrics.map((pt) => (
                  <div key={pt.label} className="chart-row">
                    <div className="chart-row-head">
                      <span style={{ fontWeight: 600 }}>{pt.label}</span>
                      <strong style={{ color: 'var(--accent-primary)' }}>
                        {pt.value}
                        {pt.unit}
                      </strong>
                    </div>
                    <div className="chart-bar-bg">
                      <div className="chart-bar-fg" style={{ width: `${Math.min(100, pt.value)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {visualsAt('after_highlights').map((v, i) => (
              <EditorialVisualBlock key={`ah-${i}`} visual={v} article={article} />
            ))}
          </section>

          {/* 06 影响分析：与你何干 */}
          <section id="section-impacts" className="zen-chapter">
            <div className="zen-chapter-head">
              <h2 className="zen-chapter-title">
                <span className="zen-chapter-num">06</span>
                <span>这件事与你何干</span>
              </h2>
              <span className="epistemic-pill analysis">三层影响</span>
            </div>

            {/* 把最关心的「对普通人」直接放最前面！ */}
            <div className="impact-you-card" style={{ marginTop: 0, marginBottom: '12px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.92rem',
                  fontWeight: 800,
                  color: 'var(--accent-primary)',
                  marginBottom: '6px'
                }}
              >
                <UserCheck size={16} />
                对普通人的直接影响
              </div>
              <p style={{ margin: 0, fontSize: '0.96em', lineHeight: 1.8, color: 'var(--ink-primary)' }}>
                {renderHighlightedText(sec.impacts.individuals)}
              </p>
            </div>

            <div className="impacts-grid-stack">
              <div className="impact-pane">
                <h4>
                  <Building2 size={15} />
                  对行业的影响
                </h4>
                <p>{renderHighlightedText(sec.impacts.industry)}</p>
              </div>
              <div className="impact-pane">
                <h4>
                  <Globe2 size={15} />
                  对社会的影响
                </h4>
                <p>{renderHighlightedText(sec.impacts.society)}</p>
              </div>
            </div>

            {visualsAt('after_impacts').map((v, i) => (
              <EditorialVisualBlock key={`ai-${i}`} visual={v} article={article} />
            ))}
          </section>

          {/* 07 未来展望 */}
          <section id="section-outlook" className="zen-chapter">
            <div className="zen-chapter-head">
              <h2 className="zen-chapter-title">
                <span className="zen-chapter-num">07</span>
                <span>未来可能怎么走</span>
              </h2>
              <span className="epistemic-pill prediction">预测展望</span>
            </div>

            {sec.futureOutlook.scenarios.map((sc, idx) => {
              const pct = LIKELIHOOD_PERCENT[sc.likelihood] ?? 45;
              return (
                <div key={idx} className="scenario-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>{sc.scenario}</h4>
                    <span className="epistemic-pill prediction">
                      {sc.timeframe} · 可能性{sc.likelihood}
                    </span>
                  </div>
                  <div className="prob-meter-wrap" aria-label={`发生可能性：${sc.likelihood}`}>
                    <div className="prob-meter-track">
                      <div className="prob-meter-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <p style={{ margin: '0 0 8px', fontSize: '0.93em', color: 'var(--ink-secondary)' }}>
                    {renderHighlightedText(sc.description)}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                    <strong>关键变数：</strong>
                    {sc.uncertainties}
                  </p>
                </div>
              );
            })}

            {sec.futureOutlook.keyUncertainties.length > 0 && (
              <div className="cause-block">
                <div className="kicker" style={{ marginBottom: '6px' }}>
                  仍需继续观察的变数
                </div>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.9em', color: 'var(--ink-secondary)' }}>
                  {sec.futureOutlook.keyUncertainties.map((u, idx) => (
                    <li key={idx} style={{ marginBottom: '5px' }}>
                      {u}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {sec.evidenceBoundaryNote && (
              <div className="boundary-callout">
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700, marginBottom: '4px', color: 'var(--ink-primary)' }}>
                  <Info size={14} />
                  信息边界说明
                </div>
                {sec.evidenceBoundaryNote}
              </div>
            )}

            {visualsAt('after_outlook').map((v, i) => (
              <EditorialVisualBlock key={`ao-${i}`} visual={v} article={article} />
            ))}
          </section>

          {/* 08 信息来源 */}
          <section id="section-sources" className="zen-chapter">
            <div className="zen-chapter-head">
              <h2 className="zen-chapter-title">
                <span className="zen-chapter-num">08</span>
                <span>可查证信息来源</span>
              </h2>
              <span className="epistemic-pill fact">{article.sources.length} 份一手信源</span>
            </div>

            <ul className="sources-list">
              {article.sources.map((src, idx) => (
                <li key={idx} className="source-item">
                  <a href={src.url} target="_blank" rel="noreferrer" className="source-link">
                    {src.title}
                    <ArrowUpRight size={14} style={{ display: 'inline', marginLeft: '4px' }} />
                  </a>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    <span>
                      {src.publisher} · {SOURCE_TYPE_LABELS[src.type] || src.type}
                    </span>
                    <span className="bucket-badge">可靠度 {src.reliabilityScore} 分</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* 文末反馈 + 探索相关主题 + 杂志无缝翻页条 */}
          <section className="zen-chapter">
            <div className="panel-block" style={{ marginBottom: 0 }}>
              <div className="kicker" style={{ marginBottom: '4px' }}>
                这篇对你有帮助吗？
              </div>
              <p className="panel-desc" style={{ marginBottom: '10px' }}>
                点一下即可训练你的私人推荐引擎，明天会按你的偏好自动调整选题。
              </p>

              <FeedbackActions
                articleId={article.id}
                topic={article.topic}
                initialState={userState}
                recommendation={recommendation}
                onStateChange={(next) =>
                  setDetail((prev) => (prev ? { ...prev, userState: { ...prev.userState, ...next } } : prev))
                }
              />

              <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-subtle btn-sm"
                  onClick={() => setShowExplore((v) => !v)}
                >
                  <Compass size={14} />
                  {showExplore ? '收起相关延伸' : '探索相关跨界主题'}
                </button>
                <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                  {article.tags.slice(0, 3).join(' · ')}
                </span>
              </div>

              {showExplore && (
                <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {related.relatedTopics.map((rt) => (
                    <Link
                      key={rt.topic}
                      to={`/?topic=${encodeURIComponent(rt.topic)}`}
                      style={{
                        padding: '10px 12px',
                        border: '1px solid var(--border-hairline)',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-page)'
                      }}
                    >
                      <div className="kicker">{rt.topic}</div>
                      <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                        {rt.relation}
                      </p>
                    </Link>
                  ))}
                  {related.relatedArticles.map((ra) => (
                    <Link
                      key={ra.id}
                      to={`/article/${ra.id}`}
                      style={{
                        padding: '10px 12px',
                        border: '1px solid var(--border-hairline)',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-page)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                        【{ra.topic}】{ra.title}
                      </span>
                      <ArrowUpRight size={15} style={{ flexShrink: 0 }} />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* 本期杂志无缝翻页条 */}
            {issueNavigation && issueNavigation.totalInIssue > 0 && (
              <nav className="issue-pager-spread" aria-label="本期杂志翻页导航">
                <div className="issue-pager-top">
                  <span className="kicker">今日阅读进度</span>
                  {issueNavigation.currentIndex > 0 && (
                    <div className="issue-step-dots">
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-primary)', marginRight: '4px' }}>
                        {issueNavigation.currentIndex} / {issueNavigation.totalInIssue}
                      </span>
                      {Array.from({ length: issueNavigation.totalInIssue }).map((_, i) => (
                        <span
                          key={i}
                          className={`issue-step-dot ${i + 1 <= issueNavigation.currentIndex ? 'filled' : ''}`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {issueNavigation.next ? (
                  <Link to={`/article/${issueNavigation.next.id}`} className="issue-next-card">
                    <div className="editorial-photo-frame issue-next-thumb">
                      <EditorialImage
                        src={issueNavigation.next.coverImage}
                        alt={issueNavigation.next.title}
                        topic={issueNavigation.next.topic}
                        loading="lazy"
                      />
                    </div>
                    <div className="issue-next-copy">
                      <span className="kicker">
                        下一篇 · {issueNavigation.next.topic}
                      </span>
                      <h4>{issueNavigation.next.title}</h4>
                      <p>{issueNavigation.next.summary}</p>
                      <div className="issue-next-cta">
                        <span>继续读下一篇（约 {issueNavigation.next.readingTimeMinutes} 分钟）</span>
                        <ArrowRight size={15} />
                      </div>
                    </div>
                  </Link>
                ) : (
                  <div>
                    <div className="kicker">今日阅读完成</div>
                    <h4 style={{ margin: '6px 0', fontSize: '1.12rem', fontWeight: 700 }}>
                      今日精选已全部翻完，可以安心收起手机了
                    </h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                      <Link to="/archive" className="btn btn-primary btn-sm">
                        看往期日报
                      </Link>
                      <Link to="/interests" className="btn btn-subtle btn-sm">
                        查看本周复盘
                      </Link>
                    </div>
                  </div>
                )}

                {issueNavigation.prev && (
                  <div className="issue-prev-bar">
                    <Link to={`/article/${issueNavigation.prev.id}`} className="issue-prev-link">
                      <ArrowLeft size={14} />
                      <span>上一篇：{issueNavigation.prev.title}</span>
                    </Link>
                  </div>
                )}
              </nav>
            )}
          </section>
        </div>
      )}

      {/* 固定底部单手操作栏（永远触手可及，不遮挡、不溢出） */}
      <div className="reader-bottom-bar" role="toolbar" aria-label="单手阅读操作栏">
        <div className="reader-bottom-inner">
          <div className="reader-bar-group">
            {readMode === 'full' && (
              <button type="button" className="reader-bar-btn" onClick={() => setShowTocDrawer(true)}>
                <List size={15} />
                <span>目录 {readProgress}%</span>
              </button>
            )}
            <button
              type="button"
              className={`reader-bar-btn ${readMode === 'skim' ? 'active' : ''}`}
              onClick={() => setReadMode((m) => (m === 'full' ? 'skim' : 'full'))}
            >
              <Zap size={14} />
              <span>{readMode === 'skim' ? '完整读' : '速览'}</span>
            </button>
          </div>

          <div className="reader-bar-group">
            <button
              type="button"
              className={`reader-bar-btn icon-only ${userState.liked ? 'active' : ''}`}
              disabled={dockFeedbackBusy}
              onClick={() => void handleQuickDockFeedback('like')}
              aria-label="感兴趣"
            >
              <ThumbsUp size={15} />
            </button>
            <button
              type="button"
              className={`reader-bar-btn icon-only ${userState.disliked ? 'active' : ''}`}
              disabled={dockFeedbackBusy}
              onClick={() => void handleQuickDockFeedback('dislike')}
              aria-label="不感兴趣"
            >
              <ThumbsDown size={15} />
            </button>
            <button
              type="button"
              className={`reader-bar-btn icon-only ${userState.bookmarked ? 'active' : ''}`}
              disabled={dockFeedbackBusy}
              onClick={() => void handleQuickDockFeedback('bookmark')}
              aria-label="收藏本篇"
            >
              <Bookmark size={15} fill={userState.bookmarked ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              className="reader-bar-btn icon-only"
              onClick={() => setShowShareSheet(true)}
              aria-label="分享专题"
            >
              <Share2 size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* 手机底部滑出抽屉 1：章节目录快跳 */}
      {showTocDrawer && (
        <div
          className="mag-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="章节快捷目录"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowTocDrawer(false);
          }}
        >
          <div className="mag-modal-sheet">
            <div className="sheet-handle" />
            <div className="mag-modal-header">
              <strong style={{ fontSize: '0.96rem' }}>章节快跳（已读 {readProgress}%）</strong>
              <button type="button" className="icon-circle-btn" onClick={() => setShowTocDrawer(false)} aria-label="关闭目录">
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '12px 16px 20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {tocItems.map((it) => (
                <a
                  key={it.href}
                  href={it.href}
                  onClick={() => setShowTocDrawer(false)}
                  style={{
                    padding: '11px 14px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-hairline)',
                    background: 'var(--bg-page)',
                    fontSize: '0.92rem',
                    fontWeight: 600
                  }}
                >
                  {it.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 手机底部滑出抽屉 2：Aa 简悦排版与六色换肤设置 */}
      {showReaderSettings && (
        <div
          className="mag-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="阅读字体与纸面风格设置"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowReaderSettings(false);
          }}
        >
          <div className="mag-modal-sheet">
            <div className="sheet-handle" />
            <div className="mag-modal-header">
              <strong style={{ fontSize: '0.96rem' }}>简悦阅读设置</strong>
              <button type="button" className="icon-circle-btn" onClick={() => setShowReaderSettings(false)} aria-label="关闭设置">
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '16px 18px 24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-muted)', marginBottom: '8px' }}>
                  正文字号
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  {[
                    { id: 'sm' as const, label: '紧凑 15.5' },
                    { id: 'md' as const, label: '标准 17' },
                    { id: 'lg' as const, label: '大字 19' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`btn ${fontSize === opt.id ? 'btn-primary' : 'btn-subtle'} btn-sm`}
                      onClick={() => setFontSize(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-muted)', marginBottom: '8px' }}>
                  纸面配色（白天 / 夜间护眼）
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                  {themes.map((t) => {
                    const active = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`quick-theme-chip ${active ? 'active' : ''}`}
                        style={{ justifyContent: 'flex-start', padding: '10px 12px', borderRadius: 'var(--radius-sm)' }}
                        onClick={() => void setTheme(t.id as ThemeId)}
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
          </div>
        </div>
      )}

      {/* 手机底部滑出抽屉 3：分享与生成杂志金句卡片 */}
      {showShareSheet && (
        <div
          className="mag-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="分享专题"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowShareSheet(false);
          }}
        >
          <div className="mag-modal-sheet">
            <div className="sheet-handle" />
            <div className="mag-modal-header">
              <strong style={{ fontSize: '0.96rem' }}>分享这篇深度专题</strong>
              <button type="button" className="icon-circle-btn" onClick={() => setShowShareSheet(false)} aria-label="关闭分享">
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '16px 18px 24px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setShowShareSheet(false);
                  setQuoteCardTarget({
                    text: featuredQuote?.text || article.whatsappHook || article.summary,
                    source: featuredQuote?.holder
                  });
                }}
              >
                <Sparkles size={16} />
                生成高清杂志金句分享图
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`【${article.topic}】${article.title}\n${article.whatsappHook || article.summary}\n${window.location.href}`)}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-subtle"
              >
                <Share2 size={16} />
                直接转发到 WhatsApp
              </a>
              <button
                type="button"
                className="btn btn-subtle"
                onClick={() => void handleCopyShareUrl()}
              >
                {copiedUrl ? <Check size={16} /> : <Copy size={16} />}
                {copiedUrl ? '链接已复制' : '复制本篇永久链接'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 高清杂志金句分享卡片弹窗 */}
      <QuoteCardModal
        open={Boolean(quoteCardTarget)}
        onClose={() => setQuoteCardTarget(null)}
        article={article}
        quoteText={quoteCardTarget?.text || ''}
        quoteSource={quoteCardTarget?.source}
      />
    </article>
  );
};
