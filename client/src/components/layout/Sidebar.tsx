import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Video,
  Headphones,
  BookOpen,
  Award,
  BarChart2,
  Settings,
  User,
  Mic,
  Bot,
  Trophy,
  X,
  Check,
  Shield,
  LogIn,
  LogOut,
} from 'lucide-react';
import { useGuide } from '../../context/GuideContext';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  name: string;
  path: string;
  icon: React.ElementType;
  badge?: string;
  badgeVariant?: 'primary' | 'neutral';
  moduleKey: string;
}

const mainNavItems: NavItem[] = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, moduleKey: 'dashboard' },
  {
    name: 'Video Typing',
    path: '/practice/video',
    icon: Video,
    badge: 'Live',
    badgeVariant: 'primary',
    moduleKey: 'video-typing',
  },
  { name: 'Analytics', path: '/analytics', icon: BarChart2, moduleKey: 'analytics' },
  { name: 'Listening', path: '/practice/listening', icon: Headphones, badge: 'Soon', badgeVariant: 'neutral', moduleKey: 'listening' },
  { name: 'Vocabulary', path: '/vocabulary', icon: BookOpen, badge: 'Soon', badgeVariant: 'neutral', moduleKey: 'vocabulary' },
  { name: 'Speaking', path: '/speaking', icon: Mic, badge: 'Soon', badgeVariant: 'neutral', moduleKey: 'speaking' },
];

const futureNavItems: NavItem[] = [
  { name: 'Challenges', path: '/challenges', icon: Award, badge: 'Soon', badgeVariant: 'neutral', moduleKey: 'challenges' },
  { name: 'Leaderboard', path: '/leaderboard', icon: Trophy, badge: 'Soon', badgeVariant: 'neutral', moduleKey: 'leaderboard' },
  { name: 'AI Tutor', path: '/tutor', icon: Bot, badge: 'Soon', badgeVariant: 'neutral', moduleKey: 'tutor' },
];

const bottomNavItems: NavItem[] = [
  { name: 'Profile', path: '/profile', icon: User, moduleKey: 'profile' },
  { name: 'Settings', path: '/settings', icon: Settings, moduleKey: 'settings' },
];

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { hasVisited } = useGuide();
  const { isAuthenticated, isAdmin, logout } = useAuth();

  const visibleMainNavItems: NavItem[] = isAdmin
    ? [
        ...mainNavItems,
        {
          name: 'Admin Dashboard',
          path: '/admin',
          icon: Shield,
          badge: 'Admin',
          badgeVariant: 'primary',
          moduleKey: 'admin',
        },
      ]
    : mainNavItems;

  const renderNavList = (items: NavItem[]) => (
    <ul className="space-y-1">
      {items.map((item) => {
        const Icon = item.icon;
        const visited = hasVisited(item.path);

        return (
          <li key={item.path}>
            <NavLink
              to={item.path}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `group flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05] hover:text-zinc-950 dark:hover:text-zinc-100'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive
                          ? 'text-white'
                          : 'text-zinc-400 dark:text-zinc-500 group-hover:text-brand-600 dark:group-hover:text-brand-400'
                      }`}
                    />
                    <span className="truncate">{item.name}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Visited tick mark */}
                    {visited && (
                      <span
                        title="Visited destination"
                        className={`w-4 h-4 rounded-full flex items-center justify-center ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}

                    {/* Badge */}
                    {item.badge && (
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-md ${
                          item.badgeVariant === 'primary'
                            ? isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-brand-500/12 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300'
                            : isActive
                              ? 'bg-white/15 text-white/90'
                              : 'bg-zinc-100 text-zinc-500 dark:bg-white/[0.06] dark:text-zinc-400'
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
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-surface-dark border-r border-zinc-200/80 dark:border-white/[0.07] flex flex-col justify-between transition-transform duration-200 ease-out lg:translate-x-0 lg:static lg:h-[calc(100vh-4rem)] ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Mobile Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-200/80 dark:border-white/[0.07] lg:hidden">
          <span className="text-sm font-bold tracking-tight text-zinc-900 dark:text-white">
            Workspace Menu
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable nav items */}
        <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
          <div>
            <div className="px-3 mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
              <span>Practice Studio</span>
              <span>Active</span>
            </div>
            {renderNavList(visibleMainNavItems)}
          </div>

          <div>
            <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
              Upcoming Modules
            </div>
            {renderNavList(futureNavItems)}
          </div>
        </div>

        {/* Bottom account items */}
        <div className="p-3.5 border-t border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50/60 dark:bg-white/[0.015] space-y-2">
          <div className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
            Workspace
          </div>
          {renderNavList(bottomNavItems)}

          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                void logout();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Sign Out</span>
            </button>
          ) : (
            <NavLink
              to="/login"
              onClick={onCloseMobile}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold text-brand-600 dark:text-brand-400 hover:bg-brand-500/10 transition-colors"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>Login / Sign Up</span>
            </NavLink>
          )}
        </div>
      </aside>
    </>
  );
};
