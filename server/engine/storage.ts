import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SUBSCRIBED_TOPICS } from '../../shared/topics.js';
import { resolveSmartCoverImage } from '../../shared/visualEnricher.js';
import type {
  Article,
  DailyEdition,
  FeedbackEvent,
  ReadingSignal,
  UserConfig
} from '../../shared/types.js';
import type { BucketHistoryRecord } from './recommender.js';
import { SEED_ARTICLES, SEED_BUCKET_HISTORY, SEED_EDITIONS } from '../data/seed-content.js';

/**
 * 轻量、零原生编译依赖、支持原子落盘与文件直读的本地 JSON 持久层
 * 方便用户备份、版本控制，也方便 Muse/脚本直接通过文件或 API 读写。
 */

export interface StoreState {
  articles: Article[];
  editions: DailyEdition[];
  feedbacks: FeedbackEvent[];
  readings: ReadingSignal[];
  config: UserConfig;
  bucketHistory: BucketHistoryRecord[];
}

export function createDefaultConfig(): UserConfig {
  return {
    activeTheme: 'vintage-editorial',
    subscribedTopics: [...DEFAULT_SUBSCRIBED_TOPICS],
    strategyRatio: {
      core: 60,
      adjacent: 25,
      novel: 15
    },
    manualTopicWeights: {},
    hiddenTopics: [],
    publicBaseUrl: process.env.PUBLIC_BASE_URL || 'http://localhost:4321',
    dailyItemCount: 5,
    whatsappStyle: 'editorial'
  };
}

export class MagazineStore {
  public readonly dataDir: string;
  private state: StoreState;

  constructor(dataDir?: string) {
    this.dataDir = dataDir || path.resolve(process.cwd(), 'data');
    fs.mkdirSync(this.dataDir, { recursive: true });
    this.state = this.loadOrSeed();
  }

  private filePath(name: string): string {
    return path.join(this.dataDir, name);
  }

