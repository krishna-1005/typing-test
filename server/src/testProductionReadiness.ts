/**
 * VocaLearn — Backend Production Readiness Integration Test Suite
 * Exercises real HTTP endpoints against an ephemeral Express instance, FFmpeg validation,
 * security headers, CORS restrictions, rate limiting, byte-range streaming, HMAC ownership tokens,
 * and secret redaction.
 */

import assert from 'assert';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import type { AddressInfo } from 'net';
import { createApp } from './app';
import { config, normalizeApiPrefix, parseAllowedOrigins, redactSecrets } from './config/env';
import { audioExtractionService } from './services/audioExtractionService';
import { createRateLimiter } from './middleware/security';
import {
  deleteUploadedMediaFiles,
  generateUploadDeleteToken,
  purgeExpiredTempMedia,
  verifyUploadDeleteToken,
} from './services/uploadedMediaCleanup';

const execFileAsync = promisify(execFile);

function httpRequest(
  baseUrl: string,
  reqPath: string,
  options: http.RequestOptions = {},
  body?: Buffer | string
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const target = new URL(reqPath, baseUrl);
    const req = http.request(
      {
        hostname: target.hostname,
        port: target.port,
        path: target.pathname + target.search,
        method: options.method || 'GET',
        headers: options.headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function buildMultipartVideoBody(
  filename: string,
  mimeType: string,
  fileContent: Buffer
): { contentType: string; payload: Buffer } {
  const boundary = '----VocaLearnBoundary' + Date.now();
  const header =
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="video"; filename="${filename}"\r\n` +
    `Content-Type: ${mimeType}\r\n\r\n`;
  const footer = `\r\n--${boundary}--\r\n`;

  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    payload: Buffer.concat([Buffer.from(header, 'utf8'), fileContent, Buffer.from(footer, 'utf8')]),
  };
}

async function runProductionReadinessTests(): Promise<void> {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vocalearn-prod-audit-'));
  const app = createApp();
  const server = app.listen(0);

  const createdUploadFiles: string[] = [];

  try {
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    // 1. Secret redaction verification
    const leakedText =
      'Error AIzaSyDummyTestKey1234567890ABCDEF and sk-testsecretkey1234567890 and Bearer my.secret.jwt and mongodb+srv://admin:superpass@cluster0.mongodb.net/app';
    const cleanText = redactSecrets(leakedText);
    assert(!cleanText.includes('AIzaSyDummy'), 'Gemini key must be redacted');
    assert(!cleanText.includes('sk-testsecretkey'), 'OpenAI key must be redacted');
    assert(!cleanText.includes('my.secret.jwt'), 'Bearer token must be redacted');
    assert(!cleanText.includes('superpass'), 'Mongo credentials must be redacted');
    console.log('PASS: Secret redaction filters API keys, tokens, and database credentials.');

    // 2. Health endpoint + security headers
    const healthRes = await httpRequest(baseUrl, '/api/health');
    assert.strictEqual(healthRes.status, 200);
    const healthJson = JSON.parse(healthRes.body);
    assert.strictEqual(healthJson.success, true);
    assert.strictEqual(healthJson.checks.ffmpegAvailable, true);
    assert.strictEqual(healthRes.headers['x-content-type-options'], 'nosniff');
    assert.strictEqual(healthRes.headers['x-frame-options'], 'DENY');
    assert.strictEqual(healthRes.headers['cross-origin-resource-policy'], 'cross-origin');
    assert.strictEqual(healthRes.headers['x-powered-by'], undefined);
    console.log('PASS: /api/health reports FFmpeg ready and enforces defensive security headers.');

    // 3. Status endpoint reports storage mode & supported upload limits
    const statusRes = await httpRequest(baseUrl, '/api/transcribe/status');
    assert.strictEqual(statusRes.status, 200);
    const statusJson = JSON.parse(statusRes.body);
    assert.strictEqual(statusJson.ffmpeg.available, true);
    assert.strictEqual(statusJson.storage.mode, 'ephemeral-local');
    console.log('PASS: /api/transcribe/status reports FFmpeg and ephemeral-local storage metadata.');

    // 4. Production CORS parsing & unauthorized origin returns HTTP 403 cleanly
    assert.strictEqual(normalizeApiPrefix('api/'), '/api');
    assert.strictEqual(normalizeApiPrefix(undefined), '/api');
    const prodOrigins = parseAllowedOrigins(
      'production',
      'https://typing-test-iota-black.vercel.app/',
      'https://typing-test-iota-black.vercel.app/practice/video, "https://vocalearn.vercel.app"'
    );
    assert(prodOrigins.includes('https://typing-test-iota-black.vercel.app'));
    assert(prodOrigins.includes('https://vocalearn.vercel.app'));
    assert(!prodOrigins.includes('http://localhost:5173'));

    const corsBlockedRes = await httpRequest(baseUrl, '/api/health', {
      headers: { Origin: 'https://evil-attacker-domain.example' },
    });
    assert.strictEqual(corsBlockedRes.status, 403);
    console.log('PASS: Unauthorized CORS origin rejected cleanly with HTTP 403.');

    // 5. Malformed JSON payload returns 400 without leaking stack traces
    const badJsonRes = await httpRequest(
      baseUrl,
      '/api/transcribe/boundaries',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
      '{bad json'
    );
    assert.strictEqual(badJsonRes.status, 400);
    console.log('PASS: Malformed JSON body rejected cleanly with HTTP 400.');

    // 6. Rate limiter enforces 429 cleanly
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
      message: 'Rate limit exceeded',
    });
    let blockedStatus = 0;
    const mockReq = { ip: '203.0.113.10', socket: {} } as unknown as Parameters<typeof limiter>[0];
    const makeRes = () => {
      let code = 200;
      const resObj = {
        setHeader: () => undefined,
        status: (s: number) => {
          code = s;
          return resObj;
        },
        json: () => {
          blockedStatus = code;
          return resObj;
        },
      } as unknown as Parameters<typeof limiter>[1];
      return resObj;
    };
    limiter(mockReq, makeRes(), () => undefined);
    limiter(mockReq, makeRes(), () => undefined);
    limiter(mockReq, makeRes(), () => undefined);
    assert.strictEqual(blockedStatus, 429);
    console.log('PASS: Rate limiter enforces max request thresholds with HTTP 429.');

    // 7. Reject spoofed non-video extension (.exe claiming video/mp4)
    const spoofedBody = buildMultipartVideoBody(
      'malware.exe',
      'video/mp4',
      Buffer.from('MZfakeexecutable')
    );
    const spoofRes = await httpRequest(
      baseUrl,
      '/api/transcribe/extract',
      {
        method: 'POST',
        headers: {
          'Content-Type': spoofedBody.contentType,
          'Content-Length': spoofedBody.payload.length,
        },
      },
      spoofedBody.payload
    );
    assert.strictEqual(spoofRes.status, 400);
    assert(spoofRes.body.includes('INVALID_FILE_TYPE'));
    console.log('PASS: Disguised non-video upload extension (.exe + video/mp4 MIME) rejected.');

    // 8. Reject corrupt .mp4 container cleanly with 422 INVALID_MEDIA_FILE
    const corruptBody = buildMultipartVideoBody(
      'corrupt.mp4',
      'video/mp4',
      Buffer.from('NOT_A_REAL_MP4_HEADER_BYTES_123456')
    );
    const corruptRes = await httpRequest(
      baseUrl,
      '/api/transcribe/extract',
      {
        method: 'POST',
        headers: {
          'Content-Type': corruptBody.contentType,
          'Content-Length': corruptBody.payload.length,
        },
      },
      corruptBody.payload
    );
    assert.strictEqual(corruptRes.status, 422);
    assert(corruptRes.body.includes('INVALID_MEDIA_FILE'));
    console.log('PASS: Corrupt video upload rejected cleanly with 422 INVALID_MEDIA_FILE.');

    // 9. FFmpeg generated fixtures: no-audio, silent, and audible clips
    const ffmpeg = await audioExtractionService.checkAvailability();
    assert.strictEqual(ffmpeg.available, true);

    const noAudioPath = path.join(workDir, 'no-audio.mp4');
    const silentPath = path.join(workDir, 'silent.mp4');
    const audiblePath = path.join(workDir, 'audible.mp4');

    await execFileAsync(ffmpeg.binaryPath, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=black:s=320x240:d=2',
      '-c:v',
      'libx264',
      '-an',
      noAudioPath,
    ]);

    await execFileAsync(ffmpeg.binaryPath, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=black:s=320x240:d=2',
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=16000:cl=mono:d=2',
      '-c:v',
      'libx264',
      '-c:a',
      'aac',
      silentPath,
    ]);

    await execFileAsync(ffmpeg.binaryPath, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=black:s=320x240:d=2',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=2',
      '-c:v',
      'libx264',
      '-c:a',
      'aac',
      audiblePath,
    ]);

    const noAudioForm = buildMultipartVideoBody('no-audio.mp4', 'video/mp4', fs.readFileSync(noAudioPath));
    const noAudioRes = await httpRequest(
      baseUrl,
      '/api/transcribe/extract',
      {
        method: 'POST',
        headers: {
          'Content-Type': noAudioForm.contentType,
          'Content-Length': noAudioForm.payload.length,
        },
      },
      noAudioForm.payload
    );
    assert.strictEqual(noAudioRes.status, 422);
    assert(noAudioRes.body.includes('NO_AUDIO_STREAM'));
    console.log('PASS: Video without audio stream rejected cleanly with 422 NO_AUDIO_STREAM.');

    const silentForm = buildMultipartVideoBody('silent.mp4', 'video/mp4', fs.readFileSync(silentPath));
    const silentRes = await httpRequest(
      baseUrl,
      '/api/transcribe/extract',
      {
        method: 'POST',
        headers: {
          'Content-Type': silentForm.contentType,
          'Content-Length': silentForm.payload.length,
        },
      },
      silentForm.payload
    );
    assert.strictEqual(silentRes.status, 422);
    assert(silentRes.body.includes('SILENT_AUDIO_STREAM'));
    console.log('PASS: Silent audio video rejected cleanly with 422 SILENT_AUDIO_STREAM.');

    // Audible video extract -> HTTP 206 streaming + range bounds + ownership token delete
    if (statusJson.asr.configured) {
      const audibleForm = buildMultipartVideoBody(
        'audible.mp4',
        'video/mp4',
        fs.readFileSync(audiblePath)
      );
      const extractRes = await httpRequest(
        baseUrl,
        '/api/transcribe/extract',
        {
          method: 'POST',
          headers: {
            'Content-Type': audibleForm.contentType,
            'Content-Length': audibleForm.payload.length,
          },
        },
        audibleForm.payload
      );
      assert.strictEqual(extractRes.status, 200);
      const extracted = JSON.parse(extractRes.body) as {
        videoId: string;
        audioId: string;
        deleteToken: string;
      };
      assert(extracted.videoId.startsWith('video-'));
      assert(typeof extracted.deleteToken === 'string' && extracted.deleteToken.length > 20);
      createdUploadFiles.push(extracted.videoId, extracted.audioId);

      // Valid partial byte-range seek -> 206
      const rangeOkRes = await httpRequest(baseUrl, `/api/transcribe/video/${extracted.videoId}`, {
        headers: { Range: 'bytes=0-127' },
      });
      assert.strictEqual(rangeOkRes.status, 206);

      // Out-of-bounds byte-range seek -> 416 Range Not Satisfiable
      const rangeBadRes = await httpRequest(baseUrl, `/api/transcribe/video/${extracted.videoId}`, {
        headers: { Range: 'bytes=999999999-' },
      });
      assert.strictEqual(rangeBadRes.status, 416);

      // Wrong ownership token -> 403 Forbidden
      const wrongDeleteRes = await httpRequest(
        baseUrl,
        `/api/transcribe/video/${extracted.videoId}`,
        {
          method: 'DELETE',
          headers: { 'x-upload-delete-token': 'invalid-tampered-token' },
        }
      );
      assert.strictEqual(wrongDeleteRes.status, 403);

      // Valid ownership token deletes both video and sibling extracted audio cleanly
      const ownerDeleteRes = await httpRequest(
        baseUrl,
        `/api/transcribe/video/${extracted.videoId}`,
        {
          method: 'DELETE',
          headers: { 'x-upload-delete-token': extracted.deleteToken },
        }
      );
      assert.strictEqual(ownerDeleteRes.status, 200);
      assert.strictEqual(fs.existsSync(path.join(config.uploadTempDir, extracted.videoId)), false);
      console.log('PASS: Audible video extract, 206/416 streaming, and HMAC token delete passed.');
    } else {
      console.log('INFO: ASR credentials not configured; skipped live /extract persistence step.');
    }

    // 10. Ownership token enforcement & TTL purge verification
    const hmacToken = generateUploadDeleteToken('video-sample-1.mp4', 'unit-secret');
    assert.strictEqual(verifyUploadDeleteToken('video-sample-1.mp4', hmacToken, 'unit-secret'), true);
    assert.strictEqual(verifyUploadDeleteToken('video-sample-1.mp4', 'bad-token', 'unit-secret'), false);

    const ttlDir = path.join(workDir, 'ttl-check');
    fs.mkdirSync(ttlDir, { recursive: true });
    const oldVideo = path.join(ttlDir, 'video-old-1.mp4');
    const freshVideo = path.join(ttlDir, 'video-fresh-2.mp4');
    fs.writeFileSync(oldVideo, 'old');
    fs.writeFileSync(freshVideo, 'fresh');
    const twoHoursAgo = new Date(Date.now() - 120 * 60 * 1000);
    fs.utimesSync(oldVideo, twoHoursAgo, twoHoursAgo);

    const purgeResult = purgeExpiredTempMedia(ttlDir, 60);
    assert.deepStrictEqual(purgeResult.purgedFiles, ['video-old-1.mp4']);
    assert.strictEqual(fs.existsSync(oldVideo), false);
    assert.strictEqual(fs.existsSync(freshVideo), true);

    const missingTokenResult = deleteUploadedMediaFiles('video-fresh-2.mp4', ttlDir, {
      tokenSecret: 'unit-secret',
      requireToken: true,
    });
    assert.strictEqual(missingTokenResult.statusCode, 403);
    console.log('PASS: HMAC ownership enforcement and ephemeral media TTL purging passed.');

    console.log('ALL Backend Production Readiness Tests PASSED!');
  } finally {
    server.close();
    for (const fileName of createdUploadFiles) {
      const p = path.join(config.uploadTempDir, path.basename(fileName));
      if (fs.existsSync(p)) {
        try {
          fs.unlinkSync(p);
        } catch {
          // ignore
        }
      }
    }
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

runProductionReadinessTests().catch((err) => {
  console.error('Production readiness test failed:', err);
  process.exit(1);
});

