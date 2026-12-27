import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { Article, RecommendationResponse, RecommendedArticle } from '@shared/types';
import { api } from '@/lib/api';
import { renderHighlightedText } from '@/lib/editorialHighlight';
import { EditorialImage } from '@/components/EditorialImage';
import { FeedbackActions } from '@/components/FeedbackActions';

function extractHomeStatBadge(article: Article, index: number): { value: string; note: string; alert: boolean } {
  const combined = `${article.whatsappHook || ''} ${article.title}`;
  const pcts = combined.match(/\d+(?:\.\d+)?%/g);
  if (pcts && pcts.length > 0) {
    const val = pcts[pcts.length - 1];
    if (/失守|失败|撤回/.test(combined)) return { value: val, note: '多轮失守', alert: true };
    if (/降|跌|少/.test(combined)) return { value: `-${val}`, note: '显著下降', alert: true };
    return { value: val, note: '关键比例', alert: index < 2 };
  }
  const big = combined.match(/(少了|减少|增长|超|约)?\s*(\d+(?:\.\d+)?\s*(?:万亿|亿|万|倍))/);
  if (big) {
    const prefix = big[1] === '少了' || big[1] === '减少' ? '-' : '';
    const val = `${prefix}${big[2].replace(/\s+/g, '')}`;
    const note = /幻觉|假|不存在/.test(combined) ? '幻觉引用' : /游客/.test(combined) ? '游客变化' : '核心规模';
    return { value: val, note, alert: true };
  }
  const cnPct = combined.match(/(一成|两成|三成|四成|五成|六成|七成|八成|九成)/);
  if (cnPct) {
    const map: Record<string, string> = {
      一成: '10%', 两成: '20%', 三成: '30%', 四成: '40%', 五成: '50%',
      六成: '60%', 七成: '70%', 八成: '80%', 九成: '90%'
    };
    return { value: map[cnPct[1]] || '70%', note: /稀土/.test(combined) ? '稀土回收' : '关键占比', alert: false };
  }
  const code = combined.match(/\b([A-Z]{2,}[0-9]+[A-Z0-9]*)\b/);
  if (code) {
    return { value: code[1].slice(0, 7), note: /量产/.test(combined) ? '提前量产' : '焦点动态', alert: false };
  }
  return { value: `0${index + 1}`, note: article.topic.slice(0, 4), alert: false };
}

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
        setError(err instanceof Error ? err.message : '加载每日简报失败');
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
      // ignore
    }
  };

  if (loading && !data) {
    return (
      <div style={{ padding: '4rem 0', textAlign: 'center', color: 'var(--ink-muted)' }}>
        正在整理今日简报……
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

  // 有真实每日新刊时，首页自动隐藏演示样刊，保持清爽
  const hasRealArticles = data.allRanked.some((item) => !item.article.isDemo);
  const visibleItems =
    hasRealArticles && !showDemoIssues
      ? data.dailyItems.filter((item) => !item.article.isDemo)
      : data.dailyItems;
  const effectiveItems = visibleItems.length > 0 ? visibleItems : data.dailyItems;
  const lead = effectiveItems[0] || data.lead;
  const restItems: RecommendedArticle[] = effectiveItems.slice(1);
  const cum = data.quotaUsed.cumulativeAfterToday;
  const cumTotal = Math.max(1, cum.core + cum.adjacent + cum.novel);

  const filterTopics = Array.from(
    new Set(['全部', ...data.subscribedTopics, ...effectiveItems.map((i) => i.article.topic)])
  );

  return (
    <div className="mobile-home-wrap">
      {/* 极简早报大标题 */}
      <div className="m-ios-large-title-row">
        <div>
          <div className="m-ios-eyebrow">
            {formatDateIos(data.date)} · 共 {effectiveItems.length} 条简报
          </div>
          <h1 className="m-ios-large-title">今日简报</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingBottom: '4px' }}>
          {hasRealArticles && (
            <button
              type="button"
              className="btn btn-subtle btn-sm"
              onClick={() => setShowDemoIssues((v) => !v)}
            >
              {showDemoIssues ? '仅看今日真刊' : '看演示样刊'}
            </button>
          )}
          <Link to="/archive" style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--accent-primary)' }}>
            往期 ›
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
            {topic}
          </button>
        ))}
        <Link to="/interests" className="topic-tab" style={{ borderStyle: 'dashed' }}>
          + 定制
        </Link>
      </nav>

      {pendingReorder && (
        <div
          role="status"
          style={{
            marginBottom: '14px',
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

      {/* 头条简报大卡（一图 + 短标题 + 一句话重点，点进去先看 30 秒速读卡） */}
      {lead && (
        <article className="m-lead-card" style={{ marginBottom: '14px' }}>
          <Link to={`/article/${lead.article.id}`} className="m-lead-cover-link" style={{ aspectRatio: '16 / 9' }}>
            <EditorialImage
              src={lead.article.coverImage}
              alt={lead.article.title}
              topic={lead.article.topic}
            />
            <div className="m-cover-badge-row">
              <span className="m-glass-tag">01 · {lead.article.topic}</span>
              {lead.userState.read && <span className="m-glass-tag">已看</span>}
            </div>
          </Link>

          <div className="m-lead-body" style={{ padding: '14px 16px 12px', gap: '9px' }}>
            <Link to={`/article/${lead.article.id}`} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h2 className="m-lead-title" style={{ fontSize: '1.22rem' }}>
                {lead.article.title}
              </h2>
              <p className="m-hook-callout" style={{ padding: '9px 12px', fontSize: '0.92rem' }}>
                {renderHighlightedText(lead.article.whatsappHook || lead.article.summary)}
              </p>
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

      {/* 第 02–05 条：1:1 复刻定版「版式 01 + 右侧醒目核心数字角标」，点哪条直接进哪篇！ */}
      {restItems.length > 0 && (
        <section className="briefing-list" aria-label="今日其余简报">
          {restItems.map((entry, idx) => {
            const stat = extractHomeStatBadge(entry.article, idx + 1);
            return (
              <article key={entry.article.id} className="briefing-row-card">
                <Link to={`/article/${entry.article.id}`} className="briefing-stat-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span className="m-story-index">0{idx + 2}</span>
                      <span className="kicker" style={{ fontSize: '0.74rem' }}>{entry.article.topic}</span>
                      {entry.bucket !== 'core' && (
                        <span className={`bucket-badge ${entry.bucket}`} style={{ fontSize: '0.68rem' }}>
                          {entry.bucketLabel}
                        </span>
                      )}
                      {entry.userState.read && <span className="epistemic-pill fact">已看</span>}
                    </div>
                    <h3 className="briefing-row-title">{entry.article.title}</h3>
                    <p className="briefing-row-hook">
                      {renderHighlightedText(entry.article.whatsappHook || entry.article.summary)}
                    </p>
                  </div>

                  <div className={`briefing-stat-box ${stat.alert ? 'is-alert' : ''}`}>
                    <div className="briefing-stat-val">{stat.value}</div>
                    <div className="briefing-stat-note">{stat.note}</div>
                  </div>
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
            );
          })}
        </section>
      )}

      {/* 底部清爽折叠：多日推荐配比透明度 */}
      <section style={{ marginTop: '18px' }}>
        <div className="panel-block" style={{ marginBottom: 0, boxShadow: 'var(--card-shadow)', padding: '13px 15px' }}>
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
              <div className="kicker" style={{ fontSize: '0.74rem' }}>推荐配比与全部专题 ({data.allRanked.length})</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                核心 {Math.round((cum.core / cumTotal) * 100)}% · 跨界{' '}
                {Math.round((cum.adjacent / cumTotal) * 100)}% · 新域{' '}
                {Math.round((cum.novel / cumTotal) * 100)}%
              </div>
            </div>
            {showFullPool ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {showFullPool && (
            <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '0.5px solid var(--border-hairline)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.allRanked.map((entry, idx) => (
                <Link
                  key={entry.article.id}
                  to={`/article/${entry.article.id}`}
                  style={{
                    padding: '9px 11px',
                    background: 'var(--bg-page)',
                    borderRadius: 'var(--radius-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '3px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem' }}>
                    <span style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>
                      第 {idx + 1} 名 · {entry.article.topic}
                    </span>
                    <strong>{entry.scoreBreakdown.total} 分</strong>
                  </div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600, lineHeight: 1.38 }}>{entry.article.title}</div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
