import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { deleteUploadedMediaFiles } from './services/uploadedMediaCleanup';

function runDeleteMediaUnitTests(): void {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vocalearn-delete-test-'));

  try {
    const videoFile = path.join(tempDir, 'video-1700000-123.mp4');
    const audioFile = path.join(tempDir, 'video-1700000-123_audio_1700001.mp3');
    const systemFile = path.join(tempDir, 'built-in-sample.mp4');

    fs.writeFileSync(videoFile, 'dummy-video-bytes');
    fs.writeFileSync(audioFile, 'dummy-audio-bytes');
    fs.writeFileSync(systemFile, 'system-bytes');

    // 1. Deletes uploaded video + associated extracted audio cleanly
    const okResult = deleteUploadedMediaFiles('video-1700000-123.mp4', tempDir);
    assert.strictEqual(okResult.success, true);
    assert.strictEqual(okResult.statusCode, 200);
    assert.strictEqual(okResult.deleted, true);
    assert.strictEqual(fs.existsSync(videoFile), false, 'Uploaded video must be deleted');
    assert.strictEqual(fs.existsSync(audioFile), false, 'Associated audio must be deleted');
    assert.strictEqual(fs.existsSync(systemFile), true, 'Unrelated system file must stay intact');

    // 2. Rejects path traversal attempts
    const traversalResult = deleteUploadedMediaFiles('../built-in-sample.mp4', tempDir);
    assert.strictEqual(traversalResult.success, false);
    assert.strictEqual(traversalResult.statusCode, 400);

    // 3. Forbids non-user-uploaded filenames
    const forbiddenResult = deleteUploadedMediaFiles('built-in-sample.mp4', tempDir);
    assert.strictEqual(forbiddenResult.success, false);
    assert.strictEqual(forbiddenResult.statusCode, 403);
    assert.strictEqual(fs.existsSync(systemFile), true);

    // 4. Handles already-missing uploaded file cleanly
    const missingResult = deleteUploadedMediaFiles('video-999999-missing.mp4', tempDir);
    assert.strictEqual(missingResult.success, true);
    assert.strictEqual(missingResult.statusCode, 200);
    assert.strictEqual(missingResult.alreadyRemoved, true);

    console.log('ALL server uploadedMediaCleanup unit tests PASSED!');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

runDeleteMediaUnitTests();

