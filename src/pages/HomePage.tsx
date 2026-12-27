import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Compass,
  Send,
  SlidersHorizontal,
  Sparkles
} from 'lucide-react';
import type { RecommendationResponse, RecommendedArticle } from '@shared/types';
import { api } from '@/lib/api';
import { EditorialImage } from '@/components/EditorialImage';
import { FeedbackActions } from '@/components/FeedbackActions';

function formatDateHeading(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${parts[0]} 年 ${parts[1]} 月 ${parts[2]} 日 · ${weekdays[d.getUTCDay()]}`;
}

export const HomePage: React.FC = () => {
  const { date: paramDate } = useParams<{ date?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTopic = searchParams.get('topic') || '全部';

  const [selectedTopic, setSelectedTopic] = useState<string>(initialTopic);
  const [data, setData] = useState<RecommendationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFullPool, setShowFullPool] = useState(false);
  const [pendingReorder, setPendingReorder] = useState(false);

  const loadRecommendations = useCallback(async (topicValue: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getRecommendations({
        date: paramDate || undefined,
        topic: topicValue === '全部' ? undefined : topicValue
      });
      setData(res);
      setPendingReorder(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载每日精选失败');
    } finally {
      setLoading(false);
    }
  }, [paramDate]);

  useEffect(() => {
    const qTopic = searchParams.get('topic') || '全部';
    setSelectedTopic(qTopic);
    void loadRecommendations(qTopic);
  }, [paramDate, searchParams, loadRecommendations]);

  const handleSelectTopic = (topic: string) => {
    setSelectedTopic(topic);
    if (topic === '全部') {
      searchParams.delete('topic');
    } else {
      searchParams.set('topic', topic);
    }
    setSearchParams(searchParams, { replace: true });
  };

  // 优雅的防跳位 UX：反馈后立即同步当前文章状态并后台更新全库实时排序，
  // 不瞬间抽走正在操作的首页卡片以免误触，同时提示一键按新偏好重排版面。
  const handleFeedbackUpdated = async (
    articleId: string,
    nextState: { liked: boolean; disliked: boolean; bookmarked: boolean }
  ) => {
    setPendingReorder(true);
    setData((prev) => {
      if (!prev) return prev;
      const patchEntry = (item: RecommendedArticle) =>
        item.article.id === articleId
          ? { ...item, userState: { ...item.userState, ...nextState } }
          : item;
      return {
        ...prev,
        lead: prev.lead ? patchEntry(prev.lead) : null,
        dailyItems: prev.dailyItems.map(patchEntry)
      };
    });
    try {
      const latest = await api.getRecommendations({
        date: paramDate || undefined,
        topic: selectedTopic === '全部' ? undefined : selectedTopic
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              allRanked: latest.allRanked,
              quotaUsed: latest.quotaUsed
            }
          : latest
      );
    } catch {
      // 忽略静默后台同步异常
    }
  };

  if (loading && !data) {
    return (
      <div style={{ padding: '4rem 0', textAlign: 'center', color: 'var(--ink-muted)' }}>
        正在依据你的兴趣画像与探索配比编排今日精选……
      </div>
    );
  }

  if (error || !data) {
    return (
      <div style={{ padding: '4rem 0', textAlign: 'center' }}>
        <p style={{ color: 'var(--accent-danger)' }}>{error || '未能加载内容'}</p>
        <button type="button" className="btn btn-primary" onClick={() => void loadRecommendations(selectedTopic)}>
          重新加载
        </button>
      </div>
    );
  }

  const lead = data.lead;
  const secondaryItems: RecommendedArticle[] = data.dailyItems.slice(1);
  const cum = data.quotaUsed.cumulativeAfterToday;
  const cumTotal = Math.max(1, cum.core + cum.adjacent + cum.novel);

  const filterTopics = Array.from(
    new Set(['全部', ...data.subscribedTopics, ...data.dailyItems.map((i) => i.article.topic)])
  );

  return (
    <div>
      {/* 刊期头部：日期、每日精选标题、快捷入口 */}
      <section className="edition-header-bar">
        <div className="edition-heading-block">
          <div className="kicker">
            <span>NO. {String(data.editionMeta.issueNumber).padStart(3, '0')}</span>
            <span>·</span>
            <span>{formatDateHeading(data.date)}</span>
            {data.editionMeta.isDemo && <span className="demo-ribbon">演示内容 · Demo</span>}
          </div>
          <h2>{data.editionMeta.title}</h2>
          <p className="edition-editorial-note">{data.editionMeta.editorialNote}</p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link to="/archive" className="btn btn-subtle btn-sm">
            <Calendar size={14} />
            历史日报 ({data.availableDates.length} 期)
          </Link>
          <Link to="/interests" className="btn btn-subtle btn-sm">
            <SlidersHorizontal size={14} />
            定制主题与兴趣
          </Link>
          <Link to={`/studio?date=${data.date}`} className="btn btn-primary btn-sm">
            <Send size={14} />
            生成 WhatsApp 推送
          </Link>
        </div>
      </section>

      {/* 五个核心主题栏目（可自行扩展） */}
      <nav className="topic-filter-strip" aria-label="主题栏目筛选">
        {filterTopics.map((topic) => (
          <button
            key={topic}
            type="button"
            className={`topic-tab ${selectedTopic === topic ? 'active' : ''}`}
            onClick={() => handleSelectTopic(topic)}
          >
            {topic === '全部' ? `今日精选全部 (${data.dailyItems.length})` : topic}
          </button>
        ))}
        <Link
          to="/interests"
          className="topic-tab"
          style={{ borderStyle: 'dashed', marginLeft: 'auto' }}
        >
          + 自定义主题栏目
        </Link>
      </nav>

      {pendingReorder && (
        <div
          role="status"
          style={{
            marginTop: '1rem',
            padding: '0.7rem 1rem',
            background: 'var(--bg-surface)',
            border: '1px solid var(--accent-secondary)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.8rem',
            flexWrap: 'wrap',
            fontFamily: 'var(--font-ui)',
            fontSize: '0.82rem'
          }}
        >
          <span>推荐引擎已学习你的最新反馈并更新底部全库排序（当前版面保持静止，方便继续操作）。</span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void loadRecommendations(selectedTopic)}
          >
            按最新偏好重排今日精选
          </button>
        </div>
      )}

      {/* 今日重点事件大幅封面 Lead Story */}
      {lead && (
        <section className="lead-story-section">
          <div className="lead-story-surface">
            <div className="lead-story-grid">
              <Link to={`/article/${lead.article.id}`} className="editorial-photo-frame lead-photo-wrap">
                <EditorialImage
                  src={lead.article.coverImage}
                  alt={lead.article.title}
                  topic={lead.article.topic}
                />
              </Link>

              <div className="lead-content">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                  <span className="kicker">今日封面重点 · {lead.article.topic}</span>
                  <span className={`bucket-badge ${lead.bucket}`}>{lead.bucketLabel}</span>
                  {lead.userState.read && <span className="epistemic-pill fact">✓ 已读</span>}
                  {lead.article.isDemo && <span className="demo-ribbon">演示专题</span>}
                </div>

                <h2 className="lead-title">
                  <Link to={`/article/${lead.article.id}`}>{lead.article.title}</Link>
                </h2>

                <p className="lead-summary">{lead.article.summary}</p>

                <div className="reason-strip">
                  <strong style={{ color: 'var(--ink-primary)' }}>推荐理由：</strong>
                  {lead.recommendationReason}
                </div>

                <div className="meta-inline">
                  <span>来源：{lead.article.sources[0]?.publisher || '综合编辑部'}</span>
                  <span>·</span>
                  <span>{lead.article.sources.length} 个核验信源</span>
                  <span>·</span>
                  <span>深度阅读约 {lead.article.readingTimeMinutes} 分钟</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap', paddingTop: '0.2rem' }}>
                  <Link to={`/article/${lead.article.id}`} className="btn btn-primary">
                    深入阅读完整九章专题
                    <ArrowRight size={15} />
                  </Link>
                  <Link
                    to={`/article/${lead.article.id}#section-timeline`}
                    className="btn btn-subtle btn-sm"
                  >
                    直达时间线与多方观点
                  </Link>
                </div>

                <FeedbackActions
                  articleId={lead.article.id}
                  topic={lead.article.topic}
                  initialState={lead.userState}
                  recommendation={lead}
                  onStateChange={(next) => void handleFeedbackUpdated(lead.article.id, next)}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 其余今日精选专题（杂志错落双栏编排） */}
      {secondaryItems.length > 0 && (
        <section className="curated-section">
          <div className="section-heading-row">
            <div>
              <div className="kicker">CURATED FIVE · 每日精选</div>
              <h3>{selectedTopic === '全部' ? '今日精选深度专题' : `「${selectedTopic}」栏目深度专题`}</h3>
            </div>
            <div className="meta-inline">
              <span>
                本期编排：{data.quotaUsed.core} 核心兴趣 · {data.quotaUsed.adjacent} 跨界探索 ·{' '}
                {data.quotaUsed.novel} 新域发现
              </span>
            </div>
          </div>

          <div className="editorial-two-col">
            {secondaryItems.map((entry, idx) => (
              <article key={entry.article.id} className="editorial-story-item">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                    <span className="editorial-story-index">0{idx + 2}</span>
                    <span className="kicker">{entry.article.topic}</span>
                    <span className={`bucket-badge ${entry.bucket}`}>{entry.bucketLabel}</span>
                    {entry.userState.read && <span className="epistemic-pill fact">✓ 已读</span>}
                  </div>
                  <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                    {entry.article.readingTimeMinutes} 分钟 · {entry.article.sources[0]?.publisher}
                  </span>
                </div>

                <Link to={`/article/${entry.article.id}`} className="editorial-photo-frame story-thumb-wrap">
                  <EditorialImage
                    src={entry.article.coverImage}
                    alt={entry.article.title}
                    topic={entry.article.topic}
                    loading="lazy"
                  />
                </Link>

                <h4 className="story-title">
                  <Link to={`/article/${entry.article.id}`}>{entry.article.title}</Link>
                </h4>

                <p className="story-summary">{entry.article.summary}</p>

                <div className="reason-strip" style={{ fontSize: '0.79rem', padding: '0.5rem 0.78rem' }}>
                  {entry.recommendationReason}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <Link to={`/article/${entry.article.id}`} className="btn btn-subtle btn-sm">
                    深入阅读
                    <ArrowRight size={13} />
                  </Link>
                  <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                    {entry.article.subtopics.slice(0, 2).join(' · ')}
                  </span>
                </div>

                <FeedbackActions
                  articleId={entry.article.id}
                  topic={entry.article.topic}
                  initialState={entry.userState}
                  recommendation={entry}
                  compact
                  onStateChange={(next) => void handleFeedbackUpdated(entry.article.id, next)}
                />
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 推荐策略多日配比透明度栏 + 全库透明重排视图 */}
      <section style={{ padding: '0 0 3.2rem' }}>
        <div className="panel-block" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <div className="kicker">
                <Sparkles size={13} />
                可解释推荐平衡器
              </div>
              <h3 style={{ marginTop: '0.35rem' }}>
                多日累计配比追踪（目标 {data.quotaUsed.targetRatio.core}% 核心 /{' '}
                {data.quotaUsed.targetRatio.adjacent}% 跨界 / {data.quotaUsed.targetRatio.novel}% 新域）
              </h3>
              <p className="panel-desc" style={{ marginBottom: 0 }}>
                近期累计已平衡输出：核心兴趣 {Math.round((cum.core / cumTotal) * 100)}%（{cum.core} 篇）、
                相邻跨界 {Math.round((cum.adjacent / cumTotal) * 100)}%（{cum.adjacent} 篇）、
                全新领域 {Math.round((cum.novel / cumTotal) * 100)}%（{cum.novel} 篇）。
                点击上方任意文章的赞/踩后，排序与画像将即时响应更新。
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-subtle btn-sm"
                onClick={() => setShowFullPool((v) => !v)}
              >
                {showFullPool ? '收起全库实时排序' : `查看全库实时排序 (${data.allRanked.length} 篇)`}
              </button>
              <Link to="/interests" className="btn btn-primary btn-sm">
                <Compass size={14} />
                调整探索比例与画像
              </Link>
            </div>
          </div>

          {showFullPool && (
            <div style={{ marginTop: '1.35rem', borderTop: '1px solid var(--border-hairline)', paddingTop: '1rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                {data.allRanked.map((entry, idx) => (
                  <div
                    key={entry.article.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '1rem',
                      padding: '0.65rem 0.85rem',
                      background: 'var(--bg-page)',
                      border: '1px solid var(--border-hairline)',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', flex: 1 }}>
                      <span style={{ fontFamily: 'var(--font-mono-base)', fontSize: '0.78rem', color: 'var(--accent-secondary)', minWidth: '1.6rem' }}>
                        #{idx + 1}
                      </span>
                      <span className={`bucket-badge ${entry.bucket}`}>{entry.bucketLabel}</span>
                      <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                        [{entry.article.topic}]
                      </span>
                      <Link
                        to={`/article/${entry.article.id}`}
                        style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '0.98rem' }}
                      >
                        {entry.article.title}
                      </Link>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontFamily: 'var(--font-mono-base)', fontSize: '0.78rem' }}>
                      <span style={{ color: 'var(--ink-muted)' }}>匹配 {entry.scoreBreakdown.interestMatch}</span>
                      <strong style={{ color: 'var(--accent-primary)' }}>总分 {entry.scoreBreakdown.total}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
