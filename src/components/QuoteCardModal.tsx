import React, { useEffect, useRef, useState } from 'react';
import { Download, Sparkles, X } from 'lucide-react';
import type { Article, ThemeId } from '@shared/types';
import { useTheme } from '@/context/ThemeContext';
import { resolveAssetUrl } from '@/lib/assets';

interface QuoteCardModalProps {
  open: boolean;
  onClose: () => void;
  article: Article;
  quoteText: string;
  quoteSource?: string;
}

const CARD_PALETTES: Record<
  ThemeId,
  { bg: string; surface: string; ink: string; muted: string; accent: string; line: string }
> = {
  'vintage-editorial': {
    bg: '#F5F0E6',
    surface: '#FBF8F1',
    ink: '#1E1C18',
    muted: '#6E6557',
    accent: '#16302B',
    line: '#B08448'
  },
  'minimal-editorial': {
    bg: '#FFFFFF',
    surface: '#F6F6F4',
    ink: '#111111',
    muted: '#666662',
    accent: '#111111',
    line: '#D4D4CF'
  },
  'dark-gilded': {
    bg: '#0E0E11',
    surface: '#17171B',
    ink: '#ECE6DA',
    muted: '#9C9488',
    accent: '#D4AF6A',
    line: '#735D34'
  },
  'soft-pastel-paper': {
    bg: '#FBF7F0',
    surface: '#FFFDF9',
    ink: '#2F2926',
    muted: '#7B6F68',
    accent: '#6A557C',
    line: '#D8B2A3'
  },
  'modern-broadsheet': {
    bg: '#FAF9F6',
    surface: '#FFFFFF',
    ink: '#0A0A0A',
    muted: '#525252',
    accent: '#C41E1E',
    line: '#0A0A0A'
  },
  'travel-journal': {
    bg: '#F4ECD8',
    surface: '#FAF4E5',
    ink: '#33271E',
    muted: '#776453',
    accent: '#2B4C6F',
    line: '#A63D2F'
  }
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';

  for (const ch of chars) {
    if (ch === '\n') {
      lines.push(current);
      current = '';
      continue;
    }
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * 杂志风高清金句分享长图卡片生成器（1080 × 1350 · 匹配当前选中的六大杂志主题）
 */
export const QuoteCardModal: React.FC<QuoteCardModalProps> = ({
  open,
  onClose,
  article,
  quoteText,
  quoteSource
}) => {
  const { theme, currentMeta } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const pal = CARD_PALETTES[theme];

    const renderCard = (img?: HTMLImageElement) => {
      // 背景底色
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      // 杂志外细框
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = 2;
      ctx.strokeRect(48, 48, W - 96, H - 96);

      // 顶部刊头
      ctx.fillStyle = pal.accent;
      ctx.font = '600 26px "Noto Serif SC", Georgia, serif';
      ctx.fillText('晨刊 · FOLIO MUSE', 92, 114);

      ctx.fillStyle = pal.muted;
      ctx.font = '400 22px "DM Sans", "Noto Sans SC", sans-serif';
      const metaRight = `${article.date}  ·  ${article.topic}`;
      const rw = ctx.measureText(metaRight).width;
      ctx.fillText(metaRight, W - 92 - rw, 114);

      // 刊头细线
      ctx.beginPath();
      ctx.moveTo(92, 140);
      ctx.lineTo(W - 92, 140);
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 封面摄影图（16:9 高雅裁剪）
      const imgX = 92;
      const imgY = 176;
      const imgW = W - 184;
      const imgH = 440;
      ctx.save();
      ctx.beginPath();
      ctx.rect(imgX, imgY, imgW, imgH);
      ctx.clip();
      if (img) {
        const scale = Math.max(imgW / img.width, imgH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        ctx.drawImage(img, imgX + (imgW - drawW) / 2, imgY + (imgH - drawH) / 2, drawW, drawH);
      } else {
        ctx.fillStyle = pal.surface;
        ctx.fillRect(imgX, imgY, imgW, imgH);
      }
      ctx.restore();
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = 1;
      ctx.strokeRect(imgX, imgY, imgW, imgH);

      // 大引号装饰
      ctx.fillStyle = pal.line;
      ctx.font = '700 84px Georgia, serif';
      ctx.fillText('“', 88, 702);

      // 摘录金句正文
      ctx.fillStyle = pal.ink;
      ctx.font = '600 40px "Noto Serif SC", Georgia, serif';
      const quoteLines = wrapCanvasText(ctx, quoteText.replace(/^[「“]|[」”]$/g, ''), W - 190, 5);
      let cursorY = 735;
      for (const line of quoteLines) {
        ctx.fillText(line, 96, cursorY);
        cursorY += 62;
      }

      // 引言出处
      if (quoteSource) {
        ctx.fillStyle = pal.accent;
        ctx.font = '500 24px "Noto Sans SC", sans-serif';
        ctx.fillText(`—— ${quoteSource}`, 96, cursorY + 24);
      }

      // 底部文章出处区
      const footTop = H - 220;
      ctx.beginPath();
      ctx.moveTo(92, footTop);
      ctx.lineTo(W - 92, footTop);
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = pal.muted;
      ctx.font = '500 20px "Noto Sans SC", sans-serif';
      ctx.fillText('摘自深度专题', 92, footTop + 44);

      ctx.fillStyle = pal.ink;
      ctx.font = '600 28px "Noto Serif SC", serif';
      const titleLines = wrapCanvasText(ctx, article.title, W - 184, 2);
      let ty = footTop + 88;
      for (const tl of titleLines) {
        ctx.fillText(tl, 92, ty);
        ty += 40;
      }

      ctx.fillStyle = pal.muted;
      ctx.font = '400 18px "JetBrains Mono", monospace';
      ctx.fillText(`STYLE ${currentMeta.number} ${currentMeta.englishName.toUpperCase()}`, 92, H - 72);

      try {
        setDataUrl(canvas.toDataURL('image/png'));
      } catch {
        setDataUrl('');
      }
    };

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => renderCard(image);
    image.onerror = () => renderCard(undefined);
    image.src = resolveAssetUrl(article.coverImage);
  }, [open, article, quoteText, quoteSource, theme, currentMeta]);

  if (!open) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `folio-muse-${article.id}-card.png`;
    link.href = dataUrl;
    link.click();
  };

  return (
    <div
      className="mag-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="杂志金句分享卡片"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mag-modal-sheet" style={{ maxWidth: '520px' }}>
        <div className="mag-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontFamily: 'var(--font-ui)', fontWeight: 600 }}>
            <Sparkles size={16} style={{ color: 'var(--accent-primary)' }} />
            杂志金句分享卡片（{currentMeta.name}风格）
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '1.1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <canvas
            ref={canvasRef}
            style={{
              width: '100%',
              maxWidth: '360px',
              height: 'auto',
              border: '1px solid var(--border-hairline)',
              display: 'block'
            }}
          />
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleDownload} disabled={!dataUrl}>
              <Download size={14} />
              保存高清杂志卡片 PNG
            </button>
            <button type="button" className="btn btn-subtle btn-sm" onClick={onClose}>
              关闭
            </button>
          </div>
          <p style={{ margin: 0, fontFamily: 'var(--font-ui)', fontSize: '0.75rem', color: 'var(--ink-muted)', textAlign: 'center' }}>
            切换网站顶部的六大视觉主题，即可生成不同纸张质感与配色的专属分享长图。
          </p>
        </div>
      </div>
    </div>
  );
};
