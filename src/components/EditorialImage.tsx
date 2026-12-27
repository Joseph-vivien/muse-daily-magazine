import React, { useEffect, useState } from 'react';
import { resolveAssetUrl } from '@/lib/assets';

const TOPIC_FALLBACK_IMAGES: Record<string, string> = {
  科技: '/images/cover-ai-studio.jpg',
  设计: '/images/cover-design-tactile.jpg',
  阅读: '/images/cover-bookshop.jpg',
  生活: '/images/cover-pocket-park.jpg',
  旅行: '/images/cover-night-train.jpg',
  建筑: '/images/cover-timber-arch.jpg',
  科学与生态: '/images/cover-ocean-fiber.jpg',
  声音与影像: '/images/cover-acoustics.jpg'
};

interface EditorialImageProps {
  src: string;
  alt: string;
  topic?: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  style?: React.CSSProperties;
}

/**
 * 智能杂志图片组件（防外链防盗链裂图）
 * 降级策略：原图 -> 匹配主题的本地高清摄影图 -> 杂志高定文字排印封面（绝不出现裂图框）
 */
export const EditorialImage: React.FC<EditorialImageProps> = ({
  src,
  alt,
  topic = '精选',
  className = 'editorial-photo',
  loading = 'eager',
  style
}) => {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'typo'>('primary');

  useEffect(() => {
    setStage('primary');
  }, [src]);

  if (stage === 'typo') {
    return (
      <div
        className={className}
        style={{
          ...style,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '1.5rem',
          background: 'var(--bg-subtle)',
          color: 'var(--ink-primary)',
          border: '1px solid var(--border-hairline)',
          width: '100%',
          height: '100%'
        }}
        role="img"
        aria-label={alt}
      >
        <div className="kicker" style={{ fontSize: '0.72rem' }}>
          FOLIO MUSE · {topic}
        </div>
        <div
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(1.05rem, 2vw, 1.45rem)',
            lineHeight: 1.35,
            fontWeight: 600,
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
          }}
        >
          {alt}
        </div>
        <div style={{ fontFamily: 'var(--font-mono-base)', fontSize: '0.68rem', color: 'var(--ink-muted)' }}>
          EDITORIAL ARCHIVE PLATE
        </div>
      </div>
    );
  }

  const fallbackPath = TOPIC_FALLBACK_IMAGES[topic] || '/images/cover-typography.jpg';
  const effectiveSrc =
    stage === 'primary' ? resolveAssetUrl(src) : resolveAssetUrl(fallbackPath);

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      className={className}
      loading={loading}
      style={style}
      onError={() => {
        if (stage === 'primary') {
          const primaryResolved = resolveAssetUrl(src);
          const fallbackResolved = resolveAssetUrl(fallbackPath);
          setStage(primaryResolved === fallbackResolved ? 'typo' : 'fallback');
        } else {
          setStage('typo');
        }
      }}
    />
  );
};
