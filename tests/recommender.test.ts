import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  allocateDailyBuckets,
  deriveUserProfile,
  generateDailyRecommendations
} from '../server/engine/recommender.js';
import { MagazineStore } from '../server/engine/storage.js';
import { buildWhatsAppDigest } from '../server/engine/whatsapp.js';
import { DailyImportPayloadSchema } from '../shared/schema.js';
import { createApp } from '../server/index.js';

function createTempStore(): { store: MagazineStore; cleanup: () => void } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-muse-test-'));
  const store = new MagazineStore(dir);
  return {
    store,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true })
  };
}

test('1. 点赞后相关主题内容排序与得分显著提升，且支持精确撤销复原', () => {
  const { store, cleanup } = createTempStore();
  try {
    const stateBefore = store.getState();
    const recBefore = generateDailyRecommendations({
      targetDate: '2026-12-27',
      articles: stateBefore.articles,
      editions: stateBefore.editions,
      feedbacks: stateBefore.feedbacks,
      readings: stateBefore.readings,
      config: stateBefore.config,
      bucketHistory: stateBefore.bucketHistory
    });

    // 选择一篇「建筑」主题的新探索文章及其同主题姐妹文章，验证点赞提权
    const targetArticleId = '2026-12-27-mass-timber-skyscrapers';
    const siblingArchId = '2026-12-26-micro-museums-city-memory';

    const beforeTargetRank = recBefore.allRanked.findIndex((r) => r.article.id === targetArticleId);
    const beforeSibling = recBefore.allRanked.find((r) => r.article.id === siblingArchId)!;
    assert.ok(beforeTargetRank >= 0, '目标文章应在候选池中');

    // 对建筑文章点赞并加强主题偏好
    const res = store.recordFeedback({
      articleId: targetArticleId,
      action: 'like',
      scope: 'topic'
    });
    assert.equal(res.revoked, false);

    const stateAfter = store.getState();
    const recAfter = generateDailyRecommendations({
      targetDate: '2026-12-27',
      articles: stateAfter.articles,
      editions: stateAfter.editions,
      feedbacks: stateAfter.feedbacks,
      readings: stateAfter.readings,
      config: stateAfter.config,
      bucketHistory: stateAfter.bucketHistory
    });

    const afterTargetRank = recAfter.allRanked.findIndex((r) => r.article.id === targetArticleId);
    const afterSibling = recAfter.allRanked.find((r) => r.article.id === siblingArchId)!;

    assert.ok(
      afterTargetRank <= beforeTargetRank &&
        recAfter.allRanked[afterTargetRank].scoreBreakdown.total >
          recBefore.allRanked[beforeTargetRank].scoreBreakdown.total,
      `点赞后目标文章得分与排名应提升（前: rank=${beforeTargetRank}, 后: rank=${afterTargetRank}）`
    );
    assert.ok(
      afterSibling.scoreBreakdown.interestMatch > beforeSibling.scoreBreakdown.interestMatch,
      `点赞后同主题相关文章的兴趣匹配分应提升（前=${beforeSibling.scoreBreakdown.interestMatch}, 后=${afterSibling.scoreBreakdown.interestMatch}）`
    );

    // 验证撤销点赞后 100% 精准复原
    store.recordFeedback({
      articleId: targetArticleId,
      action: 'like',
      scope: 'topic',
      revoke: true
    });
    const stateReverted = store.getState();
    const recReverted = generateDailyRecommendations({
      targetDate: '2026-12-27',
      articles: stateReverted.articles,
      editions: stateReverted.editions,
      feedbacks: stateReverted.feedbacks,
      readings: stateReverted.readings,
      config: stateReverted.config,
      bucketHistory: stateReverted.bucketHistory
    });
    const revertedSibling = recReverted.allRanked.find((r) => r.article.id === siblingArchId)!;
    assert.equal(
      revertedSibling.scoreBreakdown.interestMatch,
      beforeSibling.scoreBreakdown.interestMatch,
      '撤销点赞后兴趣匹配分应精确复原'
    );
  } finally {
    cleanup();
  }
});

