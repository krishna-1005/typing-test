import React from 'react';
import {
  X,
  CheckCircle2,
  Circle,
  RotateCcw,
  Compass,
  Video,
  Info,
  Sparkles,
  Play,
  ArrowUpRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGuide } from '../../context/GuideContext';

export const GuideDrawer: React.FC = () => {
  const {
    isGuideOpen,
    closeGuide,
    steps,
    completeStep,
    resetProgress,
    completedStepsCount,
  } = useGuide();
  const navigate = useNavigate();

  if (!isGuideOpen) return null;

  const totalSteps = steps.length;
  const progressPercentage =
    totalSteps > 0 ? Math.round((completedStepsCount / totalSteps) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Guide Me drawer"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={closeGuide}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white dark:bg-surface-dark border-l border-zinc-200 dark:border-white/[0.08] shadow-2xl flex flex-col h-full animate-panelEnter">
          {/* Header */}
          <div className="p-6 border-b border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50/70 dark:bg-white/[0.02]">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-brand-600/15 text-brand-600 dark:text-brand-400 border border-brand-500/20">
                  <Compass className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-zinc-950 dark:text-white tracking-tight">
                    Studio Guide Me
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Interactive workflow checklist & review
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeGuide}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] transition-colors"
                aria-label="Close guide panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Progress Bar */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs font-medium mb-2">
                <span className="text-zinc-600 dark:text-zinc-300 tabular-nums">
                  {completedStepsCount} of {totalSteps} steps completed
                </span>
                <span className="font-mono font-semibold text-brand-600 dark:text-brand-400 tabular-nums">
                  {progressPercentage}%
                </span>
              </div>
              <div className="h-1.5 w-full bg-zinc-200 dark:bg-white/[0.08] rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-600 dark:bg-brand-500 rounded-full transition-all duration-300"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>
          </div>

          {/* Step List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {steps.map((step, index) => (
              <div
                key={step.id}
                className={`p-4 rounded-xl border transition-all duration-150 ${
                  step.completed
                    ? 'bg-emerald-500/[0.05] border-emerald-500/20'
                    : 'bg-white dark:bg-surface-cardDark border-zinc-200/80 dark:border-white/[0.08] hover:border-brand-500/30'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => completeStep(step.id)}
                    className="mt-0.5 shrink-0 focus:outline-none"
                    title={step.completed ? 'Completed' : 'Mark step complete'}
                    aria-label={
                      step.completed ? `${step.title} completed` : `Complete ${step.title}`
                    }
                  >
                    {step.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    ) : (
                      <Circle className="w-5 h-5 text-zinc-300 dark:text-zinc-600 hover:text-brand-500 transition-colors" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                        Step {index + 1} · {step.category}
                      </span>
                      {step.completed && (
                        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          Done
                        </span>
                      )}
                    </div>

                    <h3
                      className={`text-sm font-semibold ${
                        step.completed
                          ? 'text-zinc-500 dark:text-zinc-400 line-through'
                          : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {step.title}
                    </h3>

                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      {step.description}
                    </p>

                    {step.actionUrl && !step.completed && (
                      <button
                        type="button"
                        onClick={() => {
                          navigate(step.actionUrl!);
                          completeStep(step.id);
                          closeGuide();
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 pt-1"
                      >
                        <Play className="w-3 h-3" />
                        Go to workspace
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Quick launch card */}
            <div className="p-4 rounded-xl bg-brand-600 text-white space-y-2.5">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Video className="w-4 h-4" />
                <span>Ready for Smart Sentence practice?</span>
              </div>
              <p className="text-xs text-brand-100 leading-relaxed">
                Practice acoustic dialogue phrases with instant audio isolation and clean WPM metrics.
              </p>
              <button
                type="button"
                onClick={() => {
                  navigate('/practice/video');
                  closeGuide();
                }}
                className="w-full py-2 px-3 rounded-lg bg-white text-brand-700 font-semibold text-xs hover:bg-brand-50 transition-colors"
              >
                Open Video Practice Studio
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-500/[0.06] border border-amber-500/20 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
                <span className="font-semibold">Engine Architecture:</span> Flexible typing comparison decouples punctuation and case tolerance from transcript storage and WPM math.
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50/70 dark:bg-white/[0.02] flex items-center justify-between">
            <button
              type="button"
              onClick={resetProgress}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Checklist
            </button>
            <span className="text-[11px] text-zinc-400 font-medium inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-brand-500" /> VocaLearn Guide
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
