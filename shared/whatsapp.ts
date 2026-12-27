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

function compactIndexLine(hook: string, title: string, maxLen = 28): string {
  const base = cleanOneLine(hook || title).replace(/[。！？.]+$/, '');
  if (base.length <= maxLen) return base;
  // 若有分句标点且前半句够完整（>=12字），直接取前半句更利落
  const firstClause = base.split(/[，,；;——]/)[0]?.trim() || '';
  if (firstClause.length >= 12 && firstClause.length <= maxLen) {
    return firstClause;
  }
  return `${base.slice(0, maxLen - 1)}…`;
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
    const shortTitle = compactIndexLine(hook, entry.article.title, 28);
    const oneLiner = hook.length >= 12 ? hook : `${shortTitle} — ${hook}`;
    const shortUrl = `${baseUrl}/${idx + 1}`;
    return {
      index: idx + 1,
      topic: entry.article.topic,
      shortTopic: compactTopicLabel(entry.article.topic),
      emoji: TOPIC_EMOJI[entry.article.topic] || '📌',
      numEmoji: NUM_EMOJI[idx] || `${idx + 1}.`,
      title: entry.article.title,
      shortTitle,
      hook: oneLiner,
      url: `${baseUrl}/article/${entry.article.id}`,
      shortUrl,
      bucket: entry.bucket,
      bucketLabel: entry.bucketLabel,
      reason: entry.recommendationReason
    };
  });

  const dateCn = formatShortCnDate(rec.date);
  const demoTag = rec.editionMeta.isDemo ? '（演示）' : '';
  let text = '';

  if (style === 'minimal') {
    // 极简纯数字早报（0 空行堆砌 + 顶部 1 个总入口）
    const lines = [
      `☀️ *今日早报 · ${dateCn}*${demoTag}`,
      ...items.map((it) => `${it.index}. 【${it.shortTopic}】${it.hook}`),
      `👉 看图解与详情：${baseUrl}`
    ];
    text = lines.join('\n');
  } else if (style === 'detailed') {
    // 完整专题直链版（含每篇永久独立 URL）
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
    // 定版推荐：搭配「版式01+数字角标海报图」，紧贴每个主题附带 1 条极短 /1–/5 直达短链，点哪个直接跳哪个！
    const lines = [
      `*晨刊简报 · ${dateCn}*${demoTag}（点编号短链直达该篇）`,
      ...items.flatMap((it) => [
        `*0${it.index}【${it.shortTopic}】${it.shortTitle}*`,
        `${it.shortUrl}`
      ])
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
