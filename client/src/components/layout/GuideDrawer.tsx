import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Compass,
  CheckCircle2,
  Circle,
  ExternalLink,
  RotateCcw,
  Sparkles,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { useGuide } from '../../context/GuideContext';

export const GuideDrawer: React.FC = () => {
  const {
    isGuideOpen,
    closeGuide,
    steps,
    completeStep,
    resetProgress,
    completedStepsCount,
    visitedPages,
  } = useGuide();
  const navigate = useNavigate();

  if (!isGuideOpen) return null;

  const progressPercentage = Math.round((completedStepsCount / steps.length) * 100);

  const handleStepAction = (stepId: string, actionUrl?: string) => {
    completeStep(stepId);
    if (actionUrl) {
      navigate(actionUrl);
      closeGuide();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
        onClick={closeGuide}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white dark:bg-surface-cardDark shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col">
          {/* Header */}
          <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-surface-darker/60 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-brand-100 dark:bg-brand-950 text-brand-600 dark:text-brand-400">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  Guide Me Mode
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                    Active
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Step-by-step walkthrough & learning checklist
                </p>
              </div>
            </div>
            <button
              onClick={closeGuide}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close Guide Me"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Progress Bar */}
          <div className="px-6 py-4 bg-brand-50/50 dark:bg-brand-950/20 border-b border-brand-100 dark:border-brand-900/40">
            <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
              <span className="text-brand-700 dark:text-brand-300">
                Checklist Progress
              </span>
              <span className="text-brand-900 dark:text-brand-200 font-mono">
                {completedStepsCount} of {steps.length} ({progressPercentage}%)
              </span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
              <div
                className="bg-brand-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
          </div>

          {/* Steps List */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 mb-1">
              Step-by-Step Instructions
            </div>

            {steps.map((step, idx) => (
              <div
                key={step.id}
                className={`p-4 rounded-xl border transition-all ${
                  step.completed
                    ? 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'
                    : 'bg-white dark:bg-surface-cardDark border-brand-200 dark:border-brand-900 shadow-sm'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => completeStep(step.id)}
                    className="mt-0.5 shrink-0 focus:outline-none"
                    title={step.completed ? 'Step Completed' : 'Mark Completed'}
                  >
                    {step.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 fill-emerald-100 dark:fill-emerald-950" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 hover:text-brand-500" />
                    )}
                  </button>

                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4
                        className={`text-sm font-semibold ${
                          step.completed
                            ? 'text-slate-600 dark:text-slate-400 line-through'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {idx + 1}. {step.title}
                      </h4>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0">
                        {step.category}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {step.description}
                    </p>

                    {step.actionUrl && (
                      <button
                        onClick={() => handleStepAction(step.id, step.actionUrl)}
                        className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                      >
                        Open Target View <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Visited Destinations Summary */}
            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">
                  Visited Destinations ({visitedPages.length})
                </span>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Saved in localStorage
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {visitedPages.map((path) => (
                  <span
                    key={path}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50"
                  >
                    <span>✓</span>
                    <span>{path}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Architecture Tip */}
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-800 dark:text-amber-300">
                <span className="font-bold">Architecture Guardrail:</span> All typing logic is strictly decoupled from video player state. Punctuation, capitalization, and real-time accuracy run independently.
              </div>
            </div>
          </div>

          {/* Footer with Reset button */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-surface-darker/60 flex items-center justify-between">
            <button
              onClick={resetProgress}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Guide Progress
            </button>
            <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-brand-500" /> VocaLearn Guide
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

