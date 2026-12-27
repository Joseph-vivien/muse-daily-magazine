import React, { useMemo, useState } from 'react';
import { ExternalLink, Play, Tv } from 'lucide-react';
import type { Article } from '@shared/types';
import { resolveArticleVideos, resolveSmartCoverImage } from '@shared/visualEnricher';
import { EditorialImage } from '@/components/EditorialImage';

interface ArticleVideoSectionProps {
  article: Article;
}

const PLATFORM_NAMES: Record<string, string> = {
  youtube: 'YouTube',
  bilibili: 'B站',
  official: '官方',
  vimeo: 'Vimeo'
};

/**
 * 严格直连视频播放器组件（绝不跳转搜索页！）：
 * 1. 点击视频封面 ▶：立即在当前 iPhone 页面内嵌直接播放（支持 playsinline）；
 * 2. 点击「在原 App 播放这条视频」：直接打开该条真实视频 URL（唤起 YouTube / B站直接播放该视频，绝不是搜索页）；
 * 3. 若本篇无核验直链视频，则干净隐藏该区域，绝不拿搜索结果页充数。
 */
export const ArticleVideoSection: React.FC<ArticleVideoSectionProps> = ({ article }) => {
  const directVideos = useMemo(() => resolveArticleVideos(article), [article]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  if (directVideos.length === 0) return null;

  const current = directVideos[activeIdx] || directVideos[0];
  const platformName = PLATFORM_NAMES[current.platform] || '视频';

  return (
    <section className="video-cinema-card" aria-label="本篇精选实拍视频">
      <div className="video-card-head">
        <span className="kicker">
          <Tv size={14} />
          精选视频 · 点击直接播放
        </span>
        <span className="video-platform-hint">
          {current.channel ? `${current.channel} · ${platformName}` : `${platformName} 原片`}
        </span>
      </div>

      <div className="video-player-shell">
        {isPlaying && current.embedUrl ? (
          <div className="video-iframe-ratio">
            <iframe
              src={current.embedUrl}
              title={current.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        ) : (
          <button
            type="button"
            className="video-poster-trigger"
            onClick={() => {
              if (current.embedUrl) {
                setIsPlaying(true);
              } else {
                window.open(current.url, '_blank', 'noopener,noreferrer');
              }
            }}
            aria-label={`在本页直接播放：${current.title}`}
          >
            <EditorialImage
              src={current.thumbnail || resolveSmartCoverImage(article)}
              alt={current.title}
              topic={article.topic}
            />
            <div className="video-poster-scrim" />
            <span className="video-play-circle" aria-hidden="true">
              <Play size={26} fill="currentColor" style={{ marginLeft: '3px' }} />
            </span>
            <span className="video-poster-badge">
              点此直接在本页播放
            </span>
          </button>
        )}

        <div className="video-meta-body">
          <h3 className="video-meta-title">{current.title}</h3>
          {current.whyWatch && <p className="video-meta-why">{current.whyWatch}</p>}

          <div className="video-action-row">
            {!isPlaying && current.embedUrl && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
                onClick={() => setIsPlaying(true)}
              >
                <Play size={13} fill="currentColor" />
                页内直接播放
              </button>
            )}
            <a
              href={current.url}
              target="_blank"
              rel="noreferrer"
              className={`btn ${!isPlaying && current.embedUrl ? 'btn-subtle' : 'btn-primary'} btn-sm`}
              style={{ flex: 1 }}
            >
              <ExternalLink size={13} />
              在 {platformName} 播原片
            </a>
          </div>
        </div>
      </div>

      {directVideos.length > 1 && (
        <div className="video-extra-list">
          {directVideos.map((v, idx) => (
            <button
              key={v.url}
              type="button"
              onClick={() => {
                setActiveIdx(idx);
                setIsPlaying(Boolean(v.embedUrl));
              }}
              className="video-extra-link"
              style={{
                background: idx === activeIdx ? 'var(--bg-accent-soft)' : 'transparent',
                border: 'none',
                padding: '6px 8px',
                borderRadius: '8px',
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              <Play size={13} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
              <span style={{ flex: 1 }}>{v.title}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
