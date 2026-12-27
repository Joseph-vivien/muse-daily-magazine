import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bookmark, Search, X } from 'lucide-react';
import type { Article } from '@shared/types';
import { api } from '@/lib/api';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * 极简杂志风全站即时搜索浮层（支持 Ctrl/Cmd + K）
 * 支持按标题、核心事实、标签、子主题、来源媒体检索，以及一键筛选收藏夹
 */
export const SearchModal: React.FC<SearchModalProps> = ({ open, onClose }) => {
  const [query, setQuery] = useState('');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [articles, setArticles] = useState<Article[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    Promise.all([api.getRecommendations({}), api.getProfile()])
      .then(([recRes, profRes]) => {
        setArticles(recRes.allRanked.map((r) => r.article));
        setBookmarkedIds(new Set(profRes.profile.bookmarkedArticleIds));
      })
      .finally(() => setLoading(false));

    window.setTimeout(() => inputRef.current?.focus(), 40);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((a) => {
      if (onlyBookmarked && !bookmarkedIds.has(a.id)) return false;
      if (!q) return true;
      const haystack = [
        a.title,
        a.subtitle || '',
        a.summary,
        a.topic,
        ...a.subtopics,
        ...a.tags,
        ...a.sources.map((s) => s.publisher)
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [articles, bookmarkedIds, onlyBookmarked, query]);

  if (!open) return null;

  return (
    <div
      className="mag-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="全站深度专题检索"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mag-modal-sheet" style={{ maxWidth: '680px' }}>
        <div className="mag-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: 1 }}>
            <Search size={18} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索标题、主题、关键词、跨界概念或信源（如：夜车、AI、字体、声景）……"
              style={{
                width: '100%',
                border: 'none',
                outline: 'none',
                background: 'transparent',
                fontSize: '0.96rem',
                color: 'var(--ink-primary)'
              }}
            />
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="关闭搜索">
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            padding: '0.6rem 1.2rem',
            borderBottom: '1px solid var(--border-hairline)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.6rem',
            flexWrap: 'wrap',
            fontFamily: 'var(--font-ui)',
            fontSize: '0.78rem'
          }}
        >
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className={`fb-pill ${onlyBookmarked ? 'active-bookmark' : ''}`}
              onClick={() => setOnlyBookmarked((v) => !v)}
            >
              <Bookmark size={12} />
              仅看我的收藏 ({bookmarkedIds.size})
            </button>
            {['AI', '设计', '旅行', '书店', '声景'].map((hot) => (
              <button
                key={hot}
                type="button"
                className="fb-pill"
                onClick={() => setQuery(hot)}
              >
                {hot}
              </button>
            ))}
          </div>
          <span style={{ color: 'var(--ink-muted)' }}>匹配 {results.length} 篇专题</span>
        </div>

        <div style={{ maxHeight: '60vh', overflowY: 'auto', padding: '0.7rem 1.2rem 1.2rem' }}>
          {loading ? (
            <div style={{ padding: '2rem 0', textAlign: 'center', color: 'var(--ink-muted)' }}>
              正在索引全部历史专题……
            </div>
          ) : results.length === 0 ? (
            <div style={{ padding: '2.2rem 0', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
              没有找到匹配「{query}」的专题，试试换一个关键词或取消收藏筛选。
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {results.map((art) => (
                <Link
                  key={art.id}
                  to={`/article/${art.id}`}
                  onClick={onClose}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '0.9rem',
                    padding: '0.8rem 0.95rem',
                    border: '1px solid var(--border-hairline)',
                    background: 'var(--bg-page)',
                    transition: 'border-color 160ms ease'
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                      <span className="kicker" style={{ fontSize: '0.7rem' }}>
                        {art.topic}
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono-base)', fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
                        {art.date}
                      </span>
                      {bookmarkedIds.has(art.id) && (
                        <span className="bucket-badge core" style={{ fontSize: '0.65rem' }}>
                          已收藏
                        </span>
                      )}
                    </div>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '1.02rem', lineHeight: 1.32 }}>
                      {art.title}
                    </div>
                    <p
                      style={{
                        margin: '0.3rem 0 0',
                        fontFamily: 'var(--font-ui)',
                        fontSize: '0.78rem',
                        color: 'var(--ink-muted)',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden'
                      }}
                    >
                      {art.whatsappHook || art.summary}
                    </p>
                  </div>
                  <ArrowUpRight size={16} style={{ flexShrink: 0, color: 'var(--accent-primary)', marginTop: '0.2rem' }} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
