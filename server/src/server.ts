import { createApp } from './app.js';
import { config } from './config/env.js';
import { audioExtractionService } from './services/audioExtractionService.js';
import { purgeExpiredTempMedia } from './services/uploadedMediaCleanup.js';

const app = createApp();

// Purge expired uploaded media at startup and every 30 minutes to keep ephemeral disks clean
const initialPurge = purgeExpiredTempMedia(config.uploadTempDir, config.uploadTtlMinutes);
if (initialPurge.purgedFiles.length > 0) {
  console.log(
    `[Storage/Cleanup] Purged ${initialPurge.purgedFiles.length} expired temporary upload file(s).`
  );
}

const cleanupInterval = setInterval(() => {
  purgeExpiredTempMedia(config.uploadTempDir, config.uploadTtlMinutes);
}, 30 * 60 * 1000);
if (typeof cleanupInterval.unref === 'function') {
  cleanupInterval.unref();
}

const server = app.listen(config.port, async () => {
  const ffmpeg = await audioExtractionService.checkAvailability();
  console.log(`===============================================`);
  console.log(`🚀 VocaLearn API Server (${config.nodeEnv})`);
  console.log(`📡 Port: ${config.port}`);
  console.log(`🩺 Health: ${config.apiPrefix}/health`);
  console.log(`🎬 FFmpeg: ${ffmpeg.available ? 'ready' : 'UNAVAILABLE (install ffmpeg or set FFMPEG_PATH)'}`);
  console.log(`===============================================`);
});

const shutdown = (signal: string) => {
  console.log(`[Server] Received ${signal}, shutting down gracefully...`);
  clearInterval(cleanupInterval);
  server.close(() => {
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
