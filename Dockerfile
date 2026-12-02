# VocaLearn Full-Stack Production Container (Node 22 + System FFmpeg)
FROM node:22-slim AS builder

WORKDIR /app

# Install dependencies for server and client
COPY server/package*.json ./server/
COPY client/package*.json ./client/
RUN npm ci --prefix server && npm ci --prefix client

# Copy source and build production bundles
COPY server ./server
COPY client ./client
RUN npm run build --prefix server && npm run build --prefix client

# Production Runtime Image
FROM node:22-slim AS runner

WORKDIR /app

# Install native FFmpeg so audio extraction & acoustic segmentation work reliably across Linux/ARM64/x64 hosts
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=5000
ENV FFMPEG_PATH=/usr/bin/ffmpeg
ENV SERVE_CLIENT_DIST=true
ENV UPLOAD_TEMP_DIR=/app/server/temp_uploads

COPY server/package*.json ./server/
RUN npm ci --prefix server --omit=dev

COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/client/dist ./client/dist

RUN mkdir -p /app/server/temp_uploads

WORKDIR /app/server
EXPOSE 5000

CMD ["node", "dist/server.js"]