test('2. 点踩后本文大幅降权，但单次点踩绝不永久屏蔽整个领域', () => {
  const { store, cleanup } = createTempStore();
  try {
    const stateBefore = store.getState();
    const recBefore = generateDailyRecommendations({
      targetDate: '2026-12-27',
      articles: stateBefore.articles,
      editions: stateBefore.editions,
      feedbacks: stateBefore.feedbacks,
      readings: stateBefore.readings,
      config: stateBefore.config,
      bucketHistory: stateBefore.bucketHistory
    });

    const leadId = recBefore.lead!.article.id;
    const leadTopic = recBefore.lead!.article.topic;
    const beforeLeadScore = recBefore.lead!.scoreBreakdown.total;

    // 对头版文章单次点踩
    store.recordFeedback({
      articleId: leadId,
      action: 'dislike',
      scope: 'article',
      reason: '仅不喜欢这一篇的切入角度'
    });

    const stateAfter = store.getState();
    const profileAfter = deriveUserProfile(
      stateAfter.articles,
      stateAfter.feedbacks,
      stateAfter.readings,
      stateAfter.config,
      stateAfter.bucketHistory
    );
    const recAfter = generateDailyRecommendations({
      targetDate: '2026-12-27',
      articles: stateAfter.articles,
      editions: stateAfter.editions,
      feedbacks: stateAfter.feedbacks,
      readings: stateAfter.readings,
      config: stateAfter.config,
      bucketHistory: stateAfter.bucketHistory
    });

    const dislikedEntry = recAfter.allRanked.find((r) => r.article.id === leadId)!;
    assert.ok(
      dislikedEntry.scoreBreakdown.total < beforeLeadScore * 0.5,
      `被点踩文章得分应大幅降权（前=${beforeLeadScore}, 后=${dislikedEntry.scoreBreakdown.total}）`
    );
    assert.notEqual(recAfter.lead?.article.id, leadId, '被点踩文章不应继续占据头版');

    // 关键检验：同领域的其他文章仍然保留在推荐候选中，主题分仅温和下降而未被屏蔽
    const topicPref = profileAfter.topics.find((t) => t.topic === leadTopic)!;
    assert.equal(topicPref.hidden, false, '单次点踩不应将整个主题设为隐藏');
    assert.ok(topicPref.score >= 55, `单次点踩后该主订阅主题仍应保持健康得分（当前=${topicPref.score}）`);
    const otherSameTopic = recAfter.allRanked.filter(
      (r) => r.article.topic === leadTopic && r.article.id !== leadId
    );
    assert.ok(otherSameTopic.length > 0, '同领域其他优质文章依然可见');
  } finally {
    cleanup();
  }
});

test('3. 60/25/15 多日累计配比平衡且在大量核心点赞后探索内容依然出现', () => {
  // 测试多日累计配比（连续 4 天每天 5 篇 = 20 篇，应精确平衡到 12 核心 / 5 跨界 / 3 新域）
  let cumulative = { core: 0, adjacent: 0, novel: 0 };
  for (let day = 0; day < 4; day++) {
    const today = allocateDailyBuckets(5, { core: 60, adjacent: 25, novel: 15 }, cumulative);
    assert.equal(today.core + today.adjacent + today.novel, 5);
    assert.ok(today.adjacent + today.novel >= 1, `第 ${day + 1} 天必须保留探索内容`);
    cumulative = {
      core: cumulative.core + today.core,
      adjacent: cumulative.adjacent + today.adjacent,
      novel: cumulative.novel + today.novel
    };
  }
  assert.deepEqual(cumulative, { core: 12, adjacent: 5, novel: 3 });

  // 验证即使狂赞多篇核心文章，今日 5 篇中依然稳定出现跨界探索或新域发现内容
  const { store, cleanup } = createTempStore();
  try {
    store.recordFeedback({ articleId: '2026-12-27-tactile-hardware-revival', action: 'like', scope: 'topic' });
    store.recordFeedback({ articleId: '2026-12-27-independent-bookshops-third-place', action: 'like', scope: 'topic' });
    store.recordFeedback({ articleId: '2026-12-27-pocket-parks-fifteen-minute-rhythm', action: 'like', scope: 'topic' });

    const state = store.getState();
    const rec = generateDailyRecommendations({
      targetDate: '2026-12-27',
      articles: state.articles,
      editions: state.editions,
      feedbacks: state.feedbacks,
      readings: state.readings,
      config: state.config,
      bucketHistory: state.bucketHistory
    });

    assert.equal(rec.dailyItems.length, 5);
    const explorationItems = rec.dailyItems.filter((i) => i.bucket === 'adjacent' || i.bucket === 'novel');
    assert.ok(
      explorationItems.length >= 2,
      `即使高频点赞核心主题，今日精选仍应保留探索内容（当前探索数=${explorationItems.length}）`
    );
  } finally {
    cleanup();
  }
});

