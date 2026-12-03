'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, RotateCcw, X } from 'lucide-react';

import {
  DEFAULT_MAKEUP_LOOK,
  getLookTitle,
  getLookDescription,
  getRecommendedServices,
  getSelectedOccasion,
  getLabel,
  makeupLookConfig,
  type MakeupLookPreferences,
} from '../../data/makeup/makeupLookData';

interface Props {
  services: any[];
  onClose: () => void;
  onBookService?: (service: any) => void;
}

type Step = {
  key: keyof MakeupLookPreferences;
  question: string;
  options: readonly any[];
  useLabel?: boolean;
};

const STEPS: Step[] = [
  { key: 'occasionId', question: "What's the occasion?",       options: makeupLookConfig.occasions },
  { key: 'vibeId',     question: "What's your vibe?",          options: makeupLookConfig.vibes,    useLabel: true },
  { key: 'finishId',   question: 'Preferred finish?',          options: makeupLookConfig.finishes, useLabel: true },
  { key: 'durationId', question: 'How long do you need it?',   options: makeupLookConfig.durations,useLabel: true },
  { key: 'budgetId',   question: "What's your budget range?",  options: makeupLookConfig.budgets,  useLabel: true },
];

export default function MakeupStyleQuiz({ services, onClose, onBookService }: Props) {
  const [stepIdx, setStepIdx] = useState(0);
  const [preferences, setPreferences] = useState<MakeupLookPreferences>(DEFAULT_MAKEUP_LOOK);
  const [done, setDone] = useState(false);

  const step = STEPS[stepIdx];

  const recommendations = useMemo(
    () => (done ? getRecommendedServices(services, preferences) : []),
    [services, preferences, done],
  );

  const selectedOccasion = getSelectedOccasion(preferences);

  const choose = (value: string) => {
    setPreferences(p => ({ ...p, [step.key]: value }));
    if (stepIdx < STEPS.length - 1) setStepIdx(stepIdx + 1);
    else setDone(true);
  };

  const restart = () => {
    setPreferences(DEFAULT_MAKEUP_LOOK);
    setStepIdx(0);
    setDone(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">

        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="text-xl">💋</span>
            <h2 className="font-bold text-gray-900">Makeup Style Quiz</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quiz"
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-7">
          {!done ? (
            <>
              <div className="mb-6">
                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                  Step {stepIdx + 1} of {STEPS.length}
                </span>
                <h3 className="mt-2 text-xl font-bold text-gray-900">{step.question}</h3>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {step.options.map(o => {
                  const selected = (preferences[step.key] as string) === o.id;
                  const label = step.useLabel ? o.label : (o.name ?? o.label);
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => choose(o.id)}
                      className={[
                        'flex items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition',
                        selected
                          ? 'border-rose-500 bg-rose-50 text-rose-800'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-rose-300 hover:bg-rose-50/40',
                      ].join(' ')}
                    >
                      {o.emoji && <span className="text-lg">{o.emoji}</span>}
                      {o.hex && (
                        <span
                          className="h-5 w-5 rounded-full border border-white shadow"
                          style={{ backgroundColor: o.hex }}
                        />
                      )}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              {stepIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIdx(i => i - 1)}
                  className="mt-6 inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-700"
                >
                  <ChevronLeft size={14} /> Back
                </button>
              )}
            </>
          ) : (
            <QuizResult
              preferences={preferences}
              recommendations={recommendations}
              selectedOccasion={selectedOccasion}
              onBookService={onBookService}
              onRestart={restart}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function QuizResult({
  preferences, recommendations, selectedOccasion, onBookService, onRestart,
}: {
  preferences: MakeupLookPreferences;
  recommendations: any[];
  selectedOccasion: any;
  onBookService?: (service: any) => void;
  onRestart: () => void;
}) {
  return (
    <div>
      <div className="rounded-3xl bg-gradient-to-br from-rose-600 via-pink-600 to-purple-600 p-6 text-center text-white">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/15 text-2xl">{selectedOccasion?.emoji ?? '✨'}</div>
        <span className="text-xs font-semibold uppercase tracking-wider text-white/70">Your Makeup Look</span>
        <h3 className="mt-1 text-2xl font-bold">{getLookTitle(preferences)}</h3>
        <p className="mt-2 text-sm text-white/80">{getLookDescription(preferences)}</p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <Cell label="Occasion" value={selectedOccasion?.name ?? ''} accent={selectedOccasion?.hex} />
        <Cell label="Vibe"     value={getLabel(makeupLookConfig.vibes,     preferences.vibeId)} />
        <Cell label="Finish"   value={getLabel(makeupLookConfig.finishes,  preferences.finishId)} />
        <Cell label="Budget"   value={getLabel(makeupLookConfig.budgets,   preferences.budgetId)} />
      </div>

      <div className="mt-6">
        <h4 className="mb-3 font-bold text-gray-900">Recommended for you</h4>
        {recommendations.length === 0 ? (
          <div className="rounded-2xl bg-gray-50 p-4 text-center text-xs font-semibold text-gray-800">
            Your look can be customised in-studio.
          </div>
        ) : (
          <div className="space-y-3">
            {recommendations.map(s => (
              <div key={s.id ?? s.slug} className="rounded-2xl border border-gray-100 p-3">
                <div className="flex gap-3">
                  {s.image && <img src={s.image} alt={s.title} className="h-16 w-16 shrink-0 rounded-xl object-cover" />}
                  <div className="min-w-0 flex-1">
                    <h5 className="line-clamp-2 text-sm font-bold text-gray-900">{s.title}</h5>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-bold text-rose-600">₹{s.price}</span>
                      {onBookService && (
                        <button
                          type="button"
                          onClick={() => onBookService(s)}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                        >
                          Book
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onRestart}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
      >
        <RotateCcw size={15} /> Retake Quiz
      </button>
    </div>
  );
}

function Cell({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-2xl bg-gray-50 p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">{label}</div>
      <div className="mt-1 flex items-center gap-2 text-sm font-bold text-gray-800">
        {accent && <span className="h-4 w-4 rounded-full border border-white shadow" style={{ backgroundColor: accent }} />}
        <span className="truncate">{value}</span>
      </div>
    </div>
  );
}