import React, { useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import {
  Video,
  Headphones,
  BookOpen,
  Award,
  Trophy,
  BarChart3,
  Bot,
  Mic,
  Settings as SettingsIcon,
  User,
  Sparkles,
  CheckCircle2,
  Clock,
  Code2,
  Play,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';

interface ModuleConfig {
  title: string;
  subtitle: string;
  phase: string;
  icon: React.ElementType;
  color: string;
  description: string;
  features: string[];
  techNotes: string[];
}

const MODULE_CONFIGS: Record<string, ModuleConfig> = {
  '/practice/video': {
    title: 'Module 1: Video-Based Typing Practice',
    subtitle: 'Primary Core Learning Engine',
    phase: 'Phase 3 (Next Up)',
    icon: Video,
    color: 'brand',
    description:
      'The foundational core of VocaLearn: watch high-definition curated English videos, listen to authentic spoken dialogues, and type the synchronized sentences with sub-millisecond character matching.',
    features: [
      'Synchronized video player with customizable speed (0.75x, 1x, 1.25x)',
      'Sub-sentence transcript playback and automatic looping/repeat',
      'Real-time character matching with instantaneous visual feedback',
      'Independent deterministic typing engine (WPM, accuracy, error count)',
      'Difficulty tiers: Beginner, Intermediate, Advanced, Expert',
      'Post-session comprehensive performance review report',
    ],
    techNotes: [
      'Strict decoupling: typing state engine is independent of video player lifecycle',
      'Handles full punctuation, capitalization, spaces, and contractions accurately',
      'No AI reliance for deterministic metrics calculation',
    ],
  },
  '/practice/listening': {
    title: 'Module 3: Listening Comprehension',
    subtitle: 'Aural English Fluency',
    phase: 'Phase 7',
    icon: Headphones,
    color: 'info',
    description:
      'Train your ear to comprehend various English accents, sentence structures, and fast conversational rhythms with progressive comprehension tests.',
    features: [
      'Curated audio conversations with multiple global accents',
      'Fill-in-the-blanks and listening cloze tests',
      'Multiple-choice comprehension assessments',
      'Sentence ordering and aural identification tests',
    ],
    techNotes: ['Audio streaming with buffered preloading', 'Multi-tier difficulty scoring'],
  },
  '/vocabulary': {
    title: 'Module 4: Vocabulary Builder',
    subtitle: 'Active Lexicon & Spaced Repetition',
    phase: 'Phase 8',
    icon: BookOpen,
    color: 'warning',
    description:
      'Acquire, retain, and master essential English words with smart flashcards, contextual definitions, synonyms, and Leitner spaced repetition.',
    features: [
      'Daily curated vocabulary drops based on your skill level',
      'Personal word vault to bookmark difficult terms',
      'Interactive flashcards with audio pronunciations',
      'Spaced repetition algorithms to maximize long-term retention',
    ],
    techNotes: ['Local persistence with offline caching', 'Database sync in Phase 4-5'],
  },
  '/challenges': {
    title: 'Module 5: Daily Challenges',
    subtitle: 'Consistency & Gamified Goals',
    phase: 'Phase 9',
    icon: Award,
    color: 'success',
    description:
      'Engage with daily and weekly learning quests designed to reinforce English mastery and typing speed without rewarding superficial grinding.',
    features: [
      'Daily streak system with freeze protection',
      'XP multiplier challenges (e.g. 98% accuracy on 60 WPM)',
      'Milestone badges and unlockable learning avatars',
    ],
    techNotes: ['Deterministic server-side verification of completion'],
  },
  '/leaderboard': {
    title: 'Module 5: Global & Weekly Leaderboards',
    subtitle: 'Community Motivation & Rankings',
    phase: 'Phase 9',
    icon: Trophy,
    color: 'brand',
    description:
      'Compare your speed, accuracy, and listening mastery with learners worldwide across fair, anti-cheat verified leaderboards.',
    features: ['Weekly reset leagues', 'Tier-based divisions', 'Friend comparisons'],
    techNotes: ['Rate-limited updates', 'Sanitized typing metrics submission'],
  },
  '/analytics': {
    title: 'Module 6: User Analytics & Deep Insights',
    subtitle: 'Data-Driven Skill Progression',
    phase: 'Phase 6',
    icon: BarChart3,
    color: 'brand',
    description:
      'Comprehensive visualizations of your typing velocity curves, accuracy bottlenecks, vocabulary retention curves, and practice consistency.',
    features: [
      'WPM trend lines and typing heatmaps',
      'Error character frequency analysis',
      'Practice duration and milestone projections',
    ],
    techNotes: ['Recharts interactive visualizations', 'Indexed historical sessions'],
  },
  '/tutor': {
    title: 'Module 2: AI English Tutor',
    subtitle: 'Contextual LLM Assistance',
    phase: 'Phase 10',
    icon: Bot,
    color: 'info',
    description:
      'Instant, beginner-friendly explanations of idioms, grammatical rules, subtle connotations, and personalized improvement tips.',
    features: [
      'One-click sentence explanation and grammar breakdown',
      'Synonym and antonym explorer with contextual examples',
      'Targeted recommendations based on error patterns',
    ],
    techNotes: [
      'Backend-secured LLM proxy with secret management',
      'Strict separation from deterministic metrics',
    ],
  },
  '/speaking': {
    title: 'Module 7: Speaking & Pronunciation',
    subtitle: 'Acoustic Feedback Engine',
    phase: 'Phase 11',
    icon: Mic,
    color: 'warning',
    description:
      'Practice speaking English aloud using your microphone with real-time phonetic analysis and pronunciation feedback.',
    features: [
      'Speech-to-text comparison against reference transcript',
      'Phonetic scoring and accent clarity feedback',
    ],
    techNotes: ['Browser Web Speech API & audio analysis hooks'],
  },
  '/profile': {
    title: 'User Profile & Identity',
    subtitle: 'Personalized Learner Account',
    phase: 'Phase 5',
    icon: User,
    color: 'neutral',
    description: 'Manage your learner persona, display name, preferences, and account credentials.',
    features: ['Account settings', 'Linked providers', 'Export practice history'],
    techNotes: ['JWT authentication and secure password hashing'],
  },
  '/settings': {
    title: 'Platform Settings',
    subtitle: 'Customization & Preferences',
    phase: 'Foundation',
    icon: SettingsIcon,
    color: 'neutral',
    description: 'Configure your typing preferences, sound effects, theme, and notifications.',
    features: ['Theme preferences', 'Audio sound effects toggle', 'Display density'],
    techNotes: ['Persistent in localStorage with instant hydration'],
  },
};

export const PracticePlaceholderPage: React.FC = () => {
  const location = useLocation();
  const path = location.pathname;
  const config = MODULE_CONFIGS[path] || MODULE_CONFIGS['/practice/video'];
  const Icon = config.icon;

  // Interactive sample typing engine preview for Module 1!
  const isVideoModule = path === '/practice/video';
  const sampleSentence = 'The English language opens doors to global opportunities.';
  const [typedInput, setTypedInput] = useState('');

  const renderSampleChars = () => {
    return sampleSentence.split('').map((char, index) => {
      const typedChar = typedInput[index];
      let colorClass = 'text-slate-400 dark:text-slate-500';
      let bgClass = '';

      if (typedChar !== undefined) {
        if (typedChar === char) {
          colorClass = 'text-emerald-600 dark:text-emerald-400 font-bold';
          bgClass = 'bg-emerald-50 dark:bg-emerald-950/40 rounded';
        } else {
          colorClass = 'text-rose-600 dark:text-rose-400 font-bold underline decoration-rose-500';
          bgClass = 'bg-rose-50 dark:bg-rose-950/40 rounded';
        }
      }

      const isCurrent = index === typedInput.length;

      return (
        <span
          key={index}
          className={`relative font-mono text-lg sm:text-xl transition-colors px-0.5 ${colorClass} ${bgClass} ${
            isCurrent ? 'border-b-2 border-brand-500 animate-pulse' : ''
          }`}
        >
          {char === ' ' ? '\u00A0' : char}
        </span>
      );
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Module Header Card */}
      <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <div className="p-3.5 rounded-2xl bg-brand-50 dark:bg-brand-950 text-brand-600 dark:text-brand-400 shadow-sm">
              <Icon className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                  {config.subtitle}
                </span>
                <Badge variant="brand">{config.phase}</Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                {config.title}
              </h1>
            </div>
          </div>

          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-brand-600"
          >
            ← Return to Dashboard
          </Link>
        </div>

        <p className="mt-4 text-slate-600 dark:text-slate-300 text-sm leading-relaxed max-w-3xl">
          {config.description}
        </p>
      </div>

      {/* If this is the Video Typing Module, display an Interactive Prototype & Specification Showcase */}
      {isVideoModule && (
        <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 sm:p-8 border-2 border-brand-500/40 shadow-md space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-600 dark:text-brand-400" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Module 1 Typing Engine Sandbox Preview
              </h3>
            </div>
            <span className="text-xs font-semibold text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/60 px-2.5 py-1 rounded-lg">
              Live Interactive Prototype
            </span>
          </div>

          {/* Mock Video Player Display */}
          <div className="relative aspect-video max-h-72 w-full rounded-2xl bg-slate-900 flex flex-col justify-between p-6 text-white overflow-hidden shadow-inner border border-slate-800">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                Lesson 01: Mastering Conversational Fluency
              </span>
              <span className="font-mono">00:14 / 02:45</span>
            </div>

            {/* Video center action */}
            <div className="self-center flex items-center justify-center w-14 h-14 rounded-full bg-brand-600/80 hover:bg-brand-600 text-white shadow-lg cursor-pointer transition-transform hover:scale-110">
              <Play className="w-6 h-6 fill-white ml-0.5" />
            </div>

            {/* Video bottom controls preview */}
            <div className="flex items-center justify-between text-xs text-slate-300 pt-2 border-t border-slate-800/80">
              <div className="flex items-center gap-3">
                <button className="flex items-center gap-1 hover:text-white">
                  <RotateCcw className="w-3.5 h-3.5" /> Replay Sentence (R)
                </button>
                <button className="flex items-center gap-1 hover:text-white">
                  <Volume2 className="w-3.5 h-3.5" /> 1.0x Speed
                </button>
              </div>
              <span className="text-[11px] font-mono text-slate-400">Sentence 3 of 12</span>
            </div>
          </div>

          {/* Real-time Typing Area */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold uppercase tracking-wider">
                Type the sentence you hear:
              </span>
              <span className="font-mono">
                {typedInput.length} / {sampleSentence.length} Chars
              </span>
            </div>

            {/* Sentence with real-time character matching highlight */}
            <div className="p-4 rounded-xl bg-white dark:bg-surface-cardDark border border-slate-200 dark:border-slate-800 leading-loose select-none">
              {renderSampleChars()}
            </div>

            {/* Live Typing Input */}
            <div>
              <input
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder="Start typing the sentence here to test the real-time matching..."
                className="w-full px-4 py-3 rounded-xl border border-brand-300 dark:border-brand-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 font-mono text-sm"
                autoFocus
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Correct
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Mistake
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-brand-500" /> Cursor
                </span>
              </div>
              {typedInput.length > 0 && (
                <button
                  onClick={() => setTypedInput('')}
                  className="text-brand-600 dark:text-brand-400 font-semibold hover:underline"
                >
                  Clear & Retype
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Feature Specifications & Technical Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Core Features */}
        <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            Module Key Features
          </h3>
          <ul className="space-y-3">
            {config.features.map((feature, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-2 shrink-0" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Technical Architecture Notes */}
        <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Code2 className="w-5 h-5 text-brand-500" />
            Architectural Guardrails
          </h3>
          <ul className="space-y-3">
            {config.techNotes.map((note, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-2 shrink-0" />
                <span>{note}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Next on Roadmap
            </span>
            <span className="font-semibold text-brand-600 dark:text-brand-400">
              VocaLearn Modular Roadmap
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
