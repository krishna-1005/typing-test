/**
 * Normalizes `VITE_API_URL` cleanly so callers can supply either:
 * - Default local proxy: `/api` (or unset)
 * - Cross-origin Render base URL without path: `https://vocalearn-tb0w.onrender.com`
 * - Cross-origin Render API URL with `/api`: `https://vocalearn-tb0w.onrender.com/api`
 */
export function normalizeApiBaseUrl(rawUrl?: string): string {
  let cleaned = (rawUrl || '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
    .replace(/\/+$/, '');

  if (!cleaned) {
    return '/api';
  }

  // Handle hostnames entered without protocol (e.g. "vocalearn-tb0w.onrender.com")
  if (!cleaned.startsWith('/') && !/^https?:\/\//i.test(cleaned) && cleaned.includes('.')) {
    cleaned = `https://${cleaned}`;
  }

  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      if (!parsed.pathname || parsed.pathname === '/') {
        return `${cleaned}/api`;
      }
      return cleaned;
    } catch {
      return cleaned;
    }
  }

  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

const BASE_URL = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);

/**
 * Resolves an API endpoint path against `VITE_API_URL` cleanly in both
 * local proxy (`/api`) and cross-origin production deployments without duplicating `/api`.
 */
export function resolveApiUrl(endpoint: string): string {
  let cleanEndpoint = endpoint.replace(/^\/+/, '');
  if (/(?:^|\/)api$/i.test(BASE_URL) && /^api(?:\/|$)/i.test(cleanEndpoint)) {
    cleanEndpoint = cleanEndpoint.replace(/^api\/?/i, '');
  }
  return cleanEndpoint ? `${BASE_URL}/${cleanEndpoint}` : BASE_URL;
}

/**
 * Resolves a backend-served media path (e.g. `/api/transcribe/video/...`)
 * against an absolute `VITE_API_URL` origin when frontend and API run on separate domains.
 */
export function resolveMediaUrl(mediaUrl: string): string {
  if (!mediaUrl) return mediaUrl;
  if (/^https?:\/\//i.test(mediaUrl) || mediaUrl.startsWith('blob:') || mediaUrl.startsWith('data:')) {
    return mediaUrl;
  }

  if (mediaUrl.startsWith('/api/') && /^https?:\/\//i.test(BASE_URL)) {
    const cleanEndpoint = mediaUrl.slice('/api/'.length);
    return `${BASE_URL}/${cleanEndpoint}`;
  }

  return mediaUrl;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function apiClient<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const url = resolveApiUrl(endpoint);
  const method = (options?.method || 'GET').toUpperCase();

  const headers = new Headers(options?.headers);
  const isFormData = typeof FormData !== 'undefined' && options?.body instanceof FormData;
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    method,
    headers,
  });

  if (!response.ok) {
    let errorMessage = `HTTP Error ${response.status}: ${response.statusText}`;
    let errorCode: string | undefined;
    try {
      const errorJson = (await response.json()) as {
        error?: string;
        message?: string;
        code?: string;
      };
      if (errorJson.error) {
        errorMessage = errorJson.error;
      } else if (errorJson.message) {
        errorMessage = errorJson.message;
      }
      if (errorJson.code) {
        errorCode = errorJson.code;
      }
    } catch {
      // Ignored if response is not JSON
    }
    throw new ApiError(errorMessage, response.status, errorCode);
  }

  return response.json() as Promise<T>;
}
