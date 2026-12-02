import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { GuideProvider } from './context/GuideContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { RequireAdmin } from './components/common/RouteGuards';
import { AppLayout } from './components/layout/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { PracticePlaceholderPage } from './pages/PracticePlaceholderPage';
import { VideoTypingPage } from './features/video-typing/pages/VideoTypingPage';
import { NotFoundPage } from './pages/NotFoundPage';

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <GuideProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/features" element={<LandingPage />} />
                <Route path="/pricing" element={<LandingPage />} />
                <Route path="/about" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Workspace & Protected Routes */}
                <Route element={<AppLayout />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/practice/video" element={<VideoTypingPage />} />
                  <Route path="/practice/listening" element={<PracticePlaceholderPage />} />
                  <Route path="/vocabulary" element={<PracticePlaceholderPage />} />
                  <Route path="/challenges" element={<PracticePlaceholderPage />} />
                  <Route path="/leaderboard" element={<PracticePlaceholderPage />} />
                  <Route path="/analytics" element={<PracticePlaceholderPage />} />
                  <Route path="/tutor" element={<PracticePlaceholderPage />} />
                  <Route path="/speaking" element={<PracticePlaceholderPage />} />
                  <Route path="/profile" element={<PracticePlaceholderPage />} />
                  <Route path="/settings" element={<PracticePlaceholderPage />} />
                  <Route
                    path="/admin"
                    element={
                      <RequireAdmin>
                        <AdminDashboardPage />
                      </RequireAdmin>
                    }
                  />
                </Route>

                {/* Fallbacks */}
                <Route path="/app" element={<Navigate to="/dashboard" replace />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </BrowserRouter>
          </GuideProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default App;
