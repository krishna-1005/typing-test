/**
 * VocaLearn — Firebase Authentication Configuration
 * Uses Firebase Authentication ONLY (no Firestore, no Realtime Database).
 * Reads public client SDK values cleanly from Vite `VITE_FIREBASE_*` env variables.
 */

import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY || '').trim(),
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim(),
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
  appId: (import.meta.env.VITE_FIREBASE_APP_ID || '').trim(),
};

function isConfiguredValue(val: string): boolean {
  if (!val) return false;
  const lower = val.toLowerCase();
  return !lower.startsWith('your_') && !lower.includes('placeholder');
}

export function isFirebaseConfigured(): boolean {
  return (
    isConfiguredValue(firebaseConfig.apiKey) &&
    isConfiguredValue(firebaseConfig.authDomain) &&
    isConfiguredValue(firebaseConfig.projectId) &&
    isConfiguredValue(firebaseConfig.appId)
  );
}

let cachedAuth: Auth | null = null;

/**
 * Lazily returns Firebase Auth instance when running in a browser with valid config.
 * Never throws during SSR tests or when unauthenticated guests use VocaLearn without Firebase env vars.
 */
export function getFirebaseAuth(): Auth | null {
  if (typeof window === 'undefined' || !isFirebaseConfigured()) {
    return null;
  }

  if (cachedAuth) {
    return cachedAuth;
  }

  const app: FirebaseApp =
    getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  cachedAuth = getAuth(app);
  return cachedAuth;
}

const DEV_ADMIN_EMAIL = (import.meta.env.VITE_DEV_ADMIN_EMAIL || '').trim().toLowerCase();

/**
 * Development-only admin gate configuration.
 *
 * SECURITY NOTE:
 * In a client-only Firebase Auth setup without a backend Admin SDK verifying Firebase ID tokens
 * and Custom Claims (`admin: true`), checking an admin email in frontend bundle environment
 * variables is strictly intended for local/portfolio demos and is NOT secure for a publicly
 * deployed multi-user admin dashboard. Admin role status is NEVER read from or stored in localStorage.
 */
export function isDevAdminModeActive(): boolean {
  return (
    Boolean(DEV_ADMIN_EMAIL) &&
    (Boolean(import.meta.env.DEV) || import.meta.env.VITE_ENABLE_DEV_ADMIN === 'true')
  );
}

export function resolveDevUserRole(
  email: string | null | undefined,
  overrideConfiguredEmail?: string
): 'user' | 'admin' {
  const normalizedUserEmail = (email || '').trim().toLowerCase();
  if (!normalizedUserEmail) return 'user';

  if (overrideConfiguredEmail !== undefined) {
    const normalizedOverride = overrideConfiguredEmail.trim().toLowerCase();
    return Boolean(normalizedOverride) && normalizedUserEmail === normalizedOverride
      ? 'admin'
      : 'user';
  }

  if (!isDevAdminModeActive()) {
    return 'user';
  }

  return normalizedUserEmail === DEV_ADMIN_EMAIL ? 'admin' : 'user';
}

