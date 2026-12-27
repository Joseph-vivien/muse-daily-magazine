import React, { useMemo, useState } from 'react';
import { ExternalLink, Play, Tv } from 'lucide-react';
import type { Article } from '@shared/types';
import { resolveArticleVideos } from '@shared/visualEnricher';
import { EditorialImage } from '@/components/EditorialImage';

interface ArticleVideoSectionProps {
  article: Article;
}

/**
 * 手机端精选视频卡片区：
 * - 若有直接可播放的 YouTube / B站原片链接（包括未来 Muse 每日自动填入的 videos），点击封面 ▶ 即可页内直接播放，不跳走；
 * - 同时为每篇专题提供 B站中文解说 + YouTube 实拍 双通道直达按钮，在 iPhone 上一点即看实拍视频！
 */
export const ArticleVideoSection: React.FC<ArticleVideoSectionProps> = ({ article }) => {
  const { directVideos, quickSearchLinks } = useMemo(() => resolveArticleVideos(article), [article]);
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);

  const primaryDirect = directVideos[0];

  return (
    <section className="video-cinema-card" aria-label="相关实拍与解说视频">
      <div className="video-card-head">
        <span className="kicker">
          <Tv size={14} />
          看视频更直观
        </span>
        <span className="video-platform-hint">
          {primaryDirect ? '支持页内直播 · 也可跳转 App' : 'B站中文 / YouTube 实拍直达'}
        </span>
      </div>

      {/* 情况 A：具备直接可内嵌播放的精选原片 */}
      {primaryDirect ? (
        <div className="video-player-shell">
          {playingIdx === 0 && primaryDirect.embedUrl ? (
            <div className="video-iframe-ratio">
              <iframe
                src={primaryDirect.embedUrl}
                title={primaryDirect.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                loading="lazy"
              />
            </div>
          ) : (
            <button
              type="button"
              className="video-poster-trigger"
              onClick={() => {
                if (primaryDirect.embedUrl) {
                  setPlayingIdx(0);
                } else {
                  window.open(primaryDirect.url, '_blank', 'noopener,noreferrer');
                }
              }}
              aria-label={`播放视频：${primaryDirect.title}`}
            >
              <EditorialImage
                src={primaryDirect.thumbnail || quickSearchLinks.posterImage}
                alt={primaryDirect.title}
                topic={article.topic}
              />
              <div className="video-poster-scrim" />
              <span className="video-play-circle" aria-hidden="true">
                <Play size={26} fill="currentColor" style={{ marginLeft: '3px' }} />
              </span>
              <span className="video-poster-badge">
                {primaryDirect.channel || '精选原片'} · 点击播放
              </span>
            </button>
          )}

          <div className="video-meta-body">
            <h3 className="video-meta-title">{primaryDirect.title}</h3>
            {primaryDirect.whyWatch && <p className="video-meta-why">{primaryDirect.whyWatch}</p>}
            <div className="video-action-row">
              <a
                href={primaryDirect.url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
              >
                <ExternalLink size={13} />
                打开原视频
              </a>
              <a
                href={quickSearchLinks.bilibiliUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-subtle btn-sm"
                style={{ flex: 1 }}
              >
                <Play size={13} />
                B站中文解说
              </a>
            </div>
          </div>
        </div>
      ) : (
        /* 情况 B：高清实景视频预览卡 + B站/YouTube 双通道一键直达 */
        <div className="video-player-shell">
          <a
            href={quickSearchLinks.bilibiliUrl}
            target="_blank"
            rel="noreferrer"
            className="video-poster-trigger"
            aria-label={`观看「${article.title}」相关实拍视频`}
          >
            <EditorialImage
              src={quickSearchLinks.posterImage}
              alt={`${article.title} 视频预览`}
              topic={article.topic}
            />
            <div className="video-poster-scrim" />
            <span className="video-play-circle" aria-hidden="true">
              <Play size={26} fill="currentColor" style={{ marginLeft: '3px' }} />
            </span>
            <span className="video-poster-badge">不想纯看字？点这里看现场实拍</span>
          </a>

          <div className="video-meta-body">
            <p className="video-meta-why" style={{ marginTop: 0 }}>
              {quickSearchLinks.whyWatch}
            </p>
            <div className="video-action-row">
              <a
                href={quickSearchLinks.bilibiliUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
              >
                <Play size={13} />
                {quickSearchLinks.biliLabel}
              </a>
              <a
                href={quickSearchLinks.youtubeUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-subtle btn-sm"
                style={{ flex: 1 }}
              >
                <ExternalLink size={13} />
                {quickSearchLinks.ytLabel}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* 若文章附带了第 2 个及以上的直接视频，简洁列出 */}
      {directVideos.length > 1 && (
        <div className="video-extra-list">
          {directVideos.slice(1).map((v, i) => (
            <a key={i} href={v.url} target="_blank" rel="noreferrer" className="video-extra-link">
              <Play size={13} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
              <span>{v.title}</span>
              <ExternalLink size={12} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
            </a>
          ))}
        </div>
      )}
    </section>
  );
};
