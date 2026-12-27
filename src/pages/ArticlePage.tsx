import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Compass,
  Copy,
  Info,
  Share2
} from 'lucide-react';
import type { EpistemicTag } from '@shared/types';
import { api, type ArticleDetailResponse } from '@/lib/api';
import { resolveAssetUrl } from '@/lib/assets';
import { FeedbackActions } from '@/components/FeedbackActions';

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

export const ArticlePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<ArticleDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showExplore, setShowExplore] = useState(false);

  const maxScrollRef = useRef(0);
  const accumulatedSecRef = useRef(0);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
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

  // 顶部细阅读进度条 + 弱信号有效阅读时长记录（仅统计可见标签页）
  useEffect(() => {
    if (!id) return;
    maxScrollRef.current = 0;
    accumulatedSecRef.current = 0;

    const onScroll = () => {
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable));
      setReadProgress(Math.round(ratio * 100));
      if (ratio > maxScrollRef.current) {
        maxScrollRef.current = ratio;
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        accumulatedSecRef.current += 5;
      }
    }, 5000);

    const flushSignal = () => {
      if (accumulatedSecRef.current >= 15) {
        const delta = accumulatedSecRef.current;
        accumulatedSecRef.current = 0;
        void api.recordReadingSignal(id, delta, maxScrollRef.current).catch(() => {});
      }
    };

    window.addEventListener('beforeunload', flushSignal);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('beforeunload', flushSignal);
      window.clearInterval(interval);
      flushSignal();
    };
  }, [id]);

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2400);
    } catch {
      // 降级忽略
    }
  };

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

  const { article, recommendation, related, userState } = detail;
  const sec = article.sections;
  const maxChartVal =
    sec.deepHighlights.chart?.data.reduce((m, d) => Math.max(m, Math.abs(d.value)), 0) || 1;

  const tocItems = [
    { href: '#section-facts', label: '02 到底发生了什么' },
    { href: '#section-timeline', label: '03 完整来龙去脉' },
    { href: '#section-causes', label: '04 深层原因' },
    { href: '#section-perspectives', label: '05 多方观点' },
    { href: '#section-highlights', label: '06 深度盘点' },
    { href: '#section-impacts', label: '07 影响分析' },
    { href: '#section-outlook', label: '08 未来展望' },
    { href: '#section-sources', label: '09 信息来源' }
  ];

  return (
    <article>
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
          <button type="button" className="btn btn-subtle btn-sm" onClick={() => void handleCopyShareUrl()}>
            {copiedUrl ? <Check size={13} /> : <Copy size={13} />}
            {copiedUrl ? '已复制专题链接' : '复制可分享链接'}
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`【${article.topic}】${article.title}\n${article.whatsappHook || article.summary}\n${window.location.href}`)}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-subtle btn-sm"
          >
            <Share2 size={13} />
            分享到 WhatsApp
          </a>
        </div>
      </div>

      {/* 1. 专题封面 */}
      <header className="article-hero">
        <div className="article-hero-meta">
          <span className="kicker">{article.topic}</span>
          {recommendation && (
            <span className={`bucket-badge ${recommendation.bucket}`}>{recommendation.bucketLabel}</span>
          )}
          <span className="meta-inline">
            <span>{article.date}</span>
            <span>·</span>
            <span>约 {article.readingTimeMinutes} 分钟深度阅读</span>
            <span>·</span>
            <span>{article.sources.length} 个核验信源</span>
          </span>
          {article.isDemo && <span className="demo-ribbon">演示专题 · Demo</span>}
        </div>

        <h1 className="article-hero-title">{article.title}</h1>
        {article.subtitle && <p className="article-hero-subtitle">{article.subtitle}</p>}

        {/* 核心摘要与推荐语 */}
        <div
          style={{
            maxWidth: '720px',
            margin: '0 auto',
            textAlign: 'left',
            padding: '1.15rem 1.4rem',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-hairline)',
            borderTop: '2px solid var(--accent-primary)'
          }}
        >
          <div className="kicker" style={{ marginBottom: '0.45rem' }}>
            01 核心摘要
          </div>
          <p style={{ margin: 0, fontSize: '0.98rem', lineHeight: 1.8, color: 'var(--ink-primary)' }}>
            {article.summary}
          </p>
          {recommendation && (
            <div
              style={{
                marginTop: '0.75rem',
                paddingTop: '0.65rem',
                borderTop: '1px solid var(--border-hairline)',
                fontFamily: 'var(--font-ui)',
                fontSize: '0.8rem',
                color: 'var(--ink-muted)'
              }}
            >
              <strong style={{ color: 'var(--accent-primary)' }}>为什么出现在你的晨刊：</strong>
              {recommendation.recommendationReason}
            </div>
          )}
        </div>
      </header>

      <figure className="article-cover-figure">
        <div className="editorial-photo-frame">
          <img src={resolveAssetUrl(article.coverImage)} alt={article.title} className="editorial-photo" />
        </div>
        {(article.coverCaption || article.coverCredit) && (
          <figcaption className="article-cover-caption">
            <span>{article.coverCaption}</span>
            <span>{article.coverCredit}</span>
          </figcaption>
        )}
      </figure>

      {/* 左侧目录 + 右侧九章深度正文 */}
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
              marginTop: '1.5rem',
              paddingTop: '1rem',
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
        </aside>

        <div className="article-body">
          {/* 2. 到底发生了什么 */}
          <section id="section-facts" className="article-chapter">
            <div className="chapter-header">
              <h2 className="chapter-title">
                <span className="chapter-num">02</span>
                到底发生了什么
              </h2>
              <span className="epistemic-pill fact">已证实事实</span>
            </div>
            <p className="drop-cap" style={{ marginTop: 0 }}>
              {sec.whatHappened.lead}
            </p>
            <ul className="key-facts-list">
              {sec.whatHappened.keyFacts.map((fact, idx) => (
                <li key={idx}>{fact}</li>
              ))}
            </ul>
          </section>

          {/* 3. 完整来龙去脉（时间线） */}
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
                return (
                  <div key={idx} className={`timeline-node ${node.significance || ''}`}>
                    <span className="timeline-dot" aria-hidden="true" />
                    <div className="timeline-date">
                      <span>{node.date}</span>
                      {node.significance === 'turning_point' && (
                        <span className="bucket-badge">关键转折</span>
                      )}
                      {ep && <span className={`epistemic-pill ${ep.className}`}>{ep.label}</span>}
                    </div>
                    <h3 className="timeline-title">{node.title}</h3>
                    <p className="timeline-desc">{node.description}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. 深层原因 */}
          <section id="section-causes" className="article-chapter">
            <div className="chapter-header">
              <h2 className="chapter-title">
                <span className="chapter-num">04</span>
                深层原因
              </h2>
              <span className="epistemic-pill analysis">分析观点 · 动机与利益关系</span>
            </div>
            <div className="causes-stack">
              {sec.deepCauses.map((cause, idx) => {
                const ep = cause.epistemic ? EPISTEMIC_META[cause.epistemic] : EPISTEMIC_META.analysis;
                return (
                  <div key={idx} className="cause-block">
                    <div className="cause-head">
                      <h4>{cause.factor}</h4>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {cause.stakeholder && (
                          <span className="stakeholder-label">相关方：{cause.stakeholder}</span>
                        )}
                        <span className={`epistemic-pill ${ep.className}`}>{ep.label}</span>
                      </div>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.96rem', color: 'var(--ink-secondary)' }}>
                      {cause.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 5. 多方观点 */}
          <section id="section-perspectives" className="article-chapter">
            <div className="chapter-header">
              <h2 className="chapter-title">
                <span className="chapter-num">05</span>
                多方观点与争议
              </h2>
              <span className="epistemic-pill analysis">立场对照与证据</span>
            </div>
            <div className="controversy-lead">
              <strong>核心争议：</strong>
              {sec.perspectives.controversySummary}
            </div>
            <div className="perspectives-grid">
              {sec.perspectives.viewpoints.map((vp, idx) => (
                <div key={idx} className="perspective-col">
                  <div className="kicker">{vp.stance}</div>
                  <div style={{ fontFamily: 'var(--font-ui)', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                    代表群体：{vp.holder}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.95rem' }}>{vp.argument}</p>
                  <p style={{ margin: 0, fontFamily: 'var(--font-ui)', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                    <strong>支撑证据：</strong>
                    {vp.evidence}
                  </p>
                  {vp.quote && <blockquote className="editorial-quote">{vp.quote}</blockquote>}
                </div>
              ))}
            </div>
          </section>

          {/* 6. 深度盘点（细节洞察 + 内置数据图表） */}
          <section id="section-highlights" className="article-chapter">
            <div className="chapter-header">
              <h2 className="chapter-title">
                <span className="chapter-num">06</span>
                深度盘点
              </h2>
              <span className="epistemic-pill analysis">容易忽略的关键细节</span>
            </div>
            <div className="causes-stack">
              {sec.deepHighlights.items.map((item, idx) => {
                const ep = item.epistemic ? EPISTEMIC_META[item.epistemic] : EPISTEMIC_META.analysis;
                return (
                  <div key={idx} className="cause-block">
                    <div className="cause-head">
                      <h4>{item.title}</h4>
                      <span className={`epistemic-pill ${ep.className}`}>{ep.label}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.96rem', color: 'var(--ink-secondary)' }}>
                      {item.detail}
                    </p>
                  </div>
                );
              })}
            </div>

            {sec.deepHighlights.chart && (
              <div className="article-chart-box">
                <div className="kicker">DATA VISUALIZATION · 数据对照</div>
                <h4 style={{ margin: '0.35rem 0 0.25rem', fontFamily: 'var(--font-display)', fontSize: '1.16rem' }}>
                  {sec.deepHighlights.chart.title}
                </h4>
                {sec.deepHighlights.chart.subtitle && (
                  <p style={{ margin: '0 0 1rem', fontFamily: 'var(--font-ui)', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                    {sec.deepHighlights.chart.subtitle}
                  </p>
                )}
                {sec.deepHighlights.chart.data.map((pt) => (
                  <div key={pt.label} className="chart-row">
                    <span style={{ color: 'var(--ink-primary)' }}>{pt.label}</span>
                    <div className="chart-bar-bg">
                      <div
                        className="chart-bar-fg"
                        style={{ width: `${Math.max(4, (Math.abs(pt.value) / maxChartVal) * 100)}%` }}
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
            )}
          </section>

          {/* 7. 影响分析 */}
          <section id="section-impacts" className="article-chapter">
            <div className="chapter-header">
              <h2 className="chapter-title">
                <span className="chapter-num">07</span>
                影响分析
              </h2>
              <span className="epistemic-pill analysis">分析观点</span>
            </div>
            <div className="impacts-triptych">
              <div className="impact-pane">
                <h4>对行业的影响</h4>
                <p>{sec.impacts.industry}</p>
              </div>
              <div className="impact-pane">
                <h4>对社会的影响</h4>
                <p>{sec.impacts.society}</p>
              </div>
              <div className="impact-pane">
                <h4>对普通人的影响</h4>
                <p>{sec.impacts.individuals}</p>
              </div>
            </div>
          </section>

          {/* 8. 未来展望 */}
          <section id="section-outlook" className="article-chapter">
            <div className="chapter-header">
              <h2 className="chapter-title">
                <span className="chapter-num">08</span>
                未来展望与不确定性
              </h2>
              <span className="epistemic-pill prediction">预测展望</span>
            </div>
            {sec.futureOutlook.scenarios.map((sc, idx) => (
              <div key={idx} className="scenario-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.8rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
                  <h4 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.12rem' }}>
                    {sc.scenario}
                  </h4>
                  <div style={{ display: 'flex', gap: '0.45rem', fontFamily: 'var(--font-ui)', fontSize: '0.75rem' }}>
                    <span className="bucket-badge">时间窗：{sc.timeframe}</span>
                    <span className="epistemic-pill prediction">可能性：{sc.likelihood}</span>
                  </div>
                </div>
                <p style={{ margin: '0 0 0.5rem', fontSize: '0.95rem', color: 'var(--ink-secondary)' }}>
                  {sc.description}
                </p>
                <p style={{ margin: 0, fontFamily: 'var(--font-ui)', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  <strong>关键变数：</strong>
                  {sc.uncertainties}
                </p>
              </div>
            ))}

            {sec.futureOutlook.keyUncertainties.length > 0 && (
              <div className="cause-block" style={{ marginTop: '1rem' }}>
                <div className="kicker" style={{ marginBottom: '0.45rem' }}>
                  仍待观察的不确定性
                </div>
                <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.93rem', color: 'var(--ink-secondary)' }}>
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
          </section>

          {/* 9. 信息来源 */}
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

          {/* 文末反馈操作与「探索相关主题」交互区 */}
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
          </section>
        </div>
      </div>
    </article>
  );
};
