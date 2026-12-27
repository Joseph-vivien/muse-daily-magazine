import React, { useMemo, useState } from 'react';
import { ExternalLink, Play, Tv } from 'lucide-react';
import type { Article } from '@shared/types';
import {
  detectVideoPlatform,
  isDirectVideoFile,
  resolveArticleVideos,
  resolveSmartCoverImage
} from '@shared/visualEnricher';
import { EditorialImage } from '@/components/EditorialImage';

interface ArticleVideoSectionProps {
  article: Article;
}

/**
 * 全平台直连视频播放器组件（绝不跳转搜索页！）：
 * 支持 YouTube / Shorts、X (Twitter)、B站、TikTok、抖音、小红书、Instagram、Vimeo、MP4 直链及任意视频平台：
 * 1. MP4/WebM 直链：使用原生 iPhone HTML5 <video playsInline controls> 页内流畅播放；
 * 2. YouTube / B站 / Vimeo / X 推文视频：点封面 ▶ 页内直接展开播放，也可直跳原 App 播这条视频；
 * 3. TikTok / 抖音 / 小红书 / Instagram / 官网原片：点封面 ▶ 直达该条具体视频原链（绝非搜索页）。
 */
export const ArticleVideoSection: React.FC<ArticleVideoSectionProps> = ({ article }) => {
  const directVideos = useMemo(() => resolveArticleVideos(article), [article]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  if (directVideos.length === 0) return null;

  const current = directVideos[activeIdx] || directVideos[0];
  const platformInfo = detectVideoPlatform(current.url, current.platform);
  const isNativeFile = isDirectVideoFile(current.url);
  const isTweetEmbed = platformInfo.id === 'x' && Boolean(current.embedUrl);
  const canPlayInline = isNativeFile || Boolean(current.embedUrl);

  return (
    <section className="video-cinema-card" aria-label="本篇精选实拍视频">
      <div className="video-card-head">
        <span className="kicker">
          <Tv size={14} />
          精选视频 · {canPlayInline ? '点击直接播放' : `直达 ${platformInfo.label} 原片`}
        </span>
        <span className="video-platform-hint">
          {current.channel ? `${current.channel} · ${platformInfo.label}` : platformInfo.label}
        </span>
      </div>

      <div className="video-player-shell">
        {isPlaying && isNativeFile ? (
          <div className="video-iframe-ratio">
            <video
              src={current.url}
              poster={current.thumbnail || resolveSmartCoverImage(article)}
              controls
              playsInline
              autoPlay
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }}
            />
          </div>
        ) : isPlaying && current.embedUrl ? (
          <div
            className="video-iframe-ratio"
            style={isTweetEmbed ? { aspectRatio: 'auto', minHeight: '420px', background: '#ffffff' } : undefined}
          >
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
              if (canPlayInline) {
                setIsPlaying(true);
              } else {
                window.open(current.url, '_blank', 'noopener,noreferrer');
              }
            }}
            aria-label={`播放视频：${current.title}`}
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
              {canPlayInline ? '点此直接在本页播放' : `点此直达 ${platformInfo.label} 播放这条视频`}
            </span>
          </button>
        )}

        <div className="video-meta-body">
          <h3 className="video-meta-title">{current.title}</h3>
          {current.whyWatch && <p className="video-meta-why">{current.whyWatch}</p>}

          <div className="video-action-row">
            {!isPlaying && canPlayInline && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
                onClick={() => setIsPlaying(true)}
              >
                <Play size={13} fill="currentColor" />
                {isTweetEmbed ? '页内展开 X 视频' : '页内直接播放'}
              </button>
            )}
            <a
              href={current.url}
              target="_blank"
              rel="noreferrer"
              className={`btn ${!isPlaying && canPlayInline ? 'btn-subtle' : 'btn-primary'} btn-sm`}
              style={{ flex: 1 }}
            >
              <ExternalLink size={13} />
              在 {platformInfo.label} 播原片
            </a>
          </div>
        </div>
      </div>

      {directVideos.length > 1 && (
        <div className="video-extra-list">
          {directVideos.map((v, idx) => {
            const p = detectVideoPlatform(v.url, v.platform);
            return (
              <button
                key={v.url}
                type="button"
                onClick={() => {
                  setActiveIdx(idx);
                  setIsPlaying(isDirectVideoFile(v.url) || Boolean(v.embedUrl));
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
                <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{p.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
