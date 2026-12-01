import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { Footer } from './Footer';
import { GuideDrawer } from './GuideDrawer';
import { healthService } from '../../services/healthService';

export const AppLayout: React.FC = () => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState<'online' | 'offline' | 'checking'>('checking');
  const location = useLocation();
  const isVideoStudioRoute = location.pathname.startsWith('/practice/video');

  useEffect(() => {
    let mounted = true;
    const checkHealth = async () => {
      try {
        await healthService.getHealth();
        if (mounted) setApiStatus('online');
      } catch {
        if (mounted) setApiStatus('offline');
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div
      className={`${
        isVideoStudioRoute ? 'min-h-[100dvh] md:h-[100dvh] md:overflow-hidden' : 'min-h-screen'
      } flex flex-col bg-surface-light dark:bg-surface-darker text-zinc-950 dark:text-zinc-100 transition-colors`}
    >
      <Navbar
        onToggleSidebar={() => setMobileSidebarOpen((prev) => !prev)}
        apiStatus={apiStatus}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <div
          className={`flex-1 flex flex-col min-w-0 ${
            isVideoStudioRoute ? 'min-h-0 md:overflow-y-auto' : ''
          }`}
        >
          <main
            className={`flex-1 w-full mx-auto animate-fadeSlideUp ${
              isVideoStudioRoute
                ? 'p-2.5 sm:p-3.5 lg:px-5 lg:py-2.5 max-w-[1600px] md:min-h-0 flex flex-col'
                : 'p-4 sm:p-6 lg:p-8 max-w-7xl'
            }`}
          >
            <Outlet />
          </main>
          {!isVideoStudioRoute && <Footer />}
        </div>
      </div>

      {/* Step-by-Step Guide & Review Drawer */}
      <GuideDrawer />
    </div>
  );
};