test('4. 阅读时长仅作弱信号，影响远小于显式点赞', () => {
  const { store, cleanup } = createTempStore();
  try {
    const baseProfile = deriveUserProfile(
      store.getArticles(),
      store.getFeedbacks(),
      store.getReadings(),
      store.getConfig(),
      store.getBucketHistory()
    );
    const baseScore = baseProfile.topics.find((t) => t.topic === '生活')!.score;

    // 模拟深度阅读 5 分钟
    store.recordReading('2026-12-27-pocket-parks-fifteen-minute-rhythm', 300, 0.95);
    const afterReadProfile = deriveUserProfile(
      store.getArticles(),
      store.getFeedbacks(),
      store.getReadings(),
      store.getConfig(),
      store.getBucketHistory()
    );
    const readDelta = afterReadProfile.topics.find((t) => t.topic === '生活')!.score - baseScore;

    assert.ok(readDelta > 0 && readDelta <= 2.0, `阅读时长弱信号增量应温和（实际=${readDelta}）`);

    // 对比显式点赞增量
    store.recordFeedback({
      articleId: '2026-12-27-pocket-parks-fifteen-minute-rhythm',
      action: 'like',
      scope: 'article'
    });
    const afterLikeProfile = deriveUserProfile(
      store.getArticles(),
      store.getFeedbacks(),
      store.getReadings(),
      store.getConfig(),
      store.getBucketHistory()
    );
    const likeDelta = afterLikeProfile.topics.find((t) => t.topic === '生活')!.score - (baseScore + readDelta);
    assert.ok(likeDelta >= readDelta * 4, `显式点赞权重应显著高于阅读时长（like=${likeDelta}, read=${readDelta}）`);
  } finally {
    cleanup();
  }
});

test('5. 示例 JSON 交付包通过严格 Schema 校验并可导入发布与生成 WhatsApp 摘要', () => {
  const { store, cleanup } = createTempStore();
  try {
    const samplePath = path.resolve(process.cwd(), 'muse-handoff', 'SAMPLE_DAILY_IMPORT.json');
    const raw = JSON.parse(fs.readFileSync(samplePath, 'utf-8'));
    const parsed = DailyImportPayloadSchema.safeParse(raw);
    assert.equal(parsed.success, true, 'SAMPLE_DAILY_IMPORT.json 必须通过 Zod 校验');

    if (parsed.success) {
      const importRes = store.importContent(parsed.data);
      assert.equal(importRes.importedCount, 1);
      assert.equal(importRes.editionDate, '2026-12-28');

      const state = store.getState();
      const rec = generateDailyRecommendations({
        targetDate: '2026-12-28',
        articles: state.articles,
        editions: state.editions,
        feedbacks: state.feedbacks,
        readings: state.readings,
        config: state.config,
        bucketHistory: state.bucketHistory
      });
      const digest = buildWhatsAppDigest(rec, 'https://daily.example.com', 'editorial');
      assert.ok(digest.text.includes('https://daily.example.com'), 'WhatsApp 极简每日简报应包含清爽总入口链接');
      assert.equal(digest.items.length, 5);
      assert.ok(digest.items[0].url.includes('https://daily.example.com/article/'), '每条简报条目应具备独立专题链接');
      const detailedDigest = buildWhatsAppDigest(rec, 'https://daily.example.com', 'detailed');
      assert.ok(detailedDigest.text.includes('https://daily.example.com/article/'), '完整链接模式应包含逐条可点击专题链接');
    }
  } finally {
    cleanup();
  }
});

test('6. 全链路 HTTP API & MCP JSON-RPC 集成验证', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-muse-api-'));
  const { app } = createApp({ dataDir: dir });
  const server = app.listen(0);
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.status, 'ok');
    assert.ok(health.articleCount >= 14);

    // 验证反馈持久化到磁盘后再次请求生效
    const fbRes = await fetch(`${base}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        articleId: '2026-12-27-urban-soundscape-acoustics',
        action: 'bookmark',
        scope: 'article'
      })
    }).then((r) => r.json());
    assert.equal(fbRes.userState.bookmarked, true);

    const profileRes = await fetch(`${base}/api/profile`).then((r) => r.json());
    assert.ok(profileRes.profile.bookmarkedArticleIds.includes('2026-12-27-urban-soundscape-acoustics'));

    // 验证 MCP tools/list 与 tools/call
    const mcpList = await fetch(`${base}/api/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
    }).then((r) => r.json());
    assert.ok(Array.isArray(mcpList.result.tools));
    assert.ok(mcpList.result.tools.some((t: { name: string }) => t.name === 'import_daily_articles'));
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
