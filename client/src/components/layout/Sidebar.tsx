import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Video,
  Headphones,
  BookOpen,
  Award,
  Trophy,
  BarChart3,
  User,
  Settings,
  Bot,
  Mic,
  Check,
  X,
} from 'lucide-react';
import { useGuide } from '../../context/GuideContext';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
  badgeVariant?: 'primary' | 'soon' | 'ready';
  phase?: string;
}

const mainNavItems: NavItem[] = [
  {
    name: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
    phase: 'Foundation',
  },
  {
    name: 'Video Typing',
    href: '/practice/video',
    icon: Video,
    badge: 'Module 1',
    badgeVariant: 'primary',
    phase: 'Phase 3',
  },
  {
    name: 'Listening Practice',
    href: '/practice/listening',
    icon: Headphones,
    phase: 'Phase 7',
  },
  {
    name: 'Vocabulary Builder',
    href: '/vocabulary',
    icon: BookOpen,
    phase: 'Phase 8',
  },
  {
    name: 'Daily Challenges',
    href: '/challenges',
    icon: Award,
    phase: 'Phase 9',
  },
  {
    name: 'Leaderboard',
    href: '/leaderboard',
    icon: Trophy,
    phase: 'Phase 9',
  },
  {
    name: 'Analytics',
    href: '/analytics',
    icon: BarChart3,
    phase: 'Phase 6',
  },
];

const futureNavItems: NavItem[] = [
  {
    name: 'AI English Tutor',
    href: '/tutor',
    icon: Bot,
    badge: 'Phase 10',
    badgeVariant: 'soon',
  },
  {
    name: 'Speaking Practice',
    href: '/speaking',
    icon: Mic,
    badge: 'Phase 11',
    badgeVariant: 'soon',
  },
];

const bottomNavItems: NavItem[] = [
  {
    name: 'User Profile',
    href: '/profile',
    icon: User,
  },
  {
    name: 'Settings',
    href: '/settings',
    icon: Settings,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { hasVisited, markVisited } = useGuide();

  const handleNavClick = (href: string) => {
    markVisited(href);
    onCloseMobile();
  };

  const renderNavList = (items: NavItem[]) => (
    <ul className="space-y-1">
      {items.map((item) => {
        const Icon = item.icon;
        const visited = hasVisited(item.href);

        return (
          <li key={item.href}>
            <NavLink
              to={item.href}
              onClick={() => handleNavClick(item.href)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm shadow-brand-500/30'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex items-center gap-3 truncate">
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-transform group-hover:scale-110 ${
                        isActive
                          ? 'text-white'
                          : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200'
                      }`}
                    />
                    <span className="truncate">{item.name}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                    {/* Visited tick mark */}
                    {visited && (
                      <span
                        className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold ${
                          isActive
                            ? 'bg-white/25 text-white'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400'
                        }`}
                        title="Visited destination"
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}

                    {/* Badge */}
                    {item.badge && (
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md ${
                          item.badgeVariant === 'primary'
                            ? isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                </>
              )}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-surface-dark border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:h-[calc(100vh-4rem)] ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Mobile Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800 lg:hidden">
          <span className="font-bold text-slate-800 dark:text-white">Navigation</span>
          <button
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable nav items */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
          <div>
            <div className="px-3 mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">
              <span>Core Learning</span>
              <span>Roadmap</span>
            </div>
            {renderNavList(mainNavItems)}
          </div>

          <div>
            <div className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">
              Future Modules
            </div>
            {renderNavList(futureNavItems)}
          </div>
        </div>

        {/* Bottom account items */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-surface-darker/40">
          <div className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">
            Account & System
          </div>
          {renderNavList(bottomNavItems)}
        </div>
      </aside>
    </>
  );
};

