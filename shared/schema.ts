import { z } from 'zod';

/**
 * 严格的杂志内容 JSON Schema（基于 Zod）
 * 用于 Muse 接口写入、网页拖拽/粘贴导入与 CLI 批量导入的数据校验
 */

export const EpistemicTagSchema = z.enum(['fact', 'analysis', 'prediction']);

export const TimelineEventSchema = z.object({
  date: z.string().min(1, '时间线节点必须包含日期或阶段'),
  title: z.string().min(2, '时间线标题过短'),
  description: z.string().min(6, '时间线说明至少需要 6 个字符'),
  significance: z.enum(['origin', 'turning_point', 'milestone', 'recent']).optional(),
  epistemic: EpistemicTagSchema.optional()
});

export const CauseItemSchema = z.object({
  factor: z.string().min(2, '驱动因素名称不能为空'),
  stakeholder: z.string().optional(),
  explanation: z.string().min(8, '原因解释过于简短'),
  epistemic: EpistemicTagSchema.optional()
});

export const PerspectiveItemSchema = z.object({
  stance: z.string().min(2, '立场标签不能为空'),
  holder: z.string().min(2, '观点主体不能为空'),
  argument: z.string().min(8, '核心观点陈述过短'),
  evidence: z.string().min(6, '需说明支撑证据或事实依据'),
  quote: z.string().optional()
});

export const DataPointSchema = z.object({
  label: z.string().min(1),
  value: z.number(),
  unit: z.string().optional(),
  note: z.string().optional()
});

export const ArticleChartSchema = z.object({
  title: z.string().min(2),
  subtitle: z.string().optional(),
  kind: z.enum(['bar', 'comparison', 'trend']),
  sourceNote: z.string().optional(),
  data: z.array(DataPointSchema).min(2, '图表至少需要 2 个数据点')
});

export const DeepHighlightSchema = z.object({
  title: z.string().min(2),
  detail: z.string().min(8),
  epistemic: EpistemicTagSchema.optional()
});

export const ImpactAnalysisSchema = z.object({
  industry: z.string().min(8, '行业影响说明过短'),
  society: z.string().min(8, '社会影响说明过短'),
  individuals: z.string().min(8, '对普通人的影响说明过短')
});

export const FutureScenarioSchema = z.object({
  scenario: z.string().min(2),
  likelihood: z.enum(['较高', '中等', '较低', '不确定']),
  timeframe: z.string().min(2),
  description: z.string().min(8),
  uncertainties: z.string().min(4)
});

export const SourceLinkSchema = z.object({
  title: z.string().min(2, '来源标题不能为空'),
  publisher: z.string().min(2, '出版机构/媒体名称不能为空'),
  url: z
    .string()
    .url('来源链接必须是有效的 http/https URL')
    .refine((u) => u.startsWith('http://') || u.startsWith('https://'), '仅支持 http 或 https 链接'),
  type: z.enum(['official', 'academic', 'media', 'report', 'reference']),
  reliabilityScore: z.number().min(0).max(100),
  note: z.string().optional()
});

export const ArticleVideoSchema = z.object({
  title: z.string().min(2, '视频标题不能为空'),
  url: z
    .string()
    .url('视频链接必须是有效的 http/https URL')
    .refine((u) => u.startsWith('http://') || u.startsWith('https://'), '仅支持 http 或 https 链接'),
  /** 支持任意主流及小众视频平台：youtube / x / twitter / bilibili / tiktok / douyin / xiaohongshu / instagram / vimeo / direct / official 等 */
  platform: z.string().min(1).optional().default('other'),
  embedUrl: z.string().url().optional(),
  thumbnail: z.string().optional(),
  duration: z.string().optional(),
  channel: z.string().optional(),
  whyWatch: z.string().optional(),
  isSearchPortal: z.boolean().optional()
});

export const ArticleVisualSchema = z.object({
  placement: z.enum([
    'after_facts',
    'after_timeline',
    'after_causes',
    'after_perspectives',
    'after_highlights',
    'after_impacts',
    'after_outlook'
  ]),
  kind: z.enum(['photo', 'diagram']),
  layout: z.enum(['wide', 'dual', 'split', 'triptych']).optional(),
  title: z.string().min(2),
  caption: z.string().min(4),
  imageUrl: z.string().optional(),
  secondaryImageUrl: z.string().optional(),
  secondaryCaption: z.string().optional(),
  tertiaryImageUrl: z.string().optional(),
  tertiaryCaption: z.string().optional(),
  diagramKey: z
    .enum(['night-train-journey', 'ai-workflow-shift', 'tactile-interface-layers', 'auto-flow'])
    .optional(),
  credit: z.string().optional()
});

