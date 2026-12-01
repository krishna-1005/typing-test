/**
 * VocaLearn — Transcribe API End-to-End Test & Verification Script
 * Verifies status diagnostics, no-audio rejection, silent-audio rejection,
 * and explicit ASR_NOT_CONFIGURED behavior when real API keys are missing.
 */

import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import ffmpegPath from 'ffmpeg-static';

const execFileAsync = promisify(execFile);
const binaryPath = (ffmpegPath as unknown as string) || 'ffmpeg';

function makeRequest(
  options: http.RequestOptions,
  postData?: Buffer | string
): Promise<{ statusCode: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode || 0,
          headers: res.headers,
          body: data,
        });
      });
    });

    req.on('error', (err) => reject(err));
    if (postData) req.write(postData);
    req.end();
  });
}

function uploadFile(
  filePath: string,
  fields: Record<string, string> = {},
  endpointPath = '/api/transcribe/upload'
): Promise<{ statusCode: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
    const filename = path.basename(filePath);
    const fileData = fs.readFileSync(filePath);

    let preBody = '';
    for (const [key, val] of Object.entries(fields)) {
      preBody += `--${boundary}\r\n`;
      preBody += `Content-Disposition: form-data; name="${key}"\r\n\r\n${val}\r\n`;
    }

    preBody += `--${boundary}\r\n`;
    preBody += `Content-Disposition: form-data; name="video"; filename="${filename}"\r\n`;
    preBody += `Content-Type: video/mp4\r\n\r\n`;

    const postBody = `\r\n--${boundary}--\r\n`;

    const payload = Buffer.concat([
      Buffer.from(preBody, 'utf8'),
      fileData,
      Buffer.from(postBody, 'utf8'),
    ]);

    const req = http.request(
      {
        hostname: 'localhost',
        port: 5000,
        path: endpointPath,
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': payload.length,
        },
      },
      (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode || 0,
            headers: res.headers,
            body: data,
          });
        });
      }
    );

    req.on('error', (err) => reject(err));
    req.write(payload);
    req.end();
  });
}

