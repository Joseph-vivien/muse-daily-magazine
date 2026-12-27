import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { DailyImportPayloadSchema, formatZodErrors } from '../shared/schema.js';
import { generateDailyRecommendations } from '../shared/recommender.js';
import { resolveSmartCoverImage } from '../shared/visualEnricher.js';
import { DEFAULT_SUBSCRIBED_TOPICS } from '../shared/topics.js';
import { buildWhatsAppDigest } from '../shared/whatsapp.js';
import type { Article, DailyEdition, UserConfig } from '../shared/types.js';
import { SEED_ARTICLES, SEED_BUCKET_HISTORY, SEED_EDITIONS } from '../server/data/seed-content.js';

/**
 * GitHub Pages 零服务器静态发布后处理脚本：
 * 1. 合并内置演示期号 + 仓库 content/daily/*.json（严格 Zod Schema 校验）
 * 2. 输出 dist/client/content/manifest.json 供纯静态浏览器推荐引擎读取
 * 3. 为每篇文章生成独立 dist/client/article/<id>/index.html，注入 WhatsApp / Open Graph 封面预览卡片元标签
 * 4. 生成 SPA 路由入口页与 404.html + .nojekyll，彻底消除 GitHub Pages 刷新 404 问题
 */

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toAbsoluteAssetUrl(publicSiteUrl: string, coverImage: string): string {
  if (coverImage.startsWith('http://') || coverImage.startsWith('https://')) {
    return coverImage;
  }
  const cleanSite = publicSiteUrl.replace(/\/$/, '');
  const cleanPath = coverImage.startsWith('/') ? coverImage : `/${coverImage}`;
  return `${cleanSite}${cleanPath}`;
}

function injectOpenGraphTags(
  baseHtml: string,
  meta: {
    title: string;
    description: string;
    image: string;
    url: string;
    type?: string;
    imageWidth?: number;
    imageHeight?: number;
    imageType?: string;
  }
): string {
  const imgType = meta.imageType || 'image/jpeg';
  const imgW = meta.imageWidth || 1200;
  const imgH = meta.imageHeight || 630;
  const ogBlock = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:site_name" content="晨刊 · FOLIO MUSE" />`,
    `<meta property="og:type" content="${meta.type || 'article'}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:image" content="${escapeHtml(meta.image)}" />`,
    `<meta property="og:image:secure_url" content="${escapeHtml(meta.image)}" />`,
    `<meta property="og:image:type" content="${escapeHtml(imgType)}" />`,
    `<meta property="og:image:width" content="${imgW}" />`,
    `<meta property="og:image:height" content="${imgH}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.url)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(meta.image)}" />`
  ].join('\n    ');

  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name="description"[^>]*>/i, '');

  html = html.replace('</head>', `    ${ogBlock}\n  </head>`);
  return html;
}

