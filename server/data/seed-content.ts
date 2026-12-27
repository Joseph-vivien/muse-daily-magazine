import type { Article, DailyEdition } from '../../shared/types.js';
import type { BucketHistoryRecord } from '../engine/recommender.js';
import { SEED_ARTICLES_A } from './seed-articles-a.js';
import { SEED_ARTICLES_B } from './seed-articles-b.js';

/**
 * 汇总内置演示数据集（20 篇完整九章深度专题 + 3 个历史日报期号）
 * 所有演示内容均明确标注 isDemo: true，方便你在正式交给 Muse 前完整体验所有功能。
 */
export const SEED_ARTICLES: Article[] = [...SEED_ARTICLES_A, ...SEED_ARTICLES_B];

export const SEED_EDITIONS: DailyEdition[] = [
  {
    date: '2026-12-27',
    issueNumber: 127,
    title: '第 127 期 · 在效率狂飙之后，重新找回「可感知的秩序」',
    editorialNote:
      '【演示期号】今天我们横跨 AI 创意工作流、实体旋钮触觉回归、街角独立书店、欧洲夜车复兴，并为你推开一扇关于「城市声景与木构建筑」的新窗。每篇专题均严格区分事实、观点与展望。',
    leadArticleId: '2026-12-27-ai-creative-workflow-editorial',
    curatedArticleIds: [
      '2026-12-27-ai-creative-workflow-editorial',
      '2026-12-27-tactile-hardware-revival',
      '2026-12-27-independent-bookshops-third-place',
      '2026-12-27-europe-night-trains-revival',
      '2026-12-27-urban-soundscape-acoustics',
      '2026-12-27-pocket-parks-fifteen-minute-rhythm',
      '2026-12-27-mass-timber-skyscrapers',
      '2026-12-27-eink-calm-reading-tech'
    ],
    isDemo: true
  },
  {
    date: '2026-12-26',
    issueNumber: 126,
    title: '第 126 期 · 细腻工艺、海岛慢旅与海底光缆里的地球脉搏',
    editorialNote:
      '【演示期号】从会随屏幕呼吸的可变字体、濑户内海跳岛三十年的社区启示，到化身为地球听诊器的跨洋海底光缆与一杯手冲背后的风土账本。',
    leadArticleId: '2026-12-26-variable-typography-editorial-web',
    curatedArticleIds: [
      '2026-12-26-variable-typography-editorial-web',
      '2026-12-26-setouchi-island-slow-travel',
      '2026-12-26-deep-sea-fiber-earth-sensing',
      '2026-12-26-specialty-coffee-terroir-transparency',
      '2026-12-26-spatial-reading-interfaces',
      '2026-12-26-micro-museums-city-memory'
    ],
    isDemo: true
  },
  {
    date: '2026-12-25',
    issueNumber: 125,
    title: '第 125 期 · 把思考握回自己手里：本地优先、慢杂志与温柔夜生活',
    editorialNote:
      '【演示期号】探讨如何通过本地优先工具与开放协议守护个人数字主权，回顾独立慢季刊的逆势魅力，并观察城市如何把夜晚的文化时光还给普通人。',
    leadArticleId: '2026-12-25-local-first-personal-knowledge',
    curatedArticleIds: [
      '2026-12-25-local-first-personal-knowledge',
      '2026-12-25-slow-magazines-print-revival',
      '2026-12-25-bio-materials-industrial-craft',
      '2026-12-25-walkable-night-economy-quiet-cities',
      '2026-12-25-mountain-huts-sustainable-trails',
      '2026-12-25-ai-agent-protocol-interoperability'
    ],
    isDemo: true
  }
];

/**
 * 历史分桶累计记录（用于验证多日 60% 核心 / 25% 跨界 / 15% 新域 累计配比平衡）
 * 过去 2 日共 10 篇：6 核心 + 3 跨界 + 1 新域；今日 5 篇将在累计 15 篇维度上精准平衡至 9 核心(60%) / 4 跨界(26.7%) / 2 新域(13.3%)
 */
export const SEED_BUCKET_HISTORY: BucketHistoryRecord[] = [
  { date: '2026-12-25', core: 3, adjacent: 2, novel: 0 },
  { date: '2026-12-26', core: 3, adjacent: 1, novel: 1 }
];
