import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Battery,
  CheckCheck,
  ExternalLink,
  MessageCircle,
  Phone,
  Send,
  Smartphone,
  Video,
  Wifi
} from 'lucide-react';
import type { Article, RecommendedArticle, WhatsAppDigestResponse } from '@shared/types';
import { resolveAssetUrl } from '@/lib/assets';

interface WhatsAppPhonePreviewProps {
  digest: WhatsAppDigestResponse | null;
  dailyItems: RecommendedArticle[];
}

/**
 * 将 WhatsApp Markdown 文本（*加粗*、_斜体_、http 链接）解析为逼真的富文本节点，
 * 并允许用户直接点击任意专题链接在手机模拟器内打开专题页预览！
 */
function renderWhatsAppLine(
  line: string,
  lineIdx: number,
  onClickArticleUrl: (articleId: string) => void
): React.ReactNode {
  if (!line.trim()) {
    return <div key={lineIdx} style={{ height: '0.52rem' }} />;
  }

  // 匹配 URL、*加粗*、_斜体_
  const tokenRegex = /(https?:\/\/[^\s]+|\*[^*]+\*|_[^_]+_)/g;
  const parts = line.split(tokenRegex);

  return (
    <div key={lineIdx} style={{ wordBreak: 'break-word', lineHeight: 1.5 }}>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (part.startsWith('http://') || part.startsWith('https://')) {
          const articleMatch = part.match(/\/article\/([a-z0-9-]+)/);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (articleMatch?.[1]) {
                  onClickArticleUrl(articleMatch[1]);
                }
              }}
              style={{
                border: 'none',
                background: 'transparent',
                padding: 0,
                margin: 0,
                color: '#027eb5',
                textDecoration: 'underline',
                cursor: articleMatch ? 'pointer' : 'default',
                textAlign: 'left',
                fontFamily: 'inherit',
                fontSize: 'inherit',
                wordBreak: 'break-all'
              }}
              title={articleMatch ? '点击在右侧手机屏幕内打开这篇专题页预览' : part}
            >
              {part}
            </button>
          );
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <strong key={idx} style={{ color: '#111b21', fontWeight: 700 }}>
              {part.slice(1, -1)}
            </strong>
          );
        }
        if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
          return (
            <em key={idx} style={{ color: '#54656f', fontStyle: 'italic' }}>
              {part.slice(1, -1)}
            </em>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </div>
  );
}

