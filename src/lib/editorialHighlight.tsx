import React from 'react';

/**
 * 手机端「简悦」智能重点标注引擎
 * 设计铁律：
 * 1. 绝不切换为等宽代码字体或细瘦西文字体，确保中文、字母、数字高度与粗细完全统一、零“乱码感”；
 * 2. 三层柔和重点标记，让读者扫一眼就能抓住主旨：
 *    - 「核心概念/关键词」：纸本荧光笔暖色底纹高亮（.hl-concept）
 *    - 关键数据/百分比/跨度：等宽齐平数字 + 柔和淡底强调（.hl-number）
 *    - 冒号前导核心短语（如“核心原因在于：”）：自然加粗引导（.hl-lead-phrase）
 */

const TOKEN_REGEX =
  /(「[^」]{2,26}」|\d+(?:\.\d+)?(?:\s*[—–-]\s*\d+(?:\.\d+)?)?(?:\s*(?:%|‰|倍|小时|分钟|秒|年|天|个月|公里|米|平方米|万人|亿元|万|亿|kg\s*CO₂|kg|℃|°C|欧元|美元|元|层|篇|座|条|个))|\d+\/\d+)/g;

export function renderHighlightedText(text: string): React.ReactNode {
  if (!text) return null;

  // 若句首存在简短中文冒号前导（如「核心变化在于：」「但关键在于：」），优先加粗引导语
  const leadMatch = text.match(/^([^，。；：！？]{2,14}：)(.+)$/);
  if (leadMatch) {
    return (
      <>
        <strong className="hl-lead-phrase">{leadMatch[1]}</strong>
        {renderTokens(leadMatch[2])}
      </>
    );
  }

  return renderTokens(text);
}

function renderTokens(text: string): React.ReactNode {
  const parts = text.split(TOKEN_REGEX);
  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith('「') && part.endsWith('」')) {
      return (
        <mark key={idx} className="hl-concept">
          {part}
        </mark>
      );
    }

    if (/^\d/.test(part)) {
      // 仅对包含单位、小数、比例或 >= 3 位的有意义关键数字加柔和底纹，避免孤立单字数字杂乱
      const isMeaningfulNumber =
        part.length >= 3 || /[%‰/倍年米元层个条座天秒分]/.test(part);
      if (isMeaningfulNumber) {
        return (
          <span key={idx} className="hl-number">
            {part}
          </span>
        );
      }
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * 手机呼吸短段切分器：
 * 将过长的整块中文段落（超过 110 字且含多句）自动拆成 1–2 句一组的轻盈短段，
 * 彻底消除手机小屏上“黑压压一大坨字让人读不下去”的压迫感。
 */
export function splitMobileParagraphs(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= 110) return [trimmed];

  const sentences = trimmed.match(/[^。！？]+[。！？]?/g);
  if (!sentences || sentences.length <= 1) return [trimmed];

  const chunks: string[] = [];
  let buffer = '';

  for (const s of sentences) {
    const candidate = buffer + s;
    if (buffer && candidate.length > 98) {
      chunks.push(buffer.trim());
      buffer = s;
    } else {
      buffer = candidate;
    }
  }
  if (buffer.trim()) chunks.push(buffer.trim());

  return chunks;
}
