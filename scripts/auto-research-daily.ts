import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { DailyImportPayloadSchema, formatZodErrors } from '../shared/schema.js';

/**
 * GitHub Actions 每日全自动研究与发刊兜底引擎（可不依赖 Muse 独立每日出新刊！）
 *
 * 运行流程：
 * 1. 读取仓库中用户的最新兴趣画像（sync/muse-briefing.json）与近 14 天防重清单（public/content/recent-topics.json）
 * 2. 并发拉取多领域公开权威 RSS/Atom 信源（确保每篇报道都基于真实最新资讯与可点击原始 URL）
 * 3. 调用 Google GenAI SDK（Interactions API + gemini-helium）生成 5 篇符合九章 Schema 的深度中文专题
 * 4. 使用 Zod 严格校验（含自动纠错重试 1 次），通过后写入 content/daily/YYYY-MM-DD.json
 *
 * 所需环境变量：
 * - GEMINI_API_KEY（必填）
 * - GEMINI_MODEL（可选，默认 gemini-helium）
 */

interface RssCandidate {
  domain: string;
  publisher: string;
  title: string;
  link: string;
  pubDate: string;
  snippet: string;
}

const PUBLIC_RSS_FEEDS: Array<{ domain: string; publisher: string; url: string }> = [
  { domain: '科技', publisher: 'MIT Technology Review', url: 'https://www.technologyreview.com/feed/' },
  { domain: '科技', publisher: 'The Verge', url: 'https://www.theverge.com/rss/index.xml' },
  { domain: '设计', publisher: 'Dezeen', url: 'https://www.dezeen.com/feed/' },
  { domain: '建筑', publisher: 'ArchDaily', url: 'https://www.archdaily.com/rss' },
  { domain: '科学与生态', publisher: 'Nature News', url: 'https://www.nature.com/nature.rss' },
  { domain: '阅读与人文', publisher: 'Aeon', url: 'https://aeon.co/feed.rss' },
  { domain: '生活与旅行', publisher: 'BBC Culture', url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml' }
];

const LOCAL_COVERS_BY_TOPIC: Record<string, string> = {
  科技: '/images/cover-ai-studio.jpg',
  设计: '/images/cover-design-tactile.jpg',
  阅读: '/images/cover-bookshop.jpg',
  生活: '/images/cover-pocket-park.jpg',
  旅行: '/images/cover-night-train.jpg',
  建筑: '/images/cover-timber-arch.jpg',
  科学与生态: '/images/cover-ocean-fiber.jpg',
  声音与影像: '/images/cover-acoustics.jpg'
};

function stripXmlTags(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRssItems(xml: string, domain: string, publisher: string): RssCandidate[] {
  const items: RssCandidate[] = [];
  const itemMatches = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];

  for (const block of itemMatches.slice(0, 6)) {
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch =
      block.match(/<link[^>]+href=["']([^"']+)["']/i) ||
      block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const descMatch =
      block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) ||
      block.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i);
    const dateMatch =
      block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) ||
      block.match(/<updated[^>]*>([\s\S]*?)<\/updated>/i);

    const title = stripXmlTags(titleMatch?.[1] || '');
    const link = stripXmlTags(linkMatch?.[1] || '');
    const snippet = stripXmlTags(descMatch?.[1] || '').slice(0, 260);
    const pubDate = stripXmlTags(dateMatch?.[1] || '');

    if (title && link.startsWith('http')) {
      items.push({ domain, publisher, title, link, pubDate, snippet });
    }
  }
  return items;
}

async function fetchAllCandidates(): Promise<RssCandidate[]> {
  const settled = await Promise.allSettled(
    PUBLIC_RSS_FEEDS.map(async (feed) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(feed.url, {
          signal: controller.signal,
          headers: { 'User-Agent': 'FolioMuseAutoResearch/1.0' }
        });
        if (!res.ok) return [];
        const xml = await res.text();
        return parseRssItems(xml, feed.domain, feed.publisher);
      } catch {
        return [];
      } finally {
        clearTimeout(timer);
      }
    })
  );

  const combined: RssCandidate[] = [];
  for (const r of settled) {
    if (r.status === 'fulfilled') combined.push(...r.value);
  }
  return combined.slice(0, 32);
}

function getBeijingDateString(): string {
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  return now.toISOString().slice(0, 10);
}

