import { DailyImportPayloadSchema, formatZodErrors } from '@shared/schema';
import {
  deriveUserProfile,
  generateDailyRecommendations,
  getRelatedExploration,
  type BucketHistoryRecord
} from '@shared/recommender';
import { DEFAULT_SUBSCRIBED_TOPICS } from '@shared/topics';
import type {
  Article,
  DailyEdition,
  FeedbackAction,
  FeedbackEvent,
  FeedbackScope,
  ReadingSignal,
  UserConfig
} from '@shared/types';
import { buildWhatsAppDigest } from '@shared/whatsapp';
import { resolveSmartCoverImage } from '@shared/visualEnricher';
import { detectCurrentSiteBaseUrl, resolveAssetUrl } from './assets';

/**
 * GitHub Pages 零服务器纯静态运行时引擎
 * 当站点部署在 GitHub Pages（无运行中 Node.js 后端）时自动启用：
 * - 从静态打包文件 content/manifest.json 读取全部深度专题与历史日报
 * - 在浏览器端运行完全相同的个性化推荐算法、Schema 校验与 WhatsApp 摘要生成
 * - 将反馈、收藏、阅读时长、探索比例、主题风格持久化保存至 localStorage
 */

interface StaticManifest {
  generatedAt: string;
  articles: Article[];
  editions: DailyEdition[];
  bucketHistory: BucketHistoryRecord[];
}

const KEYS = {
  feedbacks: 'folio_muse_static_feedbacks_v1',
  readings: 'folio_muse_static_readings_v1',
  config: 'folio_muse_static_config_v1',
  customArticles: 'folio_muse_static_custom_articles_v1',
  customEditions: 'folio_muse_static_custom_editions_v1'
};

let manifestPromise: Promise<StaticManifest> | null = null;

async function loadManifest(): Promise<StaticManifest> {
  if (!manifestPromise) {
    const url = resolveAssetUrl('content/manifest.json');
    manifestPromise = fetch(url).then(async (r) => {
      if (!r.ok) {
        throw new Error(`无法加载静态内容清单（HTTP ${r.status}）`);
      }
      return (await r.json()) as StaticManifest;
    });
  }
  return manifestPromise;
}

function readLs<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLs(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 忽略配额异常
  }
}

function defaultStaticConfig(): UserConfig {
  return {
    activeTheme: 'vintage-editorial',
    subscribedTopics: [...DEFAULT_SUBSCRIBED_TOPICS],
    strategyRatio: { core: 60, adjacent: 25, novel: 15 },
    manualTopicWeights: {},
    hiddenTopics: [],
    publicBaseUrl: detectCurrentSiteBaseUrl(),
    dailyItemCount: 5,
    whatsappStyle: 'editorial'
  };
}

function getConfigSync(): UserConfig {
  const saved = readLs<Partial<UserConfig>>(KEYS.config, {});
  const defaults = defaultStaticConfig();
  return {
    ...defaults,
    ...saved,
    strategyRatio: { ...defaults.strategyRatio, ...(saved.strategyRatio || {}) },
    manualTopicWeights: { ...(saved.manualTopicWeights || {}) },
    publicBaseUrl: saved.publicBaseUrl || defaults.publicBaseUrl
  };
}

