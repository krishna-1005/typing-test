# VocaLearn Express API Production Container (Render / Docker from repo root)
# Includes Node 22 + native system FFmpeg for video audio extraction & acoustic segmentation.
FROM node:22-slim AS builder

WORKDIR /app

# Install backend dependencies and compile TypeScript
COPY server/package*.json ./server/
RUN npm ci --prefix server

COPY server ./server
RUN npm run build --prefix server

# Production Runtime Image
FROM node:22-slim AS runner

WORKDIR /app

# Install native FFmpeg + CA certificates for Linux x64/ARM64 hosts
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && ffmpeg -version >/dev/null

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=5000
ENV FFMPEG_PATH=/usr/bin/ffmpeg
ENV TRUST_PROXY=true
ENV SERVE_CLIENT_DIST=false
# NOTE: Render container disks are ephemeral; temporary uploads are purged automatically or on restart/redeploy.
ENV UPLOAD_TEMP_DIR=/app/server/temp_uploads

COPY server/package*.json ./server/
RUN npm ci --prefix server --omit=dev

COPY --from=builder /app/server/dist ./server/dist

RUN mkdir -p /app/server/temp_uploads

WORKDIR /app/server
EXPOSE 5000

CMD ["node", "dist/server.js"]
