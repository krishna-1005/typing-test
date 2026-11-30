import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { GuideDrawer } from './GuideDrawer';
import { Footer } from './Footer';
import { healthService } from '../../services/healthService';
import type { ApiHealthResponse } from '../../types';
import { useGuide } from '../../context/GuideContext';

export const AppLayout: React.FC = () => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [health, setHealth] = useState<ApiHealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const { markVisited } = useGuide();
  const location = useLocation();

  // Automatically mark visited route on location change
  useEffect(() => {
    markVisited(location.pathname);
  }, [location.pathname, markVisited]);

  // Initial and periodic health check
  useEffect(() => {
    let isMounted = true;

    const checkHealth = async () => {
      try {
        const data = await healthService.getHealth();
        if (isMounted) {
          setHealth(data);
          setHealthLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          console.warn('Backend API connection check failed:', err);
          setHealth(null);
          setHealthLoading(false);
        }
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 30000); // Poll every 30 seconds

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-surface-light dark:bg-surface-darker text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar
        onToggleMobileSidebar={() => setMobileSidebarOpen((prev) => !prev)}
        health={health}
        healthLoading={healthLoading}
      />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <main className="flex-1 overflow-y-auto flex flex-col justify-between">
          <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
            <Outlet />
          </div>
          <Footer />
        </main>
      </div>

      <GuideDrawer />
    </div>
  );
};
