import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export function normalizeOrigin(origin: string): string {
  const cleaned = origin
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
    .replace(/\/+$/, '');
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      return new URL(cleaned).origin;
    } catch {
      return cleaned;
    }
  }
  return cleaned;
}

export function normalizeApiPrefix(rawPrefix?: string): string {
  const cleaned = (rawPrefix || '').trim().replace(/^\/+|\/+$/g, '');
  return cleaned ? `/${cleaned}` : '/api';
}

export function parseAllowedOrigins(nodeEnv: string, clientUrl: string, rawOrigins: string): string[] {
  const configured = rawOrigins
    .split(',')
    .map((o) => normalizeOrigin(o))
    .filter((o) => o.length > 0);

  const normalizedClient = normalizeOrigin(clientUrl);
  const origins = new Set<string>(configured);

  if (normalizedClient) {
    origins.add(normalizedClient);
  }

  // Only allow localhost dev origins automatically outside production
  if (nodeEnv !== 'production') {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
  }

  return Array.from(origins);
}

const nodeEnv = process.env.NODE_ENV || 'development';
const clientUrl = process.env.CLIENT_URL || (nodeEnv === 'production' ? '' : 'http://localhost:5173');

export const config = {
  host: (process.env.HOST || '0.0.0.0').trim(),
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv,
  isProduction: nodeEnv === 'production',
  clientUrl,
  apiPrefix: normalizeApiPrefix(process.env.API_PREFIX),
  trustProxy: process.env.TRUST_PROXY === 'true' || nodeEnv === 'production',
  requestTimeoutMs: Math.max(30_000, parseInt(process.env.REQUEST_TIMEOUT_MS || '180000', 10)),
  allowedOrigins: parseAllowedOrigins(
    nodeEnv,
    clientUrl,
    process.env.ALLOWED_ORIGINS || ''
  ),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
  geminiFallbackModel: process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  groqApiKey: process.env.GROQ_API_KEY || '',
  maxUploadSizeMb: Math.max(1, parseInt(process.env.MAX_UPLOAD_SIZE_MB || '100', 10)),
  uploadTempDir: path.resolve(process.cwd(), process.env.UPLOAD_TEMP_DIR || 'temp_uploads'),
  uploadTtlMinutes: Math.max(15, parseInt(process.env.UPLOAD_TTL_MINUTES || '1440', 10)),
  ffmpegPath: (process.env.FFMPEG_PATH || '').trim(),
  uploadTokenSecret:
    (process.env.UPLOAD_TOKEN_SECRET || '').trim() || crypto.randomBytes(32).toString('hex'),
  rateLimitWindowMs: Math.max(10_000, parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10)),
  rateLimitMaxRequests: Math.max(10, parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '300', 10)),
  uploadRateLimitMax: Math.max(3, parseInt(process.env.UPLOAD_RATE_LIMIT_MAX || '25', 10)),
  serveClientDist: process.env.SERVE_CLIENT_DIST === 'true',
} as const;

/**
 * Redacts potential API keys, bearer tokens, and connection strings from log/error text.
 */
export function redactSecrets(input: string): string {
  if (!input) return input;
  return input
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_GEMINI_KEY]')
    .replace(/sk-[0-9A-Za-z\-_]{16,}/g, '[REDACTED_API_KEY]')
    .replace(/gsk_[0-9A-Za-z\-_]{16,}/g, '[REDACTED_GROQ_KEY]')
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, '$1[REDACTED_TOKEN]')
    .replace(/(mongodb(?:\+srv)?:\/\/)[^@\s]+@/gi, '$1[REDACTED_CREDENTIALS]@');
}