function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('❌ 缺少环境变量 GEMINI_API_KEY。请在 GitHub Repository Secrets 中配置后再运行。');
    process.exit(1);
  }

  const today = process.env.TARGET_DATE || getBeijingDateString();
  const rootDir = process.cwd();
  const outDir = path.join(rootDir, 'content', 'daily');
  const outFile = path.join(outDir, `${today}.json`);

  if (fs.existsSync(outFile) && !process.argv.includes('--force')) {
    console.log(`ℹ️ 当日内容文件 content/daily/${today}.json 已存在，跳过重复生成（如需覆盖请传 --force）。`);
    return;
  }

  // 1. 读取兴趣画像与近 14 天防重清单
  const briefingPath = path.join(rootDir, 'sync', 'muse-briefing.json');
  const recentPath = path.join(rootDir, 'public', 'content', 'recent-topics.json');
  const schemaPath = path.join(rootDir, 'muse-handoff', 'ARTICLE_SCHEMA.json');

  const briefingJson = fs.existsSync(briefingPath)
    ? fs.readFileSync(briefingPath, 'utf-8')
    : '{"subscribedTopics":["科技","设计","阅读","生活","旅行"],"strategyRatio":{"core":60,"adjacent":25,"novel":15},"hiddenTopics":[]}';

  const recentTopicsJson = fs.existsSync(recentPath)
    ? fs.readFileSync(recentPath, 'utf-8')
    : '{"coveredEventClusters":[],"recentArticles":[]}';

  const schemaText = fs.existsSync(schemaPath) ? fs.readFileSync(schemaPath, 'utf-8') : '';

  // 2. 抓公开权威 RSS 最新候选素材
  console.log('🔎 正在抓取多领域权威公开资讯信源……');
  const candidates = await fetchAllCandidates();
  console.log(`   获取候选资讯线索：${candidates.length} 条`);

  if (candidates.length < 3) {
    console.error('❌ 抓取到的公开候选信源过少，中止生成以防止编造新闻。');
    process.exit(1);
  }

  const prompt = `你是高端数字杂志《晨刊 · FOLIO MUSE》的资深主编与资讯研究员。
请基于下方真实抓取到的今日权威资讯候选列表，为 ${today} 精选并撰写 5 篇高质量中文深度专题（严格满足 60% 核心兴趣 / 25% 跨界探索 / 15% 全新领域探索，避开隐藏主题与已报道事件），输出严格符合 JSON Schema 的单一 JSON 对象。

【硬性真实性与美学规范】
1. 所有文章必须基于下方候选列表中的真实链接，sources.url 必须原样使用下方真实可点击 URL，绝不编造链接！若某方面一手细节在摘要中未展开，务必在 sections.evidenceBoundaryNote 中如实告知资料边界。
2. 明确区分 fact（已证实事实）、analysis（分析观点）、prediction（预测展望）。
3. 善用「关键词引号」和具体数字，每篇至少在 perspectives.viewpoints 中提炼 1-2 句精彩引语 quote。
4. 文章 id 必须形如 "${today}-english-kebab-slug"（仅小写字母、数字和连字符）；isDemo 设为 false；coverImage 请从以下本地高清封面按主题任选匹配项：${JSON.stringify(LOCAL_COVERS_BY_TOPIC)}。
5. 输出纯 JSON，不要加额外解释文字。

【用户最新兴趣画像】
${briefingJson}

【近 14 天已报道防重清单（严禁重复相同 eventClusterId 或雷同话题）】
${recentTopicsJson}

【今日真实公开信源候选列表】
${JSON.stringify(candidates, null, 2)}

【必须严格遵守的 JSON Schema】
${schemaText}`;

  const modelName = process.env.GEMINI_MODEL || 'gemini-helium';
  const ai = new GoogleGenAI({ apiKey });

  console.log(`🧠 正在调用 ${modelName} 生成 ${today} 每日深度专刊……`);
  const firstInteraction = await ai.interactions.create({
    model: modelName,
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json'
    }
  });

  let rawOutput = firstInteraction.output_text || '';
  let parsedData: ReturnType<typeof DailyImportPayloadSchema.safeParse>;

  try {
    parsedData = DailyImportPayloadSchema.safeParse(extractJsonObject(rawOutput));
  } catch (e) {
    parsedData = DailyImportPayloadSchema.safeParse({});
  }

  // 若首次校验未通过，携带精确 Zod 错误详情自动纠错重试 1 次
  if (!parsedData.success) {
    const errors = formatZodErrors(parsedData.error);
    console.warn('⚠️ 首次生成存在 Schema 字段偏差，正在自动纠错重试：', errors.slice(0, 5));
    const fixInteraction = await ai.interactions.create({
      model: modelName,
      previous_interaction_id: firstInteraction.id,
      input: `你刚才输出的 JSON 未通过严格 Schema 校验，请完整修正以下错误并重新输出完整合法 JSON：\n${JSON.stringify(errors, null, 2)}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json'
      }
    });
    rawOutput = fixInteraction.output_text || '';
    parsedData = DailyImportPayloadSchema.safeParse(extractJsonObject(rawOutput));
  }

  if (!parsedData.success) {
    console.error('❌ 自动纠错后仍未通过 Schema 校验：');
    for (const err of formatZodErrors(parsedData.error)) {
      console.error(`  - ${err.path}: ${err.message}`);
    }
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(parsedData.data, null, 2), 'utf-8');
  console.log(`✅ 成功生成并校验通过：content/daily/${today}.json（共 ${parsedData.data.articles.length} 篇深度专题）`);
}

main().catch((err) => {
  console.error('❌ 每日自动研究脚本执行失败：', err);
  process.exit(1);
});
