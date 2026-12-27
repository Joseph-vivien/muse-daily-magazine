import type { RecommendationResponse, WhatsAppDigestResponse } from './types.js';

/**
 * WhatsApp 每日简报生成器（前后端同构）
 * 默认采用「晨间极简简报风」：
 * - 5 条精短说人话的要点直接能在 WhatsApp 里 25 秒看完，绝不塞满 5 条又长又丑的网址墙；
 * - 最底部只留 1 个清爽总入口链接，哪条感兴趣再点进去看图解、视频与完整详情！
 */

function formatShortCnDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${parts[1]}月${parts[2]}日 ${weekdays[d.getUTCDay()]}`;
}

export function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = (rawUrl || 'http://localhost:4321').trim();
  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

const TOPIC_EMOJI: Record<string, string> = {
  科技: '💻',
  设计: '🎨',
  阅读: '📚',
  生活: '🌿',
  旅行: '✈️',
  建筑: '🏛️',
  声音与影像: '🎧',
  科学与生态: '🌍'
};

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
      emoji: TOPIC_EMOJI[entry.article.topic] || '📌',
      title: entry.article.title,
      hook,
      url: `${baseUrl}/article/${entry.article.id}`,
      bucket: entry.bucket,
      bucketLabel: entry.bucketLabel,
      reason: entry.recommendationReason
    };
  });

  const dateCn = formatShortCnDate(rec.date);
  const demoTag = rec.editionMeta.isDemo ? '（演示）' : '';
  let text = '';

  if (style === 'minimal') {
    // 极简一句话早报（纯文字 15 秒扫完 + 1 个入口）
    const lines = [
      `☀️ *今日早报 · ${dateCn}*${demoTag}`,
      '',
      ...items.map((it) => `${it.index}. *【${it.topic}】* ${it.hook}`),
      '',
      `👉 看感兴趣的完整图文：${baseUrl}`
    ];
    text = lines.join('\n');
  } else if (style === 'detailed') {
    // 带逐条独立链接版本（备选）
    const lines = [
      `☀️ *晨刊每日简报 · ${dateCn}*${demoTag}`,
      '',
      ...items.flatMap((it) => [
        `${it.emoji} *0${it.index}【${it.topic}】${it.title}*`,
        `${it.hook}`,
        `详情：${it.url}`,
        ''
      ]),
      `全部简报首页：${baseUrl}`
    ];
    text = lines.join('\n');
  } else {
    // 默认推荐：顶级每日简报风（WhatsApp 里 25 秒直接看完重点，底部仅 1 个清爽链接不刷屏！）
    const lines = [
      `☀️ *每日简报 · ${dateCn}*${demoTag}`,
      `_30 秒看完今日 ${items.length} 件值得知道的事：_`,
      '',
      ...items.flatMap((it) => [
        `${it.emoji} *${it.index}. 【${it.topic}】${it.title.split('：')[0]}*`,
        `${it.hook}`,
        ''
      ]),
      `👇 对哪条感兴趣？点这里看图解、听语音与详情：`,
      `${baseUrl}`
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
