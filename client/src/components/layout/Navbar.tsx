import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Menu,
  User,
  Compass,
  Shield,
  LogOut,
  Settings,
  ChevronDown,
  LayoutDashboard,
} from 'lucide-react';
import { ThemeToggle } from '../common/ThemeToggle';
import { VocaLearnLogo } from '../common/VocaLearnLogo';
import { useGuide } from '../../context/GuideContext';
import { useAuth } from '../../context/AuthContext';

interface NavbarProps {
  onToggleSidebar: () => void;
  apiStatus: 'online' | 'offline' | 'checking';
}

export const Navbar: React.FC<NavbarProps> = ({ onToggleSidebar, apiStatus }) => {
  const { toggleGuide, completedStepsCount, steps } = useGuide();
  const { user, isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const navigate = useNavigate();

  const totalSteps = steps.length;
  const completedSteps = completedStepsCount;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen || typeof document === 'undefined') return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/85 dark:bg-surface-darker/85 backdrop-blur-xl border-b border-zinc-200/80 dark:border-white/[0.07] px-4 lg:px-6 flex items-center justify-between transition-colors">
      {/* Left: Mobile Sidebar Trigger + Brand */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <Link to="/" className="group focus:outline-none">
          <VocaLearnLogo size="md" showTagline />
        </Link>
      </div>

      {/* Right: Engine status pill + Guide Me + Theme Toggle + Auth / Account Controls */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* API Engine Status */}
        <div
          className={`hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors ${
            apiStatus === 'online'
              ? 'bg-emerald-500/[0.07] text-emerald-700 border-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/20'
              : apiStatus === 'offline'
                ? 'bg-rose-500/[0.07] text-rose-700 border-rose-500/20 dark:text-rose-300'
                : 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-white/[0.04] dark:text-zinc-400 dark:border-white/[0.08]'
          }`}
          title="ASR & Video Processing Engine Status"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              apiStatus === 'online'
                ? 'bg-emerald-500'
                : apiStatus === 'offline'
                  ? 'bg-rose-500'
                  : 'bg-amber-400 animate-pulse'
            }`}
          />
          <span>
            {apiStatus === 'online'
              ? 'Engine Ready'
              : apiStatus === 'offline'
                ? 'Engine Offline'
                : 'Checking Engine'}
          </span>
        </div>

        {/* Admin badge shortcut (visible exclusively for admin role) */}
        {isAdmin && (
          <Link
            to="/admin"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 transition-colors"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Admin</span>
          </Link>
        )}

        {/* Guide Me Trigger */}
        <button
          type="button"
          onClick={toggleGuide}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border border-zinc-200/90 dark:border-white/[0.09] bg-zinc-50 dark:bg-white/[0.04] text-zinc-700 dark:text-zinc-200 hover:border-brand-500/40 hover:text-brand-700 dark:hover:text-brand-300 transition-all"
          title="Open Guided Onboarding & Architecture Review"
        >
          <Compass className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
          <span className="hidden sm:inline">Guide Me</span>
          <span className="px-1.5 py-0.5 text-[10px] font-mono tabular-nums rounded-md bg-brand-600 text-white">
            {completedSteps}/{totalSteps}
          </span>
        </button>

        {/* Theme Switcher */}
        <ThemeToggle />

        {/* Account Controls */}
        {isLoading ? (
          <div className="w-24 h-8 rounded-xl bg-zinc-100 dark:bg-white/[0.05] animate-pulse" />
        ) : isAuthenticated && user ? (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-white/[0.03] hover:border-zinc-300 dark:hover:border-white/[0.15] transition-colors"
              title={`Signed in as ${user.name}`}
            >
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-lg object-cover"
                />
              ) : (
                <span className="w-7 h-7 rounded-lg bg-brand-600/15 dark:bg-brand-500/20 text-brand-700 dark:text-brand-300 flex items-center justify-center text-xs font-bold uppercase">
                  {user.name.slice(0, 1)}
                </span>
              )}
              <span className="hidden md:inline text-xs font-semibold text-zinc-800 dark:text-zinc-200 max-w-[110px] truncate">
                {user.name}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-zinc-200 dark:border-slate-800 shadow-xl py-2 z-50"
              >
                <div className="px-4 py-2 border-b border-zinc-100 dark:border-slate-800">
                  <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-slate-400 truncate">
                    {user.email}
                  </p>
                </div>

                <Link
                  to="/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-zinc-700 dark:text-slate-200 hover:bg-zinc-100 dark:hover:bg-slate-800"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Dashboard</span>
                </Link>

                <Link
                  to="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-zinc-700 dark:text-slate-200 hover:bg-zinc-100 dark:hover:bg-slate-800"
                >
                  <User className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Profile</span>
                </Link>

                <Link
                  to="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-zinc-700 dark:text-slate-200 hover:bg-zinc-100 dark:hover:bg-slate-800"
                >
                  <Settings className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Settings</span>
                </Link>

                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-500/10"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Admin Dashboard</span>
                  </Link>
                )}

                <div className="my-1 border-t border-zinc-100 dark:border-slate-800" />

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-left"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <Link
              to="/login"
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="hidden sm:inline-flex px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-brand-600 hover:bg-brand-700 text-white shadow-sm transition-colors"
            >
              Get Started
            </Link>
          </div>
        )}
      </div>
    </header>
  );
};
