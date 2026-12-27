import {
  ALL_KNOWN_TOPICS,
  CROSS_DOMAIN_BRIDGES,
  DEFAULT_SUBSCRIBED_TOPICS
} from './topics.js';
import type {
  Article,
  CrossDomainLink,
  DailyEdition,
  DerivedUserProfile,
  FeedbackEvent,
  InterestChangeEntry,
  ReadingSignal,
  RecommendationBucket,
  RecommendationResponse,
  RecommendedArticle,
  ScoreBreakdown,
  StrategyRatio,
  TopicPreference,
  UserConfig
} from './types.js';

/**
 * 个性化、可解释、可持续学习的推荐算法引擎（前后端同构纯 TypeScript）
 * 既可在 Node.js 后端运行，也可在 GitHub Pages 纯静态部署时直接于浏览器本地运行。
 */

export interface BucketHistoryRecord {
  date: string;
  core: number;
  adjacent: number;
  novel: number;
}

const BUCKET_LABELS: Record<RecommendationBucket, string> = {
  core: '核心兴趣',
  adjacent: '跨界探索',
  novel: '新域发现'
};

const WEIGHTS = {
  interestMatch: 0.32,
  freshness: 0.14,
  sourceReliability: 0.14,
  contentQuality: 0.14,
  novelty: 0.1,
  diversity: 0.08,
  historyFeedback: 0.08
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function normalizeStrategyRatio(ratio: StrategyRatio): StrategyRatio {
  const sum = ratio.core + ratio.adjacent + ratio.novel;
  if (sum <= 0) {
    return { core: 60, adjacent: 25, novel: 15 };
  }
  const core = Math.round((ratio.core / sum) * 100);
  const adjacent = Math.round((ratio.adjacent / sum) * 100);
  const novel = Math.max(0, 100 - core - adjacent);
  return { core, adjacent, novel };
}

export function deriveUserProfile(
  articles: Article[],
  feedbacks: FeedbackEvent[],
  readings: ReadingSignal[],
  config: UserConfig,
  bucketHistory: BucketHistoryRecord[]
): DerivedUserProfile {
  const articleMap = new Map(articles.map((a) => [a.id, a]));
  const topicSet = new Set<string>([
    ...ALL_KNOWN_TOPICS,
    ...config.subscribedTopics,
    ...articles.map((a) => a.topic)
  ]);

  const hiddenSet = new Set(config.hiddenTopics);
  const subscribedSet = new Set(config.subscribedTopics);

  const topicScoreMap = new Map<string, number>();
  const topicBaseMap = new Map<string, number>();
  const topicInteractCount = new Map<string, number>();
  const topicLastUpdated = new Map<string, string>();

  for (const topic of topicSet) {
    const base = subscribedSet.has(topic) ? 64 : 30;
    topicScoreMap.set(topic, base);
    topicBaseMap.set(topic, base);
    topicInteractCount.set(topic, 0);
  }

  const subtopicScores: Record<string, number> = {};
  const recentChanges: InterestChangeEntry[] = [];

  const activeFeedbacks = feedbacks
    .filter((f) => !f.revoked)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const likedSet = new Set<string>();
  const dislikedSet = new Set<string>();
  const bookmarkedSet = new Set<string>();
  const likedTopicsOrder: string[] = [];

  for (const fb of activeFeedbacks) {
    const article = articleMap.get(fb.articleId);
    if (!article) continue;

    if (fb.action === 'like') {
      likedSet.add(fb.articleId);
      dislikedSet.delete(fb.articleId);
      likedTopicsOrder.push(article.topic);
    } else if (fb.action === 'dislike') {
      dislikedSet.add(fb.articleId);
      likedSet.delete(fb.articleId);
    } else if (fb.action === 'bookmark') {
      bookmarkedSet.add(fb.articleId);
    }

    const currentTopicScore = topicScoreMap.get(article.topic) ?? 40;
    let topicDelta = 0;
    let subDelta = 0;
    let reasonLabel = '';

    if (fb.action === 'like') {
      topicDelta = fb.scope === 'topic' ? 16 : 10;
      subDelta = fb.scope === 'topic' ? 14 : 11;
      reasonLabel =
        fb.scope === 'topic'
          ? `点赞并加强主题偏好《${article.title}》`
          : `点赞《${article.title}》`;
    } else if (fb.action === 'bookmark') {
      topicDelta = 8;
      subDelta = 9;
      reasonLabel = `收藏专题《${article.title}》`;
    } else if (fb.action === 'dislike') {
      topicDelta = fb.scope === 'topic' ? -8 : -3.5;
      subDelta = fb.scope === 'topic' ? -10 : -6;
      reasonLabel = fb.reason
        ? `点踩《${article.title}》（${fb.reason}）`
        : `标记不感兴趣《${article.title}》`;
    }

    const nextTopicScore = clamp(currentTopicScore + topicDelta, 14, 98);
    topicScoreMap.set(article.topic, nextTopicScore);
    topicInteractCount.set(article.topic, (topicInteractCount.get(article.topic) ?? 0) + 1);
    topicLastUpdated.set(article.topic, fb.timestamp);

    for (const sub of article.subtopics) {
      const prevSub = subtopicScores[sub] ?? 50;
      subtopicScores[sub] = round1(clamp(prevSub + subDelta, 12, 98));
    }

    recentChanges.push({
      id: fb.id,
      timestamp: fb.timestamp,
      topic: article.topic,
      subtopics: article.subtopics,
      delta: round1(topicDelta),
      reason: reasonLabel,
      articleId: article.id,
      articleTitle: article.title
    });
  }

  const exploredNewMap = new Map<
    string,
    { firstExploredAt: string; articleIds: Set<string>; likedCount: number }
  >();

  for (const r of readings) {
    const article = articleMap.get(r.articleId);
    if (!article) continue;

    if (!dislikedSet.has(r.articleId) && r.totalSeconds >= 30) {
      const weakBoost = clamp(Math.log2(r.totalSeconds / 20) * 0.45 * (0.6 + 0.4 * r.maxScrollDepth), 0.2, 1.8);
      const curr = topicScoreMap.get(article.topic) ?? 40;
      topicScoreMap.set(article.topic, clamp(curr + weakBoost, 14, 98));
      for (const sub of article.subtopics) {
        const prev = subtopicScores[sub] ?? 50;
        subtopicScores[sub] = round1(clamp(prev + weakBoost * 1.1, 12, 98));
      }
    }

    if (!subscribedSet.has(article.topic)) {
      const rec = exploredNewMap.get(article.topic) ?? {
        firstExploredAt: r.lastReadAt,
        articleIds: new Set<string>(),
        likedCount: 0
      };
      if (r.lastReadAt < rec.firstExploredAt) rec.firstExploredAt = r.lastReadAt;
      rec.articleIds.add(article.id);
      exploredNewMap.set(article.topic, rec);
    }
  }

  for (const fb of activeFeedbacks) {
    if (fb.action === 'dislike') continue;
    const article = articleMap.get(fb.articleId);
    if (!article || subscribedSet.has(article.topic)) continue;
    const rec = exploredNewMap.get(article.topic) ?? {
      firstExploredAt: fb.timestamp,
      articleIds: new Set<string>(),
      likedCount: 0
    };
    if (fb.timestamp < rec.firstExploredAt) rec.firstExploredAt = fb.timestamp;
    rec.articleIds.add(article.id);
    if (fb.action === 'like' || fb.action === 'bookmark') {
      rec.likedCount += 1;
    }
    exploredNewMap.set(article.topic, rec);
  }

  const topics: TopicPreference[] = Array.from(topicSet)
    .map((topic) => {
      const rawScore = topicScoreMap.get(topic) ?? 30;
      const manualWeight = config.manualTopicWeights[topic] ?? 1.0;
      const adjustedScore = round1(clamp(rawScore * manualWeight, 5, 100));
      return {
        topic,
        score: adjustedScore,
        baseScore: topicBaseMap.get(topic) ?? 30,
        manualWeight,
        hidden: hiddenSet.has(topic),
        subscribed: subscribedSet.has(topic),
        interactionCount: topicInteractCount.get(topic) ?? 0,
        lastUpdated: topicLastUpdated.get(topic)
      };
    })
    .sort((a, b) => {
      if (a.hidden !== b.hidden) return a.hidden ? 1 : -1;
      return b.score - a.score;
    });

  const topicLookup = new Map(topics.map((t) => [t.topic, t]));

  const crossDomainLinks: CrossDomainLink[] = CROSS_DOMAIN_BRIDGES.map((bridge) => {
    const [a, b] = bridge.topics;
    const scoreA = topicLookup.get(a)?.score ?? 30;
    const scoreB = topicLookup.get(b)?.score ?? 30;
    const hiddenA = hiddenSet.has(a);
    const hiddenB = hiddenSet.has(b);

    let strength = Math.sqrt(scoreA * scoreB);
    const subBoost = bridge.subtopics.reduce((acc, sub) => {
      const val = subtopicScores[sub];
      return acc + (val !== undefined ? (val - 50) * 0.25 : 0);
    }, 0);
    strength = clamp(strength + subBoost, 10, 100);
    if (hiddenA || hiddenB) strength *= 0.35;

    const likedBoth = likedTopicsOrder.includes(a) && likedTopicsOrder.includes(b);
    return {
      from: a,
      to: b,
      bridgeName: bridge.bridgeName,
      description: bridge.description,
      strength: round1(strength),
      discoveredByUser: likedBoth || (scoreA >= 64 && scoreB >= 64)
    };
  }).sort((a, b) => b.strength - a.strength);

  const cumulativeBucketHistory = bucketHistory.reduce(
    (acc, item) => ({
      core: acc.core + item.core,
      adjacent: acc.adjacent + item.adjacent,
      novel: acc.novel + item.novel
    }),
    { core: 0, adjacent: 0, novel: 0 }
  );

  return {
    topics,
    subtopicScores,
    crossDomainLinks,
    recentChanges: recentChanges.slice(-20).reverse(),
    exploredNewTopics: Array.from(exploredNewMap.entries()).map(([topic, info]) => ({
      topic,
      firstExploredAt: info.firstExploredAt,
      articleCount: info.articleIds.size,
      likedCount: info.likedCount
    })),
    likedArticleIds: Array.from(likedSet),
    dislikedArticleIds: Array.from(dislikedSet),
    bookmarkedArticleIds: Array.from(bookmarkedSet),
    cumulativeBucketHistory
  };
}

function classifyBucket(
  article: Article,
  profile: DerivedUserProfile,
  config: UserConfig
): { bucket: RecommendationBucket; bridgeName?: string; matchedSignals: string[] } {
  const topicPref = profile.topics.find((t) => t.topic === article.topic);
  const topicScore = topicPref?.score ?? 30;
  const subscribedSet = new Set(config.subscribedTopics);
  const matchedSignals: string[] = [];

  const activeBridges = profile.crossDomainLinks.filter((l) => l.strength >= 52);
  let matchedBridge: string | undefined;

  for (const bridgeDef of CROSS_DOMAIN_BRIDGES) {
    const linkInfo = activeBridges.find((l) => l.bridgeName === bridgeDef.bridgeName);
    if (!linkInfo) continue;

    const topicInBridge = bridgeDef.topics.includes(article.topic);
    const subOverlap = article.subtopics.filter((s) =>
      bridgeDef.subtopics.some((bs) => s.includes(bs) || bs.includes(s))
    );
    const tagOverlap = article.tags.filter((t) =>
      bridgeDef.subtopics.some((bs) => t.includes(bs) || bs.includes(t))
    );

    if (subOverlap.length > 0 || (topicInBridge && tagOverlap.length > 0)) {
      matchedBridge = bridgeDef.bridgeName;
      matchedSignals.push(`跨界关联：${bridgeDef.topics[0]} × ${bridgeDef.topics[1]}`);
      break;
    }
  }

  const strongSubtopics = article.subtopics.filter((s) => (profile.subtopicScores[s] ?? 50) >= 58);
  if (strongSubtopics.length > 0) {
    matchedSignals.push(`偏好子主题：${strongSubtopics.slice(0, 2).join('、')}`);
  }

  const isUnexploredDomain =
    !subscribedSet.has(article.topic) &&
    (topicPref?.interactionCount ?? 0) === 0 &&
    topicScore < 55;

  if (isUnexploredDomain) {
    if (matchedBridge) {
      matchedSignals.push(`延伸新域：${article.topic}`);
      return { bucket: 'adjacent', bridgeName: matchedBridge, matchedSignals };
    }
    matchedSignals.push(`全新探索领域：${article.topic}`);
    return { bucket: 'novel', matchedSignals };
  }

  const isCrossDomainArticle =
    Boolean(matchedBridge) &&
    (!subscribedSet.has(article.topic) ||
      article.tags.some((t) => t.includes('跨界') || t.includes('交叉')) ||
      article.subtopics.some((s) =>
        ['AI创意工具', '数字产品设计', '计算排版', '木构建筑', '建筑声学', '深海光纤传感', '艺术跳岛'].includes(s)
      ));

  if (isCrossDomainArticle && matchedBridge) {
    return { bucket: 'adjacent', bridgeName: matchedBridge, matchedSignals };
  }

  if (subscribedSet.has(article.topic) || topicScore >= 56) {
    matchedSignals.push(`核心关注主题：${article.topic}`);
    return { bucket: 'core', bridgeName: matchedBridge, matchedSignals };
  }

  matchedSignals.push(`拓展视野：${article.topic}`);
  return { bucket: 'novel', matchedSignals };
}

function scoreArticleBase(
  article: Article,
  referenceDate: string,
  profile: DerivedUserProfile,
  feedbacks: FeedbackEvent[],
  readings: ReadingSignal[],
  bridgeName?: string
): ScoreBreakdown {
  const topicPref = profile.topics.find((t) => t.topic === article.topic);
  const topicScore = topicPref?.score ?? 30;

  let subtopicAvg = 50;
  if (article.subtopics.length > 0) {
    const sum = article.subtopics.reduce((acc, s) => acc + (profile.subtopicScores[s] ?? 50), 0);
    subtopicAvg = sum / article.subtopics.length;
  }
  const bridgeBonus = bridgeName ? 12 : 0;
  const interestMatch = round1(clamp(topicScore * 0.62 + subtopicAvg * 0.32 + bridgeBonus, 5, 100));

  const refMs = Date.parse(`${referenceDate}T12:00:00Z`);
  const artMs = Date.parse(`${article.date}T12:00:00Z`);
  const diffDays = Number.isFinite(refMs) && Number.isFinite(artMs) ? Math.abs(refMs - artMs) / 86400000 : 0;
  const decayRate = article.complexity === 'feature' ? 0.16 : 0.24;
  const freshness = round1(clamp(98 * Math.exp(-decayRate * diffDays), 38, 99));

  const avgSourceRel =
    article.sources.length > 0
      ? article.sources.reduce((acc, s) => acc + s.reliabilityScore, 0) / article.sources.length
      : 72;
  const multiSourceBonus = Math.min(article.sources.length * 2.5, 10);
  const sourceReliability = round1(clamp(avgSourceRel * 0.92 + multiSourceBonus, 40, 100));

  let structuralCompleteness = 0;
  if (article.sections.whatHappened.keyFacts.length >= 2) structuralCompleteness += 20;
  if (article.sections.timeline.length >= 3) structuralCompleteness += 20;
  if (article.sections.deepCauses.length >= 2) structuralCompleteness += 15;
  if (article.sections.perspectives.viewpoints.length >= 2) structuralCompleteness += 15;
  if (article.sections.deepHighlights.chart) structuralCompleteness += 15;
  if (article.sections.futureOutlook.scenarios.length >= 2) structuralCompleteness += 15;
  const contentQuality = round1(clamp(article.qualityScore * 0.65 + structuralCompleteness * 0.35, 50, 100));

  const readRecord = readings.find((r) => r.articleId === article.id);
  const unseenSubtopics = article.subtopics.filter((s) => profile.subtopicScores[s] === undefined).length;
  const unseenRatio = article.subtopics.length > 0 ? unseenSubtopics / article.subtopics.length : 0.5;
  const isRead = Boolean(readRecord && (readRecord.totalSeconds >= 25 || readRecord.maxScrollDepth >= 0.55));
  const readPenalty = isRead ? -22 : 0;
  const novelty = round1(
    clamp((article.noveltyHint ?? 74) * 0.6 + unseenRatio * 36 + 10 + readPenalty, 12, 98)
  );

  const activeFeedbacks = feedbacks.filter((f) => !f.revoked);
  const selfDisliked = profile.dislikedArticleIds.includes(article.id);
  const selfLiked = profile.likedArticleIds.includes(article.id);
  const selfBookmarked = profile.bookmarkedArticleIds.includes(article.id);

  const sameClusterDisliked = activeFeedbacks.some(
    (f) => f.action === 'dislike' && f.articleId !== article.id && f.articleId.includes(article.eventClusterId)
  );

  let historyFeedback = 60;
  if (selfDisliked) historyFeedback = 5;
  else if (sameClusterDisliked) historyFeedback = 24;
  else {
    if (selfLiked) historyFeedback += 18;
    if (selfBookmarked) historyFeedback += 14;
    const topicMomentum = (topicPref?.score ?? 50) - (topicPref?.baseScore ?? 50);
    historyFeedback += clamp(topicMomentum * 0.9, -22, 24);
  }
  historyFeedback = round1(clamp(historyFeedback, 2, 100));

  const diversity = 88;

  let total =
    interestMatch * WEIGHTS.interestMatch +
    freshness * WEIGHTS.freshness +
    sourceReliability * WEIGHTS.sourceReliability +
    contentQuality * WEIGHTS.contentQuality +
    novelty * WEIGHTS.novelty +
    diversity * WEIGHTS.diversity +
    historyFeedback * WEIGHTS.historyFeedback;

  if (selfDisliked) {
    total *= 0.32;
  }

  return {
    interestMatch,
    freshness,
    sourceReliability,
    contentQuality,
    novelty,
    diversity,
    historyFeedback,
    total: round1(total)
  };
}

function buildRecommendationReason(
  article: Article,
  bucket: RecommendationBucket,
  breakdown: ScoreBreakdown,
  profile: DerivedUserProfile,
  bridgeName?: string
): string {
  const likedInSameTopic = profile.topics.find((t) => t.topic === article.topic && t.interactionCount > 0);

  if (bucket === 'adjacent' && bridgeName) {
    const def = CROSS_DOMAIN_BRIDGES.find((b) => b.bridgeName === bridgeName);
    if (def) {
      return `结合你关注的「${def.topics[0]}」与「${def.topics[1]}」，这篇探讨「${article.subtopics[0] ?? bridgeName}」的交叉实践。`;
    }
    return `围绕「${bridgeName}」的跨领域精选，为你延展既有兴趣的边界。`;
  }

  if (bucket === 'novel') {
    return `为你打开「${article.topic}」新视角：以高信源质量呈现一个值得了解的陌生切面。`;
  }

  if (likedInSameTopic && breakdown.interestMatch >= 72) {
    return `延续你近期偏爱的「${article.topic}」方向，深度拆解「${article.subtopics[0] ?? article.tags[0]}」的来龙去脉。`;
  }

  if (article.defaultRecommendationReason) {
    return article.defaultRecommendationReason;
  }

  if (breakdown.sourceReliability >= 90) {
    return `命中你订阅的「${article.topic}」栏目，并由多份权威原始信源交叉支撑。`;
  }

  return `精选自你的「${article.topic}」主栏目，兼顾背景脉络与未来演进视角。`;
}

export function allocateDailyBuckets(
  dailyCount: number,
  rawRatio: StrategyRatio,
  cumulativeHistory: { core: number; adjacent: number; novel: number }
): { core: number; adjacent: number; novel: number } {
  const ratio = normalizeStrategyRatio(rawRatio);
  const targets = {
    core: ratio.core / 100,
    adjacent: ratio.adjacent / 100,
    novel: ratio.novel / 100
  };

  const histTotal = cumulativeHistory.core + cumulativeHistory.adjacent + cumulativeHistory.novel;
  const futureTotal = histTotal + dailyCount;

  const alloc = { core: 0, adjacent: 0, novel: 0 };

  for (let i = 0; i < dailyCount; i++) {
    const stepTotal = histTotal + i + 1;
    const deficits: Array<{ bucket: RecommendationBucket; deficit: number }> = [
      {
        bucket: 'core',
        deficit: targets.core * stepTotal - (cumulativeHistory.core + alloc.core)
      },
      {
        bucket: 'adjacent',
        deficit: targets.adjacent * stepTotal - (cumulativeHistory.adjacent + alloc.adjacent)
      },
      {
        bucket: 'novel',
        deficit: targets.novel * stepTotal - (cumulativeHistory.novel + alloc.novel)
      }
    ];

    const eligible = deficits.filter((d) => targets[d.bucket] > 0);
    eligible.sort((a, b) => b.deficit - a.deficit);
    const winner = eligible[0]?.bucket ?? 'core';
    alloc[winner] += 1;
  }

  if (dailyCount >= 4 && targets.adjacent + targets.novel > 0 && alloc.adjacent + alloc.novel === 0) {
    alloc.core = Math.max(0, alloc.core - 1);
    if (targets.novel > 0 && cumulativeHistory.novel / Math.max(1, futureTotal) < targets.novel) {
      alloc.novel += 1;
    } else if (targets.adjacent > 0) {
      alloc.adjacent += 1;
    } else {
      alloc.novel += 1;
    }
  }

  return alloc;
}

export function generateDailyRecommendations(params: {
  targetDate: string;
  articles: Article[];
  editions: DailyEdition[];
  feedbacks: FeedbackEvent[];
  readings: ReadingSignal[];
  config: UserConfig;
  bucketHistory: BucketHistoryRecord[];
  topicFilter?: string;
}): RecommendationResponse {
  const { targetDate, articles, editions, feedbacks, readings, config, bucketHistory, topicFilter } = params;

  const profile = deriveUserProfile(articles, feedbacks, readings, config, bucketHistory);
  const hiddenSet = new Set(config.hiddenTopics);
  const readingMap = new Map(readings.map((r) => [r.articleId, r]));

  const availableDates = Array.from(
    new Set([...editions.map((e) => e.date), ...articles.map((a) => a.date)])
  ).sort((a, b) => b.localeCompare(a));

  const effectiveDate = targetDate || availableDates[0] || new Date().toISOString().slice(0, 10);
  const edition = editions.find((e) => e.date === effectiveDate);

  let candidateArticles = articles.filter((a) => !hiddenSet.has(a.topic));
  if (topicFilter && topicFilter !== '全部') {
    candidateArticles = articles.filter((a) => a.topic === topicFilter);
  }

  const scoredAll: RecommendedArticle[] = candidateArticles.map((article) => {
    const { bucket, bridgeName, matchedSignals } = classifyBucket(article, profile, config);
    const breakdown = scoreArticleBase(article, effectiveDate, profile, feedbacks, readings, bridgeName);

    const isEditionArticle =
      article.date === effectiveDate || Boolean(edition?.curatedArticleIds.includes(article.id));
    if (isEditionArticle && !profile.dislikedArticleIds.includes(article.id)) {
      breakdown.total = round1(clamp(breakdown.total + 4.5, 0, 100));
    }

    const rRec = readingMap.get(article.id);
    const isRead = Boolean(rRec && (rRec.totalSeconds >= 25 || rRec.maxScrollDepth >= 0.55));
    // 已读柔和让位：在首页排序中略微退后，让未读新专题优先浮现（不影响历史归档查阅）
    if (isRead && !profile.dislikedArticleIds.includes(article.id)) {
      breakdown.total = round1(clamp(breakdown.total - 3.2, 0, 100));
    }

    const reason = buildRecommendationReason(article, bucket, breakdown, profile, bridgeName);

    return {
      article,
      bucket,
      bucketLabel: BUCKET_LABELS[bucket],
      scoreBreakdown: breakdown,
      recommendationReason: reason,
      matchedSignals,
      crossDomainBridge: bridgeName,
      userState: {
        liked: profile.likedArticleIds.includes(article.id),
        disliked: profile.dislikedArticleIds.includes(article.id),
        bookmarked: profile.bookmarkedArticleIds.includes(article.id),
        readingSeconds: rRec?.totalSeconds ?? 0,
        read: isRead
      }
    };
  });

  scoredAll.sort((a, b) => b.scoreBreakdown.total - a.scoreBreakdown.total);

  const dailyLimit = Math.min(config.dailyItemCount || 5, scoredAll.length);
  const priorHistory = bucketHistory
    .filter((h) => h.date !== effectiveDate)
    .reduce(
      (acc, h) => ({
        core: acc.core + h.core,
        adjacent: acc.adjacent + h.adjacent,
        novel: acc.novel + h.novel
      }),
      { core: 0, adjacent: 0, novel: 0 }
    );

  const targetQuotas = allocateDailyBuckets(dailyLimit, config.strategyRatio, priorHistory);

  const selected: RecommendedArticle[] = [];
  const usedArticleIds = new Set<string>();
  const usedEventClusters = new Set<string>();
  const topicCountInDaily = new Map<string, number>();

  function pickBestFromPool(preferredBucket?: RecommendationBucket): RecommendedArticle | null {
    let bestCandidate: RecommendedArticle | null = null;
    let bestDynamicScore = -Infinity;
    let bestDiversityScore = 88;

    for (const cand of scoredAll) {
      if (usedArticleIds.has(cand.article.id)) continue;
      if (usedEventClusters.has(cand.article.eventClusterId)) continue;
      if (preferredBucket && cand.bucket !== preferredBucket) continue;

      const sameTopicCount = topicCountInDaily.get(cand.article.topic) ?? 0;
      const diversityScore = sameTopicCount === 0 ? 96 : sameTopicCount === 1 ? 62 : 26;
      const adjustedTotal =
        cand.scoreBreakdown.total + (diversityScore - cand.scoreBreakdown.diversity) * WEIGHTS.diversity;

      if (adjustedTotal > bestDynamicScore) {
        bestDynamicScore = adjustedTotal;
        bestCandidate = cand;
        bestDiversityScore = diversityScore;
      }
    }

    if (!bestCandidate) return null;

    const updated: RecommendedArticle = {
      ...bestCandidate,
      scoreBreakdown: {
        ...bestCandidate.scoreBreakdown,
        diversity: bestDiversityScore,
        total: round1(bestDynamicScore)
      }
    };

    usedArticleIds.add(updated.article.id);
    usedEventClusters.add(updated.article.eventClusterId);
    topicCountInDaily.set(updated.article.topic, (topicCountInDaily.get(updated.article.topic) ?? 0) + 1);
    return updated;
  }

  if (topicFilter && topicFilter !== '全部') {
    while (selected.length < dailyLimit) {
      const next = pickBestFromPool();
      if (!next) break;
      selected.push(next);
    }
  } else {
    const slotOrder: RecommendationBucket[] = [
      ...Array(targetQuotas.core).fill('core'),
      ...Array(targetQuotas.adjacent).fill('adjacent'),
      ...Array(targetQuotas.novel).fill('novel')
    ];

    for (const bucket of slotOrder) {
      const picked = pickBestFromPool(bucket) ?? pickBestFromPool();
      if (picked) {
        selected.push(picked);
      }
    }
  }

  selected.sort((a, b) => b.scoreBreakdown.total - a.scoreBreakdown.total);

  const actualQuota = {
    core: selected.filter((s) => s.bucket === 'core').length,
    adjacent: selected.filter((s) => s.bucket === 'adjacent').length,
    novel: selected.filter((s) => s.bucket === 'novel').length
  };

  const lead = selected[0] ?? null;

  return {
    date: effectiveDate,
    editionMeta: {
      issueNumber: edition?.issueNumber ?? Math.max(1, availableDates.length),
      title: edition?.title ?? `第 ${Math.max(1, availableDates.length)} 期 · 每日深度精选`,
      editorialNote:
        edition?.editorialNote ??
        '由个性化推荐引擎综合你的兴趣轨迹、跨领域关联与全新探索比例实时编排。',
      isDemo: edition?.isDemo ?? selected.some((s) => s.article.isDemo)
    },
    lead,
    dailyItems: selected,
    allRanked: scoredAll,
    quotaUsed: {
      ...actualQuota,
      targetRatio: normalizeStrategyRatio(config.strategyRatio),
      cumulativeAfterToday: {
        core: priorHistory.core + actualQuota.core,
        adjacent: priorHistory.adjacent + actualQuota.adjacent,
        novel: priorHistory.novel + actualQuota.novel
      }
    },
    availableDates,
    subscribedTopics: config.subscribedTopics.length > 0 ? config.subscribedTopics : DEFAULT_SUBSCRIBED_TOPICS
  };
}

export function getRelatedExploration(
  article: Article,
  allArticles: Article[],
  profile: DerivedUserProfile
): {
  relatedTopics: Array<{ topic: string; relation: string; bridgeName?: string }>;
  relatedArticles: Article[];
} {
  const relatedTopics: Array<{ topic: string; relation: string; bridgeName?: string }> = [];
  const seenTopics = new Set<string>([article.topic]);

  for (const bridge of CROSS_DOMAIN_BRIDGES) {
    if (bridge.topics.includes(article.topic)) {
      const other = bridge.topics[0] === article.topic ? bridge.topics[1] : bridge.topics[0];
      if (!seenTopics.has(other)) {
        seenTopics.add(other);
        relatedTopics.push({
          topic: other,
          relation: bridge.description,
          bridgeName: bridge.bridgeName
        });
      }
    }
  }

  for (const t of profile.topics) {
    if (relatedTopics.length >= 4) break;
    if (!seenTopics.has(t.topic) && !t.hidden) {
      seenTopics.add(t.topic);
      relatedTopics.push({
        topic: t.topic,
        relation: `从「${article.topic}」向外延展，探索「${t.topic}」的深度专题。`
      });
    }
  }

  const targetTopicSet = new Set(relatedTopics.map((r) => r.topic));
  const relatedArticles = allArticles
    .filter((a) => a.id !== article.id && !profile.dislikedArticleIds.includes(a.id))
    .map((a) => {
      let relScore = 0;
      if (targetTopicSet.has(a.topic)) relScore += 45;
      if (a.topic === article.topic) relScore += 20;
      const sharedTags = a.tags.filter((t) => article.tags.includes(t)).length;
      const sharedSubs = a.subtopics.filter((s) => article.subtopics.includes(s)).length;
      relScore += sharedTags * 14 + sharedSubs * 18;
      return { article: a, relScore };
    })
    .sort((a, b) => b.relScore - a.relScore)
    .slice(0, 3)
    .map((item) => item.article);

  return { relatedTopics: relatedTopics.slice(0, 4), relatedArticles };
}
