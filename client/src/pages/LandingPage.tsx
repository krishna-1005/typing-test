import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Play,
  ArrowRight,
  Video,
  Headphones,
  BookOpen,
  Zap,
  ShieldCheck,
  Check,
  Keyboard,
  Globe,
} from 'lucide-react';
import { ThemeToggle } from '../components/common/ThemeToggle';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-darker text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 w-full bg-white/80 dark:bg-surface-darker/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-brand-500/25">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
              Voca<span className="text-brand-600 dark:text-brand-400">Learn</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <Link to="/features" className="hover:text-brand-600 dark:hover:text-brand-400 transition-colors">
              Features
            </Link>
            <Link to="/pricing" className="hover:text-brand-600 dark:hover:text-brand-400 transition-colors">
              Pricing
            </Link>
            <Link to="/about" className="hover:text-brand-600 dark:hover:text-brand-400 transition-colors">
              About
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-semibold text-sm shadow-md shadow-brand-500/25 transition-all hover:scale-102"
            >
              <span>Go to App</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-20 pb-24 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-50 dark:bg-brand-950/80 border border-brand-200 dark:border-brand-800 text-brand-700 dark:text-brand-300 text-xs sm:text-sm font-semibold mb-6 shadow-sm">
            <Sparkles className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            Production-Ready AI-Powered English & Typing SaaS
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold text-slate-900 dark:text-white tracking-tight max-w-4xl mx-auto leading-tight sm:leading-tight">
            Learn English. <br className="hidden sm:inline" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-600 via-indigo-500 to-cyan-500">
              Listen Better. Type Faster.
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            The all-in-one platform fusing authentic video listening, real-time typing speed, active vocabulary retention, and AI tutoring into a unified learning experience.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/dashboard"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-base shadow-xl shadow-brand-600/30 transition-all hover:scale-105"
            >
              <Play className="w-5 h-5 fill-white" />
              Start Free Practice
            </Link>
            <Link
              to="/practice/video"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white dark:bg-surface-cardDark hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white font-semibold text-base border border-slate-200 dark:border-slate-700 transition-all shadow-sm"
            >
              <Keyboard className="w-5 h-5 text-brand-500" />
              Preview Video Typing Engine
            </Link>
          </div>

          {/* Social proof / Highlights */}
          <div className="mt-12 flex flex-wrap justify-center items-center gap-6 sm:gap-10 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Full-Stack Architecture</span>
            </div>
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-brand-500" />
              <span>Sub-Millisecond Typing Engine</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-500" />
              <span>Global English Accents</span>
            </div>
          </div>
        </div>

        {/* Ambient background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-brand-500/10 blur-[120px] rounded-full pointer-events-none" />
      </section>

      {/* Core Feature Matrix */}
      <section className="py-16 bg-slate-50 dark:bg-surface-cardDark/50 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
              Integrated Modules
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
              Engineered for Complete Fluency
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Why practice typing and English separately when you can achieve dual mastery in half the time?
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-white dark:bg-surface-cardDark border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
              <div className="p-3 rounded-xl bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-400 w-fit mb-4">
                <Video className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                Video-Based Typing Practice
              </h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Watch native speakers, listen to sentence cadence, and transcribe subtitles in real-time with instant character-by-character feedback.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-surface-cardDark border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
              <div className="p-3 rounded-xl bg-cyan-50 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400 w-fit mb-4">
                <Headphones className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                Listening Comprehension
              </h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Develop a razor-sharp ear for varied accents, workplace dialogues, and casual idioms through interactive audio quizzes.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-surface-cardDark border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
              <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 w-fit mb-4">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                Vocabulary Builder
              </h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Retain vocabulary permanently with spaced repetition flashcards, contextual definitions, synonyms, and pronunciation guides.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Target Audience Section */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
              Built for Growth
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
              Who is VocaLearn For?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                title: 'Students & College Placements',
                desc: 'Prepare for campus interviews, corporate typing tests, and English fluency exams.',
              },
              {
                title: 'Working Professionals',
                desc: 'Accelerate written email communication and master native listening comprehension.',
              },
              {
                title: 'Language Beginners',
                desc: 'Overcome language hesitation with guided, step-by-step interactive exercises.',
              },
              {
                title: 'Typing Enthusiasts',
                desc: 'Elevate beyond random word tests by typing authentic, meaningful conversational English.',
              },
              {
                title: 'ESL Learners',
                desc: 'Bridge the gap between textbook grammar and natural spoken English cadence.',
              },
              {
                title: 'Competitive Coders & Writers',
                desc: 'Achieve 80+ WPM typing speed with high accuracy and reduced finger fatigue.',
              },
            ].map((audience, idx) => (
              <div
                key={idx}
                className="p-5 rounded-2xl bg-white dark:bg-surface-cardDark border border-slate-200 dark:border-slate-800 shadow-sm"
              >
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-sm">
                  <Check className="w-4 h-4 text-emerald-500" />
                  <span>{audience.title}</span>
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {audience.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Teaser */}
      <section className="py-16 bg-slate-50 dark:bg-surface-cardDark/50 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
            Freemium SaaS Model
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            Free to Learn. Powerful to Scale.
          </h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Enjoy full access to foundational exercises with no credit card required.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6 text-left">
            <div className="p-6 rounded-2xl bg-white dark:bg-surface-cardDark border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">Free Starter Plan</h3>
              <p className="text-xs text-slate-500">Perfect for daily casual learners</p>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono">$0</div>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2">✓ Daily video typing practice</li>
                <li className="flex items-center gap-2">✓ Core listening tests</li>
                <li className="flex items-center gap-2">✓ Basic vocabulary flashcards</li>
                <li className="flex items-center gap-2">✓ Daily challenges & streaks</li>
              </ul>
              <Link
                to="/dashboard"
                className="w-full inline-flex items-center justify-center py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 font-semibold text-xs text-slate-800 dark:text-white transition-colors"
              >
                Launch Free Dashboard
              </Link>
            </div>

            <div className="p-6 rounded-2xl bg-gradient-to-b from-brand-900 to-indigo-950 text-white border border-brand-700 shadow-md space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">Pro Mastery</h3>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-brand-500 text-white">
                  Coming Soon
                </span>
              </div>
              <p className="text-xs text-slate-300">For ambitious professionals & test-takers</p>
              <div className="text-2xl font-extrabold font-mono">$9<span className="text-xs font-normal text-slate-300">/month</span></div>
              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-center gap-2">✓ Unlimited video typing lessons</li>
                <li className="flex items-center gap-2">✓ Advanced AI English tutor assistance</li>
                <li className="flex items-center gap-2">✓ Deep analytics & error frequency heatmaps</li>
                <li className="flex items-center gap-2">✓ Acoustic speech & pronunciation grading</li>
              </ul>
              <button
                disabled
                className="w-full py-2.5 rounded-xl bg-white/20 text-white font-semibold text-xs opacity-75 cursor-not-allowed"
              >
                Planned for Phase 12
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-darker py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            © {new Date().getFullYear()} VocaLearn SaaS. All rights reserved. "Learn English. Listen Better. Type Faster."
          </div>
          <div className="flex items-center gap-4">
            <Link to="/features" className="hover:text-slate-800 dark:hover:text-slate-200">
              Features
            </Link>
            <Link to="/pricing" className="hover:text-slate-800 dark:hover:text-slate-200">
              Pricing
            </Link>
            <Link to="/dashboard" className="hover:text-slate-800 dark:hover:text-slate-200 font-semibold text-brand-600">
              App Dashboard →
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
