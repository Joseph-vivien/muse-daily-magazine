import type {
  Article,
  DerivedUserProfile,
  FeedbackAction,
  FeedbackEvent,
  FeedbackScope,
  RecommendationResponse,
  RecommendedArticle,
  UserConfig,
  WhatsAppDigestResponse
} from '@shared/types';
import { staticApi } from './staticEngine';

/**
 * 双模 API 适配层：
 * - 若构建时指定 VITE_STATIC_MODE=true（GitHub Pages 部署），直接零延迟启用浏览器静态引擎；
 * - 否则自动探测一次 /api/health：若存在 Node.js 后端则直连 REST API，若无后端则平滑回退静态引擎。
 */

let detectedStaticMode: boolean | null =
  import.meta.env.VITE_STATIC_MODE === 'true' ? true : null;

let probePromise: Promise<boolean> | null = null;

export async function isStaticMode(): Promise<boolean> {
  if (detectedStaticMode !== null) return detectedStaticMode;
  if (!probePromise) {
    probePromise = fetch('/api/health', { method: 'GET' })
      .then((res) => {
        const contentType = res.headers.get('content-type') || '';
        detectedStaticMode = !(res.ok && contentType.includes('application/json'));
        return detectedStaticMode;
      })
      .catch(() => {
        detectedStaticMode = true;
        return true;
      });
  }
  return probePromise;
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {})
    },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || data.message || `请求失败（HTTP ${res.status}）`) as Error & {
      details?: unknown;
      status?: number;
    };
    err.details = data.details || data.errors;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export interface IssueNavItem {
  id: string;
  title: string;
  topic: string;
  summary: string;
  coverImage: string;
  readingTimeMinutes: number;
}

export interface ArticleDetailResponse {
  article: Article;
  recommendation: RecommendedArticle | null;
  related: {
    relatedTopics: Array<{ topic: string; relation: string; bridgeName?: string }>;
    relatedArticles: Article[];
  };
  issueNavigation?: {
    issueDate: string;
    currentIndex: number;
    totalInIssue: number;
    prev: IssueNavItem | null;
    next: IssueNavItem | null;
  };
  userState: {
    liked: boolean;
    disliked: boolean;
    bookmarked: boolean;
    readingSeconds: number;
  };
}

export interface WeeklyRecapStats {
  readArticleCount: number;
  totalReadMinutes: number;
  likedCount: number;
  bookmarkedCount: number;
  topBridge: string;
  exploredNewCount: number;
}

export interface ProfileDashboardResponse {
  config: UserConfig;
  profile: DerivedUserProfile;
  activeFeedbacks: Array<FeedbackEvent & { articleTitle: string; articleTopic: string }>;
  bookmarkedArticles: Article[];
  weeklyRecap: WeeklyRecapStats;
}

export interface EditionSummary {
  date: string;
  issueNumber: number;
  title: string;
  editorialNote: string;
  isDemo?: boolean;
  articleCount: number;
  leadArticle: {
    id: string;
    title: string;
    topic: string;
    coverImage: string;
    summary: string;
  } | null;
  topics: string[];
}

export const api = {
  getConfig: async () =>
    (await isStaticMode()) ? staticApi.getConfig() : request<UserConfig>('/api/config'),

  updateConfig: async (patch: Partial<UserConfig>) =>
    (await isStaticMode())
      ? staticApi.updateConfig(patch)
      : request<UserConfig>('/api/config', {
          method: 'PATCH',
          body: JSON.stringify(patch)
        }),

  getRecommendations: async (params?: { date?: string; topic?: string }) => {
    if (await isStaticMode()) return staticApi.getRecommendations(params);
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.topic && params.topic !== '全部') qs.set('topic', params.topic);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<RecommendationResponse>(`/api/recommendations${suffix}`);
  },

  getEditions: async () =>
    (await isStaticMode())
      ? staticApi.getEditions()
      : request<{ editions: EditionSummary[] }>('/api/editions'),

  getArticle: async (id: string) =>
    (await isStaticMode())
      ? staticApi.getArticle(id)
      : request<ArticleDetailResponse>(`/api/articles/${encodeURIComponent(id)}`),

  getProfile: async () =>
    (await isStaticMode())
      ? staticApi.getProfile()
      : request<ProfileDashboardResponse>('/api/profile'),

  submitFeedback: async (payload: {
    articleId: string;
    action: FeedbackAction;
    scope?: FeedbackScope;
    reason?: string;
    revoke?: boolean;
  }) =>
    (await isStaticMode())
      ? staticApi.submitFeedback(payload)
      : request<{
          ok: boolean;
          revoked: boolean;
          userState: { liked: boolean; disliked: boolean; bookmarked: boolean };
        }>('/api/feedback', {
          method: 'POST',
          body: JSON.stringify({ scope: 'article', ...payload })
        }),

  revokeFeedback: async (feedbackId: string) =>
    (await isStaticMode())
      ? staticApi.revokeFeedback(feedbackId)
      : request<{ ok: boolean }>(`/api/feedback/${encodeURIComponent(feedbackId)}`, {
          method: 'DELETE'
        }),

  recordReadingSignal: async (articleId: string, secondsDelta: number, scrollDepth: number) =>
    (await isStaticMode())
      ? staticApi.recordReadingSignal(articleId, secondsDelta, scrollDepth)
      : request<{ ok: boolean }>('/api/reading-signal', {
          method: 'POST',
          body: JSON.stringify({ articleId, secondsDelta, scrollDepth })
        }),

  resetProfile: async (options: { clearHistory: boolean; resetPreferences: boolean }) =>
    (await isStaticMode())
      ? staticApi.resetProfile(options)
      : request<{ ok: boolean }>('/api/profile/reset', {
          method: 'POST',
          body: JSON.stringify(options)
        }),

  validateImport: async (payload: unknown) =>
    (await isStaticMode())
      ? staticApi.validateImport(payload)
      : request<{
          valid: boolean;
          articleCount?: number;
          editionDate?: string;
          titles?: Array<{ id: string; topic: string; title: string }>;
          errors?: Array<{ path: string; message: string }>;
        }>('/api/content/validate', {
          method: 'POST',
          body: JSON.stringify(payload)
        }),

  importContent: async (payload: unknown) =>
    (await isStaticMode())
      ? staticApi.importContent(payload)
      : request<{
          ok: boolean;
          importedCount: number;
          updatedCount: number;
          editionDate: string;
          publishedUrls: Array<{ id: string; topic: string; title: string; url: string }>;
        }>('/api/content/import', {
          method: 'POST',
          body: JSON.stringify(payload)
        }),

  getWhatsAppDigest: async (params?: {
    date?: string;
    style?: 'editorial' | 'minimal' | 'detailed';
    baseUrl?: string;
  }) => {
    if (await isStaticMode()) return staticApi.getWhatsAppDigest(params);
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.style) qs.set('style', params.style);
    if (params?.baseUrl) qs.set('baseUrl', params.baseUrl);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<WhatsAppDigestResponse>(`/api/whatsapp/digest${suffix}`);
  },

  sendWhatsAppCloud: async (payload: { date?: string; style?: 'editorial' | 'minimal' | 'detailed' }) =>
    (await isStaticMode())
      ? staticApi.sendWhatsAppCloud()
      : request<{ ok: boolean; message: string }>('/api/whatsapp/send', {
          method: 'POST',
          body: JSON.stringify(payload)
        }),

  getMuseBriefing: async () =>
    (await isStaticMode())
      ? staticApi.getMuseBriefing()
      : request<Record<string, unknown>>('/api/muse/briefing')
};
