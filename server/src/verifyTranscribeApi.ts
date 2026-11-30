/**
 * VocaLearn — Transcribe API End-to-End Test & Verification Script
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

    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

function uploadFile(
  filePath: string,
  fields: Record<string, string> = {}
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
        path: '/api/transcribe/upload',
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

  const testVideoPath = path.join(__dirname, '../test_sample.mp4');
  const silentVideoPath = path.join(__dirname, '../silent_sample.mp4');

  // Generate test files if needed
  if (!fs.existsSync(testVideoPath)) {
    await execFileAsync(binaryPath, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=5:size=320x240:rate=30',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=1000:duration=5',
      '-c:v',
      'libx264',
      '-c:a',
      'aac',
      '-shortest',
      testVideoPath,
    ]);
  }

  if (!fs.existsSync(silentVideoPath)) {
    await execFileAsync(binaryPath, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=2:size=320x240:rate=30',
      '-c:v',
      'libx264',
      '-an',
      silentVideoPath,
    ]);
  }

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

  // Test 2: Upload silent video (no audio track) -> Expect 422 NO_AUDIO_STREAM
  console.log('\nTest 2: Upload silent video without audio track');
  const silentRes = await uploadFile(silentVideoPath, { title: 'Silent Clip' });
  console.log(`Silent video response status: ${silentRes.statusCode}`);

  if (silentRes.statusCode !== 422) {
    throw new Error(`Expected 422 for silent video, got ${silentRes.statusCode}`);
  }
  const silentJson = JSON.parse(silentRes.body);
  if (!silentJson.error || !silentJson.error.includes('NO_AUDIO_STREAM')) {
    throw new Error('Expected NO_AUDIO_STREAM error message');
  }

  // Test 3: Upload video with clip range parameters (e.g. 1s to 4s)
  console.log('\nTest 3: Upload video with focused clip range (startSec=1, endSec=4)');
  const sampleRes = await uploadFile(testVideoPath, {
    title: 'Short Listening Clip',
    startSec: '1',
    endSec: '4',
  });

  console.log(`Audio video response status: ${sampleRes.statusCode}`);
  if (sampleRes.statusCode !== 200) {
    throw new Error(`Expected 200 OK for valid video, got ${sampleRes.statusCode}`);
  }
  const sampleJson = JSON.parse(sampleRes.body);
  if (!sampleJson.success || !sampleJson.videoId || !sampleJson.videoUrl) {
    throw new Error('Upload response missing videoId or videoUrl');
  }
  if (!Array.isArray(sampleJson.segments) || sampleJson.segments.length === 0) {
    throw new Error('Upload response missing transcribed segments');
  }
  console.log(`Extracted segments: ${sampleJson.segments.length}`);
  console.log(`First segment:`, sampleJson.segments[0]);

  // Test 4: Stream uploaded video with HTTP Range header -> Expect 206 Partial Content
  console.log('\nTest 4: Stream uploaded video with HTTP 206 Partial Content');
  const streamRes = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: `/api/transcribe/video/${sampleJson.videoId}`,
    method: 'GET',
    headers: {
      Range: 'bytes=0-1024',
    },
  });
  console.log(`Streaming response status: ${streamRes.statusCode}`);

  if (streamRes.statusCode !== 206) {
    throw new Error(`Expected 206 Partial Content, got ${streamRes.statusCode}`);
  }
  if (streamRes.headers['accept-ranges'] !== 'bytes') {
    throw new Error('Expected Accept-Ranges: bytes');
  }

  // Test 5: Cleanup uploaded video
  console.log('\nTest 5: Cleanup uploaded video');
  const cleanupRes = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: `/api/transcribe/cleanup/${sampleJson.videoId}`,
    method: 'DELETE',
  });
  console.log(`Cleanup response status: ${cleanupRes.statusCode}`);

  if (cleanupRes.statusCode !== 200) {
    throw new Error(`Expected 200 OK for cleanup, got ${cleanupRes.statusCode}`);
  }

  // Clean up local temp test files
  try {
    if (fs.existsSync(silentVideoPath)) fs.unlinkSync(silentVideoPath);
    if (fs.existsSync(testVideoPath)) fs.unlinkSync(testVideoPath);
  } catch {
    // ignore
  }

  console.log('\nAll End-to-End Transcribe & Clip Selection checks passed successfully!');
}

runVerification().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
