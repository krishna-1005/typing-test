# VocaLearn Deployment & Portfolio Demo Guide

Complete guide for running and deploying **VocaLearn** as a portfolio / LinkedIn demonstration using React 19 + Vite, Firebase Authentication (Auth-only), Node.js + Express, FFmpeg, and Google Gemini API.

---

## 1. Architecture Overview

- **Frontend (`client/`)**: React 19 + TypeScript + Vite + Tailwind CSS SPA.
  - **Authentication**: Uses **Firebase Authentication** (`Email/Password` provider) purely for user registration, login, session persistence, and logout (no Firestore, no Realtime Database, no database backend required).
  - **Guest & Per-User Progress**: Guest practice continues using `localStorage`. When signed in, non-sensitive demo metadata (display name, email, registration date, login history, last active heartbeat, completed sessions, and lesson preferences) is stored locally in `localStorage` scoped per Firebase `uid`. Passwords, Firebase ID tokens, and raw keystrokes are never stored in `localStorage`.
- **Backend (`server/`)**: Node.js 22 + Express + TypeScript REST API dedicated cleanly to media processing and ASR:
  - Secure video uploads (`MP4`, `WebM`, `MOV`, `MKV`)
  - FFmpeg audio extraction & acoustic phrase boundary alignment
  - Google Gemini multimodal transcription (with optional OpenAI / Groq Whisper fallback)
  - HTTP `206 Partial Content` streaming and HMAC-verified upload deletion

---

## 2. Environment Variables

### Frontend (`client/.env`)
Copy `client/.env.example` to `client/.env`:
```env
VITE_API_URL=/api

VITE_FIREBASE_API_KEY=your_firebase_web_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id

# Development-only Admin email gate (for local demo testing only)
VITE_DEV_ADMIN_EMAIL=your-admin@example.com
```
1. In the Firebase Console, open **Authentication -> Sign-in method** and enable **Email/Password**.
2. Add your local (`localhost`) and deployed frontend domain to **Authentication -> Settings -> Authorized domains**.

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env`:
- `PORT=5000`
- `NODE_ENV=production`
- `CLIENT_URL` & `ALLOWED_ORIGINS` set to your public frontend URL
- `GEMINI_API_KEY` (required for AI transcription unless using OpenAI/Groq)
- `UPLOAD_TOKEN_SECRET` (random 64-char hex string)
- `FFMPEG_PATH` (optional on Windows; set `/usr/bin/ffmpeg` in Linux Docker containers)

---

## 3. Admin Dashboard Limitations & Production Upgrade Path

- **Local-Only Visibility**: Because no Firestore, Realtime Database, or backend user database is connected right now, `/admin` shows **only** accounts, login history, last-active timestamps, and completed sessions recorded in the current browser's `localStorage`. It does **not** aggregate users across other browsers or devices.
- **Development-Only Admin Gate**: Admin privileges are derived solely in runtime memory from `VITE_DEV_ADMIN_EMAIL` (active only in Vite dev mode unless `VITE_ENABLE_DEV_ADMIN=true` is explicitly opted in) and are never read from `localStorage`. Client-side email checks in compiled JS bundles are **not secure for a publicly deployed admin dashboard**.
- **What is needed for a multi-device production Admin Dashboard later**:
  1. Verify Firebase ID tokens on the Express server with `firebase-admin`.
  2. Assign Firebase Custom Claims (`admin: true`) via server CLI/script instead of comparing emails in frontend code.
  3. Persist user profiles, heartbeats, and practice records in a shared server database (e.g., MongoDB Atlas, PostgreSQL, or Firestore) queried by protected backend `/api/admin/*` endpoints.

---

## 4. Verification Commands

```bash
npm run install:all
npm run lint
npm run test:all
npm run build
```
