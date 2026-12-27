import React, { useState } from 'react';
import { Bookmark, HelpCircle, Sparkles, ThumbsDown, ThumbsUp, Undo2 } from 'lucide-react';
import type { FeedbackScope, RecommendedArticle } from '@shared/types';
import { api } from '@/lib/api';

interface FeedbackActionsProps {
  articleId: string;
  topic: string;
  initialState: {
    liked: boolean;
    disliked: boolean;
    bookmarked: boolean;
  };
  recommendation?: RecommendedArticle | null;
  compact?: boolean;
  onStateChange?: (next: { liked: boolean; disliked: boolean; bookmarked: boolean }) => void;
}

export const FeedbackActions: React.FC<FeedbackActionsProps> = ({
  articleId,
  topic,
  initialState,
  recommendation,
  compact = false,
  onStateChange
}) => {
  const [state, setState] = useState(initialState);
  const [showWhy, setShowWhy] = useState(false);
  const [showScopeDrawer, setShowScopeDrawer] = useState<'like' | 'dislike' | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // 同步父组件刷新后的状态
  React.useEffect(() => {
    setState(initialState);
  }, [initialState.liked, initialState.disliked, initialState.bookmarked]);

  const showTempToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const triggerAction = async (
    action: 'like' | 'dislike' | 'bookmark',
    scope: FeedbackScope = 'article',
    reason?: string
  ) => {
    setBusy(true);
    try {
      const res = await api.submitFeedback({
        articleId,
        action,
        scope,
        reason
      });
      setState(res.userState);
      onStateChange?.(res.userState);

      if (res.revoked) {
        showTempToast('已撤销该反馈，兴趣画像与排序已同步复原');
        setShowScopeDrawer(null);
      } else if (action === 'like') {
        setShowScopeDrawer(compact ? null : 'like');
        showTempToast(
          scope === 'topic'
            ? `已加强「${topic}」主题偏好，相关内容排序将提升`
            : '已标记感兴趣，推荐算法已学习该子主题信号'
        );
      } else if (action === 'dislike') {
        setShowScopeDrawer('dislike');
        showTempToast(
          scope === 'topic'
            ? `已温和下调「${topic}」权重（不会永久屏蔽，随时可撤销）`
            : '已减少此类内容推荐（单次点踩不会屏蔽整个领域）'
        );
      } else {
        showTempToast('已收藏至你的私人书架');
      }
    } catch (err) {
      showTempToast(err instanceof Error ? err.message : '保存反馈失败');
    } finally {
      setBusy(false);
    }
  };

  const breakdown = recommendation?.scoreBreakdown;

  return (
    <div style={{ width: '100%' }}>
      <div className="feedback-bar">
        <div className="feedback-btn-group">
          <button
            type="button"
            disabled={busy}
            className={`fb-pill ${state.liked ? 'active-like' : ''}`}
            onClick={() => void triggerAction('like', 'article')}
            aria-pressed={state.liked}
            title={state.liked ? '再次点击撤销点赞' : '标记感兴趣'}
          >
            <ThumbsUp size={13} />
            {compact ? (state.liked ? '已赞' : '赞') : state.liked ? '已赞' : '感兴趣'}
          </button>

          <button
            type="button"
            disabled={busy}
            className={`fb-pill ${state.disliked ? 'active-dislike' : ''}`}
            onClick={() => void triggerAction('dislike', 'article')}
            aria-pressed={state.disliked}
            title={state.disliked ? '再次点击撤销点踩' : '标记不感兴趣（不会永久屏蔽该领域）'}
          >
            <ThumbsDown size={13} />
            {compact ? (state.disliked ? '已降权' : '少看') : state.disliked ? '已降权' : '不感兴趣'}
          </button>

          <button
            type="button"
            disabled={busy}
            className={`fb-pill ${state.bookmarked ? 'active-bookmark' : ''}`}
            onClick={() => void triggerAction('bookmark', 'article')}
            aria-pressed={state.bookmarked}
            title={state.bookmarked ? '取消收藏' : '收藏此深度专题'}
          >
            <Bookmark size={13} fill={state.bookmarked ? 'currentColor' : 'none'} />
            {state.bookmarked ? '已藏' : '收藏'}
          </button>
        </div>

        {recommendation && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowWhy((v) => !v)}
            style={{ fontSize: '0.76rem', padding: '5px 8px' }}
          >
            <HelpCircle size={14} />
            {compact ? (showWhy ? '收起' : '为何推荐') : showWhy ? '收起解释' : '为什么推荐'}
          </button>
        )}
      </div>

      {/* 精细偏好微调与撤销条（文章级 vs 主题级） */}
      {showScopeDrawer === 'like' && state.liked && (
        <div className="why-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span>想进一步告诉算法吗？默认已记住本文与子主题偏好：</span>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-subtle btn-sm"
              onClick={() => {
                void triggerAction('like', 'topic', `希望多看「${topic}」`);
                setShowScopeDrawer(null);
              }}
            >
              <Sparkles size={12} />
              多看「{topic}」主题
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void triggerAction('like', 'article')}
            >
              <Undo2 size={12} />
              撤销
            </button>
          </div>
        </div>
      )}

      {showScopeDrawer === 'dislike' && state.disliked && (
        <div className="why-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span>
            已记录不感兴趣。单次点踩<strong>不会永久屏蔽「{topic}」领域</strong>，你也可以微调范围：
          </span>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-subtle btn-sm"
              onClick={() => {
                void triggerAction('dislike', 'article', '仅不喜欢这一篇的切入角度');
                setShowScopeDrawer(null);
              }}
            >
              仅不喜欢这篇
            </button>
            <button
              type="button"
              className="btn btn-subtle btn-sm"
              onClick={() => {
                void triggerAction('dislike', 'topic', `暂时少看「${topic}」`);
                setShowScopeDrawer(null);
              }}
            >
              温和下调「{topic}」
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void triggerAction('dislike', 'article')}
            >
              <Undo2 size={12} />
              撤销点踩
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          style={{
            marginTop: '0.45rem',
            fontFamily: 'var(--font-ui)',
            fontSize: '0.76rem',
            color: 'var(--accent-primary)'
          }}
        >
          ✓ {toast}
        </div>
      )}

      {/* 可解释推荐算法透明面板 */}
      {showWhy && recommendation && breakdown && (
        <div className="why-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span className={`bucket-badge ${recommendation.bucket}`}>{recommendation.bucketLabel}</span>
              {recommendation.crossDomainBridge && (
                <span className="bucket-badge">跨界桥梁：{recommendation.crossDomainBridge}</span>
              )}
            </div>
            <strong style={{ fontFamily: 'var(--font-mono-base)', color: 'var(--accent-primary)' }}>
              综合分 {breakdown.total} / 100
            </strong>
          </div>

          <p style={{ margin: '0.6rem 0 0.45rem', color: 'var(--ink-primary)' }}>
            {recommendation.recommendationReason}
          </p>

          {recommendation.matchedSignals.length > 0 && (
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
              {recommendation.matchedSignals.map((sig) => (
                <span
                  key={sig}
                  style={{
                    fontSize: '0.72rem',
                    padding: '0.1rem 0.45rem',
                    background: 'var(--bg-subtle)',
                    color: 'var(--ink-secondary)'
                  }}
                >
                  {sig}
                </span>
              ))}
            </div>
          )}

          <div className="score-bars-grid">
            {[
              { label: '兴趣匹配度 (32%)', value: breakdown.interestMatch },
              { label: '时效性 (14%)', value: breakdown.freshness },
              { label: '来源可靠性 (14%)', value: breakdown.sourceReliability },
              { label: '内容质量 (14%)', value: breakdown.contentQuality },
              { label: '新颖程度 (10%)', value: breakdown.novelty },
              { label: '主题多样性 (8%)', value: breakdown.diversity },
              { label: '历史反馈修正 (8%)', value: breakdown.historyFeedback }
            ].map((item) => (
              <div key={item.label} className="score-bar-row">
                <div className="score-bar-label">
                  <span>{item.label}</span>
                  <span style={{ fontFamily: 'var(--font-mono-base)' }}>{item.value}</span>
                </div>
                <div className="score-bar-track">
                  <div className="score-bar-fill" style={{ width: `${Math.min(100, item.value)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