  /** 原子写入：先写临时文件再 rename，避免写入中途损坏 JSON */
  private atomicWrite(filename: string, data: unknown): void {
    const target = this.filePath(filename);
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmp, target);
  }

  private readJsonFile<T>(filename: string): T | null {
    const target = this.filePath(filename);
    if (!fs.existsSync(target)) return null;
    try {
      const raw = fs.readFileSync(target, 'utf-8');
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  private loadOrSeed(): StoreState {
    let articles = this.readJsonFile<Article[]>('articles.json');
    let editions = this.readJsonFile<DailyEdition[]>('editions.json');
    let feedbacks = this.readJsonFile<FeedbackEvent[]>('feedback.json');
    let readings = this.readJsonFile<ReadingSignal[]>('readings.json');
    let config = this.readJsonFile<UserConfig>('config.json');
    let bucketHistory = this.readJsonFile<BucketHistoryRecord[]>('bucket-history.json');

    if (!articles || articles.length === 0) {
      articles = structuredClone(SEED_ARTICLES);
      this.atomicWrite('articles.json', articles);
    }
    if (!editions || editions.length === 0) {
      editions = structuredClone(SEED_EDITIONS);
      this.atomicWrite('editions.json', editions);
    }
    if (!feedbacks) {
      feedbacks = [];
      this.atomicWrite('feedback.json', feedbacks);
    }
    if (!readings) {
      readings = [];
      this.atomicWrite('readings.json', readings);
    }
    if (!config) {
      config = createDefaultConfig();
      this.atomicWrite('config.json', config);
    }
    if (!bucketHistory) {
      bucketHistory = structuredClone(SEED_BUCKET_HISTORY);
      this.atomicWrite('bucket-history.json', bucketHistory);
    }

    return { articles, editions, feedbacks, readings, config, bucketHistory };
  }

  public getState(): StoreState {
    return this.state;
  }

  public getArticles(): Article[] {
    return this.state.articles;
  }

  public getArticleById(id: string): Article | undefined {
    return this.state.articles.find((a) => a.id === id);
  }

  public getEditions(): DailyEdition[] {
    return [...this.state.editions].sort((a, b) => b.date.localeCompare(a.date));
  }

  public getConfig(): UserConfig {
    return this.state.config;
  }

  public getFeedbacks(): FeedbackEvent[] {
    return this.state.feedbacks;
  }

  public getReadings(): ReadingSignal[] {
    return this.state.readings;
  }

  public getBucketHistory(): BucketHistoryRecord[] {
    return this.state.bucketHistory;
  }

  public updateConfig(patch: Partial<UserConfig>): UserConfig {
    this.state.config = {
      ...this.state.config,
      ...patch,
      strategyRatio: patch.strategyRatio
        ? { ...this.state.config.strategyRatio, ...patch.strategyRatio }
        : this.state.config.strategyRatio,
      manualTopicWeights: patch.manualTopicWeights
        ? { ...patch.manualTopicWeights }
        : this.state.config.manualTopicWeights
    };
    this.atomicWrite('config.json', this.state.config);
    return this.state.config;
  }

  /**
   * 写入或撤销用户反馈（点赞 / 点踩 / 收藏）
   * - 点赞与点踩互斥：点赞时自动撤销同篇文章此前未撤销的点踩，反之亦然
   * - 支持显式撤销（revoke=true）或重复点击同一动作切换撤销
   */
  public recordFeedback(input: {
    articleId: string;
    action: 'like' | 'dislike' | 'bookmark';
    scope: 'article' | 'topic';
    reason?: string;
    revoke?: boolean;
  }): { event?: FeedbackEvent; revoked: boolean } {
    const existingSame = this.state.feedbacks.filter(
      (f) => f.articleId === input.articleId && f.action === input.action && !f.revoked
    );

    if (input.revoke) {
      for (const item of existingSame) {
        item.revoked = true;
      }
      this.atomicWrite('feedback.json', this.state.feedbacks);
      return { revoked: true };
    }

    // 若已存在同动作且 scope 相同且无新 reason，则视为撤销切换
    if (
      existingSame.length > 0 &&
      existingSame[existingSame.length - 1].scope === input.scope &&
      !input.reason
    ) {
      for (const item of existingSame) {
        item.revoked = true;
      }
      this.atomicWrite('feedback.json', this.state.feedbacks);
      return { revoked: true };
    }

    // 否则先撤销同动作旧记录
    for (const item of existingSame) {
      item.revoked = true;
    }

    // 若为点赞/点踩，自动撤销对立动作
    if (input.action === 'like' || input.action === 'dislike') {
      const opposite = input.action === 'like' ? 'dislike' : 'like';
      for (const item of this.state.feedbacks) {
        if (item.articleId === input.articleId && item.action === opposite && !item.revoked) {
          item.revoked = true;
        }
      }
    }

    const newEvent: FeedbackEvent = {
      id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      articleId: input.articleId,
      action: input.action,
      scope: input.scope,
      reason: input.reason,
      timestamp: new Date().toISOString(),
      revoked: false
    };

    this.state.feedbacks.push(newEvent);
    this.atomicWrite('feedback.json', this.state.feedbacks);
    return { event: newEvent, revoked: false };
  }

  public revokeFeedbackById(feedbackId: string): boolean {
    const target = this.state.feedbacks.find((f) => f.id === feedbackId);
    if (!target) return false;
    target.revoked = true;
    this.atomicWrite('feedback.json', this.state.feedbacks);
    return true;
  }

  /** 记录阅读时长（弱信号累加） */
  public recordReading(articleId: string, secondsDelta: number, scrollDepth: number): ReadingSignal {
    const now = new Date().toISOString();
    let existing = this.state.readings.find((r) => r.articleId === articleId);
    if (!existing) {
      existing = {
        articleId,
        totalSeconds: Math.round(secondsDelta),
        maxScrollDepth: scrollDepth,
        lastReadAt: now
      };
      this.state.readings.push(existing);
    } else {
      existing.totalSeconds = Math.min(7200, Math.round(existing.totalSeconds + secondsDelta));
      existing.maxScrollDepth = Math.max(existing.maxScrollDepth, scrollDepth);
      existing.lastReadAt = now;
    }
    this.atomicWrite('readings.json', this.state.readings);
    return existing;
  }

  /** 导入新文章与日报期号（Upsert 模式：同 ID 覆盖更新，新 ID 新增） */
  public importContent(payload: {
    edition?: {
      date: string;
      issueNumber?: number;
      title: string;
      editorialNote: string;
      leadArticleId?: string;
      isDemo?: boolean;
    };
    articles: Article[];
  }): { importedCount: number; updatedCount: number; editionDate: string } {
    let importedCount = 0;
    let updatedCount = 0;

    for (const incoming of payload.articles) {
      const normalized: Article = {
        ...incoming,
        coverImage: resolveSmartCoverImage(incoming),
        createdAt: incoming.createdAt || new Date().toISOString()
      };
      const idx = this.state.articles.findIndex((a) => a.id === normalized.id);
      if (idx >= 0) {
        this.state.articles[idx] = normalized;
        updatedCount += 1;
      } else {
        this.state.articles.unshift(normalized);
        importedCount += 1;
      }
    }

    const editionDate = payload.edition?.date || payload.articles[0].date;
    const articleIdsForDate = payload.articles
      .filter((a) => a.date === editionDate)
      .map((a) => a.id);

    const existingEdIdx = this.state.editions.findIndex((e) => e.date === editionDate);
    const maxIssue = this.state.editions.reduce((m, e) => Math.max(m, e.issueNumber), 0);

    const editionRecord: DailyEdition = {
      date: editionDate,
      issueNumber:
        payload.edition?.issueNumber ??
        (existingEdIdx >= 0 ? this.state.editions[existingEdIdx].issueNumber : maxIssue + 1),
      title: payload.edition?.title || `${editionDate} · 每日精选`,
      editorialNote:
        payload.edition?.editorialNote ||
        '由 Muse 每日研究并导入的结构化深度专题集合。',
      leadArticleId: payload.edition?.leadArticleId || articleIdsForDate[0] || payload.articles[0].id,
      curatedArticleIds: Array.from(
        new Set([
          ...(existingEdIdx >= 0 ? this.state.editions[existingEdIdx].curatedArticleIds : []),
          ...articleIdsForDate
        ])
      ),
      isDemo: payload.edition?.isDemo ?? payload.articles.every((a) => a.isDemo)
    };

    if (existingEdIdx >= 0) {
      this.state.editions[existingEdIdx] = editionRecord;
    } else {
      this.state.editions.unshift(editionRecord);
    }

    this.atomicWrite('articles.json', this.state.articles);
    this.atomicWrite('editions.json', this.state.editions);

    return { importedCount, updatedCount, editionDate };
  }

  /** 记录每日实际派发的分桶历史，用于多日 60/25/15 累计平衡 */
  public upsertBucketHistory(record: BucketHistoryRecord): void {
    const idx = this.state.bucketHistory.findIndex((h) => h.date === record.date);
    if (idx >= 0) {
      this.state.bucketHistory[idx] = record;
    } else {
      this.state.bucketHistory.push(record);
    }
    this.state.bucketHistory.sort((a, b) => a.date.localeCompare(b.date));
    // 保留最近 30 天窗口
    if (this.state.bucketHistory.length > 30) {
      this.state.bucketHistory = this.state.bucketHistory.slice(-30);
    }
    this.atomicWrite('bucket-history.json', this.state.bucketHistory);
  }

  /** 清除反馈历史与/或重置推荐设置 */
  public resetUserData(options: { clearHistory?: boolean; resetPreferences?: boolean }): void {
    if (options.clearHistory) {
      this.state.feedbacks = [];
      this.state.readings = [];
      this.state.bucketHistory = structuredClone(SEED_BUCKET_HISTORY);
      this.atomicWrite('feedback.json', this.state.feedbacks);
      this.atomicWrite('readings.json', this.state.readings);
      this.atomicWrite('bucket-history.json', this.state.bucketHistory);
    }
    if (options.resetPreferences) {
      const currentTheme = this.state.config.activeTheme;
      const currentUrl = this.state.config.publicBaseUrl;
      this.state.config = {
        ...createDefaultConfig(),
        activeTheme: currentTheme,
        publicBaseUrl: currentUrl
      };
      this.atomicWrite('config.json', this.state.config);
    }
  }
}
