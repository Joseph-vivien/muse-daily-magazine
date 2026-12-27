import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ConfigPatchSchema,
  DailyImportPayloadSchema,
  FeedbackInputSchema,
  ReadingSignalInputSchema,
  formatZodErrors
} from '../shared/schema.js';
import { MAGAZINE_THEMES } from '../shared/topics.js';
import { handleMcpJsonRpc, MCP_TOOLS_CATALOG } from './engine/mcp.js';
import {
  deriveUserProfile,
  generateDailyRecommendations,
  getRelatedExploration
} from './engine/recommender.js';
import { MagazineStore } from './engine/storage.js';
import { buildWhatsAppDigest, sendViaWhatsAppCloudApi } from './engine/whatsapp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(options?: { dataDir?: string }) {
  const app = express();
  const store = new MagazineStore(options?.dataDir);

  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  /**
   * 可选的写入接口 Bearer Token 鉴权（设置环境变量 MUSE_API_TOKEN 后启用）
   * 适合公网部署给 Muse 调用时保护写入端点，本地体验无需配置即可直接使用。
   */
  const requireMuseTokenIfConfigured: express.RequestHandler = (req, res, next) => {
    const expected = process.env.MUSE_API_TOKEN;
    if (!expected) return next();
    // 浏览器同源前端请求可通过本地页面直接操作；外部 Muse 调用可携带 Authorization: Bearer <token>
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const headerToken = typeof req.headers['x-muse-token'] === 'string' ? req.headers['x-muse-token'] : '';
    if (token === expected || headerToken === expected) {
      return next();
    }
    return res.status(401).json({
      error: '未授权访问',
      message: '已启用 MUSE_API_TOKEN，请在请求头中提供 Authorization: Bearer <token>'
    });
  };

  // 健康检查
  app.get('/api/health', (_req, res) => {
    const state = store.getState();
    res.json({
      status: 'ok',
      service: 'folio-muse-magazine',
      articleCount: state.articles.length,
      editionCount: state.editions.length,
      activeTheme: state.config.activeTheme,
      tokenProtected: Boolean(process.env.MUSE_API_TOKEN),
      whatsappCloudConfigured: Boolean(
        process.env.WHATSAPP_CLOUD_TOKEN &&
          process.env.WHATSAPP_PHONE_NUMBER_ID &&
          process.env.WHATSAPP_RECIPIENT_PHONE
      )
    });
  });

  // 获取六大视觉主题清单
  app.get('/api/themes', (_req, res) => {
    res.json({
      activeTheme: store.getConfig().activeTheme,
      themes: MAGAZINE_THEMES
    });
  });

  // 获取/更新全局配置（视觉主题、订阅栏目、推荐配比、主题权重、隐藏主题、公网域名）
  app.get('/api/config', (_req, res) => {
    res.json(store.getConfig());
  });

  app.patch('/api/config', (req, res) => {
    const parsed = ConfigPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: '配置参数校验失败',
        details: formatZodErrors(parsed.error)
      });
    }
    const updated = store.updateConfig(parsed.data);
    return res.json(updated);
  });

  // 获取每日个性化精选推荐（核心入口）
  app.get('/api/recommendations', (req, res) => {
    const state = store.getState();
    const date = typeof req.query.date === 'string' ? req.query.date : '';
    const topic = typeof req.query.topic === 'string' ? req.query.topic : undefined;

    const result = generateDailyRecommendations({
      targetDate: date,
      articles: state.articles,
      editions: state.editions,
      feedbacks: state.feedbacks,
      readings: state.readings,
      config: state.config,
      bucketHistory: state.bucketHistory,
      topicFilter: topic
    });

    res.json(result);
  });

  // 获取历史日报归档列表
  app.get('/api/editions', (_req, res) => {
    const state = store.getState();
    const editions = store.getEditions().map((ed) => {
      const rec = generateDailyRecommendations({
        targetDate: ed.date,
        articles: state.articles,
        editions: state.editions,
        feedbacks: state.feedbacks,
        readings: state.readings,
        config: state.config,
        bucketHistory: state.bucketHistory
      });
      return {
        ...ed,
        articleCount: rec.dailyItems.length,
        leadArticle: rec.lead?.article
          ? {
              id: rec.lead.article.id,
              title: rec.lead.article.title,
              topic: rec.lead.article.topic,
              coverImage: rec.lead.article.coverImage,
              summary: rec.lead.article.summary
            }
          : null,
        topics: Array.from(new Set(rec.dailyItems.map((i) => i.article.topic)))
      };
    });
    res.json({ editions });
  });

  // 获取单篇深度专题详情（含透明推荐解释 + 跨界延伸主题与阅读）
  app.get('/api/articles/:id', (req, res) => {
    const article = store.getArticleById(req.params.id);
    if (!article) {
      return res.status(404).json({ error: '未找到对应深度专题', id: req.params.id });
    }

    const state = store.getState();
    const profile = deriveUserProfile(
      state.articles,
      state.feedbacks,
      state.readings,
      state.config,
      state.bucketHistory
    );
    const rec = generateDailyRecommendations({
      targetDate: article.date,
      articles: state.articles,
      editions: state.editions,
      feedbacks: state.feedbacks,
      readings: state.readings,
      config: state.config,
      bucketHistory: state.bucketHistory
    });

    const rankedEntry =
      rec.dailyItems.find((r) => r.article.id === article.id) ||
      rec.allRanked.find((r) => r.article.id === article.id);

    const related = getRelatedExploration(article, state.articles, profile);

    const dailyOrder = rec.dailyItems;
    const idxInIssue = dailyOrder.findIndex((i) => i.article.id === article.id);
    const toNavCard = (entry?: (typeof dailyOrder)[number]) =>
      entry
        ? {
            id: entry.article.id,
            title: entry.article.title,
            topic: entry.article.topic,
            summary: entry.article.whatsappHook || entry.article.summary,
            coverImage: entry.article.coverImage,
            readingTimeMinutes: entry.article.readingTimeMinutes
          }
        : null;

    const issueNavigation = {
      issueDate: rec.date,
      currentIndex: idxInIssue >= 0 ? idxInIssue + 1 : 0,
      totalInIssue: dailyOrder.length,
      prev: idxInIssue > 0 ? toNavCard(dailyOrder[idxInIssue - 1]) : null,
      next:
        idxInIssue >= 0 && idxInIssue + 1 < dailyOrder.length
          ? toNavCard(dailyOrder[idxInIssue + 1])
          : idxInIssue < 0 && dailyOrder.length > 0
            ? toNavCard(dailyOrder[0])
            : null
    };

    return res.json({
      article,
      recommendation: rankedEntry || null,
      related,
      issueNavigation,
      userState: {
        liked: profile.likedArticleIds.includes(article.id),
        disliked: profile.dislikedArticleIds.includes(article.id),
        bookmarked: profile.bookmarkedArticleIds.includes(article.id),
        readingSeconds: state.readings.find((r) => r.articleId === article.id)?.totalSeconds ?? 0
      }
    });
  });

  // 获取全量文章清单（供搜索或 Muse 查询）
  app.get('/api/articles', (req, res) => {
    const topic = typeof req.query.topic === 'string' ? req.query.topic : '';
    const articles = store.getArticles();
    const filtered = topic ? articles.filter((a) => a.topic === topic) : articles;
    res.json({ total: filtered.length, articles: filtered });
  });

  // 获取用户兴趣画像与仪表盘数据
  app.get('/api/profile', (_req, res) => {
    const state = store.getState();
    const profile = deriveUserProfile(
      state.articles,
      state.feedbacks,
      state.readings,
      state.config,
      state.bucketHistory
    );

    const articleMap = new Map(state.articles.map((a) => [a.id, a]));
    const activeFeedbacks = state.feedbacks
      .filter((f) => !f.revoked)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .map((f) => ({
        ...f,
        articleTitle: articleMap.get(f.articleId)?.title || f.articleId,
        articleTopic: articleMap.get(f.articleId)?.topic || '未知主题'
      }));

    const bookmarkedArticles = profile.bookmarkedArticleIds
      .map((id) => articleMap.get(id))
      .filter(Boolean);

    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const recentReadings = state.readings.filter((r) => r.lastReadAt >= sevenDaysAgo);
    const totalReadMinutes = Math.round(
      recentReadings.reduce((acc, r) => acc + r.totalSeconds, 0) / 60
    );

    res.json({
      config: state.config,
      profile,
      activeFeedbacks,
      bookmarkedArticles,
      weeklyRecap: {
        readArticleCount: recentReadings.length,
        totalReadMinutes,
        likedCount: activeFeedbacks.filter((f) => f.action === 'like' && f.timestamp >= sevenDaysAgo).length,
        bookmarkedCount: bookmarkedArticles.length,
        topBridge: profile.crossDomainLinks[0]?.bridgeName || '科技 × 设计',
        exploredNewCount: profile.exploredNewTopics.length
      }
    });
  });

  // 写入 / 切换 / 撤销反馈（赞、踩、收藏）
  app.post('/api/feedback', (req, res) => {
    const parsed = FeedbackInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: '反馈请求格式不正确',
        details: formatZodErrors(parsed.error)
      });
    }
    const exists = store.getArticleById(parsed.data.articleId);
    if (!exists) {
      return res.status(404).json({ error: '目标文章不存在' });
    }

    const result = store.recordFeedback(parsed.data);
    const state = store.getState();
    const profile = deriveUserProfile(
      state.articles,
      state.feedbacks,
      state.readings,
      state.config,
      state.bucketHistory
    );

    return res.json({
      ok: true,
      ...result,
      userState: {
        liked: profile.likedArticleIds.includes(parsed.data.articleId),
        disliked: profile.dislikedArticleIds.includes(parsed.data.articleId),
        bookmarked: profile.bookmarkedArticleIds.includes(parsed.data.articleId)
      },
      updatedTopicPreference: profile.topics.find((t) => t.topic === exists.topic) || null
    });
  });

  // 按反馈事件 ID 撤销单条历史反馈
  app.delete('/api/feedback/:id', (req, res) => {
    const ok = store.revokeFeedbackById(req.params.id);
    if (!ok) {
      return res.status(404).json({ error: '未找到对应反馈记录' });
    }
    return res.json({ ok: true });
  });

  // 记录阅读时长弱信号
  app.post('/api/reading-signal', (req, res) => {
    const parsed = ReadingSignalInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: '阅读时长参数无效', details: formatZodErrors(parsed.error) });
    }
    const signal = store.recordReading(
      parsed.data.articleId,
      parsed.data.secondsDelta,
      parsed.data.scrollDepth
    );
    return res.json({ ok: true, signal });
  });

  // 清除历史记录 / 重置推荐算法配置
  app.post('/api/profile/reset', (req, res) => {
    const clearHistory = Boolean(req.body?.clearHistory ?? true);
    const resetPreferences = Boolean(req.body?.resetPreferences ?? false);
    store.resetUserData({ clearHistory, resetPreferences });
    return res.json({ ok: true, clearHistory, resetPreferences });
  });

  // 内容 Schema 校验（不入库，供前端预览和 Muse 预校验）
  app.post('/api/content/validate', (req, res) => {
    const parsed = DailyImportPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        valid: false,
        errors: formatZodErrors(parsed.error)
      });
    }
    return res.json({
      valid: true,
      articleCount: parsed.data.articles.length,
      editionDate: parsed.data.edition?.date || parsed.data.articles[0].date,
      titles: parsed.data.articles.map((a) => ({ id: a.id, topic: a.topic, title: a.title }))
    });
  });

  // 导入每日内容（支持单次覆盖更新或发布新日报）
  app.post('/api/content/import', requireMuseTokenIfConfigured, (req, res) => {
    const parsed = DailyImportPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: '内容 JSON 未通过 Schema 校验',
        details: formatZodErrors(parsed.error)
      });
    }

    const summary = store.importContent(parsed.data);
    const state = store.getState();
    const rec = generateDailyRecommendations({
      targetDate: summary.editionDate,
      articles: state.articles,
      editions: state.editions,
      feedbacks: state.feedbacks,
      readings: state.readings,
      config: state.config,
      bucketHistory: state.bucketHistory
    });

    // 记录该期实际分桶，供多日累计 60/25/15 平衡
    store.upsertBucketHistory({
      date: summary.editionDate,
      core: rec.quotaUsed.core,
      adjacent: rec.quotaUsed.adjacent,
      novel: rec.quotaUsed.novel
    });

    const baseUrl = state.config.publicBaseUrl.replace(/\/$/, '');
    return res.json({
      ok: true,
      ...summary,
      publishedUrls: parsed.data.articles.map((a) => ({
        id: a.id,
        topic: a.topic,
        title: a.title,
        url: `${baseUrl}/article/${a.id}`
      }))
    });
  });

  // 生成 WhatsApp 每日摘要
  app.get('/api/whatsapp/digest', (req, res) => {
    const state = store.getState();
    const date = typeof req.query.date === 'string' ? req.query.date : '';
    const styleParam = typeof req.query.style === 'string' ? req.query.style : state.config.whatsappStyle;
    const style = styleParam === 'minimal' || styleParam === 'detailed' ? styleParam : 'editorial';
    const baseUrl =
      typeof req.query.baseUrl === 'string' && req.query.baseUrl.trim()
        ? req.query.baseUrl.trim()
        : state.config.publicBaseUrl;

    const rec = generateDailyRecommendations({
      targetDate: date,
      articles: state.articles,
      editions: state.editions,
      feedbacks: state.feedbacks,
      readings: state.readings,
      config: state.config,
      bucketHistory: state.bucketHistory
    });

    const digest = buildWhatsAppDigest(rec, baseUrl, style);
    res.json(digest);
  });

  // 触发 Meta WhatsApp Cloud API 发送（若未配置，返回清晰提示）
  app.post('/api/whatsapp/send', requireMuseTokenIfConfigured, async (req, res) => {
    const state = store.getState();
    const date = typeof req.body?.date === 'string' ? req.body.date : '';
    const style =
      req.body?.style === 'minimal' || req.body?.style === 'detailed'
        ? req.body.style
        : state.config.whatsappStyle;
    const rec = generateDailyRecommendations({
      targetDate: date,
      articles: state.articles,
      editions: state.editions,
      feedbacks: state.feedbacks,
      readings: state.readings,
      config: state.config,
      bucketHistory: state.bucketHistory
    });
    const digest = buildWhatsAppDigest(rec, state.config.publicBaseUrl, style);
    const result = await sendViaWhatsAppCloudApi(digest.text);
    res.status(result.ok ? 200 : 400).json({ ...result, digest });
  });

  // 面向 Muse 的简化一体化状态与能力接口
  app.get('/api/muse/briefing', (_req, res) => {
    const state = store.getState();
    const profile = deriveUserProfile(
      state.articles,
      state.feedbacks,
      state.readings,
      state.config,
      state.bucketHistory
    );
    res.json({
      guide: 'Muse 每日研究与选题简报：请按以下兴趣分布、跨界偏好与 60/25/15 探索比例生成当日结构化专题 JSON。',
      subscribedTopics: state.config.subscribedTopics,
      hiddenTopics: state.config.hiddenTopics,
      strategyRatio: state.config.strategyRatio,
      dailyItemCount: state.config.dailyItemCount,
      publicBaseUrl: state.config.publicBaseUrl,
      topTopics: profile.topics.filter((t) => !t.hidden).slice(0, 8),
      activeCrossDomainBridges: profile.crossDomainLinks.filter((l) => l.strength >= 52).slice(0, 5),
      recentPositiveArticles: profile.likedArticleIds.slice(-5),
      recentDislikedArticles: profile.dislikedArticleIds.slice(-5),
      mcpTools: MCP_TOOLS_CATALOG.map((t) => ({ name: t.name, description: t.description }))
    });
  });

  // 近 14 天已报道防重清单（供 Muse 每日选题前避开重复新闻）
  app.get('/api/muse/recent-topics', (_req, res) => {
    const articles = [...store.getArticles()]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 30);
    res.json({
      generatedAt: new Date().toISOString(),
      windowNote: '最近 30 篇已发布专题清单，请 Muse 选题时严格避开相同的 eventClusterId 与雷同话题。',
      coveredEventClusters: Array.from(new Set(articles.map((a) => a.eventClusterId))),
      recentArticles: articles.map((a) => ({
        date: a.date,
        id: a.id,
        topic: a.topic,
        title: a.title,
        eventClusterId: a.eventClusterId,
        subtopics: a.subtopics
      }))
    });
  });

  // 面向 Muse 的 Streamable HTTP / JSON-RPC MCP 端点
  app.post('/api/mcp', requireMuseTokenIfConfigured, (req, res) => {
    const response = handleMcpJsonRpc(req.body || {}, store);
    res.json(response);
  });

  // 托管前端静态资源与图片（生产模式直接由单端口服务）
  const publicDir = path.resolve(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
  }

  const clientDistDir = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.type('text/plain').send(
        'FOLIO MUSE API Server 正在运行。请使用 npm run dev 访问前端开发页（http://localhost:5173），或运行 npm run build && npm start 启动生产一体化站点。'
      );
    });
  }

  return { app, store };
}

// 仅作为主入口执行时启动监听，方便单元测试直接导入 createApp
const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  const port = Number(process.env.PORT || 4321);
  const { app } = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`\n  晨刊 · FOLIO MUSE 服务已启动`);
    console.log(`  本地访问：http://localhost:${port}`);
    console.log(`  Muse MCP 端点：http://localhost:${port}/api/mcp`);
    console.log(`  健康检查：http://localhost:${port}/api/health\n`);
  });
}
