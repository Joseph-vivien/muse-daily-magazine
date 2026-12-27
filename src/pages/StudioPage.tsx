import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileJson,
  GitBranch,
  MessageCircle,
  Send,
  Upload
} from 'lucide-react';
import type { RecommendedArticle, WhatsAppDigestResponse } from '@shared/types';
import { api, isStaticMode } from '@/lib/api';
import { WhatsAppPhonePreview } from '@/components/WhatsAppPhonePreview';

const SAMPLE_IMPORT_TEMPLATE = {
  edition: {
    date: '2026-12-28',
    title: '第 128 期 · Muse 示例导入期号（演示模板）',
    editorialNote: '【演示导入样例】用于验证 Schema 校验、专题页自动发布与 WhatsApp 摘要同步生成。',
    isDemo: true
  },
  articles: [
    {
      id: '2026-12-28-muse-import-sample-solar-paper',
      date: '2026-12-28',
      topic: '科技',
      subtopics: ['低碳材料', 'AI创意工具'],
      tags: ['科技', '设计', '导入演示', '清洁能源'],
      eventClusterId: 'cluster-demo-import-20261228',
      title: '演示导入案例：钙钛矿柔性光伏薄膜如何走进建筑立面与随身设备',
      subtitle: '本篇为 Schema 校验与一键导入验证模板，正式交付后将由 Muse 替换为真实每日研究专题。',
      summary:
        '轻薄可弯曲的新一代光伏薄膜正走出实验室，尝试在建筑玻璃幕墙与低功耗物联网设备上补充清洁能源。商业化仍需跨越长期户外耐候与封装寿命关口。',
      whatsappHook:
        '（演示模板）可弯曲光伏薄膜正从实验室迈向建筑幕墙与轻量硬件，看看离大规模日常应用还有多远。',
      coverImage: '/images/cover-timber-arch.jpg',
      coverCaption: '演示封面图 · 建筑立面自然光与能源采集概念',
      coverCredit: '演示模板素材',
      readingTimeMinutes: 5,
      complexity: 'standard',
      qualityScore: 90,
      noveltyHint: 86,
      isDemo: true,
      defaultRecommendationReason: '通过 Muse 内容导入工坊发布的演示验证专题。',
      sections: {
        whatHappened: {
          lead: '多个产学研联合团队正在测试大面积柔性钙钛矿及叠层太阳能薄膜组件，尝试将其应用于无法承重传统硅板的曲面屋顶、玻璃立面及低功耗便携设备。',
          keyFacts: [
            '钙钛矿材料在弱光与室内散射光环境下同样具备较高光电转换潜力。',
            '相比刚性晶硅板，柔性薄膜重量大幅减轻，可贴合异形建筑表皮。',
            '当前工程攻坚的核心仍是湿热环境下的衰减抑制与无铅化环保封装。'
          ]
        },
        timeline: [
          {
            date: '2009',
            title: '钙钛矿光伏原型效率仅约 3.8%',
            description: '日本学者首次报道有机-无机杂化钙钛矿用于光伏电池，开启十余年效率狂飙。',
            significance: 'origin',
            epistemic: 'fact'
          },
          {
            date: '2023—2026',
            title: '叠层转换效率屡创新高并启动中试产线',
            description:
              '实验室效率突破 30% 后，产业焦点全面转向大面积涂布良率与 15—25 年户外稳定性认证。',
            significance: 'turning_point',
            epistemic: 'fact'
          }
        ],
        deepCauses: [
          {
            factor: '城市建筑表面积巨大但传统光伏难以美观融入',
            stakeholder: '建筑师与能源开发商',
            explanation: '传统深蓝笨重晶硅板往往破坏历史街区与现代极简幕墙美感，半透明与可调色薄膜提供了更优雅的折中方案。',
            epistemic: 'analysis'
          },
          {
            factor: '低功耗传感与电子纸终端对室内微光供电需求增长',
            stakeholder: '消费电子与工业物联网企业',
            explanation: '弱光效率优势让薄膜组件可以先在室内免换电池场景实现商业变现。',
            epistemic: 'analysis'
          }
        ],
        perspectives: {
          controversySummary: '学界看好其效率上限与建筑美学潜力，产业界则对户外长期衰减数据保持严格审视。',
          viewpoints: [
            {
              stance: '场景先行乐观派',
              holder: '建筑光伏一体化（BIPV）与新材料创业团队',
              argument: '不必一开始就和成熟硅板在沙漠电站拼 25 年极限寿命，优先切入室内微光设备、轻量车顶和临时建筑即可跑通商业闭环。',
              evidence: '已有数家消费电子厂商在遥控器、电子价签与轻型设备上试点室内光伏薄膜。',
              quote: '「先在硅板去不了的地方站稳脚跟，再逐步放大尺寸。」'
            },
            {
              stance: '可靠性严审派',
              holder: '光伏检测认证机构与电力投资人',
              argument: '户外风吹日晒与水汽侵入对钙钛矿结晶稳定性构成严峻挑战，必须通过长期实证电站数据而非短期加速老化实验验证。',
              evidence: '主流电站融资机构仍将 20 年以上实测衰减曲线视为规模采购底线。'
            }
          ]
        },
        deepHighlights: {
          items: [
            {
              title: '「弱光性能」往往比峰值效率更具日常价值',
              detail: '城市建筑立面很少全天正对直射太阳，阴天和散射光下的稳定发电能力反而决定实际年收益。',
              epistemic: 'analysis'
            },
            {
              title: '封装阻水阻氧材料是真正的隐形瓶颈',
              detail: '柔性塑料基底天然不如厚玻璃隔绝水汽，高性能透明阻隔膜的成本直接左右薄膜售价。',
              epistemic: 'fact'
            }
          ]
        },
        impacts: {
          industry: '推动光伏从单一发电设备进化为具备色彩与透光设计的建筑表皮材料。',
          society: '让高密度城市楼宇本身参与分布式清洁发电，缓解夏季午间电网峰值压力。',
          individuals: '未来家中的电子纸日历、传感器甚至户外背包，都可能彻底告别频繁充电线。'
        },
        futureOutlook: {
          scenarios: [
            {
              scenario: '情景一：先在室内电子与轻量移动场景普及',
              likelihood: '较高',
              timeframe: '未来 1—3 年',
              description: '温湿度温和的室内微光取电应用率先形成稳定出货。',
              uncertainties: '需进一步压低微组件封装单价。'
            },
            {
              scenario: '情景二：钙钛矿-晶硅叠层进入主流建筑幕墙',
              likelihood: '中等',
              timeframe: '未来 3—5 年',
              description: '通过建筑级耐候认证后，在新建绿色公共建筑中扩大应用。',
              uncertainties: '长期户外衰减实测与回收环保法规仍在完善。'
            }
          ],
          keyUncertainties: ['大规模连续卷对卷印刷产线的良品率爬坡速度。']
        },
        evidenceBoundaryNote: '【演示导入模板】本文为内建校验测试模板，供你验证 Muse 导入与自动发布流程。'
      },
      sources: [
        {
          title: 'NREL — Best Research-Cell Efficiency Chart',
          publisher: 'National Renewable Energy Laboratory (NREL)',
          url: 'https://www.nrel.gov/pv/cell-efficiency.html',
          type: 'official',
          reliabilityScore: 98,
          note: '权威实验室公开记录：全球光伏电池转换效率演进图'
        }
      ]
    }
  ]
};

