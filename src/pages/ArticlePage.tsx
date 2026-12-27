import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Globe2,
  Headphones,
  Info,
  List,
  Share2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  X,
  Zap
} from 'lucide-react';
import type { Article, ArticleVisual, EpistemicTag } from '@shared/types';
import { api, type ArticleDetailResponse } from '@/lib/api';
import { EditorialImage } from '@/components/EditorialImage';
import { EditorialVisualBlock } from '@/components/EditorialVisualBlock';
import { AudioBriefPlayer } from '@/components/AudioBriefPlayer';
import { FeedbackActions } from '@/components/FeedbackActions';
import { QuoteCardModal } from '@/components/QuoteCardModal';

const EPISTEMIC_META: Record<EpistemicTag, { label: string; className: string }> = {
  fact: { label: '已证实事实', className: 'fact' },
  analysis: { label: '分析观点', className: 'analysis' },
  prediction: { label: '预测展望', className: 'prediction' }
};

const SOURCE_TYPE_LABELS: Record<string, string> = {
  official: '官方资料',
  academic: '学术研究',
  media: '主流媒体',
  report: '权威报告',
  reference: '延伸参考'
};

const SIGNIFICANCE_LABELS: Record<string, string> = {
  origin: '事件起源',
  turning_point: '关键转折',
  milestone: '重要里程碑',
  recent: '最新演进'
};

const LIKELIHOOD_PERCENT: Record<string, number> = {
  较高: 78,
  中等: 52,
  较低: 26,
  不确定: 40
};

/**
 * 智能扫读重点渲染器：
 * 自动为「核心概念引号」、关键数字/百分比与单位加上杂志级视觉锚点，
 * 让读者即使快速扫读也能一眼抓重点，彻底告别“密密麻麻纯文字墙”。
 */
