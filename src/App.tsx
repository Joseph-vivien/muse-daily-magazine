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

export const App: React.FC = () => {
  return (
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
  );
};

export default App;
