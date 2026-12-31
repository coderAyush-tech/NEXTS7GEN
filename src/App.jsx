import { HashRouter, Route, Routes } from 'react-router-dom';
import SiteLayout from './components/SiteLayout';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import AboutPage from './pages/AboutPage';
import { lazy, Suspense } from 'react';
import AdmissionPage from './pages/AdmissionPage';
import CoursesPage from './pages/CoursesPage';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';

const FeePage = lazy(() => import('./pages/FeePage'));
const PortalPage = lazy(() => import('./pages/PortalPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

function deferred(page) {
  return <Suspense fallback={<p className="site-container py-12" role="status">Loading portal…</p>}>{page}</Suspense>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <HashRouter>
          <Routes>
            <Route element={<SiteLayout />}>
              <Route index element={<HomePage />} />
              <Route path="courses" element={<CoursesPage />} />
              <Route path="about" element={<AboutPage />} />
              <Route path="fees/:paymentKey" element={deferred(<FeePage />)} />
              <Route path="admission" element={<AdmissionPage />} />
              <Route path="admin" element={deferred(<AdminPage />)} />
              <Route path="student-login" element={deferred(<PortalPage type="student" />)} />
              <Route path="teacher-login" element={deferred(<PortalPage type="teacher" />)} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </HashRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