export const ArticleSectionsSchema = z.object({
  whatHappened: z.object({
    lead: z.string().min(12, '「到底发生了什么」核心事实导语过短'),
    keyFacts: z.array(z.string().min(4)).min(2, '至少提供 2 条已证实关键事实')
  }),
  timeline: z.array(TimelineEventSchema).min(2, '时间线至少包含 2 个关键阶段'),
  deepCauses: z.array(CauseItemSchema).min(2, '深层原因至少包含 2 个分析维度'),
  perspectives: z.object({
    controversySummary: z.string().min(8, '争议焦点摘要不能为空'),
    viewpoints: z.array(PerspectiveItemSchema).min(2, '多方观点至少需要 2 种不同立场')
  }),
  deepHighlights: z.object({
    items: z.array(DeepHighlightSchema).min(2, '深度盘点至少包含 2 条细节洞察'),
    chart: ArticleChartSchema.optional()
  }),
  impacts: ImpactAnalysisSchema,
  futureOutlook: z.object({
    scenarios: z.array(FutureScenarioSchema).min(2, '未来展望至少提供 2 种发展情景'),
    keyUncertainties: z.array(z.string().min(4)).min(1, '至少列出 1 项关键不确定性')
  }),
  visuals: z.array(ArticleVisualSchema).optional(),
  evidenceBoundaryNote: z.string().optional()
});

export const ArticleSchema = z.object({
  id: z
    .string()
    .min(3, '文章 ID 至少 3 个字符')
    .regex(/^[a-z0-9-]+$/, '文章 ID 只能包含小写字母、数字和连字符（用于独立可分享 URL）'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期必须符合 YYYY-MM-DD 格式'),
  topic: z.string().min(1, '一级主题不能为空'),
  subtopics: z.array(z.string().min(1)).min(1, '至少提供 1 个子主题'),
  tags: z.array(z.string().min(1)).min(1, '至少提供 1 个标签'),
  eventClusterId: z.string().min(2, '请提供事件聚类 ID（eventClusterId）用于去重'),
  title: z.string().min(4, '标题不能少于 4 个字符'),
  subtitle: z.string().optional(),
  summary: z.string().min(15, '导读摘要不能少于 15 个字符'),
  whatsappHook: z.string().max(120, 'WhatsApp 一句话导读建议不超过 120 字').optional(),
  coverImage: z.string().optional().default('auto'),
  coverCaption: z.string().optional(),
  coverCredit: z.string().optional(),
  readingTimeMinutes: z.number().int().min(1).max(60),
  complexity: z.enum(['standard', 'deep', 'feature']).default('deep'),
  qualityScore: z.number().min(0).max(100).default(85),
  noveltyHint: z.number().min(0).max(100).optional(),
  isDemo: z.boolean().optional(),
  defaultRecommendationReason: z.string().optional(),
  sections: ArticleSectionsSchema,
  sources: z.array(SourceLinkSchema).min(1, '至少提供 1 个真实可点击的信息来源'),
  videos: z.array(ArticleVideoSchema).optional(),
  createdAt: z.string().optional()
});

export const DailyImportPayloadSchema = z.object({
  edition: z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '期号日期需为 YYYY-MM-DD'),
      issueNumber: z.number().int().positive().optional(),
      title: z.string().min(2, '日报标题不能为空'),
      editorialNote: z.string().min(6, '编者按过短'),
      leadArticleId: z.string().optional(),
      isDemo: z.boolean().optional()
    })
    .optional(),
  articles: z.array(ArticleSchema).min(1, '导入数据包至少包含 1 篇文章')
});

export const FeedbackInputSchema = z.object({
  articleId: z.string().min(1),
  action: z.enum(['like', 'dislike', 'bookmark']),
  scope: z.enum(['article', 'topic']).default('article'),
  reason: z.string().max(120).optional(),
  revoke: z.boolean().optional()
});

export const ReadingSignalInputSchema = z.object({
  articleId: z.string().min(1),
  secondsDelta: z.number().min(1).max(3600),
  scrollDepth: z.number().min(0).max(1).default(0.5)
});

export const ConfigPatchSchema = z.object({
  activeTheme: z
    .enum([
      'vintage-editorial',
      'minimal-editorial',
      'dark-gilded',
      'soft-pastel-paper',
      'modern-broadsheet',
      'travel-journal'
    ])
    .optional(),
  subscribedTopics: z.array(z.string().min(1)).min(1).max(12).optional(),
  strategyRatio: z
    .object({
      core: z.number().min(0).max(100),
      adjacent: z.number().min(0).max(100),
      novel: z.number().min(0).max(100)
    })
    .optional(),
  manualTopicWeights: z.record(z.string(), z.number().min(0.2).max(2.0)).optional(),
  hiddenTopics: z.array(z.string()).optional(),
  publicBaseUrl: z.string().optional(),
  dailyItemCount: z.number().int().min(3).max(10).optional(),
  whatsappStyle: z.enum(['editorial', 'minimal', 'detailed']).optional()
});

export function formatZodErrors(error: z.ZodError): Array<{ path: string; message: string }> {
  return error.issues.map((issue) => ({
    path: issue.path.length > 0 ? issue.path.join('.') : '(root)',
    message: issue.message
  }));
}