async function runVerification() {
  console.log('--- Starting Transcribe API Verification ---');

  const noAudioPath = path.join(__dirname, '../no_audio_sample.mp4');
  const silentAudioPath = path.join(__dirname, '../silent_audio_sample.mp4');
  const audibleVideoPath = path.join(__dirname, '../audible_sample.mp4');

  await execFileAsync(binaryPath, [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'testsrc=duration=2:size=320x240:rate=30',
    '-c:v',
    'libx264',
    '-an',
    noAudioPath,
  ]);

  await execFileAsync(binaryPath, [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'testsrc=duration=2:size=320x240:rate=30',
    '-f',
    'lavfi',
    '-i',
    'anullsrc=r=16000:cl=mono',
    '-t',
    '2',
    '-c:v',
    'libx264',
    '-c:a',
    'aac',
    silentAudioPath,
  ]);

  await execFileAsync(binaryPath, [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'testsrc=duration=4:size=320x240:rate=30',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=440:duration=4',
    '-c:v',
    'libx264',
    '-c:a',
    'aac',
    '-shortest',
    audibleVideoPath,
  ]);

  try {
    // Test 1: GET /api/transcribe/status
    console.log('Test 1: GET /api/transcribe/status');
    const statusRes = await makeRequest({
      hostname: 'localhost',
      port: 5000,
      path: '/api/transcribe/status',
      method: 'GET',
    });

    if (statusRes.statusCode !== 200) {
      throw new Error(`Expected 200 OK from /api/transcribe/status, got ${statusRes.statusCode}`);
    }
    const statusJson = JSON.parse(statusRes.body);
    console.log('Status endpoint returned:', JSON.stringify(statusJson, null, 2));

    // Test 2: Upload video with NO audio stream -> Expect 422 NO_AUDIO_STREAM
    console.log('\nTest 2: Upload video without audio stream');
    const noAudioRes = await uploadFile(noAudioPath, { title: 'No Audio Clip' });
    console.log(`No-audio response status: ${noAudioRes.statusCode}`);
    if (noAudioRes.statusCode !== 422 || !noAudioRes.body.includes('NO_AUDIO_STREAM')) {
      throw new Error(`Expected 422 NO_AUDIO_STREAM, got ${noAudioRes.statusCode}: ${noAudioRes.body}`);
    }

    // Test 3: Upload video with SILENT audio track -> Expect 422 SILENT_AUDIO_STREAM
    console.log('\nTest 3: Upload video with silent audio track');
    const silentRes = await uploadFile(silentAudioPath, { title: 'Silent Audio Clip' });
    console.log(`Silent audio response status: ${silentRes.statusCode}`);
    if (silentRes.statusCode !== 422 || !silentRes.body.includes('SILENT_AUDIO_STREAM')) {
      throw new Error(
        `Expected 422 SILENT_AUDIO_STREAM, got ${silentRes.statusCode}: ${silentRes.body}`
      );
    }

    // Test 4: Upload non-speech tone video & real dialogue video (if available)
    console.log('\nTest 4: Upload audible non-speech tone video');
    const sampleRes = await uploadFile(audibleVideoPath, {
      title: 'Audible Non-Speech Tone',
      startSec: '0',
      endSec: '4',
    });
    console.log(`Tone video response status: ${sampleRes.statusCode}`);
    const sampleJson = JSON.parse(sampleRes.body);

    if (!statusJson.asr.configured) {
      if (sampleRes.statusCode !== 503 || sampleJson.code !== 'ASR_NOT_CONFIGURED') {
        throw new Error(
          `Expected 503 ASR_NOT_CONFIGURED when keys are missing, got ${sampleRes.statusCode}: ${sampleRes.body}`
        );
      }
      if (sampleRes.body.includes('Welcome to this video learning session')) {
        throw new Error('Mock placeholder text leaked into error response!');
      }
      console.log('Confirmed: Missing API keys returned explicit 503 ASR_NOT_CONFIGURED (no fake success).');
    } else {
      // A pure 440Hz sine tone has no intelligible speech; real ASR should return 422 EMPTY_TRANSCRIPT
      if (sampleRes.statusCode !== 422 || sampleJson.code !== 'EMPTY_TRANSCRIPT') {
        throw new Error(
          `Expected 422 EMPTY_TRANSCRIPT for non-speech tone, got ${sampleRes.statusCode}: ${sampleRes.body}`
        );
      }
      console.log('Confirmed: Real ASR rejected non-speech tone with 422 EMPTY_TRANSCRIPT (no hallucination).');

      const realDialoguePath = path.resolve(
        process.cwd(),
        'temp_uploads',
        'video-1796058033124-655512144.mp4'
      );
      if (fs.existsSync(realDialoguePath)) {
        console.log('\nTest 5: Two-stage /extract + /recognize on full 71s real dialogue video');
        const extractRes = await uploadFile(
          realDialoguePath,
          { title: 'Full 71s Dialogue Clip' },
          '/api/transcribe/extract'
        );
        console.log(`Extract response status: ${extractRes.statusCode}`);
        if (extractRes.statusCode !== 200) {
          throw new Error(`Expected 200 OK from /extract, got ${extractRes.statusCode}: ${extractRes.body}`);
        }
        const extractJson = JSON.parse(extractRes.body);
        if (!extractJson.audioId || !extractJson.videoId || !extractJson.audioBytes) {
          throw new Error('Extract response missing audioId/videoId/audioBytes');
        }
        console.log(
          `Extracted MP3: ${extractJson.audioId} (${extractJson.audioBytes} bytes), moving to /recognize...`
        );

        const recognizePayload = JSON.stringify({
          videoId: extractJson.videoId,
          audioId: extractJson.audioId,
          title: 'Full 71s Dialogue Clip',
          language: 'en',
          sourceDurationSeconds: extractJson.sourceDurationSeconds,
        });
        const realRes = await makeRequest(
          {
            hostname: 'localhost',
            port: 5000,
            path: '/api/transcribe/recognize',
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(recognizePayload),
            },
          },
          recognizePayload
        );
        console.log(`Recognize response status: ${realRes.statusCode}`);
        if (realRes.statusCode !== 200) {
          throw new Error(`Expected 200 OK from /recognize, got ${realRes.statusCode}: ${realRes.body}`);
        }
        const realJson = JSON.parse(realRes.body);
        if (!realJson.success || !Array.isArray(realJson.segments) || realJson.segments.length === 0) {
          throw new Error('Real dialogue response missing segments');
        }
        if (realRes.body.includes('Welcome to this video learning session')) {
          throw new Error('Mock placeholder text appeared in real transcription!');
        }
        console.log(
          `Provider: ${realJson.provider} (${realJson.model}), Sentences: ${realJson.segments.length}, Duration: ${realJson.durationMs}ms`
        );
        console.log('First 3 sentences:', realJson.segments.slice(0, 3));

        const streamRes = await makeRequest({
          hostname: 'localhost',
          port: 5000,
          path: realJson.videoUrl,
          method: 'GET',
          headers: { Range: 'bytes=0-1023' },
        });
        if (streamRes.statusCode !== 206) {
          throw new Error(`Expected 206 Partial Content stream, got ${streamRes.statusCode}`);
        }

        await makeRequest({
          hostname: 'localhost',
          port: 5000,
          path: `/api/transcribe/cleanup/${realJson.videoId}`,
          method: 'DELETE',
        });
        console.log('Confirmed: Full 71s video extracted, transcribed via Gemini, streamed (206), and cleaned up.');
      }
    }
  } finally {
    for (const p of [noAudioPath, silentAudioPath, audibleVideoPath]) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  }

  console.log('\nAll Transcribe API checks passed!');
}

runVerification().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
