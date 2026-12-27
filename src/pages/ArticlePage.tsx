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
  Layers,
  List,
  MessageSquarePlus,
  Moon,
  Share2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  X,
  Zap
} from 'lucide-react';
import type { Article, ArticleVisual, ThemeId } from '@shared/types';
import { buildEnrichedArticleVisuals, resolveSmartCoverImage } from '@shared/visualEnricher';
import { api, type ArticleDetailResponse } from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { renderHighlightedText, splitMobileParagraphs } from '@/lib/editorialHighlight';
import { EditorialImage } from '@/components/EditorialImage';
import { EditorialVisualBlock } from '@/components/EditorialVisualBlock';
import { ArticleVideoSection } from '@/components/ArticleVideoSection';
import { AudioBriefPlayer } from '@/components/AudioBriefPlayer';
import { FeedbackActions } from '@/components/FeedbackActions';
import { QuoteCardModal } from '@/components/QuoteCardModal';

const SOURCE_TYPE_LABELS: Record<string, string> = {
  official: '官方资料',
  academic: '学术研究',
  media: '主流媒体',
  report: '权威报告',
  reference: '延伸参考'
};

const SIGNIFICANCE_LABELS: Record<string, string> = {
  origin: '起点',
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

/** 截断提取第一句核心主旨，让「重点图文模式」一眼抓重点、不被长段落淹没 */
function extractFirstSentence(text: string, maxChars = 68): { head: string; hasMore: boolean } {
  const clean = text.trim();
  const m = clean.match(/^[^。！？]+[。！？]/);
  if (m && m[0].length <= maxChars + 18 && m[0].length < clean.length - 6) {
    return { head: m[0], hasMore: true };
  }
  if (clean.length > maxChars) {
    return { head: `${clean.slice(0, maxChars)}…`, hasMore: true };
  }
  return { head: clean, hasMore: false };
}

function pickFeaturedQuote(article: Article): { text: string; holder: string; stance: string } {
  const withQuote = article.sections.perspectives.viewpoints.find((v) => v.quote && v.quote.trim());
  if (withQuote && withQuote.quote) {
    return { text: withQuote.quote, holder: withQuote.holder, stance: withQuote.stance };
  }
  return {
    text: `「${article.whatsappHook || article.summary}」`,
    holder: '晨刊编辑部提炼',
    stance: article.topic
  };
}

const SCROLL_STORAGE_KEY = 'folio_muse_scroll_resume_v1';

function readSavedScrollRatio(articleId: string): number {
  try {
    const raw = window.localStorage.getItem(SCROLL_STORAGE_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, number>;
    return typeof map[articleId] === 'number' ? map[articleId] : 0;
  } catch {
    return 0;
  }
}

function writeSavedScrollRatio(articleId: string, ratio: number): void {
  try {
    const raw = window.localStorage.getItem(SCROLL_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    if (ratio >= 0.16 && ratio <= 0.92) {
      map[articleId] = Number(ratio.toFixed(3));
    } else if (ratio > 0.92) {
      delete map[articleId];
    }
    window.localStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function buildMuseFollowUpQuestions(article: Article): string[] {
  const topCause = article.sections.deepCauses[0]?.factor || '核心驱动因素';
  const topScenario = article.sections.futureOutlook.scenarios[0]?.scenario || '未来趋势';
  return [
    `Muse，我刚读完《${article.title}》，请帮我用 3 个具体生活/工作案例展开讲讲「${article.subtopics[0] || article.topic}」对普通人最实在的机会或避坑建议。`,
    `Muse，针对《${article.title}》提到的「${topCause}」，过去一周全球有没有最新的进展数据或反面声音？`,
    `Muse，关于《${article.title}》的未来情景「${topScenario}」，如果我想持续追踪这件事，接下来 3 个月最值得盯着哪两个信号？`
  ];
}

export const ArticlePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { theme, setTheme, autoSystemDark, setAutoSystemDark, themes } = useTheme();

  const [detail, setDetail] = useState<ArticleDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [resumePromptRatio, setResumePromptRatio] = useState<number>(0);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedPromptIdx, setCopiedPromptIdx] = useState<number | null>(null);
  const [showExplore, setShowExplore] = useState(false);

  // 三档阅读模式：默认「30秒简报（1屏看完，零压迫感！）」/「60秒图卡」/「完整深度版」
  const [viewMode, setViewMode] = useState<'brief' | 'cards' | 'deep'>('brief');
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('folio-muse-font-size') : null;
    return saved === 'sm' || saved === 'lg' ? saved : 'md';
  });
  const [expandedBlocks, setExpandedBlocks] = useState<Record<string, boolean>>({});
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
    setExpandedBlocks({});
    setShowTocDrawer(false);
    setShowReaderSettings(false);
    setShowShareSheet(false);
    setResumePromptRatio(readSavedScrollRatio(id));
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
      if (ratio > 0.12) setResumePromptRatio(0);
      writeSavedScrollRatio(id, ratio);
      if (ratio > maxScrollRef.current) maxScrollRef.current = ratio;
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

  const toggleBlock = (key: string) => {
    setExpandedBlocks((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isExpanded = (key: string) => viewMode === 'deep' || Boolean(expandedBlocks[key]);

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
  const storyDeckPhotos = useMemo(() => {
    if (!detail) return [];
    const urls: string[] = [resolveSmartCoverImage(detail.article)];
    for (const v of resolvedVisuals) {
      if (v.kind === 'photo') {
        if (v.imageUrl) urls.push(v.imageUrl);
        if (v.secondaryImageUrl) urls.push(v.secondaryImageUrl);
        if (v.tertiaryImageUrl) urls.push(v.tertiaryImageUrl);
      }
    }
    return urls;
  }, [detail, resolvedVisuals]);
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

  const turningPoint =
    sec.timeline.find((t) => t.significance === 'turning_point') || sec.timeline[sec.timeline.length - 1];

  // 为「60 秒横滑图卡（小红书式翻页）」组装 5 张满图高重点卡片
  const storyDeckCards = [
    {
      step: '01 / 05 · 核心结论',
      photo: storyDeckPhotos[0],
      headline: article.whatsappHook || article.summary,
      sub: sec.whatHappened.keyFacts[0] || ''
    },
    {
      step: '02 / 05 · 关键事实',
      photo: storyDeckPhotos[1] || storyDeckPhotos[0],
      headline: sec.whatHappened.keyFacts[1] || sec.whatHappened.keyFacts[0],
      sub: sec.whatHappened.keyFacts[2] || sec.whatHappened.lead.slice(0, 66)
    },
    {
      step: `03 / 05 · 关键转折 (${turningPoint?.date || '近期'})`,
      photo: storyDeckPhotos[2] || storyDeckPhotos[0],
      headline: turningPoint?.title || sec.deepCauses[0]?.factor || '',
      sub: extractFirstSentence(turningPoint?.description || sec.deepCauses[0]?.explanation || '', 66).head
    },
    {
      step: '04 / 05 · 最犀利交锋',
      photo: storyDeckPhotos[3] || storyDeckPhotos[1] || storyDeckPhotos[0],
      headline: featuredQuote?.text || sec.perspectives.controversySummary,
      sub: sec.perspectives.controversySummary
    },
    {
      step: '05 / 05 · 与你何干',
      photo: storyDeckPhotos[4] || storyDeckPhotos[2] || storyDeckPhotos[0],
      headline: extractFirstSentence(sec.impacts.individuals, 68).head,
      sub: sec.futureOutlook.scenarios[0]
        ? `未来走向（${sec.futureOutlook.scenarios[0].timeframe}）：${sec.futureOutlook.scenarios[0].scenario}`
        : ''
    }
  ];

  const museQuestions = buildMuseFollowUpQuestions(article);

  const handleCopyMuseQuestion = async (q: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(q);
      setCopiedPromptIdx(idx);
      window.setTimeout(() => setCopiedPromptIdx(null), 2200);
    } catch {
      // ignore
    }
  };

  const handleResumeReading = () => {
    const doc = document.documentElement;
    const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
    window.scrollTo({ top: Math.round(scrollable * resumePromptRatio), behavior: 'smooth' });
    setResumePromptRatio(0);
  };

  const tocItems = [
    { href: '#section-video', label: '🎬 现场实拍视频与双图' },
    { href: '#section-timeline', label: '01 来龙去脉（横滑卡片）' },
    { href: '#section-causes', label: '02 为什么会这样' },
    { href: '#section-perspectives', label: '03 两派怎么吵' },
    { href: '#section-impacts', label: '04 核心数据与你何干' },
    { href: '#section-outlook', label: '05 未来走向与来源' }
  ];

  const issueLabel =
    issueNavigation && issueNavigation.currentIndex > 0
      ? `${article.topic} · 第 ${issueNavigation.currentIndex}/${issueNavigation.totalInIssue} 篇`
      : article.topic;

  return (
    <article>
      <div className="reading-progress-bar" style={{ width: `${readProgress}%` }} />

      {/* iPhone 极简 52px 毛玻璃顶栏 */}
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

      {showAudioPlayer && (
        <div style={{ marginTop: '12px' }}>
          <AudioBriefPlayer article={article} onClose={() => setShowAudioPlayer(false)} />
        </div>
      )}

      {/* 第 0 屏：简洁标题 + 满宽封面 */}
      <header className="zen-article-header" style={{ paddingBottom: '10px' }}>
        <div className="zen-meta-badges">
          <span className="kicker">{article.topic}</span>
          <span>{formatShortArticleDate(article.date)}</span>
          <span>·</span>
          <span>30 秒简报 / 完整深读</span>
          {article.isDemo && <span className="demo-ribbon">演示</span>}
        </div>
        <h1 className="zen-article-title">{article.title}</h1>
      </header>

      <figure className="zen-cover-figure" style={{ marginBottom: '16px' }}>
        <div className="zen-cover-frame">
          <EditorialImage
            src={resolveSmartCoverImage(article)}
            alt={article.title}
            topic={article.topic}
          />
        </div>
      </figure>

      {/* 断点续读轻提示条（返回半读文章时一键跳回上次位置） */}
      {resumePromptRatio >= 0.16 && (
        <div className="resume-toast-bar" role="status">
          <button type="button" className="resume-toast-btn" onClick={handleResumeReading}>
            上次看到 {Math.round(resumePromptRatio * 100)}% · 点此继续阅读
          </button>
          <button
            type="button"
            className="resume-toast-close"
            onClick={() => setResumePromptRatio(0)}
            aria-label="关闭续读提示"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* 三档阅读模式切换：默认 30 秒简报（绝不砸长文字！）/ 60 秒图卡 / 展开深度详情 */}
      <div className="mode-switch-bar mode-switch-three" role="tablist" aria-label="切换阅读详略">
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'brief'}
          className={`mode-switch-tab ${viewMode === 'brief' ? 'active' : ''}`}
          onClick={() => setViewMode('brief')}
        >
          <Zap size={14} />
          <span>30秒简报</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'cards'}
          className={`mode-switch-tab ${viewMode === 'cards' ? 'active' : ''}`}
          onClick={() => setViewMode('cards')}
        >
          <Layers size={14} />
          <span>60秒图卡</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'deep'}
          className={`mode-switch-tab ${viewMode === 'deep' ? 'active' : ''}`}
          onClick={() => setViewMode('deep')}
        >
          <BookOpen size={14} />
          <span>完整详情</span>
        </button>
      </div>

      {/* ⚡ 默认视图：1 屏「30 秒极简简报卡」（只放 3 句大白话 + 一键听语音 + 真实对题视频，绝不糊屏！） */}
      {viewMode === 'brief' && (
        <div>
          <section className="brief-30s-card" aria-label="30秒极简简报">
            <button
              type="button"
              className="brief-audio-cta"
              onClick={() => setShowAudioPlayer((v) => !v)}
            >
              <Headphones size={17} />
              <span>{showAudioPlayer ? '收起语音播报器' : '懒得看字？点此 30 秒语音讲给你听'}</span>
            </button>

            <div className="brief-3-rows">
              <div className="brief-point-row">
                <span className="brief-point-label">01 发生啥了</span>
                <p className="brief-point-text">
                  {renderHighlightedText(article.whatsappHook || extractFirstSentence(article.summary, 64).head)}
                </p>
              </div>

              <div className="brief-point-row">
                <span className="brief-point-label">02 最关键的一点</span>
                <p className="brief-point-text">
                  {renderHighlightedText(extractFirstSentence(sec.whatHappened.keyFacts[0] || article.summary, 62).head)}
                </p>
              </div>

              <div className="brief-point-row">
                <span className="brief-point-label">03 跟你有啥关系</span>
                <p className="brief-point-text">
                  {renderHighlightedText(extractFirstSentence(sec.impacts.individuals, 68).head)}
                </p>
              </div>
            </div>
          </section>

          {/* 仅有真实对题视频时展示，绝不强凑不相关视频 */}
          <ArticleVideoSection article={article} />

          {/* 按需展开长详情按钮：真感兴趣才点，平时 1 屏看完直接翻下一条！ */}
          <button
            type="button"
            className="expand-deep-cta-card"
            onClick={() => setViewMode('deep')}
          >
            <BookOpen size={17} />
            <span>对这条很有兴趣 · 展开完整来龙去脉与多方观点 ↓</span>
          </button>

          {/* 极简点赞反馈 + 下一条简报翻页 */}
          <div className="panel-block" style={{ boxShadow: 'var(--card-shadow)', padding: '14px' }}>
            <FeedbackActions
              articleId={article.id}
              topic={article.topic}
              initialState={userState}
              recommendation={recommendation}
              compact
              onStateChange={(next) =>
                setDetail((prev) => (prev ? { ...prev, userState: { ...prev.userState, ...next } } : prev))
              }
            />
          </div>

          {issueNavigation?.next && (
            <Link
              to={`/article/${issueNavigation.next.id}`}
              className="briefing-row-card"
              style={{ marginBottom: '20px' }}
            >
              <div className="briefing-row-main">
                <div>
                  <span className="kicker" style={{ fontSize: '0.74rem' }}>
                    下一条简报 · {issueNavigation.next.topic} →
                  </span>
                  <h4 className="briefing-row-title">{issueNavigation.next.title}</h4>
                  <p className="briefing-row-hook">{issueNavigation.next.summary}</p>
                </div>
                <div className="briefing-row-thumb">
                  <EditorialImage
                    src={issueNavigation.next.coverImage}
                    alt={issueNavigation.next.title}
                    topic={issueNavigation.next.topic}
                  />
                </div>
              </div>
            </Link>
          )}
        </div>
      )}

      {/* 🃏 60 秒小红书式横滑图卡模式（每张卡 = 1 张高清大图 + 1 句大字重点） */}
      {viewMode === 'cards' && (
        <section style={{ marginBottom: '22px' }} aria-label="60秒横滑图解卡">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span className="kicker">左右划 5 张图卡，1 分钟看懂</span>
            <span className="swipe-hint-pill">左滑翻卡 →</span>
          </div>
          <div className="story-deck-carousel">
            {storyDeckCards.map((card, idx) => (
              <div key={idx} className="story-deck-card">
                <div className="story-deck-photo">
                  <EditorialImage src={card.photo} alt={card.step} topic={article.topic} />
                  <span className="m-glass-tag" style={{ position: 'absolute', left: '12px', top: '12px' }}>
                    {card.step}
                  </span>
                </div>
                <div className="story-deck-body">
                  <h3 className="story-deck-headline">{renderHighlightedText(card.headline)}</h3>
                  {card.sub && <p className="story-deck-sub">{renderHighlightedText(card.sub)}</p>}
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '14px' }}>
            <ArticleVideoSection article={article} />
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '8px' }}
            onClick={() => setViewMode('deep')}
          >
            展开完整深度详情 ↓
          </button>
        </section>
      )}

      {/* 📖 完整深度详情（只有用户主动点开「展开完整详情」才呈现，绝不默认轰炸长文字！） */}
      {viewMode === 'deep' && (
      <>
      <div id="section-video">
        <ArticleVideoSection article={article} />
        {visualsAt('after_facts').map((v, i) => (
          <EditorialVisualBlock key={`af-${i}`} visual={v} article={article} />
        ))}
      </div>

      <div className={`zen-article-body font-${fontSize}`}>
        {/* 第 2 屏：01 来龙去脉（彻底改成横向卡片滑块 + 唯一转折大字结论，不再糊满文字！） */}
        <section id="section-timeline" className="zen-chapter">
          <div className="zen-chapter-head">
            <h2 className="zen-chapter-title">
              <span className="zen-chapter-num">01</span>
              <span>事情怎么演变到今天？</span>
            </h2>
            <span className="swipe-hint-pill">左滑看 {sec.timeline.length} 步 →</span>
          </div>

          {turningPoint && (
            <div className="chapter-anchor-statement">
              关键转折（{turningPoint.date}）：{turningPoint.title}
            </div>
          )}

          {/* 横向滑卡时间轴：只占 1/3 屏高度，清清爽爽！ */}
          <div className="timeline-swipe-row" role="region" aria-label="关键时间节点">
            {sec.timeline.map((node, idx) => {
              const isTurn = node.significance === 'turning_point';
              const shortDesc = extractFirstSentence(node.description, 56);
              return (
                <div key={idx} className={`timeline-swipe-card ${isTurn ? 'is-turning' : ''}`}>
                  <div className="timeline-year-badge">
                    <span>{node.date}</span>
                    {node.significance && (
                      <span className={`bucket-badge ${isTurn ? 'core' : ''}`}>
                        {SIGNIFICANCE_LABELS[node.significance] || node.significance}
                      </span>
                    )}
                  </div>
                  <h3 className="timeline-card-title">{node.title}</h3>
                  <p className="timeline-card-desc">
                    {renderHighlightedText(viewMode === 'deep' ? node.description : shortDesc.head)}
                  </p>
                </div>
              );
            })}
          </div>

          {/* 完整事件背景默认优雅收起，想细读再点开 */}
          {!isExpanded('facts-lead') ? (
            <button type="button" className="detail-toggle-btn" onClick={() => toggleBlock('facts-lead')}>
              <span>查看完整事件背景与细节原文</span>
              <ChevronDown size={16} />
            </button>
          ) : (
            <div className="detail-expanded-box">
              {splitMobileParagraphs(sec.whatHappened.lead).map((p, idx) => (
                <p key={idx} style={{ margin: idx === 0 ? '0 0 0.75em' : 0 }}>
                  {renderHighlightedText(p)}
                </p>
              ))}
              {viewMode !== 'deep' && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ paddingLeft: 0, marginTop: '6px', color: 'var(--accent-primary)' }}
                  onClick={() => toggleBlock('facts-lead')}
                >
                  <ChevronUp size={14} /> 收起背景原文
                </button>
              )}
            </div>
          )}

          {visualsAt('after_timeline').map((v, i) => (
            <EditorialVisualBlock key={`at-${i}`} visual={v} article={article} />
          ))}
        </section>

        {/* 第 3 屏：02 为什么会这样？（大字标题抓重点 + 展开细节 + 一图看懂 + 实景图） */}
        <section id="section-causes" className="zen-chapter">
          <div className="zen-chapter-head">
            <h2 className="zen-chapter-title">
              <span className="zen-chapter-num">02</span>
              <span>背后的真正推手</span>
            </h2>
            <span className="epistemic-pill analysis">{sec.deepCauses.length} 个核心原因</span>
          </div>

          <div className="causes-stack">
            {sec.deepCauses.map((cause, idx) => {
              const key = `cause-${idx}`;
              const short = extractFirstSentence(cause.explanation, 58);
              const open = isExpanded(key);
              return (
                <div key={idx} className="cause-block">
                  <div className="cause-head">
                    <h4>
                      <span style={{ color: 'var(--accent-primary)', marginRight: '6px' }}>0{idx + 1}</span>
                      {cause.factor}
                    </h4>
                    {cause.stakeholder && <span className="bucket-badge">{cause.stakeholder}</span>}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.92em', lineHeight: 1.66, color: 'var(--ink-secondary)' }}>
                    {renderHighlightedText(open ? cause.explanation : short.head)}
                  </p>
                  {short.hasMore && viewMode !== 'deep' && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ paddingLeft: 0, marginTop: '4px', fontSize: '0.8rem', color: 'var(--accent-primary)' }}
                      onClick={() => toggleBlock(key)}
                    >
                      {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      {open ? '收起' : '展开深层逻辑'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {visualsAt('after_causes').map((v, i) => (
            <EditorialVisualBlock key={`ac-${i}`} visual={v} article={article} />
          ))}
        </section>

        {/* 中场超大金句卡（一眼定格最有冲突感的观点！） */}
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
                做成分享图
              </button>
            </div>
            <blockquote className="editorial-interlude-quote">{featuredQuote.text}</blockquote>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              —— {featuredQuote.stance} · {featuredQuote.holder}
            </div>
          </aside>
        )}

        {/* 第 4 屏：03 两派怎么吵？（大字争议结论 + VS 金句擂台 + 双图实景） */}
        <section id="section-perspectives" className="zen-chapter" style={{ borderTop: 'none', paddingTop: '6px' }}>
          <div className="zen-chapter-head">
            <h2 className="zen-chapter-title">
              <span className="zen-chapter-num">03</span>
              <span>两派在争什么？</span>
            </h2>
            <span className="epistemic-pill analysis">正反交锋</span>
          </div>

          <div className="chapter-anchor-statement">
            {renderHighlightedText(sec.perspectives.controversySummary)}
          </div>

          <div className="vs-arena-grid">
            {sec.perspectives.viewpoints.slice(0, 2).map((vp, idx) => {
              const key = `vp-${idx}`;
              const open = isExpanded(key);
              const shortArg = extractFirstSentence(vp.argument, 58);
              return (
                <React.Fragment key={idx}>
                  {idx === 1 && (
                    <div className="vs-badge-col">
                      <span className="vs-circle">VS</span>
                    </div>
                  )}
                  <div className={`arena-side ${idx === 0 ? 'side-a' : 'side-b'}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span className="kicker">{vp.stance}</span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>{vp.holder}</span>
                    </div>
                    {vp.quote && <blockquote className="editorial-quote">{vp.quote}</blockquote>}
                    <p style={{ margin: 0, fontSize: '0.92em', color: 'var(--ink-secondary)' }}>
                      {renderHighlightedText(open ? vp.argument : shortArg.head)}
                    </p>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ alignSelf: 'flex-start', paddingLeft: 0, fontSize: '0.8rem', color: 'var(--accent-primary)' }}
                      onClick={() => toggleBlock(key)}
                    >
                      {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      {open ? '收起论据与证据' : '展开详细论据与证据'}
                    </button>

                    {open && (
                      <div
                        style={{
                          padding: '10px 12px',
                          background: 'var(--bg-page)',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.84rem',
                          lineHeight: 1.65,
                          color: 'var(--ink-secondary)'
                        }}
                      >
                        <strong>支撑证据：</strong>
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

        {/* 第 5 屏：04 核心数据 + 与你何干 + 细节照 + 三联横滑画廊 */}
        <section id="section-impacts" className="zen-chapter">
          <div className="zen-chapter-head">
            <h2 className="zen-chapter-title">
              <span className="zen-chapter-num">04</span>
              <span>最关键的数据与「与你何干」</span>
            </h2>
          </div>

          {/* 最先展示：直接关系到你的高亮行动卡！ */}
          <div className="impact-you-card" style={{ marginTop: 0, marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.9rem', fontWeight: 800, color: 'var(--accent-primary)', marginBottom: '6px' }}>
              <UserCheck size={16} />
              对普通人的直接影响
            </div>
            <p style={{ margin: 0, fontSize: '1rem', fontWeight: 600, lineHeight: 1.72, color: 'var(--ink-primary)' }}>
              {renderHighlightedText(sec.impacts.individuals)}
            </p>
          </div>

          {/* 醒目大号数字对比图 */}
          {sec.deepHighlights.chart && (
            <div className="article-chart-box">
              <div className="kicker">核心数据直观对比</div>
              <h4 style={{ margin: '4px 0 4px', fontSize: '1.05rem', fontWeight: 800 }}>
                {sec.deepHighlights.chart.title}
              </h4>
              {sec.deepHighlights.chart.data.map((pt) => (
                <div key={pt.label} className="chart-row">
                  <div className="chart-row-head">
                    <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{pt.label}</span>
                    <strong style={{ fontSize: '1.06rem', color: 'var(--accent-primary)' }}>
                      {pt.value}
                      {pt.unit || ''}
                    </strong>
                  </div>
                  <div className="chart-bar-bg">
                    <div
                      className="chart-bar-fg"
                      style={{ width: `${Math.max(8, (Math.abs(pt.value) / maxChartVal) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 关键反直觉细节（极简标题先行，细节可展开） */}
          <div className="facts-card-grid">
            {sec.deepHighlights.items.map((item, idx) => {
              const key = `hl-${idx}`;
              const short = extractFirstSentence(item.detail, 54);
              const open = isExpanded(key);
              return (
                <div key={idx} className="fact-numbered-card">
                  <span className="fact-big-num">0{idx + 1}</span>
                  <div>
                    <h4 style={{ margin: '0 0 4px', fontSize: '0.98rem', fontWeight: 800, lineHeight: 1.38 }}>
                      {item.title}
                    </h4>
                    <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.62, color: 'var(--ink-secondary)' }}>
                      {renderHighlightedText(open ? item.detail : short.head)}
                    </p>
                    {short.hasMore && viewMode !== 'deep' && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ paddingLeft: 0, marginTop: '2px', fontSize: '0.78rem', color: 'var(--accent-primary)' }}
                        onClick={() => toggleBlock(key)}
                      >
                        {open ? '收起' : '展开详情 ›'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {visualsAt('after_highlights').map((v, i) => (
            <EditorialVisualBlock key={`ah-${i}`} visual={v} article={article} />
          ))}

          {/* 行业与社会宏观影响默认折叠，保持重点聚焦 */}
          {!isExpanded('macro-impacts') ? (
            <button type="button" className="detail-toggle-btn" onClick={() => toggleBlock('macro-impacts')}>
              <span>展开「对行业与社会的影响」完整分析</span>
              <ChevronDown size={16} />
            </button>
          ) : (
            <div className="impacts-grid-stack" style={{ marginTop: '10px' }}>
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
          )}

          {visualsAt('after_impacts').map((v, i) => (
            <EditorialVisualBlock key={`ai-${i}`} visual={v} article={article} />
          ))}
        </section>

        {/* 第 6 屏：05 未来走向 & 核验信源 & 下一篇 */}
        <section id="section-outlook" className="zen-chapter">
          <div className="zen-chapter-head">
            <h2 className="zen-chapter-title">
              <span className="zen-chapter-num">05</span>
              <span>接下来最可能怎么走？</span>
            </h2>
            <span className="epistemic-pill prediction">趋势展望</span>
          </div>

          {sec.futureOutlook.scenarios.map((sc, idx) => {
            const pct = LIKELIHOOD_PERCENT[sc.likelihood] ?? 45;
            const shortDesc = extractFirstSentence(sc.description, 60);
            return (
              <div key={idx} className="scenario-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>{sc.scenario}</h4>
                  <span className="epistemic-pill prediction">
                    {sc.timeframe} · 可能性{sc.likelihood}
                  </span>
                </div>
                <div className="prob-meter-wrap" aria-label={`发生可能性：${sc.likelihood}`}>
                  <div className="prob-meter-track">
                    <div className="prob-meter-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: '0.92em', lineHeight: 1.65, color: 'var(--ink-secondary)' }}>
                  {renderHighlightedText(viewMode === 'deep' ? sc.description : shortDesc.head)}
                </p>
              </div>
            );
          })}

          {sec.evidenceBoundaryNote && (
            <div className="boundary-callout">
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700, marginBottom: '4px', color: 'var(--ink-primary)' }}>
                <Info size={14} />
                资料边界客观提示
              </div>
              {sec.evidenceBoundaryNote}
            </div>
          )}

          {/* 可点击一手信源折叠收纳（既保严谨可核查，又不拖长版面） */}
          <div style={{ marginTop: '14px' }}>
            <button type="button" className="detail-toggle-btn" onClick={() => toggleBlock('sources')}>
              <span>查看 {article.sources.length} 份可点击原始核验信源</span>
              {isExpanded('sources') ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {isExpanded('sources') && (
              <ul className="sources-list" style={{ marginTop: '10px' }}>
                {article.sources.map((src, idx) => (
                  <li key={idx} className="source-item">
                    <a href={src.url} target="_blank" rel="noreferrer" className="source-link">
                      {src.title}
                      <ArrowUpRight size={14} style={{ display: 'inline', marginLeft: '4px' }} />
                    </a>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                      <span>
                        {src.publisher} · {SOURCE_TYPE_LABELS[src.type] || src.type}
                      </span>
                      <span className="bucket-badge">可靠度 {src.reliabilityScore} 分</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 文末「向 Muse 一键追问」：把阅读变成可深挖的私人研究对话 */}
        <section className="zen-chapter">
          <div className="panel-block" style={{ boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker" style={{ marginBottom: '4px' }}>
              <MessageSquarePlus size={14} />
              还想深挖？一键复制问题发给 Muse
            </div>
            <p className="panel-desc" style={{ marginBottom: '10px' }}>
              点任意一条即可自动复制带本篇上下文的追问，直接粘给 WhatsApp 里的 Muse 继续查：
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {museQuestions.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="muse-followup-btn"
                  onClick={() => void handleCopyMuseQuestion(q, idx)}
                >
                  <span>{q.replace(/^Muse，/, '')}</span>
                  <span className="muse-followup-chip">
                    {copiedPromptIdx === idx ? '已复制 ✓' : '复制'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="panel-block" style={{ marginBottom: 0, boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker" style={{ marginBottom: '4px' }}>
              这篇看得过瘾吗？
            </div>
            <p className="panel-desc" style={{ marginBottom: '10px' }}>
              点一下即可训练你的私人推荐算法，明天按你喜欢的方向继续挖好内容。
            </p>
            <FeedbackActions
              articleId={article.id}
              topic={article.topic}
              initialState={userState}
              recommendation={recommendation}
              compact
              onStateChange={(next) =>
                setDetail((prev) => (prev ? { ...prev, userState: { ...prev.userState, ...next } } : prev))
              }
            />
            <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '0.5px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button type="button" className="btn btn-subtle btn-sm" onClick={() => setShowExplore((v) => !v)}>
                <Compass size={14} />
                {showExplore ? '收起延伸阅读' : '探索相关跨界专题'}
              </button>
            </div>
            {showExplore && (
              <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {related.relatedArticles.map((ra) => (
                  <Link
                    key={ra.id}
                    to={`/article/${ra.id}`}
                    style={{
                      padding: '10px 12px',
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

          {/* 杂志无缝翻页条 */}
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
                    <span className="kicker">下一篇 · {issueNavigation.next.topic}</span>
                    <h4>{issueNavigation.next.title}</h4>
                    <p>{issueNavigation.next.summary}</p>
                    <div className="issue-next-cta">
                      <span>继续看下一篇</span>
                      <ArrowRight size={15} />
                    </div>
                  </div>
                </Link>
              ) : (
                <div>
                  <div className="kicker">今日阅读完成</div>
                  <h4 style={{ margin: '6px 0', fontSize: '1.1rem', fontWeight: 700 }}>
                    今天 5 篇都看完了，可以安心收起手机了
                  </h4>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                    <Link to="/archive" className="btn btn-primary btn-sm">
                      看往期日报
                    </Link>
                    <Link to="/interests" className="btn btn-subtle btn-sm">
                      本周阅读复盘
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
      </>
      )}

      {/* 固定底部单手操作栏 */}
      <div className="reader-bottom-bar" role="toolbar" aria-label="单手阅读操作栏">
        <div className="reader-bottom-inner">
          <div className="reader-bar-group">
            {viewMode === 'deep' && (
              <button type="button" className="reader-bar-btn" onClick={() => setShowTocDrawer(true)}>
                <List size={15} />
                <span>目录 {readProgress}%</span>
              </button>
            )}
            <button
              type="button"
              className={`reader-bar-btn ${viewMode === 'deep' ? 'active' : ''}`}
              onClick={() => setViewMode((m) => (m === 'deep' ? 'brief' : 'deep'))}
            >
              <BookOpen size={14} />
              <span>{viewMode === 'deep' ? '回30秒简报' : '展开深度版'}</span>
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

      {/* 抽屉 1：目录快跳 */}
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
                    border: '0.5px solid var(--border-hairline)',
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

      {/* 抽屉 2：Aa 字体与六色换肤 */}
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
                    { id: 'sm' as const, label: '紧凑 16' },
                    { id: 'md' as const, label: '标准 17.5' },
                    { id: 'lg' as const, label: '大字 19.5' }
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

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '11px 13px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-page)',
                  border: '0.5px solid var(--border-hairline)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Moon size={16} style={{ color: 'var(--accent-primary)' }} />
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>跟随 iPhone 自动深色模式</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>日落后自动切换护眼深色鎏金</div>
                  </div>
                </div>
                <button
                  type="button"
                  className={`btn ${autoSystemDark ? 'btn-primary' : 'btn-subtle'} btn-sm`}
                  onClick={() => setAutoSystemDark(!autoSystemDark)}
                >
                  {autoSystemDark ? '已开启' : '未开启'}
                </button>
              </div>

              <div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-muted)', marginBottom: '8px' }}>
                  纸面配色（白天 / OLED 夜间）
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
                            backgroundColor: t.palette[0]?.hex || '#f7f4ee',
                            borderColor: t.palette[1]?.hex || '#164037'
                          }}
                        >
                          {active && <Check size={10} color={t.id === 'dark-gilded' ? '#e2be78' : '#164037'} />}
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

      {/* 抽屉 3：分享 */}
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
              <strong style={{ fontSize: '0.96rem' }}>分享这篇专题</strong>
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
                生成高清杂志金句图
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`【${article.topic}】${article.title}\n${article.whatsappHook || article.summary}\n${window.location.href}`)}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-subtle"
              >
                <Share2 size={16} />
                转发到 WhatsApp
              </a>
              <button type="button" className="btn btn-subtle" onClick={() => void handleCopyShareUrl()}>
                {copiedUrl ? <Check size={16} /> : <Copy size={16} />}
                {copiedUrl ? '链接已复制' : '复制本篇永久链接'}
              </button>
            </div>
          </div>
        </div>
      )}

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
