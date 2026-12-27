import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import type { RecommendationResponse, RecommendedArticle } from '@shared/types';
import { api } from '@/lib/api';
import { renderHighlightedText } from '@/lib/editorialHighlight';
import { EditorialImage } from '@/components/EditorialImage';
import { FeedbackActions } from '@/components/FeedbackActions';

function formatDateIos(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${parts[1]}月${parts[2]}日 · ${weekdays[d.getUTCDay()]}`;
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
  const [showDemoIssues, setShowDemoIssues] = useState(false);

  const loadRecommendations = useCallback(
    async (topicValue: string) => {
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
    },
    [paramDate]
  );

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

  // 防跳位 UX：反馈后立即更新按钮状态，后台刷新排序，不抽走手指下的卡片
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
        正在编排今日精选……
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

  // 智能演示刊隔离：一旦仓库接入真实每日新刊（isDemo !== true），首页自动只展真实新刊，不与演示文章混杂
  const hasRealArticles = data.allRanked.some((item) => !item.article.isDemo);
  const visibleItems =
    hasRealArticles && !showDemoIssues
      ? data.dailyItems.filter((item) => !item.article.isDemo)
      : data.dailyItems;
  const effectiveItems = visibleItems.length > 0 ? visibleItems : data.dailyItems;
  const lead = effectiveItems[0] || data.lead;
  const secondaryItems: RecommendedArticle[] = effectiveItems.slice(1);
  const cum = data.quotaUsed.cumulativeAfterToday;
  const cumTotal = Math.max(1, cum.core + cum.adjacent + cum.novel);

  const filterTopics = Array.from(
    new Set(['全部', ...data.subscribedTopics, ...data.dailyItems.map((i) => i.article.topic)])
  );

  return (
    <div className="mobile-home-wrap">
      {/* Apple News 风格大标题头：日期眉标 + 简约大标题 */}
      <div className="m-ios-large-title-row">
        <div>
          <div className="m-ios-eyebrow">
            {formatDateIos(data.date)} · 第 {data.editionMeta.issueNumber} 期
            {data.editionMeta.isDemo ? ' · 演示' : ''}
          </div>
          <h1 className="m-ios-large-title">今日精选</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingBottom: '4px' }}>
          {hasRealArticles && (
            <button
              type="button"
              className="btn btn-subtle btn-sm"
              onClick={() => setShowDemoIssues((v) => !v)}
            >
              {showDemoIssues ? '仅看真实新刊' : '含演示样刊'}
            </button>
          )}
          <Link to="/archive" style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--accent-primary)' }}>
            往期 ({data.availableDates.length}) ›
          </Link>
        </div>
      </div>

      {/* 单行横滑主题胶囊 */}
      <nav className="topic-filter-strip" aria-label="主题栏目筛选">
        {filterTopics.map((topic) => (
          <button
            key={topic}
            type="button"
            className={`topic-tab ${selectedTopic === topic ? 'active' : ''}`}
            onClick={() => handleSelectTopic(topic)}
          >
            {topic === '全部' ? `全部` : topic}
          </button>
        ))}
        <Link to="/interests" className="topic-tab" style={{ borderStyle: 'dashed' }}>
          + 定制
        </Link>
      </nav>

      {/* 反馈后防跳位轻提示 */}
      {pendingReorder && (
        <div
          role="status"
          style={{
            marginBottom: '16px',
            padding: '10px 14px',
            background: 'var(--bg-surface)',
            border: '0.5px solid var(--accent-secondary)',
            borderRadius: 'var(--radius-sm)',
            boxShadow: 'var(--card-shadow)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            fontSize: '0.84rem'
          }}
        >
          <span>已记住你的口味变化</span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void loadRecommendations(selectedTopic)}
          >
            按新偏好重排
          </button>
        </div>
      )}

      {/* 今日封面头条（Apple News 级整卡可点，大方舒展，零按钮堆砌） */}
      {lead && (
        <article className="m-lead-card">
          <Link to={`/article/${lead.article.id}`} className="m-lead-cover-link">
            <EditorialImage
              src={lead.article.coverImage}
              alt={lead.article.title}
              topic={lead.article.topic}
            />
            <div className="m-cover-badge-row">
              <span className="m-glass-tag">头条 · {lead.article.topic}</span>
              {lead.userState.read && <span className="m-glass-tag">已读</span>}
            </div>
          </Link>

          <div className="m-lead-body">
            <Link to={`/article/${lead.article.id}`} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                {lead.bucket !== 'core' && (
                  <span className={`bucket-badge ${lead.bucket}`}>{lead.bucketLabel}</span>
                )}
                <span>深读 {lead.article.readingTimeMinutes} 分钟</span>
                <span>·</span>
                <span>{lead.article.sources.length} 份一手信源</span>
              </div>

              <h2 className="m-lead-title">{lead.article.title}</h2>

              <p className="m-hook-callout">
                {renderHighlightedText(lead.article.whatsappHook || lead.article.summary)}
              </p>

              <div className="m-reason-line">
                <Sparkles size={13} style={{ color: 'var(--accent-secondary)', flexShrink: 0, marginTop: '3px' }} />
                <span>{lead.recommendationReason}</span>
              </div>
            </Link>

            <FeedbackActions
              articleId={lead.article.id}
              topic={lead.article.topic}
              initialState={lead.userState}
              recommendation={lead}
              compact
              onStateChange={(next) => void handleFeedbackUpdated(lead.article.id, next)}
            />
          </div>
        </article>
      )}

      {/* 今日其余精选画报流 */}
      {secondaryItems.length > 0 && (
        <section>
          <div className="m-feed-heading">
            <h2>{selectedTopic === '全部' ? '今日深度' : `「${selectedTopic}」精选`}</h2>
            <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
              {data.quotaUsed.core} 核心 · {data.quotaUsed.adjacent} 跨界 · {data.quotaUsed.novel} 新域
            </span>
          </div>

          <div className="m-story-list">
            {secondaryItems.map((entry, idx) => (
              <article key={entry.article.id} className="m-story-card">
                <Link to={`/article/${entry.article.id}`} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div className="m-story-card-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                      <span className="m-story-index">0{idx + 2}</span>
                      <span className="kicker">{entry.article.topic}</span>
                      {entry.bucket !== 'core' && (
                        <span className={`bucket-badge ${entry.bucket}`}>{entry.bucketLabel}</span>
                      )}
                      {entry.userState.read && <span className="epistemic-pill fact">已读</span>}
                    </div>
                    <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                      {entry.article.readingTimeMinutes} 分钟
                    </span>
                  </div>

                  <div className="m-story-thumb-link">
                    <EditorialImage
                      src={entry.article.coverImage}
                      alt={entry.article.title}
                      topic={entry.article.topic}
                      loading="lazy"
                    />
                  </div>

                  <h3 className="m-story-title">{entry.article.title}</h3>

                  <p className="m-story-hook">
                    {renderHighlightedText(entry.article.whatsappHook || entry.article.summary)}
                  </p>
                </Link>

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

      {/* 底部清爽折叠：多日推荐配比与全库实时排序透明度 */}
      <section style={{ marginTop: '22px' }}>
        <div className="panel-block" style={{ marginBottom: 0, boxShadow: 'var(--card-shadow)' }}>
          <button
            type="button"
            onClick={() => setShowFullPool((v) => !v)}
            style={{
              width: '100%',
              background: 'none',
              border: 'none',
              padding: 0,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              textAlign: 'left',
              cursor: 'pointer'
            }}
          >
            <div>
              <div className="kicker">推荐平衡与全库排序</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '3px' }}>
                近期配比：核心 {Math.round((cum.core / cumTotal) * 100)}% · 跨界{' '}
                {Math.round((cum.adjacent / cumTotal) * 100)}% · 新域{' '}
                {Math.round((cum.novel / cumTotal) * 100)}%（共 {data.allRanked.length} 篇）
              </div>
            </div>
            {showFullPool ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {showFullPool && (
            <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '0.5px solid var(--border-hairline)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.allRanked.map((entry, idx) => (
                <Link
                  key={entry.article.id}
                  to={`/article/${entry.article.id}`}
                  style={{
                    padding: '10px 12px',
                    background: 'var(--bg-page)',
                    borderRadius: 'var(--radius-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem' }}>
                    <span style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>
                      第 {idx + 1} 名 · {entry.article.topic}
                    </span>
                    <strong style={{ color: 'var(--ink-primary)' }}>{entry.scoreBreakdown.total} 分</strong>
                  </div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 600, lineHeight: 1.4 }}>{entry.article.title}</div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
