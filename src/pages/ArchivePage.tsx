import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar } from 'lucide-react';
import { api, type EditionSummary } from '@/lib/api';
import { EditorialImage } from '@/components/EditorialImage';

export const ArchivePage: React.FC = () => {
  const [editions, setEditions] = useState<EditionSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getEditions()
      .then((res) => setEditions(res.editions))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ padding: '14px 0 28px' }}>
      <header className="edition-header-bar" style={{ paddingTop: 0 }}>
        <div className="edition-heading-block">
          <div className="kicker">历史日报归档</div>
          <h2>往期精选合集</h2>
          <p className="edition-editorial-note">
            每一期精选均按日期永久保存，点击任意一期即可回到当日完整版面。
          </p>
        </div>
        <Link to="/studio" className="btn btn-subtle btn-sm" style={{ alignSelf: 'flex-start' }}>
          导入新期内容
        </Link>
      </header>

      {loading ? (
        <div style={{ padding: '3rem 0', textAlign: 'center', color: 'var(--ink-muted)' }}>正在读取历史日报……</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', marginTop: '2rem' }}>
          {editions.map((ed) => (
            <section
              key={ed.date}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 320px) minmax(0, 1fr)',
                gap: '2rem',
                paddingBottom: '2rem',
                borderBottom: '1px solid var(--border-hairline)',
                alignItems: 'center'
              }}
              className="archive-issue-row"
            >
              {ed.leadArticle && (
                <Link
                  to={`/edition/${ed.date}`}
                  className="editorial-photo-frame"
                  style={{ aspectRatio: '16 / 10' }}
                >
                  <EditorialImage
                    src={ed.leadArticle.coverImage}
                    alt={ed.leadArticle.title}
                    topic={ed.leadArticle.topic}
                    loading="lazy"
                  />
                </Link>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                  <span className="kicker">
                    <Calendar size={13} />
                    {ed.date} · NO. {String(ed.issueNumber).padStart(3, '0')}
                  </span>
                  {ed.isDemo && <span className="demo-ribbon">演示期号</span>}
                  <span className="bucket-badge">精选 {ed.articleCount} 篇</span>
                </div>

                <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.5rem', lineHeight: 1.28 }}>
                  <Link to={`/edition/${ed.date}`}>{ed.title}</Link>
                </h3>

                <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--ink-secondary)' }}>
                  {ed.editorialNote}
                </p>

                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {ed.topics.map((t) => (
                    <span key={t} className="bucket-badge">
                      {t}
                    </span>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', paddingTop: '0.4rem' }}>
                  <Link to={`/edition/${ed.date}`} className="btn btn-primary btn-sm">
                    翻阅本期精选
                    <ArrowRight size={14} />
                  </Link>
                  {ed.leadArticle && (
                    <Link to={`/article/${ed.leadArticle.id}`} className="btn btn-subtle btn-sm">
                      直读本期封面专题
                    </Link>
                  )}
                  <Link to={`/studio?date=${ed.date}`} className="btn btn-ghost btn-sm">
                    导出本期 WhatsApp 摘要
                  </Link>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

      <style>{`
        @media (max-width: 780px) {
          .archive-issue-row {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
};
