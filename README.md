# VocaLearn — SaaS English Learning & Typing Platform

> **"Learn English. Listen Better. Type Faster."**

VocaLearn is a production-grade, AI-powered English learning and typing practice platform. It combines video transcription, real-time typing speed exercises, active vocabulary building, listening comprehension, and personalized AI tutoring into a unified learning experience.

---

## 🌟 Architecture & Tech Stack

```
VocaLearn/
├── client/                     # Frontend Application
│   ├── src/
│   │   ├── components/         # Reusable UI & Layout Components (Navbar, Sidebar, GuideDrawer)
│   │   ├── context/            # React Contexts (ThemeContext, GuideContext)
│   │   ├── pages/              # App Pages (Dashboard, Practice, Landing, NotFound)
│   │   ├── services/           # API Client & Backend Service Adapters
│   │   ├── types/              # Strict TypeScript Interfaces & Domain Models
│   │   ├── App.tsx             # Root Router & Providers
│   │   ├── main.tsx            # Entry Point
│   │   └── index.css           # Tailwind CSS Base & Theme Directives
│   └── package.json
│
├── server/                     # Backend API Engine
│   ├── src/
│   │   ├── controllers/        # REST Controllers (Health, Status, etc.)
│   │   ├── middleware/         # Error Handling, 404, CORS
│   │   ├── routes/             # Versioned Express API Routes
│   │   ├── app.ts              # Express Application Factory
│   │   └── server.ts           # Server Listener & Process Entry
│   └── package.json
│
├── .gitignore
└── README.md
```

### Frontend Stack
- **Framework:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS (Custom SaaS palette, full Dark/Light theme persistence)
- **Routing:** React Router v7
- **Icons:** Lucide React
- **Analytics Visualization:** Recharts

### Backend Stack
- **Runtime:** Node.js v22 + Express.js + TypeScript (`tsx` watcher)
- **Architecture:** Clean layered REST architecture (controllers, routes, middleware)
- **Security & Headers:** CORS with origin isolation, json/url-encoded body parsers, centralized error middleware

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- Node.js >= 20.x
- npm >= 10.x

### 2. Backend Setup
```bash
cd server
npm install
npm run dev
```
The server will start on [http://localhost:5000](http://localhost:5000).
- Health check: `http://localhost:5000/api/health`
- Modules status: `http://localhost:5000/api/status`

### 3. Frontend Setup
```bash
cd client
npm install
npm run dev
```
The client will launch on [http://localhost:5173](http://localhost:5173) (or `http://127.0.0.1:5173`).

---

## 🎯 Development Roadmap

- [x] **Phase 1: Project Setup & Full-Stack Architecture**
  - Express + TypeScript API server
  - React + Vite + TypeScript client
  - Real-time client-to-backend API diagnostic bridge
  - Theme engine with persistent dark/light mode
  - "Guide Me" interactive sidebar walkthrough with persistent checklist & visited tick marks
- [ ] **Phase 3: Module 1 — Video-Based Typing Practice Engine**
  - Video player with synchronized subtitles
  - Real-time character comparison engine (correct green / error red / cursor position)
  - Real-time WPM, accuracy, and error calculation (deterministic)
  - Pause, replay sentence, and playback speed controls
- [ ] **Phase 4: Database Integration & Persistence** (MongoDB / Mongoose)
- [ ] **Phase 5: Secure Authentication & User Profiles** (JWT / Sessions)
- [ ] **Phase 6: Practice History & Deep Analytics**
- [ ] **Phase 7: Module 3 — Listening Comprehension**
- [ ] **Phase 8: Module 4 — Vocabulary Builder & Spaced Repetition**
- [ ] **Phase 9: Module 5 — Gamification, Streaks & Leaderboards**
- [ ] **Phase 10: Module 2 — AI English Tutor Integration** (LLM API)
- [ ] **Phase 11: Module 7 — Speaking & Pronunciation Practice**
- [ ] **Phase 12: Production Hardening, Security, SEO & Cloud Deployment**

