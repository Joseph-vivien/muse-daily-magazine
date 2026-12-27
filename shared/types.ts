/**
 * 共享领域模型定义（前端与后端共用）
 * 严格分离内容数据、用户画像、推荐算法解释与视觉主题配置
 */

export type ThemeId =
  | 'vintage-editorial'
  | 'minimal-editorial'
  | 'dark-gilded'
  | 'soft-pastel-paper'
  | 'modern-broadsheet'
  | 'travel-journal';

export type EpistemicTag = 'fact' | 'analysis' | 'prediction';

export type RecommendationBucket = 'core' | 'adjacent' | 'novel';

export interface TimelineEvent {
  date: string;
  title: string;
  description: string;
  significance?: 'origin' | 'turning_point' | 'milestone' | 'recent';
  epistemic?: EpistemicTag;
}

export interface CauseItem {
  factor: string;
  stakeholder?: string;
  explanation: string;
  epistemic?: EpistemicTag;
}

export interface PerspectiveItem {
  stance: string;
  holder: string;
  argument: string;
  evidence: string;
  quote?: string;
}

export interface DataPoint {
  label: string;
  value: number;
  unit?: string;
  note?: string;
}

export interface ArticleChart {
  title: string;
  subtitle?: string;
  kind: 'bar' | 'comparison' | 'trend';
  sourceNote?: string;
  data: DataPoint[];
}

export interface DeepHighlight {
  title: string;
  detail: string;
  epistemic?: EpistemicTag;
}

export interface ImpactAnalysis {
  industry: string;
  society: string;
  individuals: string;
}

export interface FutureScenario {
  scenario: string;
  likelihood: '较高' | '中等' | '较低' | '不确定';
  timeframe: string;
  description: string;
  uncertainties: string;
}

export interface SourceLink {
  title: string;
  publisher: string;
  url: string;
  type: 'official' | 'academic' | 'media' | 'report' | 'reference';
  reliabilityScore: number; // 0-100
  note?: string;
}

export type VideoPlatform =
  | 'youtube'
  | 'bilibili'
  | 'x'
  | 'twitter'
  | 'tiktok'
  | 'douyin'
  | 'xiaohongshu'
  | 'instagram'
  | 'vimeo'
  | 'direct'
  | 'official'
  | 'other'
  | string;

export interface ArticleVideo {
  title: string;
  url: string;
  platform?: VideoPlatform;
  embedUrl?: string;
  thumbnail?: string;
  duration?: string;
  channel?: string;
  whyWatch?: string;
  isSearchPortal?: boolean;
}

export interface ArticleVisual {
  placement:
    | 'after_facts'
    | 'after_timeline'
    | 'after_causes'
    | 'after_perspectives'
    | 'after_highlights'
    | 'after_impacts'
    | 'after_outlook';
  kind: 'photo' | 'diagram';
  layout?: 'wide' | 'dual' | 'split' | 'triptych';
  title: string;
  caption: string;
  imageUrl?: string;
  secondaryImageUrl?: string;
  secondaryCaption?: string;
  tertiaryImageUrl?: string;
  tertiaryCaption?: string;
  diagramKey?: 'night-train-journey' | 'ai-workflow-shift' | 'tactile-interface-layers' | 'auto-flow';
  credit?: string;
}

export interface ArticleSections {
  /** 2. 到底发生了什么（核心事实） */
  whatHappened: {
    lead: string;
    keyFacts: string[];
  };
  /** 3. 完整来龙去脉（时间线） */
  timeline: TimelineEvent[];
  /** 4. 深层原因（驱动因素与动机） */
  deepCauses: CauseItem[];
  /** 5. 多方观点（立场、证据与争议） */
  perspectives: {
    controversySummary: string;
    viewpoints: PerspectiveItem[];
  };
  /** 6. 深度盘点（被忽略的细节与图表） */
  deepHighlights: {
    items: DeepHighlight[];
    chart?: ArticleChart;
  };
  /** 7. 影响分析（行业 / 社会 / 普通人） */
  impacts: ImpactAnalysis;
  /** 8. 未来展望（情景与不确定性） */
  futureOutlook: {
    scenarios: FutureScenario[];
    keyUncertainties: string[];
  };
  /** 正文穿插的场景实景配图、双图画廊与概念信息图解（解决纯文字想象困难） */
  visuals?: ArticleVisual[];
  /** 资料不足或边界说明（如实告知读者信息缺口） */
  evidenceBoundaryNote?: string;
}

