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

function compactHeadlineForQuote(title: string, maxLen = 24): string {
  const clean = cleanOneLine(title);
  if (clean.length <= maxLen) return clean;
  const parts = clean.split(/[：:]/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    // 若前半句过短（如「八层先行」仅 4 字），核心主体在冒号后半段
    const main = parts[0].length <= 8 ? parts.slice(1).join('：') : parts[0];
    if (main.length <= maxLen) return main;
    const firstClause = main.split(/[，,；;]/)[0]?.trim() || main;
    if (firstClause.length >= 12 && firstClause.length <= maxLen) return firstClause;
    return `${main.slice(0, maxLen - 1)}…`;
  }
  return `${clean.slice(0, maxLen - 1)}…`;
}

export function buildWhatsAppDigest(
  rec: RecommendationResponse,
  publicBaseUrl: string,
  style: 'editorial' | 'minimal' | 'detailed' = 'editorial',
  cloudApiConfigured = false
): WhatsAppDigestResponse {
  const baseUrl = normalizeBaseUrl(publicBaseUrl);
  const items = rec.dailyItems.map((entry, idx) => {
    const hook = cleanOneLine(entry.article.whatsappHook || entry.article.summary).replace(/[。]+$/, '');
    const shortTitle = compactHeadlineForQuote(entry.article.title, 24);
    const oneLiner = hook.length >= 10 ? hook : shortTitle;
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
    // 极简纯数字早报（0 空行堆砌 + 底部 1 个总入口）
    const lines = [
      `*晨刊 · ${dateCn}*${demoTag}`,
      ...items.map((it) => `${it.index}. \`${it.shortTopic}\` ${it.hook}`),
      `全部简报：${baseUrl}`
    ];
    text = lines.join('\n');
  } else if (style === 'detailed') {
    // 完整永久专题链接版（备选）
    const lines = [
      `*晨刊 · ${dateCn}*${demoTag}`,
      '',
      ...items.flatMap((it) => [
        `> *0${it.index}* \`${it.shortTopic}\` *${it.title}*`,
        `> ${it.hook}`,
        `${it.url}`,
        ''
      ]),
      `全部简报首页：${baseUrl}`
    ];
    text = lines.join('\n');
  } else {
    // 定版推荐（版式一 / 引用竖线报刊风）：
    // 100% WhatsApp 原生纯文字格式（> 左竖线 + `灰底领域标签` + *粗体标题* + 极短 /1–/5 直达链接），绝不发图片附件！
    const blocks = items.map((it) =>
      [
        `> *0${it.index}* \`${it.shortTopic}\` *${it.shortTitle}*`,
        `> ${it.hook}`,
        `${it.shortUrl}`
      ].join('\n')
    );
    text = [`*晨刊 · ${dateCn}*${demoTag}`, ...blocks].join('\n\n');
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
