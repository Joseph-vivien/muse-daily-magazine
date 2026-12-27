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

const NUM_EMOJI = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣'];

function compactTopicLabel(topic: string): string {
  if (topic === '科学与生态') return '生态';
  if (topic === '声音与影像') return '影音';
  return topic;
}

function cleanOneLine(text: string): string {
  return (text || '').replace(/\s+/g, ' ').trim();
}

export function buildWhatsAppDigest(
  rec: RecommendationResponse,
  publicBaseUrl: string,
  style: 'editorial' | 'minimal' | 'detailed' = 'editorial',
  cloudApiConfigured = false
): WhatsAppDigestResponse {
  const baseUrl = normalizeBaseUrl(publicBaseUrl);
  const items = rec.dailyItems.map((entry, idx) => {
    const hook = cleanOneLine(entry.article.whatsappHook || entry.article.summary);
    const shortTitle = cleanOneLine(entry.article.title.split('：')[0] || entry.article.title);
    const oneLiner = hook.length >= 12 ? hook : `${shortTitle} — ${hook}`;
    return {
      index: idx + 1,
      topic: entry.article.topic,
      shortTopic: compactTopicLabel(entry.article.topic),
      emoji: TOPIC_EMOJI[entry.article.topic] || '📌',
      numEmoji: NUM_EMOJI[idx] || `${idx + 1}.`,
      title: entry.article.title,
      hook: oneLiner,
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
    // 极简纯数字早报（0 空行堆砌，10 秒扫完）
    const lines = [
      `☀️ *今日早报 · ${dateCn}*${demoTag}`,
      ...items.map((it) => `${it.index}. 【${it.shortTopic}】${it.hook}`),
      `👉 看图解与详情：${baseUrl}`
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
    // 默认推荐：极致清爽半屏每日简报（0 冗余空行 + 5 句人话要点 + 底部仅 1 个总入口链接，完美搭配每日海报图！）
    const lines = [
      `☀️ *晨刊简报 · ${dateCn}*${demoTag}`,
      ...items.map((it) => `${it.numEmoji} *【${it.shortTopic}】* ${it.hook}`),
      `👉 看图解、听语音与完整详情：`,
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
