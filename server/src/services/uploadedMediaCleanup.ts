/**
 * VocaLearn — Uploaded Media Cleanup & Ownership Token Utility
 * Safely validates upload ownership tokens, temp-directory boundaries, and TTL expiration
 * before deleting user-uploaded videos and associated extracted audio/temp files.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface DeleteUploadedMediaResult {
  success: boolean;
  deleted: boolean;
  alreadyRemoved?: boolean;
  removedFiles: string[];
  statusCode: number;
  error?: string;
}

export interface DeleteUploadedMediaOptions {
  deleteToken?: string;
  tokenSecret?: string;
  requireToken?: boolean;
}

/**
 * Generates an HMAC-SHA256 ownership token scoped to an uploaded video filename.
 */
export function generateUploadDeleteToken(videoFilename: string, secret: string): string {
  const safeName = path.basename(videoFilename.trim());
  return crypto.createHmac('sha256', secret).update(safeName).digest('hex');
}

/**
 * Constant-time HMAC verification for an uploaded video ownership token.
 */
export function verifyUploadDeleteToken(
  videoFilename: string,
  candidateToken: string,
  secret: string
): boolean {
  if (!candidateToken || typeof candidateToken !== 'string') {
    return false;
  }
  const expected = generateUploadDeleteToken(videoFilename, secret);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const candidateBuf = Buffer.from(candidateToken.trim(), 'utf8');
  if (expectedBuf.length !== candidateBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

/**
 * Validates that `rawVideoId` refers strictly to a user-uploaded temporary video
 * inside `uploadTempDir`, enforces HMAC ownership verification when configured/present,
 * and deletes the video along with any matching extracted audio files.
 */
export function deleteUploadedMediaFiles(
  rawVideoId: string,
  uploadTempDir: string,
  options: DeleteUploadedMediaOptions = {}
): DeleteUploadedMediaResult {
  const trimmed = typeof rawVideoId === 'string' ? rawVideoId.trim() : '';
  const safeFilename = path.basename(trimmed);

  if (!trimmed || safeFilename !== trimmed || trimmed.includes('..')) {
    return {
      success: false,
      deleted: false,
      removedFiles: [],
      statusCode: 400,
      error: 'INVALID_VIDEO_ID: Invalid uploaded video identifier.',
    };
  }

  // Only allow deletion of user-uploaded files created by upload/extract endpoints (`video-*`)
  if (!safeFilename.startsWith('video-')) {
    return {
      success: false,
      deleted: false,
      removedFiles: [],
      statusCode: 403,
      error: 'FORBIDDEN_DELETE: Only user-uploaded video files can be deleted.',
    };
  }

  const { deleteToken, tokenSecret, requireToken = false } = options;
  if (tokenSecret && (requireToken || (typeof deleteToken === 'string' && deleteToken.trim().length > 0))) {
    if (!deleteToken || !verifyUploadDeleteToken(safeFilename, deleteToken, tokenSecret)) {
      return {
        success: false,
        deleted: false,
        removedFiles: [],
        statusCode: 403,
        error: 'FORBIDDEN_DELETE: Missing or invalid upload ownership token.',
      };
    }
  }

  const resolvedBaseDir = path.resolve(uploadTempDir);
  const resolvedVideoPath = path.resolve(resolvedBaseDir, safeFilename);
  if (!resolvedVideoPath.startsWith(resolvedBaseDir + path.sep)) {
    return {
      success: false,
      deleted: false,
      removedFiles: [],
      statusCode: 403,
      error: 'FORBIDDEN_DELETE: Path resolves outside temporary upload storage.',
    };
  }

  const removedFiles: string[] = [];

  try {
    if (fs.existsSync(resolvedVideoPath)) {
      fs.unlinkSync(resolvedVideoPath);
      removedFiles.push(safeFilename);
    }

    // Remove any leftover extracted audio (`<stem>_audio_*.mp3`) or sibling temp files
    const stem = path.basename(safeFilename, path.extname(safeFilename));
    if (stem && fs.existsSync(resolvedBaseDir)) {
      const entries = fs.readdirSync(resolvedBaseDir);
      for (const entry of entries) {
        if (entry === safeFilename) continue;
        if (entry.startsWith(`${stem}_audio_`) || entry.startsWith(`${stem}.`)) {
          const siblingPath = path.resolve(resolvedBaseDir, entry);
          if (siblingPath.startsWith(resolvedBaseDir + path.sep) && fs.existsSync(siblingPath)) {
            fs.unlinkSync(siblingPath);
            removedFiles.push(entry);
          }
        }
      }
    }

    return {
      success: true,
      deleted: removedFiles.length > 0,
      alreadyRemoved: removedFiles.length === 0,
      removedFiles,
      statusCode: 200,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete temporary video files.';
    return {
      success: false,
      deleted: false,
      removedFiles,
      statusCode: 500,
      error: `DELETE_FAILED: ${message}`,
    };
  }
}

/**
 * Purges expired temporary upload/audio files older than `ttlMinutes` so ephemeral
 * container filesystems do not run out of disk space.
 */
export function purgeExpiredTempMedia(
  uploadTempDir: string,
  ttlMinutes: number,
  nowMs = Date.now()
): { purgedFiles: string[] } {
  const purgedFiles: string[] = [];
  if (!fs.existsSync(uploadTempDir) || ttlMinutes <= 0) {
    return { purgedFiles };
  }

  const maxAgeMs = ttlMinutes * 60 * 1000;
  const resolvedBaseDir = path.resolve(uploadTempDir);

  try {
    const entries = fs.readdirSync(resolvedBaseDir);
    for (const entry of entries) {
      if (!entry.startsWith('video-') && !entry.includes('_audio_')) {
        continue;
      }
      const targetPath = path.resolve(resolvedBaseDir, entry);
      if (!targetPath.startsWith(resolvedBaseDir + path.sep)) {
        continue;
      }
      const stat = fs.statSync(targetPath);
      if (stat.isFile() && nowMs - stat.mtimeMs >= maxAgeMs) {
        fs.unlinkSync(targetPath);
        purgedFiles.push(entry);
      }
    }
  } catch (err: unknown) {
    console.warn('[Storage/Cleanup] Failed to purge expired temporary media:', err);
  }

  return { purgedFiles };
}
