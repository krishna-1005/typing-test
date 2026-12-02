# VocaLearn Split Deployment Guide (Vercel + Render + Firebase Auth)

Complete production deployment guide for **VocaLearn**:
- **Frontend**: Vercel (`client/` root directory — React 19 + Vite + Tailwind CSS)
- **Backend**: Render (`Dockerfile` from repository root — Node 22 + Express + system FFmpeg + Gemini ASR)
- **Authentication**: Firebase Authentication (`Email/Password` + `Google` — no Firestore or Realtime Database)

---

## 1. Architecture & Request Flow

- **Vercel (`https://<your-app>.vercel.app`)** serves the static React SPA built from `client/`, with [client/vercel.json](client/vercel.json) rewriting nested React Router paths (`/practice/video`, `/login`, `/register`, `/dashboard`, `/admin`) cleanly to `/index.html`.
- **Render (`https://<your-api>.onrender.com`)** runs the Dockerized Express API listening on `0.0.0.0:$PORT` with native FFmpeg installed at `/usr/bin/ffmpeg`.
- **Cross-Origin API & Video Streaming**: The client reads `VITE_API_URL` (`resolveApiUrl` and `resolveMediaUrl` in [client/src/services/api.ts](client/src/services/api.ts)) so Stage 1 upload/extraction (`/api/transcribe/extract`), Stage 2 AI transcription (`/api/transcribe/recognize`), health checks, and `<video>` HTTP `206` seeking streams talk directly to Render while local development continues using Vite's `/api` proxy.
- **Per-User Isolation**: Firebase Auth authenticates users client-side. Demo profiles, login history, practice sessions, and user metadata stay scoped locally per Firebase `uid` in `localStorage` without ever storing passwords or OAuth/ID tokens.

---

## 2. Backend Deployment on Render (Docker from Repository Root)

1. Push your repository to GitHub/GitLab (`client/.env` and `server/.env` are excluded via `.gitignore` and `.dockerignore`).
2. In **Render Dashboard -> New + -> Web Service** (or import [render.yaml](render.yaml)):
   - **Environment / Runtime**: `Docker`
   - **Root Directory**: *(leave empty / repository root)*
   - **Dockerfile Path**: `./Dockerfile`
   - **Docker Build Context Directory**: `.`
   - **Health Check Path**: `/api/health`
3. Configure **Render Environment Variables**:
   - `NODE_ENV` = `production`
   - `HOST` = `0.0.0.0`
   - `PORT` = `5000` *(Render injects `$PORT` automatically; Express uses `process.env.PORT`)*
   - `TRUST_PROXY` = `true`
   - `SERVE_CLIENT_DIST` = `false`
   - `FFMPEG_PATH` = `/usr/bin/ffmpeg`
   - `CLIENT_URL` = `https://<your-vercel-domain>.vercel.app` *(exact origin, no trailing slash)*
   - `ALLOWED_ORIGINS` = `https://<your-vercel-domain>.vercel.app` *(comma-separated for multiple Vercel domains/previews, no trailing slashes)*
   - `GEMINI_API_KEY` = *(your Google Gemini API key — backend only)*
   - `GEMINI_MODEL` = `gemini-3-flash-preview`
   - `GEMINI_FALLBACK_MODEL` = `gemini-3.5-flash-lite`
   - `UPLOAD_TOKEN_SECRET` = *(random 64-character hex secret)*
   - `MAX_UPLOAD_SIZE_MB` = `100`
   - `REQUEST_TIMEOUT_MS` = `180000`
   - `UPLOAD_TEMP_DIR` = `/app/server/temp_uploads`
   - `UPLOAD_TTL_MINUTES` = `1440`

### Ephemeral Storage Warning on Render
Render's default container filesystem (`temp_uploads`) is **ephemeral**:
- Uploaded videos and extracted audio files vanish whenever the Render service restarts, redeploys, or spins down due to inactivity.
- Periodic TTL cleanup (`UPLOAD_TTL_MINUTES=1440`) also purges older files on disk.
- If a pending audio track expires before transcription completes (`UPLOAD_EXPIRED` 404) or an uploaded video stream disappears after a restart, VocaLearn handles it safely by clearing stale state and prompting the user to re-upload cleanly.

### Upload Limits & Timeouts Summary
- **Max Video Size**: `100MB` (`MAX_UPLOAD_SIZE_MB`, Multer returns HTTP `413` if exceeded)
- **Node/Express HTTP**: `keepAliveTimeout=65s`, `headersTimeout=66s`, `requestTimeout=180s` (`REQUEST_TIMEOUT_MS`)
- **FFmpeg Extraction/Segmentation**: `120s` per command
- **Gemini / Whisper ASR**: `90s` per upstream request attempt
- **Client Timeouts**: `180s` for upload/extraction XHR; `135s` for AI transcription fetch
- **Render Tier Note**: Free Render web instances sleep after 15 minutes of inactivity (`30-50s` cold start) and have tight memory (`512MB`). For smoother large-video uploads, consider keeping clips shorter/under 100MB or upgrading to a paid Render instance.

---

## 3. Frontend Deployment on Vercel (`client` Directory)

1. In **Vercel -> Add New -> Project**, select your repository.
2. Configure **Project Settings**:
   - **Root Directory**: `client`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Configure **Vercel Environment Variables** *(public client SDK & API URL ONLY)*:
   - `VITE_API_URL` = `https://<your-render-service>.onrender.com/api`
   - `VITE_FIREBASE_API_KEY` = *(Firebase Web API key)*
   - `VITE_FIREBASE_AUTH_DOMAIN` = `<project-id>.firebaseapp.com`
   - `VITE_FIREBASE_PROJECT_ID` = `<project-id>`
   - `VITE_FIREBASE_STORAGE_BUCKET` = `<project-id>.firebasestorage.app`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID` = `<sender-id>`
   - `VITE_FIREBASE_APP_ID` = `<app-id>`
   > Never add `GEMINI_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY`, or `UPLOAD_TOKEN_SECRET` to Vercel or any `VITE_*` variable!

4. [client/vercel.json](client/vercel.json) rewrites all non-API paths (`"/((?!api/).*)"`) to `/index.html`, preventing `404` responses when directly visiting or refreshing `/practice/video`, `/login`, `/register`, `/dashboard`, or `/admin`.

---

## 4. Firebase Console Checklist

1. Open **Firebase Console -> Authentication -> Sign-in method**:
   - Ensure **Email/Password** is enabled.
   - Ensure **Google** is enabled (with a valid Project support email set).
2. Open **Firebase Console -> Authentication -> Settings -> Authorized domains**:
   - Keep `localhost` (for local development).
   - Add your Vercel production domain (e.g., `<your-app>.vercel.app`) and any custom domain so Google popup/redirect sign-in (`signInWithPopup` / `signInWithRedirect`) and Email auth work cleanly.
   - If you also test Vercel preview URLs (`*.vercel.app`), add each active preview domain or configure your Google Sign-In OAuth authorized origins if needed.

---

## 5. Admin Dashboard Scope & Security Notes

- Admin privileges in this demo architecture are resolved in runtime memory via `VITE_DEV_ADMIN_EMAIL` (restricted to Vite dev mode unless `VITE_ENABLE_DEV_ADMIN=true`) and never stored in `localStorage`.
- Because no shared database (Firestore, Realtime DB, or MongoDB) is connected, `/admin` inspects only users/sessions stored in the current browser's `localStorage`. See production upgrade notes in prior architecture docs before granting multi-user public admin access.

---

## 6. Local Verification Before Deploying

```bash
npm run install:all
npm run lint
npm run build
npm run test:all
```