async function getMergedContent() {
  const manifest = await loadManifest();
  const customArticles = readLs<Article[]>(KEYS.customArticles, []);
  const customEditions = readLs<DailyEdition[]>(KEYS.customEditions, []);

  // 按 ID 合并（本地试导入的覆盖同 ID）
  const articleMap = new Map<string, Article>();
  for (const a of manifest.articles) articleMap.set(a.id, a);
  for (const a of customArticles) articleMap.set(a.id, a);

  const editionMap = new Map<string, DailyEdition>();
  for (const e of manifest.editions) editionMap.set(e.date, e);
  for (const e of customEditions) editionMap.set(e.date, e);

  return {
    articles: Array.from(articleMap.values()),
    editions: Array.from(editionMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
    bucketHistory: manifest.bucketHistory || [],
    feedbacks: readLs<FeedbackEvent[]>(KEYS.feedbacks, []),
    readings: readLs<ReadingSignal[]>(KEYS.readings, []),
    config: getConfigSync()
  };
}

export const staticApi = {
  async getConfig(): Promise<UserConfig> {
    return getConfigSync();
  },

  async updateConfig(patch: Partial<UserConfig>): Promise<UserConfig> {
    const current = getConfigSync();
    const next: UserConfig = {
      ...current,
      ...patch,
      strategyRatio: patch.strategyRatio
        ? { ...current.strategyRatio, ...patch.strategyRatio }
        : current.strategyRatio,
      manualTopicWeights: patch.manualTopicWeights
        ? { ...patch.manualTopicWeights }
        : current.manualTopicWeights
    };
    writeLs(KEYS.config, next);
    return next;
  },

  async getRecommendations(params?: { date?: string; topic?: string }) {
    const state = await getMergedContent();
    return generateDailyRecommendations({
      targetDate: params?.date || '',
      articles: state.articles,
      editions: state.editions,
      feedbacks: state.feedbacks,
      readings: state.readings,
      config: state.config,
      bucketHistory: state.bucketHistory,
      topicFilter: params?.topic
    });
  },

  async getEditions() {
    const state = await getMergedContent();
    const editions = state.editions.map((ed) => {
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
    return { editions };
  },

  async getArticle(id: string) {
    const state = await getMergedContent();
    const article = state.articles.find((a) => a.id === id);
    if (!article) throw new Error('未找到对应深度专题');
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
      rec.allRanked.find((r) => r.article.id === article.id) ||
      null;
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

    return {
      article,
      recommendation: rankedEntry,
      related,
      issueNavigation: {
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
      },
      userState: {
        liked: profile.likedArticleIds.includes(article.id),
        disliked: profile.dislikedArticleIds.includes(article.id),
        bookmarked: profile.bookmarkedArticleIds.includes(article.id),
        readingSeconds: state.readings.find((r) => r.articleId === article.id)?.totalSeconds ?? 0
      }
    };
  },

  async getProfile() {
    const state = await getMergedContent();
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
      .filter((x): x is Article => Boolean(x));
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const recentReadings = state.readings.filter((r) => r.lastReadAt >= sevenDaysAgo);
    const totalReadMinutes = Math.round(
      recentReadings.reduce((acc, r) => acc + r.totalSeconds, 0) / 60
    );
    return {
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
    };
  },

  async submitFeedback(payload: {
    articleId: string;
    action: FeedbackAction;
    scope?: FeedbackScope;
    reason?: string;
    revoke?: boolean;
  }) {
    const scope = payload.scope || 'article';
    const feedbacks = readLs<FeedbackEvent[]>(KEYS.feedbacks, []);
    const existingSame = feedbacks.filter(
      (f) => f.articleId === payload.articleId && f.action === payload.action && !f.revoked
    );

    let revoked = false;
    if (
      payload.revoke ||
      (existingSame.length > 0 &&
        existingSame[existingSame.length - 1].scope === scope &&
        !payload.reason)
    ) {
      for (const item of existingSame) item.revoked = true;
      revoked = true;
    } else {
      for (const item of existingSame) item.revoked = true;
      if (payload.action === 'like' || payload.action === 'dislike') {
        const opp = payload.action === 'like' ? 'dislike' : 'like';
        for (const item of feedbacks) {
          if (item.articleId === payload.articleId && item.action === opp && !item.revoked) {
            item.revoked = true;
          }
        }
      }
      feedbacks.push({
        id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        articleId: payload.articleId,
        action: payload.action,
        scope,
        reason: payload.reason,
        timestamp: new Date().toISOString(),
        revoked: false
      });
    }

    writeLs(KEYS.feedbacks, feedbacks);
    const state = await getMergedContent();
    const profile = deriveUserProfile(
      state.articles,
      state.feedbacks,
      state.readings,
      state.config,
      state.bucketHistory
    );
    return {
      ok: true,
      revoked,
      userState: {
        liked: profile.likedArticleIds.includes(payload.articleId),
        disliked: profile.dislikedArticleIds.includes(payload.articleId),
        bookmarked: profile.bookmarkedArticleIds.includes(payload.articleId)
      }
    };
  },

  async revokeFeedback(feedbackId: string) {
    const feedbacks = readLs<FeedbackEvent[]>(KEYS.feedbacks, []);
    const item = feedbacks.find((f) => f.id === feedbackId);
    if (item) {
      item.revoked = true;
      writeLs(KEYS.feedbacks, feedbacks);
    }
    return { ok: true };
  },

  async recordReadingSignal(articleId: string, secondsDelta: number, scrollDepth: number) {
    const readings = readLs<ReadingSignal[]>(KEYS.readings, []);
    const now = new Date().toISOString();
    const existing = readings.find((r) => r.articleId === articleId);
    if (existing) {
      existing.totalSeconds = Math.min(7200, Math.round(existing.totalSeconds + secondsDelta));
      existing.maxScrollDepth = Math.max(existing.maxScrollDepth, scrollDepth);
      existing.lastReadAt = now;
    } else {
      readings.push({
        articleId,
        totalSeconds: Math.round(secondsDelta),
        maxScrollDepth: scrollDepth,
        lastReadAt: now
      });
    }
    writeLs(KEYS.readings, readings);
    return { ok: true };
  },

  async resetProfile(options: { clearHistory: boolean; resetPreferences: boolean }) {
    if (options.clearHistory) {
      writeLs(KEYS.feedbacks, []);
      writeLs(KEYS.readings, []);
    }
    if (options.resetPreferences) {
      const curr = getConfigSync();
      writeLs(KEYS.config, {
        ...defaultStaticConfig(),
        activeTheme: curr.activeTheme,
        publicBaseUrl: curr.publicBaseUrl
      });
    }
    return { ok: true };
  },

  async validateImport(payload: unknown) {
    const parsed = DailyImportPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      const err = new Error('Schema 校验未通过') as Error & { details?: unknown };
      err.details = formatZodErrors(parsed.error);
      throw err;
    }
    return {
      valid: true,
      articleCount: parsed.data.articles.length,
      editionDate: parsed.data.edition?.date || parsed.data.articles[0].date,
      titles: parsed.data.articles.map((a) => ({ id: a.id, topic: a.topic, title: a.title }))
    };
  },

  async importContent(payload: unknown) {
    const parsed = DailyImportPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      const err = new Error('内容 JSON 未通过 Schema 校验') as Error & { details?: unknown };
      err.details = formatZodErrors(parsed.error);
      throw err;
    }

    const customArticles = readLs<Article[]>(KEYS.customArticles, []);
    const customEditions = readLs<DailyEdition[]>(KEYS.customEditions, []);
    let importedCount = 0;
    let updatedCount = 0;

    for (const rawArt of parsed.data.articles) {
      const art = { ...rawArt, coverImage: resolveSmartCoverImage(rawArt) };
      const idx = customArticles.findIndex((a) => a.id === art.id);
      if (idx >= 0) {
        customArticles[idx] = art;
        updatedCount += 1;
      } else {
        customArticles.unshift(art);
        importedCount += 1;
      }
    }

    const editionDate = parsed.data.edition?.date || parsed.data.articles[0].date;
    const editionRecord: DailyEdition = {
      date: editionDate,
      issueNumber: parsed.data.edition?.issueNumber || 128,
      title: parsed.data.edition?.title || `${editionDate} · 本地预览导入期号`,
      editorialNote:
        parsed.data.edition?.editorialNote ||
        '已导入当前浏览器本地预览；如需全设备公网可访问，请将此 JSON 提交到 GitHub 仓库的 content/daily/ 目录触发自动发布。',
      curatedArticleIds: parsed.data.articles.map((a) => a.id),
      isDemo: parsed.data.edition?.isDemo
    };

    const edIdx = customEditions.findIndex((e) => e.date === editionDate);
    if (edIdx >= 0) customEditions[edIdx] = editionRecord;
    else customEditions.unshift(editionRecord);

    writeLs(KEYS.customArticles, customArticles);
    writeLs(KEYS.customEditions, customEditions);

    const baseUrl = getConfigSync().publicBaseUrl.replace(/\/$/, '');
    return {
      ok: true,
      importedCount,
      updatedCount,
      editionDate,
      publishedUrls: parsed.data.articles.map((a) => ({
        id: a.id,
        topic: a.topic,
        title: a.title,
        url: `${baseUrl}/article/${a.id}`
      }))
    };
  },

  async getWhatsAppDigest(params?: {
    date?: string;
    style?: 'editorial' | 'minimal' | 'detailed';
    baseUrl?: string;
  }) {
    const state = await getMergedContent();
    const rec = generateDailyRecommendations({
      targetDate: params?.date || '',
      articles: state.articles,
      editions: state.editions,
      feedbacks: state.feedbacks,
      readings: state.readings,
      config: state.config,
      bucketHistory: state.bucketHistory
    });
    const style = params?.style || state.config.whatsappStyle || 'editorial';
    const url = params?.baseUrl?.trim() || state.config.publicBaseUrl || detectCurrentSiteBaseUrl();
    return buildWhatsAppDigest(rec, url, style, false);
  },

  async sendWhatsAppCloud() {
    return {
      ok: false,
      message:
        '当前运行在「GitHub Pages 零服务器纯静态模式」，无后台常驻服务器发送 Cloud API。请直接使用「一键复制文本 / 打开 WhatsApp 发送」，或由 Muse 在 WhatsApp 定时任务中直接发送。'
    };
  },

  async getMuseBriefing() {
    const state = await getMergedContent();
    const profile = deriveUserProfile(
      state.articles,
      state.feedbacks,
      state.readings,
      state.config,
      state.bucketHistory
    );
    return {
      mode: 'github-pages-static',
      guide:
        '可直接把这段最新兴趣画像复制发给 Muse，让它按你的最新偏好生成明日 content/daily/YYYY-MM-DD.json 并推送到 GitHub 自动发布。',
      subscribedTopics: state.config.subscribedTopics,
      hiddenTopics: state.config.hiddenTopics,
      strategyRatio: state.config.strategyRatio,
      publicBaseUrl: state.config.publicBaseUrl,
      topTopics: profile.topics.filter((t) => !t.hidden).slice(0, 8),
      activeCrossDomainBridges: profile.crossDomainLinks.filter((l) => l.strength >= 52).slice(0, 5),
      recentPositiveArticles: profile.likedArticleIds.slice(-5),
      recentDislikedArticles: profile.dislikedArticleIds.slice(-5)
    };
  },

  exportLocalSnapshot() {
    return {
      updatedAt: new Date().toISOString(),
      config: getConfigSync(),
      feedbacks: readLs<FeedbackEvent[]>(KEYS.feedbacks, []),
      readings: readLs<ReadingSignal[]>(KEYS.readings, [])
    };
  },

  applyCloudSnapshot(snapshot: {
    config: UserConfig;
    feedbacks: FeedbackEvent[];
    readings: ReadingSignal[];
  }) {
    if (snapshot.config) writeLs(KEYS.config, snapshot.config);
    if (Array.isArray(snapshot.feedbacks)) writeLs(KEYS.feedbacks, snapshot.feedbacks);
    if (Array.isArray(snapshot.readings)) writeLs(KEYS.readings, snapshot.readings);
  }
};