function renderScannableText(text: string): React.ReactNode {
  const regex = /(「[^」]{2,26}」|\d+(?:\.\d+)?(?:\s*[—–-]\s*\d+(?:\.\d+)?)?(?:%|‰|倍|小时|分钟|秒|年|公里|米|平方米|万|亿|kg\s*CO₂|kg|℃|°C|欧元|美元|元|层|篇|个)?)/g;
  const parts = text.split(regex);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('「') && part.endsWith('」')) {
      return (
        <span key={idx} className="text-highlight-term">
          {part}
        </span>
      );
    }
    if (/^\d/.test(part) && part.length >= 2) {
      return (
        <span key={idx} className="text-highlight-num">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const TOPIC_VISUAL_GALLERY: Record<string, Array<{ url: string; title: string; caption: string }>> = {
  科技: [
    {
      url: '/images/inline-ai-grid-workspace.jpg',
      title: '工作流实景：从黑盒走向清晰可控的界面网格',
      caption: '现代工具把算法退到网格与参数之后，让创作者依然牢牢握住判断与审美主导权。'
    },
    {
      url: '/images/cover-eink-reading.jpg',
      title: '冷静科技细节：减少视觉噪音的专注界面',
      caption: '相比全天候弹窗的喧闹屏幕，更克制的反射式与低干扰工具正在赢回重度思考者。'
    },
    {
      url: '/images/cover-design-tactile.jpg',
      title: '人机交互的材质感回归',
      caption: '软硬件一体化设计越来越注重可触碰、可感知的确定反馈。'
    },
    {
      url: '/images/cover-timber-arch.jpg',
      title: '未来工作与数字生活空间的建筑化演进',
      caption: '技术产品正从冷冰冰的工具变成融入自然光影与日常生活的温和基础设施。'
    }
  ],
  设计: [
    {
      url: '/images/cover-design-tactile.jpg',
      title: '工业细节：精密阻尼与材质肌理',
      caption: '真正经得起十年使用的好设计，往往藏在手指触碰到的细微倒角与阻尼手感里。'
    },
    {
      url: '/images/inline-ai-grid-workspace.jpg',
      title: '设计系统的网格秩序与色板推演',
      caption: '从排印字距到空间尺度，清晰的网格比例是高端审美背后的隐形骨架。'
    },
    {
      url: '/images/cover-typography.jpg',
      title: '纸本与数字排印的细腻呼应',
      caption: '优秀排版就像水晶酒杯，让你毫不费力地沉入文字本身。'
    },
    {
      url: '/images/inline-timber-clt-joinery.jpg',
      title: '自然材料与现代制造工艺的结合',
      caption: '温润材质与克制几何正在共同定义新一代可持续设计语言。'
    }
  ],
  阅读: [
    {
      url: '/images/cover-bookshop.jpg',
      title: '实体书架的偶遇魅力',
      caption: '算法推荐擅长给出相似物，只有实体书桌与人工选书能带来跨领域的意外惊喜。'
    },
    {
      url: '/images/cover-typography.jpg',
      title: '慢阅读的版式留白与纸页节奏',
      caption: '有封面、有封底、读完即可安心合上的有限性，是长文杂志最大的心理疗愈力。'
    },
    {
      url: '/images/cover-eink-reading.jpg',
      title: '专注批注与个人知识沉淀',
      caption: '远离通知红点的二十分钟静心阅读，胜过两小时碎片化刷屏。'
    },
    {
      url: '/images/cover-coffee-craft.jpg',
      title: '城市第三空间的温和精神角落',
      caption: '书店、咖啡与夜间沙龙正在重建都市人低压力的真实社区连接。'
    }
  ],
  生活: [
    {
      url: '/images/cover-pocket-park.jpg',
      title: '步行可达的日常树荫与微气候',
      caption: '下楼五分钟就能坐进阳光和树荫里，比周末专门开车去郊野更能托住日常情绪。'
    },
    {
      url: '/images/cover-coffee-craft.jpg',
      title: '清晨桌面的一杯风土与日常仪式',
      caption: '从产地风土到冲煮细节，微小的确凿仪式让人从忙碌里短暂抽离。'
    },
    {
      url: '/images/cover-bookshop.jpg',
      title: '温和清醒的夜间城市文化空间',
      caption: '延长开放的书房与画廊，为上班族打开了酒吧和加班之外的新夜晚选择。'
    },
    {
      url: '/images/cover-acoustics.jpg',
      title: '空间光线与静谧声景对身心的修复',
      caption: '环境的视觉留白与柔和声音，会在不知不觉间平复紧绷的神经节律。'
    }
  ],
  旅行: [
    {
      url: '/images/inline-night-train-cabin.jpg',
      title: '旅途中的私密移动空间',
      caption: '精心设计的交通与宿处空间，让移动的过程本身变成一段值得期待的体验。'
    },
    {
      url: '/images/inline-night-train-morning.jpg',
      title: '清晨窗外的地理过渡与慢旅行节律',
      caption: '不再只是两座相似机场间的瞬移，而是慢慢看见山谷、海岸与城镇苏醒。'
    },
    {
      url: '/images/cover-setouchi.jpg',
      title: '目的地美学与在地自然风光',
      caption: '在游客散去后的清晨与黄昏留宿一晚，才能触摸到一座海岛或小城最真实的体温。'
    },
    {
      url: '/images/cover-pocket-park.jpg',
      title: '低碳、轻足迹的可持续出行文化',
      caption: '负责任的旅行在欣赏风景的同时，也尊重当地社区日常与生态承载边界。'
    }
  ],
  建筑: [
    {
      url: '/images/cover-timber-arch.jpg',
      title: '现代木构空间的自然天光与温润秩序',
      caption: '以工程木材替代高耗能钢筋水泥，正在重写城市高层与公共建筑的天际线气质。'
    },
    {
      url: '/images/inline-timber-clt-joinery.jpg',
      title: '精密构造：交叉层压木与钢木节点工艺',
      caption: '工厂数控预制让现代木构像组装精密家具一样洁净、高效、低噪。'
    },
    {
      url: '/images/cover-acoustics.jpg',
      title: '空间材质与声学美学的融合',
      caption: '曲木格栅与多孔界面既塑造了雕塑般的视觉张力，也柔化了大空间的刺耳混响。'
    },
    {
      url: '/images/cover-setouchi.jpg',
      title: '尊重自然地景与旧城肌理的克制建造',
      caption: '最好的当代建筑从不喧宾夺主，而是把天空、海风与旧城记忆温柔请进室内。'
    }
  ],
  声音与影像: [
    {
      url: '/images/cover-acoustics.jpg',
      title: '曲木声学格栅：看得见的听觉设计',
      caption: '声学建筑师用微穿孔木材与柔和曲面精准控制混响时间，让交谈清晰而不刺耳。'
    },
    {
      url: '/images/cover-timber-arch.jpg',
      title: '公共建筑中庭的声景与光影协同',
      caption: '温和的自然材质与绿植能够有效吸收高频噪声，成为高密度城市的安静绿洲。'
    },
    {
      url: '/images/cover-pocket-park.jpg',
      title: '以自然风声与树影掩蔽都市底噪',
      caption: '安静不是死寂，而是让令人放松的自然白噪声柔和覆盖远方车流。'
    },
    {
      url: '/images/cover-design-tactile.jpg',
      title: '声纹与阻尼：微观尺度的感官工程',
      caption: '从音乐厅到一枚机械旋钮的回弹声，听觉质感正在成为高端设计的新分水岭。'
    }
  ],
  科学与生态: [
    {
      url: '/images/cover-ocean-fiber.jpg',
      title: '广袤深海：地球最后一片监测盲区',
      caption: '地球七成表面被海洋覆盖，新型传感网络正帮助人类以前所未有的精度倾听深海脉动。'
    },
    {
      url: '/images/cover-setouchi.jpg',
      title: '海岸线防灾与海洋生态保护走廊',
      caption: '提前几十秒捕捉海底震波、静默追踪鲸群迁徙，科技正在更温柔地守护海洋生命。'
    },
    {
      url: '/images/cover-timber-arch.jpg',
      title: '低碳材料与城市气候韧性实验',
      caption: '从海洋观测到绿色建造，科学进步正加速转化为日常可感知的可持续实践。'
    },
    {
      url: '/images/cover-pocket-park.jpg',
      title: '与自然共生的长期生态账本',
      caption: '真正的生态创新既经得起实验室验证，也经得起全生命周期的环境审计。'
    }
  ]
};

/**
 * 高密度画报级图文编排器：
 * 确保全站 100% 每一篇深度专题（包括内置 20 篇和未来 Muse 每日新文）从开头到结尾
 * 每隔 1–2 个章节都有实景摄影图 / 双图画廊 / 左图右文分栏 / SVG 信息图解，绝不再出现连翻几屏纯文字。
 */
function resolveArticleVisuals(article: Article): ArticleVisual[] {
  const provided = [...(article.sections.visuals || [])];
  const pool = (TOPIC_VISUAL_GALLERY[article.topic] || TOPIC_VISUAL_GALLERY['设计']).filter(
    (p) => p.url !== article.coverImage && !provided.some((v) => v.imageUrl === p.url || v.secondaryImageUrl === p.url)
  );
  const pick = (i: number) => pool[i % Math.max(1, pool.length)] || {
    url: '/images/cover-typography.jpg',
    title: `${article.topic}视觉场景参照`,
    caption: `围绕「${article.subtopics[0] || article.topic}」的现实场景对照。`
  };

  const occupied = new Set(provided.map((v) => v.placement));
  let cursor = 0;

  // 若文章尚未配置足够插图，自动按黄金画报节奏补足至 4-5 组（覆盖前、中、后全流程）
  if (!occupied.has('after_facts')) {
    const a = pick(cursor++);
    const b = pick(cursor++);
    provided.push({
      placement: 'after_facts',
      kind: 'photo',
      layout: 'dual',
      title: `现场图景：一眼看懂「${article.subtopics[0] || article.topic}」的现实切面`,
      imageUrl: a.url,
      caption: a.caption,
      secondaryImageUrl: b.url,
      secondaryCaption: b.caption,
      credit: 'Editorial Visual Plate'
    });
    occupied.add('after_facts');
  }

  if (!occupied.has('after_timeline') && provided.length < 4) {
    const p = pick(cursor++);
    provided.push({
      placement: 'after_timeline',
      kind: 'photo',
      layout: 'split',
      title: p.title,
      imageUrl: p.url,
      caption: p.caption,
      credit: 'Field Reference'
    });
    occupied.add('after_timeline');
  }

  if (!occupied.has('after_causes')) {
    provided.push({
      placement: 'after_causes',
      kind: 'diagram',
      diagramKey: 'auto-flow',
      title: `一图看懂：${article.topic}专题的因果脉络与多方走向`,
      caption: '把全文起因转折、深层推手、两派交锋与未来走向凝练为一张结构图，扫一眼即懂全局。'
    });
    occupied.add('after_causes');
  }

  if (!occupied.has('after_perspectives') && !occupied.has('after_highlights') && provided.length < 5) {
    const p = pick(cursor++);
    provided.push({
      placement: 'after_perspectives',
      kind: 'photo',
      layout: 'split',
      title: `延伸场景 · ${p.title}`,
      imageUrl: p.url,
      caption: p.caption,
      credit: 'Editorial Archive'
    });
    occupied.add('after_perspectives');
  }

  if (!occupied.has('after_impacts') && !occupied.has('after_outlook')) {
    const p = pick(cursor++);
    provided.push({
      placement: 'after_impacts',
      kind: 'photo',
      layout: 'wide',
      title: `未来图景：当「${article.subtopics[0] || article.topic}」走入日常生活`,
      imageUrl: p.url,
      caption: p.caption,
      credit: 'Editorial Outlook Plate'
    });
  }

  return provided;
}

/**
 * 自动为每篇文章提炼 3 张「30 秒看懂全局」大号视觉指标卡
 * （即使未来由 Muse 每日新生成文章未手动配图，也能立刻呈现一眼抓住注意力的视觉重点）
 */
function deriveKeyMetrics(article: Article): Array<{ value: string; label: string; sub: string }> {
  const metrics: Array<{ value: string; label: string; sub: string }> = [];

  // 卡片 1：优先提炼图表中的核心极值对比，否则提炼时间跨度
  const chart = article.sections.deepHighlights.chart;
  if (chart && chart.data.length >= 2) {
    const sorted = [...chart.data].sort((a, b) => b.value - a.value);
    const high = sorted[0];
    const low = sorted[sorted.length - 1];
    metrics.push({
      value: `${low.value} vs ${high.value}${high.unit || ''}`,
      label: '关键数据反差',
      sub: `${low.label} 对比 ${high.label}`
    });
  } else if (article.sections.timeline.length >= 2) {
    const first = article.sections.timeline[0];
    const last = article.sections.timeline[article.sections.timeline.length - 1];
    metrics.push({
      value: `${first.date.split(/[—–-]/)[0]} → ${last.date.split(/[—–-]/).pop()}`,
      label: `${article.sections.timeline.length} 个关键演进阶段`,
      sub: last.title
    });
  }

  // 卡片 2：核心争议张力（双方立场）
  const vps = article.sections.perspectives.viewpoints;
  if (vps.length >= 2) {
    metrics.push({
      value: `${vps[0].stance} × ${vps[1].stance}`,
      label: '核心交锋焦点',
      sub: article.sections.perspectives.controversySummary
    });
  }

  // 卡片 3：信源权威度与最可能趋势
  const avgRel = Math.round(
    article.sources.reduce((acc, s) => acc + s.reliabilityScore, 0) /
      Math.max(1, article.sources.length)
  );
  const topScenario = article.sections.futureOutlook.scenarios[0];
  metrics.push({
    value: `${avgRel}/100`,
    label: `${article.sources.length} 份权威信源核验均分`,
    sub: topScenario
      ? `未来趋势（${topScenario.timeframe}）：${topScenario.likelihood}可能`
      : `深度阅读约 ${article.readingTimeMinutes} 分钟`
  });

  return metrics.slice(0, 3);
}

/** 从多方观点中挑出最具感染力的一句金句，用于杂志中段全宽呼吸断点 */
function pickFeaturedQuote(article: Article): { text: string; holder: string; stance: string } {
  const withQuote = article.sections.perspectives.viewpoints.find((v) => v.quote && v.quote.trim());
  if (withQuote && withQuote.quote) {
    return {
      text: withQuote.quote,
      holder: withQuote.holder,
      stance: withQuote.stance
    };
  }
  return {
    text: `「${article.whatsappHook || article.summary}」`,
    holder: '晨刊 · FOLIO MUSE 编辑部提炼',
    stance: article.topic
  };
}

export const ArticlePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<ArticleDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [showFloatingDock, setShowFloatingDock] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showExplore, setShowExplore] = useState(false);

  // 全新阅读减负体验状态：速览 vs 深读、字号调节、证据展开、目录抽屉、金句卡片弹窗
  const [readMode, setReadMode] = useState<'full' | 'skim'>('full');
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('folio-muse-font-size') : null;
    return saved === 'sm' || saved === 'lg' ? saved : 'md';
  });
  const [expandedEvidence, setExpandedEvidence] = useState<Record<number, boolean>>({});
  const [showTocDrawer, setShowTocDrawer] = useState(false);
  const [showAudioPlayer, setShowAudioPlayer] = useState(false);
  const [quoteCardTarget, setQuoteCardTarget] = useState<{ text: string; source?: string } | null>(null);
  const [dockFeedbackBusy, setDockFeedbackBusy] = useState(false);

  const maxScrollRef = useRef(0);
  const accumulatedSecRef = useRef(0);
  const markedReadRef = useRef(false);

  useEffect(() => {
    window.localStorage.setItem('folio-muse-font-size', fontSize);
  }, [fontSize]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setExpandedEvidence({});
    window.scrollTo({ top: 0 });
    api
      .getArticle(id)
      .then((res) => {
        setDetail(res);
        document.title = `${res.article.title} — 晨刊 FOLIO MUSE`;
      })
      .catch((err) => setError(err instanceof Error ? err.message : '加载专题失败'))
      .finally(() => setLoading(false));

    return () => {
      document.title = '晨刊 · FOLIO MUSE — 私人 AI 每日深度资讯杂志';
    };
  }, [id]);

  // 阅读进度条 + 底部悬浮条显现 + 弱信号阅读时长记录
  useEffect(() => {
    if (!id) return;
    maxScrollRef.current = 0;
    accumulatedSecRef.current = 0;
    markedReadRef.current = false;

    const flushSignal = (force = false) => {
      if (accumulatedSecRef.current >= 15 || (force && maxScrollRef.current >= 0.55)) {
        const delta = Math.max(accumulatedSecRef.current, force ? 25 : 15);
        accumulatedSecRef.current = 0;
        void api.recordReadingSignal(id, delta, maxScrollRef.current).catch(() => {});
      }
    };

    const onScroll = () => {
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable));
      setReadProgress(Math.round(ratio * 100));
      setShowFloatingDock(window.scrollY > 280);
      if (ratio > maxScrollRef.current) {
        maxScrollRef.current = ratio;
      }
      // 滚过 55% 立即记入已读（避免手机浏览器直接切走丢数据）
      if (ratio >= 0.55 && !markedReadRef.current) {
        markedReadRef.current = true;
        flushSignal(true);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        accumulatedSecRef.current += 5;
        if (accumulatedSecRef.current >= 25 && !markedReadRef.current) {
          markedReadRef.current = true;
          flushSignal(false);
        }
      }
    }, 5000);

    const onUnload = () => flushSignal(false);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('beforeunload', onUnload);
      window.clearInterval(interval);
      flushSignal(false);
    };
  }, [id]);

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2400);
    } catch {
      // ignore
    }
  };

  const handleQuickDockFeedback = async (action: 'like' | 'dislike' | 'bookmark') => {
    if (!detail || dockFeedbackBusy) return;
    setDockFeedbackBusy(true);
    try {
      const res = await api.submitFeedback({
        articleId: detail.article.id,
        action,
        scope: 'article'
      });
      setDetail((prev) => (prev ? { ...prev, userState: { ...prev.userState, ...res.userState } } : prev));
    } finally {
      setDockFeedbackBusy(false);
    }
  };

  const keyMetrics = useMemo(() => (detail ? deriveKeyMetrics(detail.article) : []), [detail]);
  const featuredQuote = useMemo(() => (detail ? pickFeaturedQuote(detail.article) : null), [detail]);
  const resolvedVisuals = useMemo(() => (detail ? resolveArticleVisuals(detail.article) : []), [detail]);
  const visualsAt = (placement: ArticleVisual['placement']) =>
    resolvedVisuals.filter((v) => v.placement === placement);

  if (loading) {
    return (
      <div style={{ padding: '4rem 0', textAlign: 'center', color: 'var(--ink-muted)' }}>
        正在展开深度专题……
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div style={{ padding: '4rem 0', textAlign: 'center' }}>
        <p style={{ color: 'var(--accent-danger)' }}>{error || '专题不存在'}</p>
        <Link to="/" className="btn btn-primary">
          返回今日精选
        </Link>
      </div>
    );
  }

  const { article, recommendation, related, issueNavigation, userState } = detail;
  const sec = article.sections;
  const maxChartVal =
    sec.deepHighlights.chart?.data.reduce((m, d) => Math.max(m, Math.abs(d.value)), 0) || 1;

  // 若文章未手工带图表，自动构建「专题多维评估信息图」，确保每篇文章中后段都有清晰视觉信息图
  const autoProfileMetrics = [
    {
      label: '原始信源可靠度',
      value: Math.round(
        article.sources.reduce((a, s) => a + s.reliabilityScore, 0) / Math.max(1, article.sources.length)
      ),
      unit: '分'
    },
    { label: '深度分析完整度', value: article.qualityScore, unit: '分' },
    { label: '话题视角新颖度', value: article.noveltyHint ?? 82, unit: '分' },
    { label: '与你的兴趣契合度', value: Math.round(recommendation?.scoreBreakdown.interestMatch ?? 76), unit: '分' }
  ];

  const tocItems = [
    { href: '#section-facts', label: '02 到底发生了什么' },
    { href: '#section-timeline', label: '03 完整来龙去脉' },
    { href: '#section-causes', label: '04 深层原因' },
    { href: '#section-perspectives', label: '05 立场交锋擂台' },
    { href: '#section-highlights', label: '06 深度盘点与图表' },
    { href: '#section-impacts', label: '07 影响分析与你何干' },
    { href: '#section-outlook', label: '08 未来展望与概率' },
    { href: '#section-sources', label: '09 信息来源' }
  ];

  const cycleFontSize = (dir: 1 | -1) => {
    const order: Array<'sm' | 'md' | 'lg'> = ['sm', 'md', 'lg'];
    const idx = order.indexOf(fontSize);
    const next = order[Math.max(0, Math.min(order.length - 1, idx + dir))];
    setFontSize(next);
  };

  return (
    <article style={{ paddingBottom: '4.5rem' }}>
      <div className="reading-progress-bar" style={{ width: `${readProgress}%` }} />

      {/* 顶部返回与分享栏 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.8rem',
          paddingTop: '1.35rem',
          flexWrap: 'wrap'
        }}
      >
        <Link to="/" className="btn btn-ghost btn-sm">
          <ArrowLeft size={14} />
          返回每日精选
        </Link>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-subtle btn-sm"
            onClick={() =>
              setQuoteCardTarget({
                text: featuredQuote?.text || article.whatsappHook || article.summary,
                source: featuredQuote?.holder
              })
            }
          >
            <Sparkles size={13} />
            生成杂志分享卡片
          </button>
          <button type="button" className="btn btn-subtle btn-sm" onClick={() => void handleCopyShareUrl()}>
            {copiedUrl ? <Check size={13} /> : <Copy size={13} />}
            {copiedUrl ? '已复制链接' : '复制链接'}
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`【${article.topic}】${article.title}\n${article.whatsappHook || article.summary}\n${window.location.href}`)}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-subtle btn-sm"
          >
            <Share2 size={13} />
            发到 WhatsApp
          </a>
        </div>
      </div>

      {/* 1. 专题封面 */}
      <header className="article-hero" style={{ paddingBottom: '1.4rem' }}>
        <div className="article-hero-meta">
          <span className="kicker">{article.topic}</span>
          {recommendation && (
            <span className={`bucket-badge ${recommendation.bucket}`}>{recommendation.bucketLabel}</span>
          )}
          <span className="meta-inline">
            <span>{article.date}</span>
            <span>·</span>
            <span>速览 2 分钟 / 深读 {article.readingTimeMinutes} 分钟</span>
          </span>
          {article.isDemo && <span className="demo-ribbon">演示专题 · Demo</span>}
        </div>

        <h1 className="article-hero-title">{article.title}</h1>
        {article.subtitle && <p className="article-hero-subtitle">{article.subtitle}</p>}
      </header>

      {/* 大幅杂志封面摄影 */}
      <figure className="article-cover-figure" style={{ marginBottom: '1.6rem' }}>
        <div className="editorial-photo-frame">
          <EditorialImage src={article.coverImage} alt={article.title} topic={article.topic} />
        </div>
        {(article.coverCaption || article.coverCredit) && (
          <figcaption className="article-cover-caption">
            <span>{article.coverCaption}</span>
            <span>{article.coverCredit}</span>
          </figcaption>
        )}
      </figure>

      {/* 阅读减负控制条：2 分钟精华速览 vs 完整九章深读 + 字号调节 */}
      <div className="article-mode-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flexWrap: 'wrap' }}>
          <div className="mode-segmented" role="tablist" aria-label="切换阅读深度模式">
            <button
              type="button"
              role="tab"
              aria-selected={readMode === 'skim'}
              className={`mode-seg-btn ${readMode === 'skim' ? 'active' : ''}`}
              onClick={() => setReadMode('skim')}
            >
              <Zap size={13} />
              2 分钟精华速览
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={readMode === 'full'}
              className={`mode-seg-btn ${readMode === 'full' ? 'active' : ''}`}
              onClick={() => setReadMode('full')}
            >
              <BookOpen size={13} />
              完整九章深读
            </button>
          </div>
          <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
            {readMode === 'skim'
              ? '已浓缩为 4 张视觉重点卡，通勤随时抓精华'
              : '已开启重点词自动高亮与视觉节奏编排'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`fb-pill ${showAudioPlayer ? 'active-like' : ''}`}
            onClick={() => setShowAudioPlayer((v) => !v)}
            title="开启浏览器原生中文语音播报重点"
          >
            <Headphones size={13} />
            {showAudioPlayer ? '收起语音' : '听重点'}
          </button>
          <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginLeft: '0.2rem' }}>字号</span>
          <button
            type="button"
            className={`fb-pill ${fontSize === 'sm' ? 'active-bookmark' : ''}`}
            onClick={() => setFontSize('sm')}
          >
            紧凑
          </button>
          <button
            type="button"
            className={`fb-pill ${fontSize === 'md' ? 'active-bookmark' : ''}`}
            onClick={() => setFontSize('md')}
          >
            标准
          </button>
          <button
            type="button"
            className={`fb-pill ${fontSize === 'lg' ? 'active-bookmark' : ''}`}
            onClick={() => setFontSize('lg')}
          >
            舒适大字
          </button>
        </div>
      </div>

      {/* 30 秒看懂全局：三大视觉高亮指标卡（立刻建立视觉锚点，不再一进来就撞上文字墙！） */}
      {showAudioPlayer && (
        <AudioBriefPlayer article={article} onClose={() => setShowAudioPlayer(false)} />
      )}
      <section className="metrics-strip" aria-label="30秒关键看点">
        {keyMetrics.map((m, idx) => (
          <div key={idx} className="metric-card">
            <div className="kicker" style={{ fontSize: '0.68rem' }}>
              KEY SIGNAL 0{idx + 1}
            </div>
            <div className="metric-value">{m.value}</div>
            <div className="metric-label">{m.label}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </section>

      {/* ========================= 模式 A：2 分钟精华速览 ========================= */}
      {readMode === 'skim' ? (
        <div className="skim-mode-container">
          <section className="skim-card" style={{ borderTop: '3px solid var(--accent-primary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="kicker">01 一句话看懂发生了什么</span>
              <span className="epistemic-pill fact">已证实事实</span>
            </div>
            <p style={{ margin: '0 0 1rem', fontSize: '1.08rem', fontWeight: 600, lineHeight: 1.7 }}>
              {renderScannableText(article.whatsappHook || article.summary)}
            </p>
            <div className="facts-card-grid" style={{ marginTop: 0 }}>
              {sec.whatHappened.keyFacts.map((fact, idx) => (
                <div key={idx} className="fact-numbered-card">
                  <span className="fact-big-num">0{idx + 1}</span>
                  <div style={{ fontSize: '0.94rem', lineHeight: 1.68 }}>{renderScannableText(fact)}</div>
                </div>
              ))}
            </div>
            {resolvedVisuals[0] && (
              <div style={{ marginTop: '1.1rem' }}>
                <EditorialVisualBlock visual={resolvedVisuals[0]} article={article} />
              </div>
            )}
          </section>

          <section className="skim-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="kicker">02 一眼看清各方核心分歧</span>
              <span className="epistemic-pill analysis">立场交锋</span>
            </div>
            <div className="vs-arena-grid">
              {sec.perspectives.viewpoints.slice(0, 2).map((vp, idx) => (
                <React.Fragment key={idx}>
                  {idx === 1 && (
                    <div className="vs-badge-col">
                      <span className="vs-circle">VS</span>
                    </div>
                  )}
                  <div className={`arena-side ${idx === 0 ? 'side-a' : 'side-b'}`}>
                    <div className="kicker">{vp.stance}</div>
                    {vp.quote && (
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.04rem', fontWeight: 600, lineHeight: 1.45 }}>
                        {vp.quote}
                      </div>
                    )}
                    <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                      {renderScannableText(vp.argument)}
                    </p>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </section>

          <section className="skim-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="kicker">03 这件事与你何干 · 接下来最可能发生什么</span>
              <span className="epistemic-pill prediction">行动参考与展望</span>
            </div>
            <div className="impact-you-card" style={{ marginTop: 0, marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontFamily: 'var(--font-ui)', fontWeight: 700, color: 'var(--accent-primary)', marginBottom: '0.35rem' }}>
                <UserCheck size={16} />
                对普通人的直接影响
              </div>
              <p style={{ margin: 0, fontSize: '0.96rem', lineHeight: 1.75 }}>
                {renderScannableText(sec.impacts.individuals)}
              </p>
            </div>
            {sec.futureOutlook.scenarios[0] && (
              <div style={{ padding: '0.95rem 1.1rem', border: '1px solid var(--border-hairline)', background: 'var(--bg-page)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong>{sec.futureOutlook.scenarios[0].scenario}</strong>
                  <span className="epistemic-pill prediction">
                    {sec.futureOutlook.scenarios[0].timeframe} · 可能性{sec.futureOutlook.scenarios[0].likelihood}
                  </span>
                </div>
                <p style={{ margin: '0.45rem 0 0', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                  {renderScannableText(sec.futureOutlook.scenarios[0].description)}
                </p>
              </div>
            )}
          </section>

            <div style={{ textAlign: 'center', display: 'flex', justifyContent: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={() => setReadMode('full')}>
              <BookOpen size={15} />
              展开完整九章与时间线深读
            </button>
            {issueNavigation?.next ? (
              <Link to={`/article/${issueNavigation.next.id}`} className="btn btn-subtle">
                下一篇：{issueNavigation.next.topic}
                <ArrowRight size={14} />
              </Link>
            ) : (
              <Link to="/" className="btn btn-subtle">
                返回今日精选
              </Link>
            )}
          </div>
        </div>
      ) : (
        /* ========================= 模式 B：视觉重塑版完整九章深读 ========================= */
        <div className="article-layout-grid">
          <aside className="article-toc" aria-label="专题目录">
            <p className="article-toc-title">专题结构导航</p>
            <ul>
              {tocItems.map((item) => (
                <li key={item.href}>
                  <a href={item.href}>{item.label}</a>
                </li>
              ))}
            </ul>

            <div
              style={{
                marginTop: '1.35rem',
                paddingTop: '0.95rem',
                borderTop: '1px solid var(--border-hairline)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem'
              }}
            >
              <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>信息分层图例</span>
              <div>
                <span className="epistemic-pill fact">已证实事实</span>
              </div>
              <div>
                <span className="epistemic-pill analysis">分析观点</span>
              </div>
              <div>
                <span className="epistemic-pill prediction">预测展望</span>
              </div>
            </div>

            {recommendation && (
              <div
                style={{
                  marginTop: '1.35rem',
                  padding: '0.85rem',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                  fontSize: '0.75rem',
                  lineHeight: 1.55,
                  color: 'var(--ink-secondary)'
                }}
              >
                <div style={{ fontWeight: 600, color: 'var(--accent-primary)', marginBottom: '0.25rem' }}>
                  推荐理由
                </div>
                {recommendation.recommendationReason}
              </div>
            )}
          </aside>

          <div className={`article-body font-${fontSize}`}>
            {/* 01 核心摘要提要 */}
            <div
              style={{
                padding: '1.15rem 1.35rem',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
                borderLeft: '3px solid var(--accent-secondary)',
                marginBottom: '1.8rem'
              }}
            >
              <div className="kicker" style={{ marginBottom: '0.35rem' }}>
                01 编辑部导读 · 一句话抓住脉络
              </div>
              <p style={{ margin: 0, fontSize: '0.98em', lineHeight: 1.78 }}>
                {renderScannableText(article.summary)}
              </p>
            </div>

            {/* 02 到底发生了什么（编号大字卡片，一眼抓重点） */}
            <section id="section-facts" className="article-chapter" style={{ paddingTop: 0, borderTop: 'none' }}>
              <div className="chapter-header">
                <h2 className="chapter-title">
                  <span className="chapter-num">02</span>
                  到底发生了什么
                </h2>
                <span className="epistemic-pill fact">已证实事实</span>
              </div>
              <p className="drop-cap" style={{ marginTop: 0 }}>
                {renderScannableText(sec.whatHappened.lead)}
              </p>
              <div className="facts-card-grid">
                {sec.whatHappened.keyFacts.map((fact, idx) => (
                  <div key={idx} className="fact-numbered-card">
                    <span className="fact-big-num">0{idx + 1}</span>
                    <div style={{ fontSize: '0.95em', lineHeight: 1.72 }}>
                      {renderScannableText(fact)}
                    </div>
                  </div>
                ))}
              </div>
              {visualsAt('after_facts').map((v, i) => (
                <EditorialVisualBlock key={`af-${i}`} visual={v} article={article} />
              ))}
            </section>

            {/* 03 完整来龙去脉（阶梯高对比时间轴，凸显转折点） */}
            <section id="section-timeline" className="article-chapter">
              <div className="chapter-header">
                <h2 className="chapter-title">
                  <span className="chapter-num">03</span>
                  完整来龙去脉
                </h2>
                <span className="epistemic-pill fact">历史脉络与关键转折</span>
              </div>
              <div className="editorial-timeline">
                {sec.timeline.map((node, idx) => {
                  const ep = node.epistemic ? EPISTEMIC_META[node.epistemic] : null;
                  const isTurn = node.significance === 'turning_point';
                  return (
                    <div
                      key={idx}
                      className={`timeline-node ${node.significance || ''}`}
                      style={
                        isTurn
                          ? {
                              padding: '0.95rem 1.1rem',
                              background: 'var(--bg-accent-soft)',
                              border: '1px solid var(--accent-secondary)',
                              borderRadius: 'var(--radius-sm)'
                            }
                          : undefined
                      }
                    >
                      <span className="timeline-dot" aria-hidden="true" />
                      <div className="timeline-date" style={{ flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.9rem' }}>{node.date}</strong>
                        {node.significance && (
                          <span className={`bucket-badge ${isTurn ? 'adjacent' : ''}`}>
                            {SIGNIFICANCE_LABELS[node.significance] || node.significance}
                          </span>
                        )}
                        {ep && <span className={`epistemic-pill ${ep.className}`}>{ep.label}</span>}
                      </div>
                      <h3 className="timeline-title">{node.title}</h3>
                      <p className="timeline-desc">{renderScannableText(node.description)}</p>
                    </div>
                  );
                })}
              </div>
              {visualsAt('after_timeline').map((v, i) => (
                <EditorialVisualBlock key={`at-${i}`} visual={v} article={article} />
              ))}
            </section>

            {/* 04 深层原因（结构化驱动因子卡） */}
            <section id="section-causes" className="article-chapter">
              <div className="chapter-header">
                <h2 className="chapter-title">
                  <span className="chapter-num">04</span>
                  深层原因：谁在推动？利益在哪？
                </h2>
                <span className="epistemic-pill analysis">分析观点</span>
              </div>
              <div className="causes-stack">
                {sec.deepCauses.map((cause, idx) => {
                  const ep = cause.epistemic ? EPISTEMIC_META[cause.epistemic] : EPISTEMIC_META.analysis;
                  return (
                    <div key={idx} className="cause-block">
                      <div className="cause-head">
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.55rem' }}>
                          <span style={{ fontFamily: 'var(--font-mono-base)', fontSize: '0.78rem', color: 'var(--accent-secondary)' }}>
                            FACTOR 0{idx + 1}
                          </span>
                          <h4>{cause.factor}</h4>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          {cause.stakeholder && (
                            <span className="bucket-badge">关键方：{cause.stakeholder}</span>
                          )}
                          <span className={`epistemic-pill ${ep.className}`}>{ep.label}</span>
                        </div>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.95em', color: 'var(--ink-secondary)' }}>
                        {renderScannableText(cause.explanation)}
                      </p>
                    </div>
                  );
                })}
              </div>
              {visualsAt('after_causes').map((v, i) => (
                <EditorialVisualBlock key={`ac-${i}`} visual={v} article={article} />
              ))}
            </section>

            {/* ✨ 杂志中场视觉呼吸断点（超大号跨页金句 + 一键生成分享卡片） */}
            {featuredQuote && (
              <aside className="editorial-interlude" aria-label="专题核心金句">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <span className="kicker">EDITORIAL PULL-QUOTE · 一句点破</span>
                  <button
                    type="button"
                    className="btn btn-subtle btn-sm"
                    onClick={() =>
                      setQuoteCardTarget({
                        text: featuredQuote.text,
                        source: `${featuredQuote.stance} · ${featuredQuote.holder}`
                      })
                    }
                  >
                    <Sparkles size={12} />
                    做成杂志分享卡片
                  </button>
                </div>
                <blockquote className="editorial-interlude-quote">{featuredQuote.text}</blockquote>
                <div style={{ fontFamily: 'var(--font-ui)', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  —— {featuredQuote.stance} · {featuredQuote.holder}
                </div>
              </aside>
            )}

            {/* 05 立场交锋擂台 VS Arena（金句置顶 + 支撑证据按需展开，减少视觉压力） */}
            <section id="section-perspectives" className="article-chapter" style={{ borderTop: 'none', paddingTop: '0.6rem' }}>
              <div className="chapter-header">
                <h2 className="chapter-title">
                  <span className="chapter-num">05</span>
                  多方观点：正反交锋擂台
                </h2>
                <span className="epistemic-pill analysis">立场对照与证据</span>
              </div>
              <div className="controversy-lead">
                <strong>一句话看争议：</strong>
                {renderScannableText(sec.perspectives.controversySummary)}
              </div>

              <div className="vs-arena-grid">
                {sec.perspectives.viewpoints.slice(0, 2).map((vp, idx) => {
                  const isOpen = Boolean(expandedEvidence[idx]);
                  return (
                    <React.Fragment key={idx}>
                      {idx === 1 && (
                        <div className="vs-badge-col">
                          <span className="vs-circle">VS</span>
                        </div>
                      )}
                      <div className={`arena-side ${idx === 0 ? 'side-a' : 'side-b'}`}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                          <span className="kicker">{vp.stance}</span>
                          <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                            立场 {idx === 0 ? 'A' : 'B'}
                          </span>
                        </div>
                        <div style={{ fontFamily: 'var(--font-ui)', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                          代表群体：{vp.holder}
                        </div>
                        {vp.quote && (
                          <blockquote className="editorial-quote" style={{ margin: '0.15rem 0', fontSize: '0.98rem' }}>
                            {vp.quote}
                          </blockquote>
                        )}
                        <p style={{ margin: 0, fontSize: '0.94em' }}>{renderScannableText(vp.argument)}</p>

                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ alignSelf: 'flex-start', paddingLeft: 0, fontSize: '0.78rem', color: 'var(--accent-primary)' }}
                          onClick={() =>
                            setExpandedEvidence((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                        >
                          {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          {isOpen ? '收起支撑证据' : '展开该立场支撑证据'}
                        </button>
                        {isOpen && (
                          <div
                            style={{
                              padding: '0.7rem 0.85rem',
                              background: 'var(--bg-page)',
                              border: '1px solid var(--border-hairline)',
                              fontFamily: 'var(--font-ui)',
                              fontSize: '0.82rem',
                              lineHeight: 1.6,
                              color: 'var(--ink-secondary)'
                            }}
                          >
                            <strong>核心证据：</strong>
                            {renderScannableText(vp.evidence)}
                          </div>
                        )}
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
              {visualsAt('after_perspectives').map((v, i) => (
                <EditorialVisualBlock key={`ap-${i}`} visual={v} article={article} />
              ))}
            </section>

            {/* 06 深度盘点 & 专属视觉信息图（保证每篇文章都有图表视觉节奏！） */}
            <section id="section-highlights" className="article-chapter">
              <div className="chapter-header">
                <h2 className="chapter-title">
                  <span className="chapter-num">06</span>
                  深度盘点：容易忽略的反直觉细节
                </h2>
                <span className="epistemic-pill analysis">关键洞察</span>
              </div>

              <div className="facts-card-grid" style={{ marginTop: 0 }}>
                {sec.deepHighlights.items.map((item, idx) => {
                  const ep = item.epistemic ? EPISTEMIC_META[item.epistemic] : EPISTEMIC_META.analysis;
                  return (
                    <div key={idx} className="fact-numbered-card" style={{ borderLeftColor: 'var(--accent-secondary)' }}>
                      <span className="fact-big-num">#{idx + 1}</span>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                          <h4 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.14rem' }}>
                            {item.title}
                          </h4>
                          <span className={`epistemic-pill ${ep.className}`}>{ep.label}</span>
                        </div>
                        <p style={{ margin: 0, fontSize: '0.94em', color: 'var(--ink-secondary)' }}>
                          {renderScannableText(item.detail)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {sec.deepHighlights.chart ? (
                <div className="article-chart-box">
                  <div className="kicker">DATA VISUALIZATION · 一图看懂核心差距</div>
                  <h4 style={{ margin: '0.35rem 0 0.25rem', fontFamily: 'var(--font-display)', fontSize: '1.18rem' }}>
                    {sec.deepHighlights.chart.title}
                  </h4>
                  {sec.deepHighlights.chart.subtitle && (
                    <p style={{ margin: '0 0 1rem', fontFamily: 'var(--font-ui)', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                      {sec.deepHighlights.chart.subtitle}
                    </p>
                  )}
                  {sec.deepHighlights.chart.data.map((pt) => (
                    <div key={pt.label} className="chart-row">
                      <span style={{ color: 'var(--ink-primary)', fontWeight: 500 }}>{pt.label}</span>
                      <div className="chart-bar-bg" style={{ height: '12px' }}>
                        <div
                          className="chart-bar-fg"
                          style={{ width: `${Math.max(5, (Math.abs(pt.value) / maxChartVal) * 100)}%` }}
                        />
                      </div>
                      <strong style={{ fontFamily: 'var(--font-mono-base)', color: 'var(--accent-primary)' }}>
                        {pt.value}
                        {pt.unit || ''}
                      </strong>
                    </div>
                  ))}
                  {sec.deepHighlights.chart.sourceNote && (
                    <p style={{ margin: '0.9rem 0 0', fontFamily: 'var(--font-ui)', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                      {sec.deepHighlights.chart.sourceNote}
                    </p>
                  )}
                </div>
              ) : (
                <div className="article-chart-box">
                  <div className="kicker">EDITORIAL SCORECARD · 本篇专题维度图谱</div>
                  <h4 style={{ margin: '0.35rem 0 0.2rem', fontFamily: 'var(--font-display)', fontSize: '1.12rem' }}>
                    信源可靠度、分析深度与你的兴趣契合度
                  </h4>
                  {autoProfileMetrics.map((pt) => (
                    <div key={pt.label} className="chart-row">
                      <span style={{ color: 'var(--ink-primary)' }}>{pt.label}</span>
                      <div className="chart-bar-bg" style={{ height: '10px' }}>
                        <div className="chart-bar-fg" style={{ width: `${Math.min(100, pt.value)}%` }} />
                      </div>
                      <strong style={{ fontFamily: 'var(--font-mono-base)', color: 'var(--accent-primary)' }}>
                        {pt.value}
                        {pt.unit}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
              {visualsAt('after_highlights').map((v, i) => (
                <EditorialVisualBlock key={`ah-${i}`} visual={v} article={article} />
              ))}
            </section>

            {/* 07 影响分析（突出「与你何干」行动启发卡！） */}
            <section id="section-impacts" className="article-chapter">
              <div className="chapter-header">
                <h2 className="chapter-title">
                  <span className="chapter-num">07</span>
                  影响分析：宏观格局与「与你何干」
                </h2>
                <span className="epistemic-pill analysis">三层拆解</span>
              </div>

              <div className="perspectives-grid">
                <div className="impact-pane">
                  <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Building2 size={15} />
                    对行业的影响
                  </h4>
                  <p>{renderScannableText(sec.impacts.industry)}</p>
                </div>
                <div className="impact-pane">
                  <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Globe2 size={15} />
                    对社会的影响
                  </h4>
                  <p>{renderScannableText(sec.impacts.society)}</p>
                </div>
              </div>

              <div className="impact-you-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontFamily: 'var(--font-ui)',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: 'var(--accent-primary)',
                    marginBottom: '0.45rem'
                  }}
                >
                  <UserCheck size={16} />
                  对普通人 · 与你何干？
                </div>
                <p style={{ margin: 0, fontSize: '1em', lineHeight: 1.8, color: 'var(--ink-primary)' }}>
                  {renderScannableText(sec.impacts.individuals)}
                </p>
              </div>
              {visualsAt('after_impacts').map((v, i) => (
                <EditorialVisualBlock key={`ai-${i}`} visual={v} article={article} />
              ))}
            </section>

            {/* 08 未来展望（带可视化可能性进度仪表条） */}
            <section id="section-outlook" className="article-chapter">
              <div className="chapter-header">
                <h2 className="chapter-title">
                  <span className="chapter-num">08</span>
                  未来展望与可能性评估
                </h2>
                <span className="epistemic-pill prediction">预测展望</span>
              </div>
              {sec.futureOutlook.scenarios.map((sc, idx) => {
                const pct = LIKELIHOOD_PERCENT[sc.likelihood] ?? 45;
                return (
                  <div key={idx} className="scenario-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.8rem', flexWrap: 'wrap' }}>
                      <h4 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.14rem' }}>
                        {sc.scenario}
                      </h4>
                      <div style={{ display: 'flex', gap: '0.45rem', fontFamily: 'var(--font-ui)', fontSize: '0.75rem' }}>
                        <span className="bucket-badge">时间窗：{sc.timeframe}</span>
                        <span className="epistemic-pill prediction">可能性：{sc.likelihood}</span>
                      </div>
                    </div>

                    <div className="prob-meter-wrap" aria-label={`发生可能性：${sc.likelihood}`}>
                      <div className="prob-meter-track">
                        <div className="prob-meter-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    <p style={{ margin: '0 0 0.5rem', fontSize: '0.95em', color: 'var(--ink-secondary)' }}>
                      {renderScannableText(sc.description)}
                    </p>
                    <p style={{ margin: 0, fontFamily: 'var(--font-ui)', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                      <strong>关键变数：</strong>
                      {sc.uncertainties}
                    </p>
                  </div>
                );
              })}

              {sec.futureOutlook.keyUncertainties.length > 0 && (
                <div className="cause-block" style={{ marginTop: '1rem' }}>
                  <div className="kicker" style={{ marginBottom: '0.45rem' }}>
                    仍待观察的不确定性
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.93em', color: 'var(--ink-secondary)' }}>
                    {sec.futureOutlook.keyUncertainties.map((u, idx) => (
                      <li key={idx} style={{ marginBottom: '0.3rem' }}>
                        {u}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {sec.evidenceBoundaryNote && (
                <div className="boundary-callout">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, marginBottom: '0.35rem', color: 'var(--ink-primary)' }}>
                    <Info size={14} />
                    信息边界与客观说明
                  </div>
                  {sec.evidenceBoundaryNote}
                </div>
              )}
              {visualsAt('after_outlook').map((v, i) => (
                <EditorialVisualBlock key={`ao-${i}`} visual={v} article={article} />
              ))}
            </section>

            {/* 09 信息来源 */}
            <section id="section-sources" className="article-chapter">
              <div className="chapter-header">
                <h2 className="chapter-title">
                  <span className="chapter-num">09</span>
                  信息来源与核验参考
                </h2>
                <span className="epistemic-pill fact">可点击原始资料</span>
              </div>
              <ul className="sources-list">
                {article.sources.map((src, idx) => (
                  <li key={idx} className="source-item">
                    <div>
                      <a href={src.url} target="_blank" rel="noreferrer" className="source-link">
                        {src.title}
                        <ArrowUpRight size={14} style={{ display: 'inline', marginLeft: '0.25rem' }} />
                      </a>
                      <div style={{ fontFamily: 'var(--font-ui)', fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
                        {src.publisher} · {SOURCE_TYPE_LABELS[src.type] || src.type}
                        {src.note ? ` · ${src.note}` : ''}
                      </div>
                    </div>
                    <span className="bucket-badge">来源可靠度 {src.reliabilityScore}/100</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* 文末完整反馈与「探索相关主题」 */}
            <section className="article-chapter">
              <div className="panel-block" style={{ marginBottom: 0 }}>
                <div className="kicker" style={{ marginBottom: '0.45rem' }}>
                  READER FEEDBACK · 训练你的私人编辑部
                </div>
                <p className="panel-desc">
                  你的每一次点赞、点踩与收藏都将持续微调明日精选的排序与跨领域探索方向，随时可撤销。
                </p>

                <FeedbackActions
                  articleId={article.id}
                  topic={article.topic}
                  initialState={userState}
                  recommendation={recommendation}
                  onStateChange={(next) =>
                    setDetail((prev) => (prev ? { ...prev, userState: { ...prev.userState, ...next } } : prev))
                  }
                />

                <div style={{ marginTop: '1.15rem', paddingTop: '1rem', borderTop: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.7rem' }}>
                  <button
                    type="button"
                    className="btn btn-subtle btn-sm"
                    onClick={() => setShowExplore((v) => !v)}
                  >
                    <Compass size={14} />
                    {showExplore ? '收起相关跨界主题' : '探索相关主题与延伸阅读'}
                  </button>
                  <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                    标签：{article.tags.join(' / ')}
                  </span>
                </div>

                {showExplore && (
                  <div style={{ marginTop: '1.2rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.8rem', marginBottom: '1.2rem' }}>
                      {related.relatedTopics.map((rt) => (
                        <Link
                          key={rt.topic}
                          to={`/?topic=${encodeURIComponent(rt.topic)}`}
                          style={{
                            padding: '0.85rem 1rem',
                            border: '1px solid var(--border-hairline)',
                            background: 'var(--bg-page)',
                            display: 'block'
                          }}
                        >
                          <div className="kicker">{rt.topic}</div>
                          {rt.bridgeName && (
                            <div style={{ fontFamily: 'var(--font-ui)', fontSize: '0.78rem', fontWeight: 600, marginTop: '0.2rem' }}>
                              跨界线索：{rt.bridgeName}
                            </div>
                          )}
                          <p style={{ margin: '0.35rem 0 0', fontFamily: 'var(--font-ui)', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                            {rt.relation}
                          </p>
                        </Link>
                      ))}
                    </div>

                    {related.relatedArticles.length > 0 && (
                      <div>
                        <div className="kicker" style={{ marginBottom: '0.6rem' }}>
                          推荐继续深读
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                          {related.relatedArticles.map((ra) => (
                            <Link
                              key={ra.id}
                              to={`/article/${ra.id}`}
                              style={{
                                padding: '0.7rem 0.9rem',
                                border: '1px solid var(--border-hairline)',
                                background: 'var(--bg-page)',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '0.8rem'
                              }}
                            >
                              <div>
                                <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.75rem', color: 'var(--accent-primary)', marginRight: '0.5rem' }}>
                                  [{ra.topic}]
                                </span>
                                <span style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>{ra.title}</span>
                              </div>
                              <ArrowUpRight size={15} />
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 文末「杂志无缝翻页条」：今日精选连续阅读 01/05 → 下一篇 */}
              {issueNavigation && issueNavigation.totalInIssue > 0 && (
                <nav className="issue-pager-spread" aria-label="本期杂志翻页导航">
                  <div className="issue-pager-top">
                    <div className="kicker">
                      ISSUE READING FLOW · {issueNavigation.issueDate} 期
                    </div>
                    {issueNavigation.currentIndex > 0 && (
                      <div className="issue-step-dots" aria-label={`正在阅读第 ${issueNavigation.currentIndex} 篇，共 ${issueNavigation.totalInIssue} 篇`}>
                        <span style={{ fontFamily: 'var(--font-mono-base)', fontSize: '0.76rem', color: 'var(--accent-primary)', marginRight: '0.35rem' }}>
                          {String(issueNavigation.currentIndex).padStart(2, '0')} / {String(issueNavigation.totalInIssue).padStart(2, '0')}
                        </span>
                        {Array.from({ length: issueNavigation.totalInIssue }).map((_, i) => (
                          <span
                            key={i}
                            className={`issue-step-dot ${i + 1 <= issueNavigation.currentIndex ? 'filled' : ''}`}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {issueNavigation.next ? (
                    <Link to={`/article/${issueNavigation.next.id}`} className="issue-next-card">
                      <div className="editorial-photo-frame issue-next-thumb">
                        <EditorialImage
                          src={issueNavigation.next.coverImage}
                          alt={issueNavigation.next.title}
                          topic={issueNavigation.next.topic}
                          loading="lazy"
                        />
                      </div>
                      <div className="issue-next-copy">
                        <div className="kicker" style={{ fontSize: '0.72rem' }}>
                          {issueNavigation.currentIndex > 0
                            ? `继续翻阅今日第 0${issueNavigation.currentIndex + 1} 篇 · ${issueNavigation.next.topic}`
                            : `继续阅读本期头条 · ${issueNavigation.next.topic}`}
                        </div>
                        <h4>{issueNavigation.next.title}</h4>
                        <p>{issueNavigation.next.summary}</p>
                        <div className="issue-next-cta">
                          <span>翻到下一页（约 {issueNavigation.next.readingTimeMinutes} 分钟）</span>
                          <ArrowRight size={15} />
                        </div>
                      </div>
                    </Link>
                  ) : (
                    <div className="issue-complete-card">
                      <div className="kicker">ISSUE COMPLETE · 今日五篇阅读完毕</div>
                      <h4 style={{ margin: '0.35rem 0 0.4rem', fontFamily: 'var(--font-display)', fontSize: '1.28rem' }}>
                        你已经翻完本期全部深度专题，可以安心合上晨刊了
                      </h4>
                      <p style={{ margin: '0 0 1rem', fontFamily: 'var(--font-ui)', fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                        今天的认知摄入刚好有边界。你也可以翻阅往期历史日报，或前往兴趣仪表盘微调明天的探索方向。
                      </p>
                      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                        <Link to="/archive" className="btn btn-primary btn-sm">
                          翻阅历史日报
                        </Link>
                        <Link to="/interests" className="btn btn-subtle btn-sm">
                          查看本周阅读复盘
                        </Link>
                      </div>
                    </div>
                  )}

                  {issueNavigation.prev && (
                    <div className="issue-prev-bar">
                      <Link to={`/article/${issueNavigation.prev.id}`} className="issue-prev-link">
                        <ArrowLeft size={14} />
                        <span>
                          上一篇 · 【{issueNavigation.prev.topic}】{issueNavigation.prev.title}
                        </span>
                      </Link>
                    </div>
                  )}
                </nav>
              )}
            </section>
          </div>
        </div>
      )}

      {/* 底部轻盈悬浮阅读控制栏（手机通勤单手神器和电脑快捷操作） */}
      {showFloatingDock && (
        <div className="floating-reader-dock" role="toolbar" aria-label="快捷阅读控制栏">
          {readMode === 'full' && (
            <>
              <button type="button" className="dock-btn" onClick={() => setShowTocDrawer(true)}>
                <List size={14} />
                目录 {readProgress}%
              </button>
              <span className="dock-divider" />
            </>
          )}
          <button
            type="button"
            className={`dock-btn ${showAudioPlayer ? 'active' : ''}`}
            onClick={() => {
              setShowAudioPlayer((v) => !v);
              if (!showAudioPlayer) window.scrollTo({ top: 320, behavior: 'smooth' });
            }}
            title="语音播报本篇重点"
          >
            <Headphones size={13} />
            听
          </button>
          <button
            type="button"
            className={`dock-btn ${readMode === 'skim' ? 'active' : ''}`}
            onClick={() => setReadMode((m) => (m === 'full' ? 'skim' : 'full'))}
          >
            <Zap size={13} />
            {readMode === 'skim' ? '切回深读' : '速览'}
          </button>
          <button type="button" className="dock-btn" onClick={() => cycleFontSize(-1)} title="减小字号">
            A-
          </button>
          <button type="button" className="dock-btn" onClick={() => cycleFontSize(1)} title="增大字号">
            A+
          </button>
          <span className="dock-divider" />
          <button
            type="button"
            className={`dock-btn ${userState.liked ? 'active' : ''}`}
            disabled={dockFeedbackBusy}
            onClick={() => void handleQuickDockFeedback('like')}
            title="感兴趣"
          >
            <ThumbsUp size={13} />
          </button>
          <button
            type="button"
            className={`dock-btn ${userState.disliked ? 'active' : ''}`}
            disabled={dockFeedbackBusy}
            onClick={() => void handleQuickDockFeedback('dislike')}
            title="不感兴趣"
          >
            <ThumbsDown size={13} />
          </button>
          <button
            type="button"
            className={`dock-btn ${userState.bookmarked ? 'active' : ''}`}
            disabled={dockFeedbackBusy}
            onClick={() => void handleQuickDockFeedback('bookmark')}
            title="收藏"
          >
            <Bookmark size={13} fill={userState.bookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>
      )}

      {/* 移动端/快捷目录快跳抽屉 */}
      {showTocDrawer && (
        <div
          className="mag-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="章节快捷目录"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowTocDrawer(false);
          }}
        >
          <div className="mag-modal-sheet" style={{ maxWidth: '420px' }}>
            <div className="mag-modal-header">
              <strong style={{ fontFamily: 'var(--font-ui)', fontSize: '0.9rem' }}>
                章节快跳（已读 {readProgress}%）
              </strong>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowTocDrawer(false)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '0.85rem 1.15rem 1.2rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {tocItems.map((it) => (
                <a
                  key={it.href}
                  href={it.href}
                  onClick={() => setShowTocDrawer(false)}
                  style={{
                    padding: '0.55rem 0.75rem',
                    border: '1px solid var(--border-hairline)',
                    background: 'var(--bg-page)',
                    fontFamily: 'var(--font-ui)',
                    fontSize: '0.86rem'
                  }}
                >
                  {it.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 高清杂志金句分享卡片弹窗 */}
      <QuoteCardModal
        open={Boolean(quoteCardTarget)}
        onClose={() => setQuoteCardTarget(null)}
        article={article}
        quoteText={quoteCardTarget?.text || ''}
        quoteSource={quoteCardTarget?.source}
      />
    </article>
  );
};
