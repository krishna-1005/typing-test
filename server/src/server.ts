import { createApp } from './app.js';
import { config } from './config/env.js';

const app = createApp();

app.listen(config.port, () => {
  console.log(`===============================================`);
  console.log(`🚀 VocaLearn Backend API Server Running!`);
  console.log(`📡 URL: http://localhost:${config.port}`);
  console.log(`🩺 Health: http://localhost:${config.port}${config.apiPrefix}/health`);
  console.log(`✨ Tagline: Learn English. Listen Better. Type Faster.`);
  console.log(`===============================================`);
});
