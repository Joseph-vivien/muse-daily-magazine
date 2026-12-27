import type { RecommendationResponse, WhatsAppDigestResponse } from './types.js';

/**
 * WhatsApp 每日摘要排版生成器（前后端同构）
 */

function formatChineseDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${parts[0]}年${parts[1]}月${parts[2]}日 ${weekdays[d.getUTCDay()]}`;
}

export function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = (rawUrl || 'http://localhost:4321').trim();
  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

export function buildWhatsAppDigest(
  rec: RecommendationResponse,
  publicBaseUrl: string,
  style: 'editorial' | 'minimal' | 'detailed' = 'editorial',
  cloudApiConfigured = false
): WhatsAppDigestResponse {
  const baseUrl = normalizeBaseUrl(publicBaseUrl);
  const items = rec.dailyItems.map((entry, idx) => {
    const hook = entry.article.whatsappHook || entry.article.summary;
    return {
      index: idx + 1,
      topic: entry.article.topic,
      title: entry.article.title,
      hook,
      url: `${baseUrl}/article/${entry.article.id}`,
      bucket: entry.bucket,
      bucketLabel: entry.bucketLabel,
      reason: entry.recommendationReason
    };
  });

  const dateCn = formatChineseDate(rec.date);
  const demoTag = rec.editionMeta.isDemo ? '（演示期号）' : '';
  let text = '';

  if (style === 'minimal') {
    const lines = [
      `*晨刊 FOLIO MUSE · ${rec.date}*${demoTag}`,
      '',
      ...items.map(
        (it) => `${it.index}. 【${it.topic}】*${it.title}*\n${it.hook}\n${it.url}`
      ),
      '',
      `全部专题与兴趣微调：${baseUrl}`
    ];
    text = lines.join('\n');
  } else if (style === 'detailed') {
    const lines = [
      `🗞️ *晨刊 · FOLIO MUSE | 第 ${rec.editionMeta.issueNumber} 期*${demoTag}`,
      `_${dateCn} · 今日为你策展 ${items.length} 篇深度专题_`,
      '',
      ...items.flatMap((it) => [
        `*0${it.index} ｜ ${it.topic} · ${it.bucketLabel}*`,
        `*${it.title}*`,
        `导读：${it.hook}`,
        `推荐理由：_${it.reason}_`,
        `深度阅读 → ${it.url}`,
        ''
      ]),
      `──────────`,
      `完整版与历史日报：${baseUrl}`,
      `调整明日兴趣权重：${baseUrl}/interests`
    ];
    text = lines.join('\n');
  } else {
    const lines = [
      `*晨刊 · FOLIO MUSE*${demoTag}`,
      `_${dateCn} · NO.${String(rec.editionMeta.issueNumber).padStart(3, '0')}_`,
      '',
      ...items.flatMap((it) => [
        `*0${it.index} · 【${it.topic}】${it.title}*`,
        `${it.hook}`,
        `阅读专题：${it.url}`,
        ''
      ]),
      `— 今日精选首页：${baseUrl}`
    ];
    text = lines.join('\n');
  }

  const shareUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;

  return {
    date: rec.date,
    style,
    publicBaseUrl: baseUrl,
    text,
    shareUrl,
    items: items.map(({ index, topic, title, hook, url, bucket }) => ({
      index,
      topic,
      title,
      hook,
      url,
      bucket
    })),
    cloudApiConfigured
  };
}