function main() {
  const rootDir = process.cwd();
  const distDir = path.join(rootDir, 'dist', 'client');
  const indexHtmlPath = path.join(distDir, 'index.html');

  if (!fs.existsSync(indexHtmlPath)) {
    console.error('❌ 找不到 dist/client/index.html，请先运行 vite build');
    process.exit(1);
  }

  const publicSiteUrl = (
    process.env.PUBLIC_SITE_URL ||
    process.env.PUBLIC_BASE_URL ||
    'https://yourname.github.io/muse-daily-magazine'
  ).replace(/\/$/, '');

  // 1. 聚合内容：从内置种子起底，再叠加 content/daily/*.json
  const articleMap = new Map<string, Article>();
  for (const a of SEED_ARTICLES) articleMap.set(a.id, a);

  const editionMap = new Map<string, DailyEdition>();
  for (const e of SEED_EDITIONS) editionMap.set(e.date, e);

  const dailyDir = path.join(rootDir, 'content', 'daily');
  let customFileCount = 0;
  if (fs.existsSync(dailyDir)) {
    const files = fs
      .readdirSync(dailyDir)
      .filter((f) => f.endsWith('.json'))
      .sort();

    for (const file of files) {
      const fullPath = path.join(dailyDir, file);
      const raw = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
      const parsed = DailyImportPayloadSchema.safeParse(raw);
      if (!parsed.success) {
        console.error(`❌ 文件 content/daily/${file} 未通过 Schema 校验：`);
        for (const err of formatZodErrors(parsed.error)) {
          console.error(`   - ${err.path}: ${err.message}`);
        }
        process.exit(1);
      }

      customFileCount += 1;
      for (const art of parsed.data.articles) {
        articleMap.set(art.id, {
          ...art,
          coverImage: resolveSmartCoverImage(art)
        });
      }

      const edDate = parsed.data.edition?.date || parsed.data.articles[0].date;
      const existing = editionMap.get(edDate);
      const maxIssue = Array.from(editionMap.values()).reduce((m, e) => Math.max(m, e.issueNumber), 0);
      editionMap.set(edDate, {
        date: edDate,
        issueNumber: parsed.data.edition?.issueNumber ?? existing?.issueNumber ?? maxIssue + 1,
        title: parsed.data.edition?.title || `${edDate} · 每日精选`,
        editorialNote: parsed.data.edition?.editorialNote || '由 Muse 研究并提交至 GitHub 自动发布的每日深度专刊。',
        leadArticleId: parsed.data.edition?.leadArticleId || parsed.data.articles[0].id,
        curatedArticleIds: Array.from(
          new Set([...(existing?.curatedArticleIds || []), ...parsed.data.articles.map((a) => a.id)])
        ),
        isDemo: parsed.data.edition?.isDemo ?? parsed.data.articles.every((a) => a.isDemo)
      });
    }
  }

  const articles = Array.from(articleMap.values()).sort((a, b) => b.date.localeCompare(a.date));
  const editions = Array.from(editionMap.values()).sort((a, b) => b.date.localeCompare(a.date));

  const manifest = {
    generatedAt: new Date().toISOString(),
    publicSiteUrl,
    articles,
    editions,
    bucketHistory: SEED_BUCKET_HISTORY
  };

  // 2. 写出静态清单（dist/client 与 public 同步一份便于本地预览）
  const distManifestDir = path.join(distDir, 'content');
  fs.mkdirSync(distManifestDir, { recursive: true });
  fs.writeFileSync(path.join(distManifestDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');

  const publicManifestDir = path.join(rootDir, 'public', 'content');
  fs.mkdirSync(publicManifestDir, { recursive: true });
  fs.writeFileSync(path.join(publicManifestDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');

  // 2.5 自动生成最新一期 WhatsApp 纯文本摘要（content/latest-whatsapp.txt）与 RSS 2.0 订阅源（content/rss.xml）
  // 如果仓库已有 sync/profile.json，则优先按用户同步到云端的最新兴趣偏好生成排好版的摘要！
  let syncConfig: UserConfig = {
    activeTheme: 'vintage-editorial',
    subscribedTopics: [...DEFAULT_SUBSCRIBED_TOPICS],
    strategyRatio: { core: 60, adjacent: 25, novel: 15 },
    manualTopicWeights: {},
    hiddenTopics: [],
    publicBaseUrl: publicSiteUrl,
    dailyItemCount: 5,
    whatsappStyle: 'editorial'
  };
  let syncFeedbacks = [];
  let syncReadings = [];
  const syncPath = path.join(rootDir, 'sync', 'profile.json');
  if (fs.existsSync(syncPath)) {
    try {
      const snap = JSON.parse(fs.readFileSync(syncPath, 'utf-8'));
      if (snap.config) syncConfig = { ...syncConfig, ...snap.config, publicBaseUrl: publicSiteUrl };
      if (Array.isArray(snap.feedbacks)) syncFeedbacks = snap.feedbacks;
      if (Array.isArray(snap.readings)) syncReadings = snap.readings;
    } catch {
      // 忽略损坏的同步快照，回退默认配置
    }
  }

  const realArticles = articles.filter((a) => !a.isDemo);
  const recArticles = realArticles.length >= syncConfig.dailyItemCount ? realArticles : articles;
  const realEditions = editions.filter((e) => !e.isDemo);
  const recEditions = realArticles.length >= syncConfig.dailyItemCount && realEditions.length > 0 ? realEditions : editions;

  const latestRec = generateDailyRecommendations({
    targetDate: recEditions[0]?.date || '',
    articles: recArticles,
    editions: recEditions,
    feedbacks: syncFeedbacks,
    readings: syncReadings,
    config: syncConfig,
    bucketHistory: SEED_BUCKET_HISTORY
  });
  const latestDigest = buildWhatsAppDigest(latestRec, publicSiteUrl, syncConfig.whatsappStyle, false);

  fs.writeFileSync(path.join(distManifestDir, 'latest-whatsapp.txt'), latestDigest.text, 'utf-8');
  fs.writeFileSync(path.join(publicManifestDir, 'latest-whatsapp.txt'), latestDigest.text, 'utf-8');

  // 2.55 自动调用 Python Pillow 生成每日杂志简报高清海报图（daily-briefing-card.jpg）与 WhatsApp 轻量 OG 封面（og-cover.jpg + 每篇 <160KB 缩略图）
  const latestDate = latestRec.date || editions[0]?.date || '';
  const dateParts = latestDate.split('-').map(Number);
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const shortDateLabel =
    dateParts.length === 3 && !dateParts.some(Number.isNaN)
      ? `${dateParts[1]}月${dateParts[2]}日 ${weekdays[new Date(Date.UTC(dateParts[0], dateParts[1] - 1, dateParts[2])).getUTCDay()]}`
      : latestDate;

  let posterGenerated = false;
  const renderScriptPath = path.join(rootDir, 'scripts', 'render-briefing-card.py');
  if (fs.existsSync(renderScriptPath)) {
    const tmpMetaPath = path.join(os.tmpdir(), `folio-muse-poster-${Date.now()}.json`);
    const posterPayload = {
      publicDir: path.join(rootDir, 'public'),
      distDir,
      date: latestDate,
      dateLabel: shortDateLabel,
      issueNumber: latestRec.editionMeta.issueNumber,
      isDemo: latestRec.editionMeta.isDemo,
      items: latestRec.dailyItems.map((entry, idx) => ({
        index: idx + 1,
        id: entry.article.id,
        topic: entry.article.topic,
        title: entry.article.title,
        hook: entry.article.whatsappHook || entry.article.summary,
        coverImage: entry.article.coverImage
      })),
      allArticles: articles.map((a) => ({
        id: a.id,
        coverImage: a.coverImage
      }))
    };
    fs.writeFileSync(tmpMetaPath, JSON.stringify(posterPayload, null, 2), 'utf-8');
    const pythonBins = process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python'];
    for (const pyBin of pythonBins) {
      const res = spawnSync(pyBin, [renderScriptPath, tmpMetaPath], {
        encoding: 'utf-8',
        stdio: 'pipe'
      });
      if (res.status === 0) {
        if (res.stdout?.trim()) console.log(`   ${res.stdout.trim()}`);
        posterGenerated = true;
        break;
      }
      if (res.stderr?.trim()) {
        console.warn(`⚠️ [${pyBin}] 渲染每日简报海报失败：${res.stderr.trim().slice(0, 240)}`);
      }
    }
    try {
      fs.unlinkSync(tmpMetaPath);
    } catch {
      // 忽略临时文件清理失败
    }
  }

  // 同步导出机器可读的每日图文推送包（供 Muse 直接取高清海报 URL + 8 行精简配文）
  const whatsappBundle = {
    date: latestDate,
    issueNumber: latestRec.editionMeta.issueNumber,
    isDemo: latestRec.editionMeta.isDemo,
    posterImageUrl: `${publicSiteUrl}/content/daily-briefing-card.jpg`,
    ogCoverUrl: `${publicSiteUrl}/content/og-cover.jpg`,
    homeUrl: publicSiteUrl,
    caption: latestDigest.text,
    items: latestDigest.items
  };
  fs.writeFileSync(
    path.join(distManifestDir, 'latest-whatsapp.json'),
    JSON.stringify(whatsappBundle, null, 2),
    'utf-8'
  );
  fs.writeFileSync(
    path.join(publicManifestDir, 'latest-whatsapp.json'),
    JSON.stringify(whatsappBundle, null, 2),
    'utf-8'
  );

  const rssItemsXml = articles
    .slice(0, 20)
    .map(
      (a) => `    <item>
      <title>${escapeHtml(`【${a.topic}】${a.title}`)}</title>
      <link>${escapeHtml(`${publicSiteUrl}/article/${a.id}`)}</link>
      <guid isPermaLink="true">${escapeHtml(`${publicSiteUrl}/article/${a.id}`)}</guid>
      <pubDate>${new Date(`${a.date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${escapeHtml(a.whatsappHook || a.summary)}</description>
    </item>`
    )
    .join('\n');

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>晨刊 · FOLIO MUSE — 私人 AI 每日深度资讯杂志</title>
    <link>${escapeHtml(publicSiteUrl)}</link>
    <description>由 AI 深度研究与可解释个性化推荐引擎驱动的私人每日数字杂志</description>
    <language>zh-CN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${rssItemsXml}
  </channel>
</rss>
`;
  fs.writeFileSync(path.join(distManifestDir, 'rss.xml'), rssXml, 'utf-8');
  fs.writeFileSync(path.join(publicManifestDir, 'rss.xml'), rssXml, 'utf-8');

  // 2.6 自动导出近 14 天 / 最近 30 篇已报道防重清单（供 Muse 与自动研究脚本严格避重）
  const recentWindow = articles.slice(0, 30);
  const recentTopicsPayload = {
    generatedAt: new Date().toISOString(),
    windowNote:
      '最近已发布的 30 篇专题清单。Muse 或自动研究脚本每日选题前请务必避开以下 eventClusterId 与雷同主题，确保每天都有全新话题。',
    coveredEventClusters: Array.from(new Set(recentWindow.map((a) => a.eventClusterId))),
    recentArticles: recentWindow.map((a) => ({
      date: a.date,
      id: a.id,
      topic: a.topic,
      title: a.title,
      eventClusterId: a.eventClusterId,
      subtopics: a.subtopics
    }))
  };
  fs.writeFileSync(
    path.join(distManifestDir, 'recent-topics.json'),
    JSON.stringify(recentTopicsPayload, null, 2),
    'utf-8'
  );
  fs.writeFileSync(
    path.join(publicManifestDir, 'recent-topics.json'),
    JSON.stringify(recentTopicsPayload, null, 2),
    'utf-8'
  );

  const basePath = (process.env.VITE_BASE_PATH || '/').replace(/\/?$/, '/');
  const rawBaseHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
  // 兼容 GitHub Pages 子路径部署：同步修正 manifest 与 PWA 图标链接路径
  const baseHtml = rawBaseHtml
    .replace('href="/manifest.webmanifest"', `href="${basePath}manifest.webmanifest"`)
    .replace('href="/icons/icon.svg"', `href="${basePath}icons/icon.svg"`)
    .replace('href="/icons/icon-192.png"', `href="${basePath}icons/icon-192.png"`);

  // 同步更新 dist/client/manifest.webmanifest 的 start_url / scope
  const distManifestPath = path.join(distDir, 'manifest.webmanifest');
  if (fs.existsSync(distManifestPath)) {
    const webManifest = JSON.parse(fs.readFileSync(distManifestPath, 'utf-8'));
    webManifest.start_url = basePath;
    webManifest.scope = basePath;
    webManifest.icons = [
      { src: `${basePath}icons/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: `${basePath}icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      { src: `${basePath}icons/icon.svg`, sizes: 'any', type: 'image/svg+xml' }
    ];
    fs.writeFileSync(distManifestPath, JSON.stringify(webManifest, null, 2), 'utf-8');
  }

  // 3. 更新首页 index.html 的 Open Graph 卡片标签（优先指向 <145KB 的 1200x630 横版今日简报封面，确保 WhatsApp 秒抓出图！）
  const leadArt = latestRec.lead?.article || articles[0];
  if (leadArt) {
    const hasOgCover = fs.existsSync(path.join(distManifestDir, 'og-cover.jpg'));
    const homeOgImage = hasOgCover
      ? `${publicSiteUrl}/content/og-cover.jpg?v=${encodeURIComponent(latestDate)}`
      : toAbsoluteAssetUrl(publicSiteUrl, leadArt.coverImage);
    const homeHtml = injectOpenGraphTags(baseHtml, {
      title: `晨刊简报 · ${shortDateLabel} — FOLIO MUSE`,
      description: `今日 5 件要闻：${leadArt.whatsappHook || leadArt.title}｜点开看图解、听语音与深度详情`,
      image: homeOgImage,
      url: publicSiteUrl,
      type: 'website',
      imageWidth: 1200,
      imageHeight: 630,
      imageType: 'image/jpeg'
    });
    fs.writeFileSync(indexHtmlPath, homeHtml, 'utf-8');
  }

  // 4. 为每篇文章生成独立静态入口页（WhatsApp 爬虫抓取每篇专属标题 + 导读 + <160KB 轻量封面大图！）
  for (const art of articles) {
    const articleDir = path.join(distDir, 'article', art.id);
    fs.mkdirSync(articleDir, { recursive: true });
    const hasThumb = fs.existsSync(path.join(distDir, 'images', 'og', `${art.id}.jpg`));
    const artOgImage = hasThumb
      ? `${publicSiteUrl}/images/og/${art.id}.jpg`
      : toAbsoluteAssetUrl(publicSiteUrl, art.coverImage);
    const artHtml = injectOpenGraphTags(baseHtml, {
      title: `【${art.topic}】${art.title} — 晨刊 FOLIO MUSE`,
      description: art.whatsappHook || art.summary,
      image: artOgImage,
      url: `${publicSiteUrl}/article/${art.id}`,
      type: 'article',
      imageWidth: 1200,
      imageHeight: 630,
      imageType: 'image/jpeg'
    });
    fs.writeFileSync(path.join(articleDir, 'index.html'), artHtml, 'utf-8');
  }

  // 4.5 为今日 01–05 篇自动生成极短直达跳转入口页（/1、/2、/3、/4、/5）
  // 聊天里只需附带极短的 /1 ~ /5 链接，点击后 0 秒直接跳进当天对应的完整专题页，彻底告别占三行的超长网址！
  for (let i = 0; i < latestRec.dailyItems.length; i += 1) {
    const art = latestRec.dailyItems[i].article;
    const slotNum = String(i + 1);
    const shortDir = path.join(distDir, slotNum);
    fs.mkdirSync(shortDir, { recursive: true });
    const targetUrl = `${publicSiteUrl}/article/${art.id}`;
    const hasThumb = fs.existsSync(path.join(distDir, 'images', 'og', `${art.id}.jpg`));
    const artOgImage = hasThumb
      ? `${publicSiteUrl}/images/og/${art.id}.jpg`
      : toAbsoluteAssetUrl(publicSiteUrl, art.coverImage);
    const redirectHtml = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="robots" content="noindex, nofollow" />
    <meta http-equiv="refresh" content="0;url=${escapeHtml(targetUrl)}" />
    <title>0${slotNum}【${escapeHtml(art.topic)}】${escapeHtml(art.title)} — 晨刊</title>
    <meta name="description" content="${escapeHtml(art.whatsappHook || art.summary)}" />
    <meta property="og:site_name" content="晨刊 · FOLIO MUSE" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="0${slotNum}【${escapeHtml(art.topic)}】${escapeHtml(art.title)}" />
    <meta property="og:description" content="${escapeHtml(art.whatsappHook || art.summary)}" />
    <meta property="og:image" content="${escapeHtml(artOgImage)}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:url" content="${escapeHtml(targetUrl)}" />
    <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
  </head>
  <body style="font-family:-apple-system,sans-serif;padding:24px;color:#333;background:#f6f2ea;">
    <p>正在打开第 0${slotNum} 篇专题…… <a href="${escapeHtml(targetUrl)}">立即进入</a></p>
  </body>
</html>`;
    fs.writeFileSync(path.join(shortDir, 'index.html'), redirectHtml, 'utf-8');
  }

  // 5. 为其他主要路由和历史日报生成静态入口页 + 404.html + .nojekyll
  for (const route of ['themes', 'interests', 'archive', 'studio']) {
    const routeDir = path.join(distDir, route);
    fs.mkdirSync(routeDir, { recursive: true });
    fs.writeFileSync(path.join(routeDir, 'index.html'), baseHtml, 'utf-8');
  }

  for (const ed of editions) {
    const edDir = path.join(distDir, 'edition', ed.date);
    fs.mkdirSync(edDir, { recursive: true });
    fs.writeFileSync(path.join(edDir, 'index.html'), baseHtml, 'utf-8');
  }

  fs.writeFileSync(path.join(distDir, '404.html'), baseHtml, 'utf-8');
  fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf-8');

  console.log(`✅ GitHub Pages 静态发布构建完成！`);
  console.log(`   - 合并文章：${articles.length} 篇（含 ${customFileCount} 个 content/daily/ 文件）`);
  console.log(`   - 合并期号：${editions.length} 期`);
  console.log(`   - 已为全部 ${articles.length} 篇专题生成独立 WhatsApp 封面预览页（Open Graph）`);
  console.log(`   - 已自动导出每日推送纯文本：${publicSiteUrl}/content/latest-whatsapp.txt`);
  console.log(`   - 已自动导出每日简报高清海报：${publicSiteUrl}/content/daily-briefing-card.jpg (${posterGenerated ? '已生成' : '未生成'})`);
  console.log(`   - 已自动导出 WhatsApp 轻量封面：${publicSiteUrl}/content/og-cover.jpg (${posterGenerated ? '已生成' : '未生成'})`);
  console.log(`   - 已自动导出近 14 天防重清单：${publicSiteUrl}/content/recent-topics.json`);
  console.log(`   - 已自动导出 RSS 订阅源：${publicSiteUrl}/content/rss.xml`);
  console.log(`   - 目标公网根路径：${publicSiteUrl}`);
}

main();
