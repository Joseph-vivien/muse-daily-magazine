import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { ThemeProvider } from '@/context/ThemeContext';
import { ArchivePage } from '@/pages/ArchivePage';
import { ArticlePage } from '@/pages/ArticlePage';
import { HomePage } from '@/pages/HomePage';
import { InterestsPage } from '@/pages/InterestsPage';
import { StudioPage } from '@/pages/StudioPage';
import { ThemePreviewPage } from '@/pages/ThemePreviewPage';

const routerBasename = (import.meta.env.BASE_URL || '/').replace(/\/$/, '') || '/';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, message: error?.message || '页面渲染出现异常' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '48px 20px', maxWidth: '480px', margin: '0 auto', textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 10px', fontSize: '1.25rem' }}>页面加载遇到一点小状况</h2>
          <p style={{ margin: '0 0 18px', fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
            {this.state.message}
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => window.location.reload()}
            >
              重新刷新
            </button>
            <a href={import.meta.env.BASE_URL || '/'} className="btn btn-subtle btn-sm">
              返回首页
            </a>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <BrowserRouter basename={routerBasename}>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/edition/:date" element={<HomePage />} />
              <Route path="/article/:id" element={<ArticlePage />} />
              <Route path="/archive" element={<ArchivePage />} />
              <Route path="/themes" element={<ThemePreviewPage />} />
              <Route path="/interests" element={<InterestsPage />} />
              <Route path="/studio" element={<StudioPage />} />
              <Route path="*" element={<HomePage />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </ThemeProvider>
    </AppErrorBoundary>
  );
};

export default App;