export const WhatsAppPhonePreview: React.FC<WhatsAppPhonePreviewProps> = ({
  digest,
  dailyItems
}) => {
  const [screenMode, setScreenMode] = useState<'whatsapp' | 'article'>('whatsapp');
  const [previewArticleId, setPreviewArticleId] = useState<string>('');
  const [simulatedReply, setSimulatedReply] = useState<string | null>(null);

  const activeArticle: Article | null = useMemo(() => {
    if (previewArticleId) {
      const found = dailyItems.find((i) => i.article.id === previewArticleId)?.article;
      if (found) return found;
    }
    return dailyItems[0]?.article || null;
  }, [previewArticleId, dailyItems]);

  const leadArticle = dailyItems[0]?.article || null;
  const hostDisplay = useMemo(() => {
    try {
      const u = new URL(digest?.publicBaseUrl || 'https://yourname.github.io/muse-daily-magazine');
      return u.host;
    } catch {
      return 'yourname.github.io';
    }
  }, [digest?.publicBaseUrl]);

  const handleOpenArticleInPhone = (articleId: string) => {
    setPreviewArticleId(articleId);
    setScreenMode('article');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
      {/* 模式切换指示条 */}
      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          type="button"
          className={`btn btn-sm ${screenMode === 'whatsapp' ? 'btn-primary' : 'btn-subtle'}`}
          onClick={() => setScreenMode('whatsapp')}
        >
          <MessageCircle size={13} />
          1. 手机 WhatsApp 收到推送
        </button>
        <button
          type="button"
          className={`btn btn-sm ${screenMode === 'article' ? 'btn-primary' : 'btn-subtle'}`}
          onClick={() => setScreenMode('article')}
        >
          <Smartphone size={13} />
          2. 点开链接后的手机专题页
        </button>
      </div>

      {/* 高保真 iPhone 机壳外框（372px 真实手机视野） */}
      <div
        aria-label="手机 WhatsApp 与深度专题实时模拟器"
        style={{
          width: '100%',
          maxWidth: '378px',
          borderRadius: '42px',
          padding: '11px',
          background: '#16171a',
          boxShadow: '0 22px 48px rgba(0, 0, 0, 0.22), inset 0 0 0 1px rgba(255,255,255,0.12)',
          position: 'relative'
        }}
      >
        {/* 内部屏幕 */}
        <div
          style={{
            borderRadius: '32px',
            overflow: 'hidden',
            height: '675px',
            display: 'flex',
            flexDirection: 'column',
            background: screenMode === 'whatsapp' ? '#efeae2' : 'var(--bg-page)',
            position: 'relative',
            border: '1px solid rgba(0,0,0,0.25)'
          }}
        >
          {/* iOS 状态栏 + 灵动岛 */}
          <div
            style={{
              height: '40px',
              padding: '0 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: screenMode === 'whatsapp' ? '#075e54' : 'var(--bg-page)',
              color: screenMode === 'whatsapp' ? '#ffffff' : 'var(--ink-primary)',
              fontFamily: 'DM Sans, -apple-system, sans-serif',
              fontSize: '12px',
              fontWeight: 600,
              flexShrink: 0
            }}
          >
            <span>07:30</span>
            <div
              style={{
                width: '86px',
                height: '22px',
                borderRadius: '999px',
                background: '#090a0c'
              }}
            />
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Wifi size={12} />
              <Battery size={14} />
            </span>
          </div>

          {screenMode === 'whatsapp' ? (
            <>
              {/* WhatsApp 顶部联系人栏 */}
              <div
                style={{
                  background: '#075e54',
                  color: '#ffffff',
                  padding: '8px 14px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexShrink: 0
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                  <ArrowLeft size={18} />
                  <div
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '50%',
                      background: '#16302b',
                      border: '1.5px solid #d4af6a',
                      color: '#f5f0e6',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: 'Cormorant Garamond, serif',
                      fontWeight: 700,
                      fontSize: '16px',
                      flexShrink: 0
                    }}
                  >
                    M
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontFamily: 'var(--font-sans-cn)', fontSize: '14px', fontWeight: 600, lineHeight: 1.2 }}>
                      Muse · 晨刊主编
                    </div>
                    <div style={{ fontFamily: 'var(--font-sans-cn)', fontSize: '11px', opacity: 0.82 }}>
                      在线 · 每日 07:30 定时推送
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', opacity: 0.9 }}>
                  <Video size={16} />
                  <Phone size={15} />
                </div>
              </div>

              {/* WhatsApp 聊天区域（经典浅米底纹） */}
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '12px 11px 14px',
                  backgroundColor: '#efeae2',
                  backgroundImage:
                    'radial-gradient(rgba(120, 108, 92, 0.08) 1px, transparent 0)',
                  backgroundSize: '16px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '9px',
                  fontFamily: 'var(--font-sans-cn)',
                  fontSize: '12.5px',
                  color: '#111b21'
                }}
              >
                {/* 日期胶囊 */}
                <div style={{ textAlign: 'center' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      background: '#ffffff',
                      color: '#54656f',
                      fontSize: '10.5px',
                      padding: '3px 10px',
                      borderRadius: '8px',
                      boxShadow: '0 1px 1px rgba(0,0,0,0.06)'
                    }}
                  >
                    今天 · {digest?.date || '2026-12-27'}
                  </span>
                </div>

                {/* Muse 开场提醒气泡 */}
                <div
                  style={{
                    alignSelf: 'flex-start',
                    maxWidth: '88%',
                    background: '#ffffff',
                    borderRadius: '0 10px 10px 10px',
                    padding: '7px 10px',
                    boxShadow: '0 1px 1.5px rgba(11,20,26,0.1)',
                    lineHeight: 1.5
                  }}
                >
                  <div>早安！今天的 5 篇深度专题已发布上线。点击下方任意蓝色链接，就能直接看完整九章专题 👇</div>
                  <div style={{ textAlign: 'right', fontSize: '10px', color: '#667781', marginTop: '2px' }}>
                    07:30
                  </div>
                </div>

                {/* 核心每日推送富媒体气泡（含 WhatsApp 自动抓取的头条杂志封面卡片！） */}
                <div
                  style={{
                    alignSelf: 'flex-start',
                    maxWidth: '94%',
                    background: '#ffffff',
                    borderRadius: '0 10px 10px 10px',
                    padding: '6px',
                    boxShadow: '0 1px 2px rgba(11,20,26,0.12)'
                  }}
                >
                  {/* WhatsApp Open Graph 富媒体链接卡片预览 */}
                  {leadArticle && (
                    <button
                      type="button"
                      onClick={() => handleOpenArticleInPhone(leadArticle.id)}
                      style={{
                        display: 'block',
                        width: '100%',
                        padding: 0,
                        border: 'none',
                        borderRadius: '7px',
                        overflow: 'hidden',
                        background: '#f5f6f6',
                        marginBottom: '8px',
                        textAlign: 'left',
                        cursor: 'pointer'
                      }}
                      title="点击预览在手机上打开这篇文章的效果"
                    >
                      <div style={{ height: '132px', overflow: 'hidden', position: 'relative' }}>
                        <img
                          src={resolveAssetUrl(leadArticle.coverImage)}
                          alt={leadArticle.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        <span
                          style={{
                            position: 'absolute',
                            top: '7px',
                            left: '7px',
                            background: 'rgba(14,14,17,0.72)',
                            color: '#f5f0e6',
                            fontSize: '9.5px',
                            padding: '2px 7px',
                            borderRadius: '4px'
                          }}
                        >
                          WhatsApp 链接封面预览 · 点我打开
                        </span>
                      </div>
                      <div style={{ padding: '7px 9px' }}>
                        <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#111b21', lineHeight: 1.35 }}>
                          {leadArticle.title}
                        </div>
                        <div
                          style={{
                            fontSize: '10.5px',
                            color: '#667781',
                            marginTop: '3px',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden'
                          }}
                        >
                          {leadArticle.whatsappHook || leadArticle.summary}
                        </div>
                        <div style={{ fontSize: '10px', color: '#8696a0', marginTop: '3px' }}>
                          {hostDisplay}
                        </div>
                      </div>
                    </button>
                  )}

                  {/* 完整每日五条摘要正文（所有链接均可点击跳转手机专题预览） */}
                  <div style={{ padding: '2px 5px 4px', fontSize: '12px' }}>
                    {(digest?.text || '').split('\n').map((line, i) =>
                      renderWhatsAppLine(line, i, handleOpenArticleInPhone)
                    )}
                    <div style={{ textAlign: 'right', fontSize: '10px', color: '#667781', marginTop: '4px' }}>
                      07:30
                    </div>
                  </div>
                </div>

                {/* 模拟读者在 WhatsApp 直接回复反馈 */}
                {simulatedReply && (
                  <>
                    <div
                      style={{
                        alignSelf: 'flex-end',
                        maxWidth: '84%',
                        background: '#d9fdd3',
                        borderRadius: '10px 0 10px 10px',
                        padding: '7px 10px',
                        boxShadow: '0 1px 1px rgba(11,20,26,0.1)',
                        lineHeight: 1.45
                      }}
                    >
                      <div>{simulatedReply}</div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'flex-end',
                          alignItems: 'center',
                          gap: '3px',
                          fontSize: '10px',
                          color: '#54656f',
                          marginTop: '2px'
                        }}
                      >
                        07:38 <CheckCheck size={13} color="#53bdeb" />
                      </div>
                    </div>
                    <div
                      style={{
                        alignSelf: 'flex-start',
                        maxWidth: '86%',
                        background: '#ffffff',
                        borderRadius: '0 10px 10px 10px',
                        padding: '7px 10px',
                        boxShadow: '0 1px 1px rgba(11,20,26,0.1)',
                        lineHeight: 1.45
                      }}
                    >
                      <div>收到！已记下你的偏好，明天策展时会继续强化这类交叉选题并为你保持 15% 的新领域惊喜。</div>
                      <div style={{ textAlign: 'right', fontSize: '10px', color: '#667781', marginTop: '2px' }}>
                        07:38
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* WhatsApp 底部输入栏 + 一键模拟回复体验 */}
              <div
                style={{
                  background: '#f0f2f5',
                  padding: '7px 10px 10px',
                  borderTop: '1px solid #e0e2e5',
                  flexShrink: 0
                }}
              >
                <div style={{ display: 'flex', gap: '5px', marginBottom: '6px', overflowX: 'auto' }}>
                  <button
                    type="button"
                    onClick={() => setSimulatedReply('今天第 1 篇太好看了，帮我点个赞！')}
                    style={{
                      border: '1px solid #d1d7db',
                      background: '#ffffff',
                      borderRadius: '999px',
                      padding: '2px 8px',
                      fontSize: '10.5px',
                      color: '#3b4a54',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    模拟回复：👍 第 1 篇很棒
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      leadArticle && handleOpenArticleInPhone(leadArticle.id)
                    }
                    style={{
                      border: '1px solid #075e54',
                      background: '#e7f8f5',
                      borderRadius: '999px',
                      padding: '2px 8px',
                      fontSize: '10.5px',
                      color: '#075e54',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    👆 点第 1 篇链接看手机页
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <div
                    style={{
                      flex: 1,
                      background: '#ffffff',
                      borderRadius: '999px',
                      padding: '6px 12px',
                      fontSize: '12px',
                      color: '#8696a0'
                    }}
                  >
                    发消息给 Muse（如：明天多看设计）
                  </div>
                  <div
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '50%',
                      background: '#00a884',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <Send size={13} />
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* 模式 2：在手机里点开 WhatsApp 链接后的真实深度专题页预览（实时同步当前选中的 6 种杂志风格！） */
            <>
              {/* 手机浏览器顶栏 */}
              <div
                style={{
                  padding: '6px 12px 9px',
                  borderBottom: '1px solid var(--border-hairline)',
                  background: 'var(--bg-surface)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  flexShrink: 0
                }}
              >
                <button
                  type="button"
                  onClick={() => setScreenMode('whatsapp')}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--accent-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  <ArrowLeft size={13} />
                  WhatsApp
                </button>
                <div
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    fontSize: '10.5px',
                    color: 'var(--ink-muted)',
                    background: 'var(--bg-subtle)',
                    padding: '3px 8px',
                    borderRadius: '999px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  🔒 {hostDisplay}/article/...
                </div>
                {activeArticle && (
                  <Link
                    to={`/article/${activeArticle.id}`}
                    title="全屏打开这篇专题"
                    style={{ color: 'var(--accent-primary)', display: 'inline-flex' }}
                  >
                    <ExternalLink size={13} />
                  </Link>
                )}
              </div>

              {/* 切换今天 5 篇里的任意一篇 */}
              <div
                style={{
                  display: 'flex',
                  gap: '4px',
                  padding: '6px 10px',
                  borderBottom: '1px solid var(--border-hairline)',
                  background: 'var(--bg-page)',
                  overflowX: 'auto',
                  flexShrink: 0
                }}
              >
                {dailyItems.map((it, idx) => (
                  <button
                    key={it.article.id}
                    type="button"
                    onClick={() => setPreviewArticleId(it.article.id)}
                    style={{
                      border: '1px solid var(--border-hairline)',
                      background:
                        activeArticle?.id === it.article.id
                          ? 'var(--accent-primary)'
                          : 'var(--bg-surface)',
                      color:
                        activeArticle?.id === it.article.id
                          ? 'var(--ink-inverse)'
                          : 'var(--ink-secondary)',
                      fontSize: '10px',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    0{idx + 1} {it.article.topic}
                  </button>
                ))}
              </div>

              {/* 手机内可上下滑动的真实杂志专题阅读流 */}
              {activeArticle && (
                <div
                  style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '14px 15px 24px',
                    background: 'var(--bg-page)',
                    color: 'var(--ink-primary)'
                  }}
                >
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: '11px',
                      letterSpacing: '0.14em',
                      textAlign: 'center',
                      paddingBottom: '8px',
                      marginBottom: '12px',
                      borderBottom: 'var(--masthead-border-bottom)',
                      color: 'var(--ink-muted)'
                    }}
                  >
                    晨刊 · FOLIO MUSE
                  </div>

                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '7px' }}>
                    <span className="kicker" style={{ fontSize: '10.5px' }}>
                      {activeArticle.topic}
                    </span>
                    <span className="epistemic-pill fact" style={{ fontSize: '9.5px' }}>
                      已证实事实
                    </span>
                    <span style={{ fontSize: '10px', color: 'var(--ink-muted)' }}>
                      {activeArticle.readingTimeMinutes} 分钟
                    </span>
                  </div>

                  <h4
                    style={{
                      margin: '0 0 8px',
                      fontFamily: 'var(--font-display)',
                      fontSize: '19px',
                      lineHeight: 1.28,
                      fontWeight: 600
                    }}
                  >
                    {activeArticle.title}
                  </h4>

                  <div
                    className="editorial-photo-frame"
                    style={{ aspectRatio: '16/10', marginBottom: '12px' }}
                  >
                    <img
                      src={resolveAssetUrl(activeArticle.coverImage)}
                      alt={activeArticle.title}
                      className="editorial-photo"
                    />
                  </div>

                  <div
                    style={{
                      padding: '9px 11px',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-hairline)',
                      borderTop: '2px solid var(--accent-primary)',
                      marginBottom: '14px',
                      fontSize: '12px',
                      lineHeight: 1.65,
                      color: 'var(--ink-secondary)'
                    }}
                  >
                    <div className="kicker" style={{ fontSize: '10px', marginBottom: '3px' }}>
                      01 核心摘要
                    </div>
                    {activeArticle.summary}
                  </div>

                  <div style={{ fontSize: '12.5px', lineHeight: 1.78, color: 'var(--ink-primary)', marginBottom: '14px' }}>
                    <div className="kicker" style={{ fontSize: '10px', marginBottom: '5px' }}>
                      02 到底发生了什么
                    </div>
                    <p style={{ margin: '0 0 10px' }}>{activeArticle.sections.whatHappened.lead}</p>
                  </div>

                  <div style={{ marginBottom: '14px' }}>
                    <div className="kicker" style={{ fontSize: '10px', marginBottom: '6px' }}>
                      03 完整来龙去脉（时间线）
                    </div>
                    <div className="editorial-timeline" style={{ paddingLeft: '14px', gap: '10px', marginTop: 0 }}>
                      {activeArticle.sections.timeline.slice(0, 3).map((nd, idx) => (
                        <div key={idx} className="timeline-node">
                          <span className="timeline-dot" style={{ left: '-19px', width: '9px', height: '9px' }} />
                          <div style={{ fontSize: '10px', color: 'var(--accent-primary)', fontFamily: 'var(--font-mono-base)' }}>
                            {nd.date}
                          </div>
                          <div style={{ fontSize: '12px', fontWeight: 600 }}>{nd.title}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid var(--border-hairline)' }}>
                    <Link to={`/article/${activeArticle.id}`} className="btn btn-primary btn-sm" style={{ fontSize: '11px' }}>
                      阅读完整九章专题
                    </Link>
                    <button
                      type="button"
                      className="btn btn-subtle btn-sm"
                      style={{ fontSize: '11px' }}
                      onClick={() => setScreenMode('whatsapp')}
                    >
                      返回聊天
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <p style={{ margin: 0, fontFamily: 'var(--font-ui)', fontSize: '0.76rem', color: 'var(--ink-muted)', textAlign: 'center', maxWidth: '370px' }}>
        提示：直接点击手机气泡里的任意一条蓝色专题链接，即可体验「从 WhatsApp 一键直达手机杂志专题」的完整流程；切换顶部六种风格时，手机阅读页也会同步变身。
      </p>
    </div>
  );
};
