import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AuthPageShell } from '../components/auth/AuthPageShell';
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton';
import {
  clearStoredGoogleRedirectTarget,
  getStoredGoogleRedirectTarget,
  type UserRole,
} from '../services/authService';
import { getPendingUpload } from '../features/video-typing/services/pendingUploadService';

function resolvePostAuthPath(target: string, role?: UserRole): string {
  return target === '/admin' && role !== 'admin' ? '/dashboard' : target;
}

export const LoginPage: React.FC = () => {
  const { user, isLoading, authError, clearAuthError, login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const pendingUpload = getPendingUpload();
  const explicitFrom = (location.state as { from?: string } | null)?.from;
  const storedRedirectTarget = getStoredGoogleRedirectTarget();
  const redirectTarget =
    explicitFrom && String(explicitFrom).startsWith('/')
      ? explicitFrom
      : storedRedirectTarget && storedRedirectTarget.startsWith('/')
        ? storedRedirectTarget
        : pendingUpload
          ? '/practice/video?tab=upload'
          : '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && user) {
      clearStoredGoogleRedirectTarget();
    }
  }, [isLoading, user]);

  if (!isLoading && user) {
    return <Navigate to={resolvePostAuthPath(redirectTarget, user.role)} replace />;
  }

  const visibleError = errorMessage || authError;
  const isBusy = submitting || googleSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    clearAuthError();

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const signedInUser = await login({
        email: email.trim(),
        password,
        rememberMe,
      });
      clearStoredGoogleRedirectTarget();
      navigate(resolvePostAuthPath(redirectTarget, signedInUser.role), { replace: true });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to sign in. Please check your credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    clearAuthError();
    setGoogleSubmitting(true);
    try {
      const signedInUser = await loginWithGoogle({
        rememberMe,
        returnTo: redirectTarget,
      });
      if (signedInUser) {
        clearStoredGoogleRedirectTarget();
        navigate(resolvePostAuthPath(redirectTarget, signedInUser.role), { replace: true });
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to sign in with Google. Please try again.'
      );
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <AuthPageShell
      mode="login"
      title="Welcome back"
      subtitle={
        pendingUpload
          ? 'Sign in to generate your transcript and launch interactive typing practice.'
          : 'Sign in to access your personal video library, transcripts, and typing progress.'
      }
      pendingUpload={pendingUpload}
      locationState={location.state}
    >
      {visibleError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 flex items-start gap-2.5 text-sm text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{visibleError}</span>
        </div>
      )}

      <div className="mb-5">
        <GoogleSignInButton
          onClick={() => void handleGoogleSignIn()}
          isLoading={googleSubmitting}
          disabled={isBusy}
          label="Continue with Google"
        />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4.5" noValidate>
        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
            className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={isBusy}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50/70 dark:bg-surface-dark text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 disabled:opacity-60"
            />
          </div>
        </div>

        <div className="space-y-1.5 mt-4">
          <label
            htmlFor="login-password"
            className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              disabled={isBusy}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full h-11 pl-10 pr-11 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50/70 dark:bg-surface-dark text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-1 rounded-lg transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="pt-4 pb-1 flex items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              disabled={isBusy}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-zinc-300 dark:border-zinc-600 text-brand-600 focus:ring-brand-500 bg-transparent"
            />
            <span>Keep me signed in in this browser</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={isBusy}
          className="w-full mt-2 h-11 px-4 rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 hover:from-brand-500 hover:to-brand-400 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-accent-glow"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>{pendingUpload ? 'Sign In & Start Transcription' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-zinc-200/80 dark:border-white/[0.07] flex flex-col gap-3 text-center">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          New to VocaLearn?{' '}
          <Link
            to="/register"
            state={location.state}
            className="font-semibold text-brand-600 dark:text-brand-400 hover:underline"
          >
            Create a free account
          </Link>
        </p>
        <Link
          to="/practice/video"
          className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-brand-500" />
          <span>Continue practicing as guest without signing in</span>
        </Link>
      </div>
    </AuthPageShell>
  );
};