export interface Article {
  id: string;
  date: string; // YYYY-MM-DD
  topic: string; // 一级主题，如 科技、设计、阅读、生活、旅行、建筑...
  subtopics: string[]; // 二级子主题 / 交叉概念
  tags: string[];
  eventClusterId: string; // 用于避免重复推荐同一事件
  title: string;
  subtitle?: string;
  summary: string; // 一句话/精短导读
  whatsappHook?: string; // 面向 WhatsApp 的极简导读
  coverImage: string;
  coverCaption?: string;
  coverCredit?: string;
  readingTimeMinutes: number;
  complexity: 'standard' | 'deep' | 'feature';
  qualityScore: number; // 0-100 内容质量分
  noveltyHint?: number; // 0-100 主题新颖提示
  isDemo?: boolean; // 明确标注是否为演示内容
  defaultRecommendationReason?: string; // 兜底或编辑手写推荐语
  sections: ArticleSections;
  sources: SourceLink[];
  /** 相关实拍/解说视频（支持页内直接播放 YouTube/B站 或一键跳转原片） */
  videos?: ArticleVideo[];
  createdAt?: string;
}

export interface DailyEdition {
  date: string; // YYYY-MM-DD
  issueNumber: number;
  title: string;
  editorialNote: string;
  leadArticleId?: string;
  curatedArticleIds: string[]; // 该日编辑/Muse 归档池
  isDemo?: boolean;
}

export type FeedbackAction = 'like' | 'dislike' | 'bookmark';
export type FeedbackScope = 'article' | 'topic';

export interface FeedbackEvent {
  id: string;
  articleId: string;
  action: FeedbackAction;
  scope: FeedbackScope;
  reason?: string;
  timestamp: string;
  revoked?: boolean;
}

export interface ReadingSignal {
  articleId: string;
  totalSeconds: number;
  maxScrollDepth: number; // 0-1
  lastReadAt: string;
}

export interface StrategyRatio {
  core: number; // 默认 60
  adjacent: number; // 默认 25
  novel: number; // 默认 15
}

export interface TopicPreference {
  topic: string;
  score: number; // 0-100 综合兴趣分
  baseScore: number;
  manualWeight: number; // 0.2 - 2.0 用户手动权重乘数
  hidden: boolean;
  subscribed: boolean; // 是否在用户的核心订阅主题栏中
  interactionCount: number;
  lastUpdated?: string;
}

export interface InterestChangeEntry {
  id: string;
  timestamp: string;
  topic: string;
  subtopics: string[];
  delta: number;
  reason: string;
  articleId?: string;
  articleTitle?: string;
}

export interface CrossDomainLink {
  from: string;
  to: string;
  bridgeName: string;
  description: string;
  strength: number; // 0-100
  discoveredByUser?: boolean;
}

export interface UserConfig {
  activeTheme: ThemeId;
  subscribedTopics: string[]; // 默认 5 个，可扩展
  strategyRatio: StrategyRatio;
  manualTopicWeights: Record<string, number>;
  hiddenTopics: string[];
  publicBaseUrl: string; // 用于生成真实可点击专题链接与 WhatsApp 摘要
  dailyItemCount: number; // 默认 5
  whatsappStyle: 'editorial' | 'minimal' | 'detailed';
}

export interface DerivedUserProfile {
  topics: TopicPreference[];
  subtopicScores: Record<string, number>;
  crossDomainLinks: CrossDomainLink[];
  recentChanges: InterestChangeEntry[];
  exploredNewTopics: Array<{
    topic: string;
    firstExploredAt: string;
    articleCount: number;
    likedCount: number;
  }>;
  likedArticleIds: string[];
  dislikedArticleIds: string[];
  bookmarkedArticleIds: string[];
  cumulativeBucketHistory: {
    core: number;
    adjacent: number;
    novel: number;
  };
}

export interface ScoreBreakdown {
  interestMatch: number; // 0-100
  freshness: number;
  sourceReliability: number;
  contentQuality: number;
  novelty: number;
  diversity: number;
  historyFeedback: number;
  total: number;
}

export interface RecommendedArticle {
  article: Article;
  bucket: RecommendationBucket;
  bucketLabel: string;
  scoreBreakdown: ScoreBreakdown;
  recommendationReason: string;
  matchedSignals: string[];
  crossDomainBridge?: string;
  userState: {
    liked: boolean;
    disliked: boolean;
    bookmarked: boolean;
    readingSeconds: number;
    read?: boolean;
  };
}

export interface RecommendationResponse {
  date: string;
  editionMeta: {
    issueNumber: number;
    title: string;
    editorialNote: string;
    isDemo: boolean;
  };
  lead: RecommendedArticle | null;
  dailyItems: RecommendedArticle[];
  allRanked: RecommendedArticle[];
  quotaUsed: {
    core: number;
    adjacent: number;
    novel: number;
    targetRatio: StrategyRatio;
    cumulativeAfterToday: {
      core: number;
      adjacent: number;
      novel: number;
    };
  };
  availableDates: string[];
  subscribedTopics: string[];
}

export interface WhatsAppDigestResponse {
  date: string;
  style: 'editorial' | 'minimal' | 'detailed';
  publicBaseUrl: string;
  text: string;
  shareUrl: string;
  items: Array<{
    index: number;
    topic: string;
    title: string;
    hook: string;
    url: string;
    bucket: RecommendationBucket;
  }>;
  cloudApiConfigured: boolean;
}
