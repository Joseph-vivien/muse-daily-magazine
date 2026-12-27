import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Check,
  CloudDownload,
  CloudUpload,
  Compass,
  Copy,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Undo2,
  X
} from 'lucide-react';
import { api, isStaticMode, type ProfileDashboardResponse } from '@/lib/api';
import { staticApi } from '@/lib/staticEngine';
import {
  getGitHubSyncConfig,
  pullProfileFromGitHub,
  pushProfileToGitHub,
  saveGitHubSyncConfig,
  type GitHubSyncConfig
} from '@/lib/githubSync';

export const InterestsPage: React.FC = () => {
  const [data, setData] = useState<ProfileDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingMsg, setSavingMsg] = useState<string | null>(null);
  const [newTopicInput, setNewTopicInput] = useState('');
  const [ratioDraft, setRatioDraft] = useState({ core: 60, adjacent: 25, novel: 15 });
  const [syncCfg, setSyncCfg] = useState<GitHubSyncConfig>(() => getGitHubSyncConfig());
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [copiedRecap, setCopiedRecap] = useState(false);
  const [copiedTastePrompt, setCopiedTastePrompt] = useState(false);
  const [activeTab, setActiveTab] = useState<'bookmarks' | 'weights' | 'sync'>('bookmarks');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getProfile();
      setData(res);
      setRatioDraft(res.config.strategyRatio);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const notify = (msg: string) => {
    setSavingMsg(msg);
    window.setTimeout(() => setSavingMsg(null), 3000);
  };

  const handleSaveRatio = async () => {
    const sum = ratioDraft.core + ratioDraft.adjacent + ratioDraft.novel;
    if (sum <= 0) return;
    const normalized = {
      core: Math.round((ratioDraft.core / sum) * 100),
      adjacent: Math.round((ratioDraft.adjacent / sum) * 100),
      novel: 0
    };
    normalized.novel = Math.max(0, 100 - normalized.core - normalized.adjacent);
    await api.updateConfig({ strategyRatio: normalized });
    setRatioDraft(normalized);
    notify(`推荐策略比例已更新为 ${normalized.core}% / ${normalized.adjacent}% / ${normalized.novel}%`);
    await load();
  };

  const handleWeightChange = async (topic: string, weight: number) => {
    if (!data) return;
    const nextWeights = { ...data.config.manualTopicWeights, [topic]: weight };
    await api.updateConfig({ manualTopicWeights: nextWeights });
    notify(`已调整「${topic}」手动权重为 ${weight.toFixed(1)}x`);
    await load();
  };

  const handleToggleHidden = async (topic: string) => {
    if (!data) return;
    const exists = data.config.hiddenTopics.includes(topic);
    const nextHidden = exists
      ? data.config.hiddenTopics.filter((t) => t !== topic)
      : [...data.config.hiddenTopics, topic];
    await api.updateConfig({ hiddenTopics: nextHidden });
    notify(exists ? `已恢复显示「${topic}」主题` : `已暂时隐藏「${topic}」主题`);
    await load();
  };

  const handleAddSubscribedTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTopicInput.trim();
    if (!cleaned || !data) return;
    if (data.config.subscribedTopics.includes(cleaned)) {
      setNewTopicInput('');
      return;
    }
    const next = [...data.config.subscribedTopics, cleaned];
    await api.updateConfig({ subscribedTopics: next });
    setNewTopicInput('');
    notify(`已添加每日订阅主题「${cleaned}」`);
    await load();
  };

  const handleRemoveSubscribedTopic = async (topic: string) => {
    if (!data || data.config.subscribedTopics.length <= 1) return;
    const next = data.config.subscribedTopics.filter((t) => t !== topic);
    await api.updateConfig({ subscribedTopics: next });
    notify(`已移出核心订阅栏「${topic}」`);
    await load();
  };

  const handleRevokeFeedback = async (feedbackId: string) => {
    await api.revokeFeedback(feedbackId);
    notify('已撤销该反馈记录，兴趣分值与排序已自动重新计算');
    await load();
  };

  const handleReset = async (mode: 'history' | 'all') => {
    const confirmText =
      mode === 'all'
        ? '确定要清除所有点赞/点踩/阅读记录，并将推荐比例、主题权重与隐藏设置恢复为初始默认值吗？'
        : '确定要清除所有点赞、点踩、收藏与阅读历史记录吗？（保留你的主题订阅与视觉风格设置）';
    if (!window.confirm(confirmText)) return;
    await api.resetProfile({
      clearHistory: true,
      resetPreferences: mode === 'all'
    });
    notify(mode === 'all' ? '已重置全部兴趣画像与推荐配置' : '已清除全部交互历史记录');
    await load();
  };

  const handlePushGitHubSync = async () => {
    setSyncBusy(true);
    setSyncStatus(null);
    try {
      saveGitHubSyncConfig(syncCfg);
      const [briefing, inStatic] = await Promise.all([api.getMuseBriefing(), isStaticMode()]);
      const snapshot = inStatic
        ? staticApi.exportLocalSnapshot()
        : {
            updatedAt: new Date().toISOString(),
            config: data!.config,
            feedbacks: data!.activeFeedbacks,
            readings: []
          };
      const result = await pushProfileToGitHub(syncCfg, snapshot, briefing);
      setSyncCfg((prev) => ({ ...prev, enabled: true, lastSyncedAt: result.syncedAt }));
      setSyncStatus(
        result.encrypted
          ? `✅ 已在手机本地经 AES-256-GCM 加密后上传至 ${syncCfg.repo}/sync/profile.json！${
              result.skippedPublicBriefing
                ? '（检测到仓库为公开，已自动跳过明文 muse-briefing.json，绝不泄露隐私；同步给 Muse 请点上方「一键复制最新口味发给 Muse」私聊发送。）'
                : '（私有仓库已同步更新 muse-briefing.json）'
            }`
          : `✅ 已同步至私有仓库 ${syncCfg.repo}（sync/profile.json 与 sync/muse-briefing.json）。`
      );
    } catch (err) {
      setSyncStatus(`🛡️ ${err instanceof Error ? err.message : '上传同步失败'}`);
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePullGitHubSync = async () => {
    setSyncBusy(true);
    setSyncStatus(null);
    try {
      saveGitHubSyncConfig(syncCfg);
      const cloud = await pullProfileFromGitHub(syncCfg);
      if (!cloud) {
        setSyncStatus('仓库中尚未找到 sync/profile.json，请先在另一台设备上点击「上传同步到 GitHub」。');
        return;
      }
      if (await isStaticMode()) {
        staticApi.applyCloudSnapshot(cloud);
      } else {
        await api.updateConfig(cloud.config);
      }
      setSyncCfg(getGitHubSyncConfig());
      setSyncStatus(`已从 GitHub 成功拉取云端偏好（快照时间 ${cloud.updatedAt.slice(0, 16).replace('T', ' ')}）！`);
      await load();
    } catch (err) {
      setSyncStatus(err instanceof Error ? err.message : '拉取同步失败');
    } finally {
      setSyncBusy(false);
    }
  };

  if (loading || !data) {
    return (
      <div style={{ padding: '4rem 0', textAlign: 'center', color: 'var(--ink-muted)' }}>
        正在加载你的私人兴趣画像……
      </div>
    );
  }

  const { profile, config, activeFeedbacks, bookmarkedArticles, weeklyRecap } = data;
  const subtopicEntries = Object.entries(profile.subtopicScores).sort((a, b) => b[1] - a[1]);
  const likedRecords = activeFeedbacks.filter((f) => f.action === 'like');
  const dislikedRecords = activeFeedbacks.filter((f) => f.action === 'dislike');

  const handleCopyTastePromptForMuse = async () => {
    if (!data) return;
    const topTopics = data.profile.topics
      .filter((t) => !t.hidden)
      .slice(0, 6)
      .map((t) => `${t.topic}(${t.score}分)`)
      .join('、');
    const hidden = data.config.hiddenTopics.length > 0 ? data.config.hiddenTopics.join('、') : '无';
    const text = [
      'Muse，这是我最新的私人杂志《晨刊》阅读口味更新，请从明天开始按这个偏好为我选题：',
      `- 最感兴趣的领域排序：${topTopics}`,
      `- 探索比例：${data.config.strategyRatio.core}% 核心 + ${data.config.strategyRatio.adjacent}% 跨界 + ${data.config.strategyRatio.novel}% 全新领域`,
      `- 暂时少看/隐藏：${hidden}`,
      `- 已收藏文章数：${data.bookmarkedArticles.length} 篇`
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setCopiedTastePrompt(true);
    window.setTimeout(() => setCopiedTastePrompt(false), 2400);
  };

  const handleCopyWeeklyRecap = async () => {
    const topTopicsText = profile.topics
      .filter((t) => !t.hidden)
      .slice(0, 3)
      .map((t) => `${t.topic}(${t.score}分)`)
      .join('、');
    const summaryText = [
      `【晨刊 · FOLIO MUSE 本周阅读复盘】`,
      `• 深度阅读：${weeklyRecap.readArticleCount} 篇专题（累计约 ${weeklyRecap.totalReadMinutes} 分钟）`,
      `• 精选互动：点赞 ${weeklyRecap.likedCount} 篇 · 收藏书架 ${weeklyRecap.bookmarkedCount} 篇`,
      `• 核心兴趣前三：${topTopicsText}`,
      `• 最活跃跨界方向：${weeklyRecap.topBridge}`,
      `• 已解锁新探索领域：${weeklyRecap.exploredNewCount} 个`
    ].join('\n');
    await navigator.clipboard.writeText(summaryText);
    setCopiedRecap(true);
    window.setTimeout(() => setCopiedRecap(false), 2400);
  };

  // 计算 4 日 20 篇预计配比预览
  const ratioSum = Math.max(1, ratioDraft.core + ratioDraft.adjacent + ratioDraft.novel);
  const previewCore = Math.round((ratioDraft.core / ratioSum) * 20);
  const previewAdj = Math.round((ratioDraft.adjacent / ratioSum) * 20);
  const previewNovel = Math.max(0, 20 - previewCore - previewAdj);

  return (
    <div style={{ padding: '14px 0 28px' }}>
      <header className="edition-header-bar" style={{ paddingTop: 0 }}>
        <div className="edition-heading-block">
          <div className="kicker">私人阅读档案</div>
          <h2>收藏与兴趣偏好</h2>
          <p className="edition-editorial-note">
            管理你的收藏书架、微调主题权重、撤销赞踩记录，并一键把最新口味同步给 Muse。
          </p>
        </div>
        {savingMsg && (
          <div className="bucket-badge core" role="status" style={{ alignSelf: 'flex-start' }}>
            ✓ {savingMsg}
          </div>
        )}
      </header>

      {/* iPhone 原生 3 分段顶栏，告别超长竖排设置页 */}
      <div className="mode-switch-bar mode-switch-three" style={{ marginTop: '14px', marginBottom: '16px' }} role="tablist" aria-label="切换收藏与兴趣模块">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bookmarks'}
          className={`mode-switch-tab ${activeTab === 'bookmarks' ? 'active' : ''}`}
          onClick={() => setActiveTab('bookmarks')}
        >
          <span>收藏 ({bookmarkedArticles.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'weights'}
          className={`mode-switch-tab ${activeTab === 'weights' ? 'active' : ''}`}
          onClick={() => setActiveTab('weights')}
        >
          <span>兴趣权重</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sync'}
          className={`mode-switch-tab ${activeTab === 'sync' ? 'active' : ''}`}
          onClick={() => setActiveTab('sync')}
        >
          <span>复盘与同步</span>
        </button>
      </div>

      {/* Tab 3：每周复盘 + 免 Token 一键发口味给 Muse + GitHub 同步 */}
      {activeTab === 'sync' && (
      <section
        className="panel-block"
        style={{ borderTop: '3px solid var(--accent-primary)', boxShadow: 'var(--card-shadow)' }}
        aria-label="本周阅读与认知复盘"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
          <div>
            <div className="kicker">近 7 日阅读足迹</div>
            <h3 style={{ marginTop: '2px' }}>本周认知复盘</h3>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleCopyTastePromptForMuse()}>
              {copiedTastePrompt ? <Check size={14} /> : <Sparkles size={14} />}
              {copiedTastePrompt ? '已复制口味口令' : '一键复制最新口味发给 Muse'}
            </button>
            <button type="button" className="btn btn-subtle btn-sm" onClick={() => void handleCopyWeeklyRecap()}>
              {copiedRecap ? <Check size={14} /> : <Copy size={14} />}
              {copiedRecap ? '已复制复盘' : '复制本周复盘'}
            </button>
          </div>
        </div>

        <div className="metric-grid-2x2">
          <div className="metric-card">
            <div className="metric-value">
              {weeklyRecap.readArticleCount} 篇
            </div>
            <div className="metric-label">近 7 日深读</div>
            <div className="metric-sub">累计约 {weeklyRecap.totalReadMinutes} 分钟</div>
          </div>

          <div className="metric-card">
            <div className="metric-value">
              {weeklyRecap.likedCount} / {weeklyRecap.bookmarkedCount}
            </div>
            <div className="metric-label">点赞 / 收藏</div>
            <div className="metric-sub">持续校准明日选题</div>
          </div>

          <div className="metric-card">
            <div className="metric-value" style={{ fontSize: '1.05rem' }}>
              {weeklyRecap.topBridge}
            </div>
            <div className="metric-label">活跃跨界方向</div>
            <div className="metric-sub">连接你的高分兴趣</div>
          </div>

          <div className="metric-card">
            <div className="metric-value">
              {weeklyRecap.exploredNewCount} 个
            </div>
            <div className="metric-label">探索新领域</div>
            <div className="metric-sub">保持 15% 破茧比例</div>
          </div>
        </div>
      </section>
      )}

      <div className="dashboard-grid" style={{ paddingTop: 0 }}>
        {/* 左列：按当前 Tab 精准呈现，手机上清爽不冗长 */}
        <div style={{ display: activeTab === 'sync' ? 'none' : 'block' }}>
          {/* 1. 当前兴趣分布与手动调整权重 / 隐藏主题 */}
          <section className="panel-block" style={{ display: activeTab === 'weights' ? 'block' : 'none', boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker">兴趣分布与权重</div>
            <h3>手动微调主题偏好</h3>
            <p className="panel-desc">
              分值结合你的订阅主题、显式点赞/收藏、温和点踩与弱信号阅读时长实时计算。可拖动滑块设置手动权重（0.2x–2.0x）或暂时隐藏某主题。
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem' }}>
              {profile.topics.map((t) => (
                <div
                  key={t.topic}
                  style={{
                    padding: '0.85rem 1rem',
                    border: '1px solid var(--border-hairline)',
                    background: t.hidden ? 'var(--bg-subtle)' : 'var(--bg-page)',
                    opacity: t.hidden ? 0.65 : 1
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.08rem' }}>{t.topic}</strong>
                      {t.subscribed && <span className="bucket-badge core">每日主栏目</span>}
                      {t.hidden && <span className="bucket-badge">已隐藏</span>}
                      {t.interactionCount > 0 && (
                        <span style={{ fontFamily: 'var(--font-ui)', fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                          交互 {t.interactionCount} 次
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                      <strong style={{ fontFamily: 'var(--font-mono-base)', color: 'var(--accent-primary)', fontSize: '0.9rem' }}>
                        {t.score} 分
                      </strong>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => void handleToggleHidden(t.topic)}
                        title={t.hidden ? '恢复显示此主题' : '暂时隐藏此主题'}
                      >
                        {t.hidden ? <Eye size={14} /> : <EyeOff size={14} />}
                        {t.hidden ? '恢复' : '隐藏'}
                      </button>
                    </div>
                  </div>

                  <div className="score-bar-track" style={{ height: '6px', marginBottom: '0.65rem' }}>
                    <div className="score-bar-fill" style={{ width: `${Math.min(100, t.score)}%` }} />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontFamily: 'var(--font-ui)', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                    <span style={{ whiteSpace: 'nowrap' }}>手动权重：{t.manualWeight.toFixed(1)}x</span>
                    <input
                      type="range"
                      min={0.2}
                      max={2.0}
                      step={0.1}
                      value={t.manualWeight}
                      className="range-slider"
                      aria-label={`调整 ${t.topic} 手动权重`}
                      onChange={(e) => void handleWeightChange(t.topic, Number(e.target.value))}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 2. 跨领域关联与子主题画像 */}
          <section className="panel-block" style={{ display: activeTab === 'weights' ? 'block' : 'none', boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker">
              <Sparkles size={13} />
              跨领域兴趣联想
            </div>
            <h3>识别到的跨领域关联与子主题热度</h3>
            <p className="panel-desc">
              当你同时关注两个领域（例如「科技」与「设计」），引擎会自动提高交叉桥梁（如「AI 创意工具与数字产品设计」）的探索权重。
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.85rem', marginBottom: '1.2rem' }}>
              {profile.crossDomainLinks.slice(0, 6).map((link) => (
                <div
                  key={link.bridgeName}
                  style={{
                    padding: '0.9rem 1rem',
                    border: '1px solid var(--border-hairline)',
                    background: 'var(--bg-page)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                    <span className="kicker">
                      {link.from} × {link.to}
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono-base)', fontSize: '0.78rem', color: 'var(--accent-primary)' }}>
                      {link.strength}
                    </span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, margin: '0.3rem 0 0.25rem' }}>
                    {link.bridgeName}
                  </div>
                  <p style={{ margin: 0, fontFamily: 'var(--font-ui)', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    {link.description}
                  </p>
                </div>
              ))}
            </div>

            {subtopicEntries.length > 0 && (
              <div>
                <div className="kicker" style={{ marginBottom: '0.55rem' }}>
                  已学习的细分兴趣子主题
                </div>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  {subtopicEntries.slice(0, 14).map(([sub, val]) => (
                    <span key={sub} className="bucket-badge">
                      {sub} · {val}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 3. 收藏文章书架 */}
          <section className="panel-block" style={{ display: activeTab === 'bookmarks' ? 'block' : 'none', boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker">
              <Bookmark size={13} />
              我的私人书架
            </div>
            <h3>收藏的深度专题 ({bookmarkedArticles.length})</h3>
            {bookmarkedArticles.length === 0 ? (
              <p className="panel-desc" style={{ marginBottom: 0 }}>
                尚未收藏文章。在首页或深度专题页点击「☆ 收藏」，它们会出现在你的私人藏书架中。
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.8rem' }}>
                {bookmarkedArticles.map((art) => (
                  <div
                    key={art.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.8rem',
                      padding: '0.8rem 1rem',
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-page)',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div>
                      <div className="kicker">
                        {art.topic} · {art.date}
                      </div>
                      <Link to={`/article/${art.id}`} style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '1.02rem' }}>
                        {art.title}
                      </Link>
                    </div>
                    <Link to={`/article/${art.id}`} className="btn btn-subtle btn-sm">
                      阅读
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* 右辅列：按 3 分段 Tab 精准分组呈现 */}
        <div>
          {/* 4. 每日订阅主题自定义（默认 5 个，可扩展） */}
          <section className="panel-block" style={{ display: activeTab === 'weights' ? 'block' : 'none', boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker">每日主栏目</div>
            <h3>自定义每日主栏目 ({config.subscribedTopics.length})</h3>
            <p className="panel-desc">
              默认包含五个核心领域，可自由增删扩展。Muse 每日研究将优先围绕这些主题展开。
            </p>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.9rem' }}>
              {config.subscribedTopics.map((topic) => (
                <span
                  key={topic}
                  className="bucket-badge core"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.28rem 0.6rem' }}
                >
                  {topic}
                  {config.subscribedTopics.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveSubscribedTopic(topic)}
                      aria-label={`移除订阅主题 ${topic}`}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        padding: 0,
                        display: 'inline-flex'
                      }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <form onSubmit={(e) => void handleAddSubscribedTopic(e)} style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                value={newTopicInput}
                onChange={(e) => setNewTopicInput(e.target.value)}
                placeholder="新增兴趣领域（如：建筑、电影、心理学）"
                style={{
                  flex: 1,
                  padding: '0.45rem 0.7rem',
                  border: '1px solid var(--border-hairline)',
                  background: 'var(--bg-page)',
                  fontSize: '0.84rem'
                }}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={14} />
                添加
              </button>
            </form>
          </section>

          {/* 5. 可调推荐配比（默认 60 / 25 / 15） */}
          <section className="panel-block" style={{ display: activeTab === 'weights' ? 'block' : 'none', boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker">探索配比调节</div>
            <h3>推荐策略比例（多日累计平衡）</h3>
            <p className="panel-desc">
              默认 60% 已知兴趣 / 25% 相邻跨界 / 15% 全新领域。保存后将自动归一化至 100%。
            </p>

            {[
              { key: 'core' as const, label: '已知核心兴趣' },
              { key: 'adjacent' as const, label: '相邻兴趣与跨领域探索' },
              { key: 'novel' as const, label: '全新未知领域探索' }
            ].map((row) => (
              <div key={row.key} style={{ marginBottom: '0.85rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-ui)', fontSize: '0.82rem', marginBottom: '0.2rem' }}>
                  <span>{row.label}</span>
                  <strong style={{ fontFamily: 'var(--font-mono-base)' }}>{ratioDraft[row.key]}%</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={ratioDraft[row.key]}
                  className="range-slider"
                  onChange={(e) => setRatioDraft((prev) => ({ ...prev, [row.key]: Number(e.target.value) }))}
                />
              </div>
            ))}

            <div style={{ fontFamily: 'var(--font-ui)', fontSize: '0.78rem', color: 'var(--ink-muted)', marginBottom: '0.9rem' }}>
              预计每 4 天（共 20 篇）平衡分配：核心 {previewCore} 篇 · 跨界 {previewAdj} 篇 · 新域 {previewNovel} 篇
            </div>

            <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleSaveRatio()}>
              保存探索配比
            </button>
          </section>

          {/* 6. 探索过的新领域 */}
          <section className="panel-block" style={{ display: activeTab === 'sync' ? 'block' : 'none', boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker">
              <Compass size={13} />
              探索过的新领域
            </div>
            <h3>探索过的新领域 ({profile.exploredNewTopics.length})</h3>
            {profile.exploredNewTopics.length === 0 ? (
              <p className="panel-desc" style={{ marginBottom: 0 }}>
                阅读或点赞主订阅栏目之外的「新域发现」专题后，系统会在这里记录你新打开的兴趣疆域。
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {profile.exploredNewTopics.map((item) => (
                  <div
                    key={item.topic}
                    style={{
                      padding: '0.6rem 0.8rem',
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-page)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontFamily: 'var(--font-ui)',
                      fontSize: '0.82rem'
                    }}
                  >
                    <strong>{item.topic}</strong>
                    <span style={{ color: 'var(--ink-muted)' }}>
                      探索 {item.articleCount} 篇 · 点赞/收藏 {item.likedCount} 次
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 7. 最近的兴趣变化 */}
          <section className="panel-block" style={{ display: activeTab === 'sync' ? 'block' : 'none', boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker">兴趣变化轨迹</div>
            <h3>最近的兴趣变化轨迹</h3>
            {profile.recentChanges.length === 0 ? (
              <p className="panel-desc" style={{ marginBottom: 0 }}>
                暂无显式交互变动。试着给喜欢的文章点赞，这里会清晰呈现每次分值变化。
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {profile.recentChanges.slice(0, 8).map((chg) => (
                  <div
                    key={chg.id}
                    style={{
                      padding: '0.58rem 0.78rem',
                      borderLeft: `2px solid ${chg.delta >= 0 ? 'var(--accent-positive)' : 'var(--accent-danger)'}`,
                      background: 'var(--bg-page)',
                      fontFamily: 'var(--font-ui)',
                      fontSize: '0.8rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <strong>{chg.topic}</strong>
                      <span style={{ fontFamily: 'var(--font-mono-base)', color: chg.delta >= 0 ? 'var(--accent-positive)' : 'var(--accent-danger)' }}>
                        {chg.delta >= 0 ? `+${chg.delta}` : chg.delta}
                      </span>
                    </div>
                    <div style={{ color: 'var(--ink-muted)', marginTop: '0.15rem' }}>{chg.reason}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 8. 点赞与点踩记录（支持单条一键撤销） */}
          <section className="panel-block" style={{ display: activeTab === 'bookmarks' ? 'block' : 'none', boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker">赞踩记录与撤销</div>
            <h3>点赞与点踩记录（支持撤销）</h3>

            <div style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontFamily: 'var(--font-ui)', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.45rem' }}>
                <ThumbsUp size={13} /> 点赞记录 ({likedRecords.length})
              </div>
              {likedRecords.length === 0 ? (
                <div style={{ fontFamily: 'var(--font-ui)', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>暂无点赞记录</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {likedRecords.map((rec) => (
                    <div
                      key={rec.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.5rem 0.7rem',
                        border: '1px solid var(--border-hairline)',
                        background: 'var(--bg-page)',
                        fontFamily: 'var(--font-ui)',
                        fontSize: '0.78rem'
                      }}
                    >
                      <Link to={`/article/${rec.articleId}`} style={{ flex: 1 }}>
                        [{rec.articleTopic}] {rec.articleTitle}
                      </Link>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => void handleRevokeFeedback(rec.id)}
                        title="撤销此点赞"
                      >
                        <Undo2 size={12} /> 撤销
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontFamily: 'var(--font-ui)', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.45rem' }}>
                <ThumbsDown size={13} /> 点踩记录 ({dislikedRecords.length})
              </div>
              {dislikedRecords.length === 0 ? (
                <div style={{ fontFamily: 'var(--font-ui)', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>暂无点踩记录</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {dislikedRecords.map((rec) => (
                    <div
                      key={rec.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.5rem 0.7rem',
                        border: '1px solid var(--border-hairline)',
                        background: 'var(--bg-page)',
                        fontFamily: 'var(--font-ui)',
                        fontSize: '0.78rem'
                      }}
                    >
                      <Link to={`/article/${rec.articleId}`} style={{ flex: 1 }}>
                        [{rec.articleTopic}] {rec.articleTitle}
                      </Link>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => void handleRevokeFeedback(rec.id)}
                        title="撤销此点踩"
                      >
                        <Undo2 size={12} /> 撤销
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 9. 免服务器 GitHub 跨设备云同步（内置公开仓库防误传明文拦截 + AES-256 本地加密） */}
          <section className="panel-block" style={{ display: activeTab === 'sync' ? 'block' : 'none', boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker">GitHub 跨端加密同步</div>
            <h3>手机 ↔ 电脑 端到端加密同步</h3>
            <p className="panel-desc">
              默认所有赞踩收藏仅保存在你本机 iPhone，外人看不到。如需跨设备同步：当仓库为公开（Public）时，系统会<strong>强制要求填写本地加密口令</strong>，在手机本地经 <strong>AES-256-GCM 加密成密文</strong>后再上传，彻底杜绝明文隐私泄露。
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '0.85rem' }}>
              <input
                type="text"
                value={syncCfg.repo}
                onChange={(e) => setSyncCfg((p) => ({ ...p, repo: e.target.value.trim() }))}
                placeholder="GitHub 仓库（如：Joseph-vivien/muse-daily-magazine）"
                style={{
                  padding: '0.55rem 0.75rem',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-page)'
                }}
              />
              <input
                type="password"
                value={syncCfg.token}
                onChange={(e) => setSyncCfg((p) => ({ ...p, token: e.target.value.trim() }))}
                placeholder="GitHub Fine-Grained Token（仅存本机，绝不上传）"
                style={{
                  padding: '0.55rem 0.75rem',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-page)'
                }}
              />
              <input
                type="password"
                value={syncCfg.encryptionPassphrase}
                onChange={(e) => setSyncCfg((p) => ({ ...p, encryptionPassphrase: e.target.value }))}
                placeholder="本地加密口令（至少 6 位，公开仓库防明文必填，仅存本机）"
                style={{
                  padding: '0.55rem 0.75rem',
                  border: '1px solid var(--accent-secondary)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-page)'
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={syncBusy}
                onClick={() => void handlePushGitHubSync()}
              >
                <CloudUpload size={14} />
                {syncBusy ? '同步中…' : '上传同步到 GitHub'}
              </button>
              <button
                type="button"
                className="btn btn-subtle btn-sm"
                disabled={syncBusy}
                onClick={() => void handlePullGitHubSync()}
              >
                <CloudDownload size={14} />
                从 GitHub 拉取还原
              </button>
            </div>
            {syncStatus && (
              <div className="boundary-callout" style={{ marginTop: '0.75rem', fontSize: '0.78rem' }}>
                {syncStatus}
              </div>
            )}
          </section>

          {/* 10. 清除历史与重置推荐 */}
          <section className="panel-block" style={{ display: activeTab === 'sync' ? 'block' : 'none', borderColor: 'var(--accent-danger)', boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker" style={{ color: 'var(--accent-danger)' }}>
              数据管理
            </div>
            <h3>清除历史与重置推荐</h3>
            <p className="panel-desc">
              所有兴趣数据保存在本地 `data/` 目录。可随时清理历史重新开始训练，或完全恢复默认推荐策略。
            </p>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-subtle btn-sm" onClick={() => void handleReset('history')}>
                <Trash2 size={13} />
                仅清除交互历史
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => void handleReset('all')}>
                <RotateCcw size={13} />
                完全重置推荐画像
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