export const StudioPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialDate = searchParams.get('date') || '';

  const [dates, setDates] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [style, setStyle] = useState<'editorial' | 'minimal' | 'detailed'>('editorial');
  const [baseUrl, setBaseUrl] = useState('');
  const [digest, setDigest] = useState<WhatsAppDigestResponse | null>(null);
  const [dailyItems, setDailyItems] = useState<RecommendedArticle[]>([]);
  const [copied, setCopied] = useState(false);
  const [copiedBriefing, setCopiedBriefing] = useState(false);
  const [staticModeFlag, setStaticModeFlag] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [showMobileSimulator, setShowMobileSimulator] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  );

  const [jsonText, setJsonText] = useState('');
  const [validationResult, setValidationResult] = useState<{
    ok: boolean;
    summary?: string;
    errors?: Array<{ path: string; message: string }>;
    publishedUrls?: Array<{ id: string; topic: string; title: string; url: string }>;
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const [museBriefing, setMuseBriefing] = useState<string>('');

  const loadDigestAndItems = useCallback(
    async (dateVal: string, styleVal: 'editorial' | 'minimal' | 'detailed', urlVal?: string) => {
      const [digRes, recRes] = await Promise.all([
        api.getWhatsAppDigest({
          date: dateVal || undefined,
          style: styleVal,
          baseUrl: urlVal || undefined
        }),
        api.getRecommendations({ date: dateVal || undefined })
      ]);
      setDigest(digRes);
      setDailyItems(recRes.dailyItems);
      if (!urlVal && digRes.publicBaseUrl) {
        setBaseUrl(digRes.publicBaseUrl);
      }
    },
    []
  );

  useEffect(() => {
    isStaticMode().then(setStaticModeFlag);
    api.getEditions().then((res) => {
      const list = res.editions.map((e) => e.date);
      setDates(list);
      const target = initialDate || list[0] || '';
      setSelectedDate(target);
      void loadDigestAndItems(target, style);
    });
    api.getMuseBriefing().then((b) => setMuseBriefing(JSON.stringify(b, null, 2)));
  }, [initialDate, loadDigestAndItems, style]);

  const handleSaveBaseUrl = async () => {
    if (!baseUrl.trim()) return;
    await api.updateConfig({ publicBaseUrl: baseUrl.trim(), whatsappStyle: style });
    await loadDigestAndItems(selectedDate, style, baseUrl.trim());
    setStatusNote('已更新公网访问域名（如你的 GitHub Pages 网址），手机模拟器与 WhatsApp 摘要链接已同步刷新。');
  };

  const handleCopyDigest = async () => {
    if (!digest) return;
    await navigator.clipboard.writeText(digest.text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  };

  const handleCopyBriefing = async () => {
    if (!museBriefing) return;
    await navigator.clipboard.writeText(museBriefing);
    setCopiedBriefing(true);
    window.setTimeout(() => setCopiedBriefing(false), 2400);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setJsonText(String(reader.result || ''));
      setValidationResult(null);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleValidateOnly = async () => {
    try {
      const parsed = JSON.parse(jsonText);
      const res = await api.validateImport(parsed);
      setValidationResult({
        ok: true,
        summary: `校验通过！共 ${res.articleCount} 篇结构化深度专题（期号日期 ${res.editionDate}），随时可发布或提交至 GitHub content/daily/ 目录。`
      });
    } catch (err) {
      const anyErr = err as Error & { details?: Array<{ path: string; message: string }> };
      setValidationResult({
        ok: false,
        summary: anyErr.message || 'JSON 格式或 Schema 校验失败',
        errors: anyErr.details
      });
    }
  };

  const handleImportNow = async () => {
    setImporting(true);
    try {
      const parsed = JSON.parse(jsonText);
      const res = await api.importContent(parsed);
      setValidationResult({
        ok: true,
        summary: staticModeFlag
          ? `已在当前浏览器本地预览发布期号 ${res.editionDate}（新增 ${res.importedCount} 篇）！如需全设备公网访问，请将该 JSON 上传至 GitHub 仓库的 content/daily/${res.editionDate}.json 触发自动部署：`
          : `发布成功！期号 ${res.editionDate}（新增 ${res.importedCount} 篇，更新 ${res.updatedCount} 篇），已生成可分享独立专题链接：`,
        publishedUrls: res.publishedUrls
      });
      const edRes = await api.getEditions();
      setDates(edRes.editions.map((e) => e.date));
      setSelectedDate(res.editionDate);
      await loadDigestAndItems(res.editionDate, style, baseUrl);
    } catch (err) {
      const anyErr = err as Error & { details?: Array<{ path: string; message: string }> };
      setValidationResult({
        ok: false,
        summary: anyErr.message || '导入失败，请先修正 JSON 校验错误',
        errors: anyErr.details
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div style={{ padding: '14px 0 28px' }}>
      <header className="edition-header-bar" style={{ paddingTop: 0 }}>
        <div className="edition-heading-block">
          <div className="kicker">WhatsApp 推送与内容导入</div>
          <h2>推送文案与 Muse 交接</h2>
          <p className="edition-editorial-note">
            一键复制今日 WhatsApp 推送文本、校验导入 Muse 新稿，或把最新兴趣画像发给 Muse。
          </p>
        </div>
        <span className="bucket-badge core" style={{ alignSelf: 'flex-start' }}>
          {staticModeFlag ? 'GitHub Pages 零服务器在线' : '本地全栈模式'}
        </span>
      </header>

      {/* 上半区：控制与文案 + 电脑端/按需展开手机模拟器（真 iPhone 默认不套假手机框！） */}
      <div
        className="dashboard-grid"
        style={{ alignItems: 'start', paddingBottom: '12px' }}
      >
        <div>
          <section className="panel-block" style={{ boxShadow: 'var(--card-shadow)' }}>
            <div className="kicker">
              <MessageCircle size={13} />
              今日 WhatsApp 推送文案
            </div>
            <h3>一键生成与复制推送摘要</h3>
            <p className="panel-desc">
              支持切换期号与 3 种排版风格，复制后可直接发给朋友或粘贴到 WhatsApp。
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem', marginBottom: '0.9rem' }}>
              <div>
                <label style={{ display: 'block', fontFamily: 'var(--font-ui)', fontSize: '0.76rem', color: 'var(--ink-muted)', marginBottom: '0.25rem' }}>
                  选择日报期号
                </label>
                <select
                  className="theme-quick-select"
                  style={{ width: '100%' }}
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    void loadDigestAndItems(e.target.value, style, baseUrl);
                  }}
                >
                  {dates.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontFamily: 'var(--font-ui)', fontSize: '0.76rem', color: 'var(--ink-muted)', marginBottom: '0.25rem' }}>
                  WhatsApp 排版风格
                </label>
                <select
                  className="theme-quick-select"
                  style={{ width: '100%' }}
                  value={style}
                  onChange={(e) => {
                    const nextStyle = e.target.value as 'editorial' | 'minimal' | 'detailed';
                    setStyle(nextStyle);
                    void loadDigestAndItems(selectedDate, nextStyle, baseUrl);
                  }}
                >
                  <option value="editorial">经典杂志编辑风（推荐）</option>
                  <option value="minimal">极简紧凑清单风</option>
                  <option value="detailed">完整导读与推荐理由风</option>
                </select>
              </div>
            </div>

            <div style={{ marginBottom: '0.95rem' }}>
              <label style={{ display: 'block', fontFamily: 'var(--font-ui)', fontSize: '0.76rem', color: 'var(--ink-muted)', marginBottom: '0.25rem' }}>
                你的 GitHub Pages 网址（如 https://joseph-vivien.github.io/muse-daily-magazine）
              </label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://joseph-vivien.github.io/muse-daily-magazine"
                  style={{
                    flex: 1,
                    padding: '0.45rem 0.7rem',
                    border: '1px solid var(--border-hairline)',
                    background: 'var(--bg-page)',
                    fontSize: '0.84rem'
                  }}
                />
                <button type="button" className="btn btn-subtle btn-sm" onClick={() => void handleSaveBaseUrl()}>
                  更新预览链接
                </button>
              </div>
            </div>

            <textarea
              className="code-preview-box"
              style={{ minHeight: '220px' }}
              value={digest?.text || ''}
              readOnly
              aria-label="生成的 WhatsApp 每日推送文本"
            />

            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '0.95rem' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleCopyDigest()}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? '已复制推送文本' : '一键复制 WhatsApp 文本'}
              </button>
              {digest && (
                <a
                  href={digest.shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-subtle btn-sm"
                >
                  <Send size={14} />
                  打开 WhatsApp 发送给自己体验
                </a>
              )}
            </div>

            {statusNote && (
              <div className="boundary-callout" style={{ marginTop: '0.85rem' }}>
                {statusNote}
              </div>
            )}
          </section>

          {/* 纯 GitHub Pages 免服务器方案说明 */}
          <section className="panel-block">
            <div className="kicker">
              <GitBranch size={13} />
              ZERO-SERVER GITHUB PAGES
            </div>
            <h3>纯 GitHub 免费托管（零服务器方案）如何运转？</h3>
            <p className="panel-desc">
              无需购买服务器，本项目已内置 <code>.github/workflows/deploy-pages.yml</code> 自动构建与 WhatsApp 封面预览卡片生成器：
            </p>
            <ol style={{ margin: 0, paddingLeft: '1.25rem', fontFamily: 'var(--font-ui)', fontSize: '0.82rem', lineHeight: 1.8, color: 'var(--ink-secondary)' }}>
              <li>
                <strong>网站免费挂在 GitHub Pages</strong>：推送代码后开启 GitHub Pages（Source 选 <code>GitHub Actions</code>），立刻拥有永久免费公网 HTTPS 地址（如 <code>https://用户名.github.io/muse-daily-magazine</code>），且每篇专题自动附带 WhatsApp 封面大图预览卡片（Open Graph）。
              </li>
              <li>
                <strong>无服务器也能运行推荐算法</strong>：在 GitHub Pages 上，所有赞/踩/收藏、6 种风格、探索配比与推荐重排都在你手机/电脑浏览器本地运行，零延迟且完全私密。
              </li>
              <li>
                <strong>每日内容如何给 Muse 更新</strong>：
                <br />• 若 Muse 已连接你的 GitHub（GitHub Connector / Token）：Muse 每天直接把新日报 JSON 写入仓库 <code>content/daily/YYYY-MM-DD.json</code>，GitHub Actions 1 分钟内自动发布上线，随后 Muse 把带真实链接的摘要发到你 WhatsApp！
                <br />• 若 Muse 暂未直连 GitHub：让 Muse 每天生成 JSON，你点一下 GitHub 网页的 <code>Add file</code> 粘贴提交，1 分钟自动上线。
              </li>
            </ol>
          </section>
        </div>

        {/* 右侧：电脑端直接展示模拟器；真手机上默认收起避免“手机套假手机” */}
        <div className="panel-block" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', boxShadow: 'var(--card-shadow)' }}>
          <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: showMobileSimulator ? '12px' : 0 }}>
            <div>
              <div className="kicker">WhatsApp 聊天卡片预览</div>
              <h3 style={{ margin: '2px 0 0', fontSize: '1.02rem' }}>收信样式模拟</h3>
            </div>
            <button
              type="button"
              className="btn btn-subtle btn-sm"
              onClick={() => setShowMobileSimulator((v) => !v)}
            >
              {showMobileSimulator ? '收起模拟器' : '展开预览'}
            </button>
          </div>
          {showMobileSimulator && <WhatsAppPhonePreview digest={digest} dailyItems={dailyItems} />}
        </div>
      </div>

      {/* 下半区：JSON 校验导入器 + 一键复制给 Muse 的最新兴趣画像 */}
      <div className="dashboard-grid" style={{ paddingTop: 0 }}>
        <section className="panel-block" style={{ boxShadow: 'var(--card-shadow)' }}>
          <div className="kicker">
            <FileJson size={13} />
            每日内容 JSON 导入与校验
          </div>
          <h3>粘贴或上传 Muse 新稿</h3>
          <p className="panel-desc">
            提交到 GitHub <code>content/daily/YYYY-MM-DD.json</code> 前，可先在这里粘贴或上传校验 Schema，也可直接导入本地预览效果。
          </p>

          <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
            <label className="btn btn-subtle btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} />
              选择 JSON 文件
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
            </label>
            <button
              type="button"
              className="btn btn-subtle btn-sm"
              onClick={() => {
                setJsonText(JSON.stringify(SAMPLE_IMPORT_TEMPLATE, null, 2));
                setValidationResult(null);
              }}
            >
              载入演示导入模板 JSON
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setJsonText('');
                setValidationResult(null);
              }}
            >
              清空
            </button>
          </div>

          <textarea
            className="code-preview-box"
            style={{ minHeight: '220px' }}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            placeholder='粘贴 Muse 生成的 {"edition": {...}, "articles": [...]} JSON 数据……'
          />

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '0.85rem' }}>
            <button
              type="button"
              className="btn btn-subtle btn-sm"
              disabled={!jsonText.trim() || importing}
              onClick={() => void handleValidateOnly()}
            >
              <CheckCircle2 size={14} />
              仅运行 Schema 校验
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!jsonText.trim() || importing}
              onClick={() => void handleImportNow()}
            >
              <Send size={14} />
              {importing ? '正在发布……' : '校验并立即发布专题'}
            </button>
          </div>

          {validationResult && (
            <div
              style={{
                marginTop: '1rem',
                padding: '0.9rem 1rem',
                border: `1px solid ${validationResult.ok ? 'var(--accent-positive)' : 'var(--accent-danger)'}`,
                background: 'var(--bg-page)',
                fontFamily: 'var(--font-ui)',
                fontSize: '0.82rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600, color: validationResult.ok ? 'var(--accent-positive)' : 'var(--accent-danger)' }}>
                {validationResult.ok ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                {validationResult.summary}
              </div>
              {validationResult.errors && validationResult.errors.length > 0 && (
                <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.2rem', color: 'var(--accent-danger)' }}>
                  {validationResult.errors.map((e, i) => (
                    <li key={i}>
                      <code>{e.path}</code>：{e.message}
                    </li>
                  ))}
                </ul>
              )}
              {validationResult.publishedUrls && (
                <ul style={{ margin: '0.6rem 0 0', paddingLeft: '1.2rem' }}>
                  {validationResult.publishedUrls.map((u) => (
                    <li key={u.id} style={{ marginBottom: '0.3rem' }}>
                      <Link to={`/article/${u.id}`} style={{ textDecoration: 'underline', color: 'var(--accent-primary)' }}>
                        [{u.topic}] {u.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        <section className="panel-block">
          <div className="kicker">MUSE CONTEXT EXPORT · 同步兴趣给 Muse</div>
          <h3>导出我的最新兴趣画像（喂给 Muse）</h3>
          <p className="panel-desc">
            在免服务器的 GitHub Pages 模式下，你在手机/电脑上的点赞与偏好保存在本地；需要更新 Muse 对你的理解时，点击下方一键复制发给 Muse 即可。
          </p>
          <textarea
            className="code-preview-box"
            style={{ minHeight: '220px', fontSize: '0.75rem' }}
            value={museBriefing}
            readOnly
            aria-label="Muse 实时兴趣简报 JSON"
          />
          <div style={{ marginTop: '0.85rem' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleCopyBriefing()}>
              {copiedBriefing ? <Check size={14} /> : <Copy size={14} />}
              {copiedBriefing ? '已复制兴趣画像 JSON' : '一键复制最新兴趣画像发给 Muse'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
