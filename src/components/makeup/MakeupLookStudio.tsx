'use client';

import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, RotateCcw, Sparkles, X } from 'lucide-react';

import {
  DEFAULT_MAKEUP_LOOK,
  getLookDescription,
  getLookTitle,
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

type SelectionKey = keyof MakeupLookPreferences;

export default function MakeupLookStudio({ services, onClose, onBookService }: Props) {
  const [preferences, setPreferences] = useState<MakeupLookPreferences>(DEFAULT_MAKEUP_LOOK);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const recommendations = useMemo(
    () => getRecommendedServices(services, preferences),
    [services, preferences],
  );

  const selectedOccasion = getSelectedOccasion(preferences);

  const update = (key: SelectionKey, value: string) =>
    setPreferences(p => ({ ...p, [key]: value }));

  const reset = () => {
    setPreferences(DEFAULT_MAKEUP_LOOK);
    setShowAdvanced(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">

        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">💄</span>
              <h2 className="font-bold text-gray-900">{makeupLookConfig.branding.title}</h2>
            </div>
            <p className="mt-1 text-xs text-gray-500">{makeupLookConfig.branding.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Makeup Look Studio"
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto">
          <div className="grid gap-6 p-5 lg:grid-cols-[1.15fr_.85fr] sm:p-7">

            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600">
                <Sparkles size={13} />
                {makeupLookConfig.branding.badge}
              </div>

              <OccasionWheel
                selectedId={preferences.occasionId}
                onSelect={id => update('occasionId', id)}
              />

              <OptionSection title="What's your vibe?"   options={makeupLookConfig.vibes}     selectedId={preferences.vibeId}     onSelect={v => update('vibeId', v)} />
              <OptionSection title="Preferred finish?"    options={makeupLookConfig.finishes}  selectedId={preferences.finishId}   onSelect={v => update('finishId', v)} />
              <OptionSection title="Coverage?"             options={makeupLookConfig.coverages} selectedId={preferences.coverageId} onSelect={v => update('coverageId', v)} />
              <OptionSection title="How long do you need it?" options={makeupLookConfig.durations} selectedId={preferences.durationId} onSelect={v => update('durationId', v)} />

              <button
                type="button"
                onClick={() => setShowAdvanced(p => !p)}
                className="mt-5 flex w-full items-center justify-between rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-left text-sm font-bold text-gray-800"
              >
                <span>Fine-tune my makeup look</span>
                {showAdvanced ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>

              {showAdvanced && (
                <div className="mt-3 space-y-4">
                  <OptionSection title="Skin tone"        options={makeupLookConfig.skinTones} selectedId={preferences.skinToneId} onSelect={v => update('skinToneId', v)} />
                  <OptionSection title="Face shape"       options={makeupLookConfig.faceShapes} selectedId={preferences.faceShapeId} onSelect={v => update('faceShapeId', v)} />
                  <OptionSection title="Budget"           options={makeupLookConfig.budgets} selectedId={preferences.budgetId} onSelect={v => update('budgetId', v)} />
                  <OptionSection title="Look family"      options={makeupLookConfig.categories} selectedId={preferences.categoryId} onSelect={v => update('categoryId', v)} />
                </div>
              )}
            </div>

            <div className="lg:sticky lg:top-0 lg:self-start">
              <MyMakeupLook
                preferences={preferences}
                recommendations={recommendations}
                selectedOccasion={selectedOccasion}
                onBookService={onBookService}
              />
              <button
                type="button"
                onClick={reset}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                <RotateCcw size={15} />
                Reset Look
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function OccasionWheel({ selectedId, onSelect }: { selectedId: string; onSelect: (id: string) => void }) {
  const occasions = makeupLookConfig.occasions;
  const selected = occasions.find(o => o.id === selectedId);

  return (
    <section>
      <div className="mb-3">
        <h3 className="text-lg font-bold text-gray-900">What's the occasion?</h3>
        <p className="text-xs text-gray-500">Start with the event you're getting ready for.</p>
      </div>

      <div className="relative mx-auto mb-5 aspect-square w-full max-w-[360px]">
        <div className="absolute inset-0 rounded-full border border-gray-200 bg-white shadow-inner" />

        {occasions.map((o, i) => {
          const angle = (360 / occasions.length) * i - 90;
          const radius = 42;
          const x = 50 + radius * Math.cos((angle * Math.PI) / 180);
          const y = 50 + radius * Math.sin((angle * Math.PI) / 180);
          const isSel = selectedId === o.id;

          return (
            <button
              key={o.id}
              type="button"
              aria-label={`Choose ${o.name}`}
              onClick={() => onSelect(o.id)}
              className="absolute -translate-x-1/2 -translate-y-1/2 transition-transform hover:scale-110"
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <span
                className={[
                  'flex h-12 w-12 items-center justify-center rounded-full border-4 border-white text-xl shadow-lg sm:h-14 sm:w-14',
                  isSel ? 'ring-4 ring-rose-300 ring-offset-2' : '',
                ].join(' ')}
                style={{ backgroundColor: o.hex }}
              >
                <span>{o.emoji}</span>
                {isSel && (
                  <span className="absolute inset-0 flex items-center justify-center text-white drop-shadow">
                    <Check size={16} />
                  </span>
                )}
              </span>
            </button>
          );
        })}

        <div className="absolute left-1/2 top-1/2 flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-8 border-white bg-white text-center shadow-lg">
          <span className="text-2xl">{selected?.emoji}</span>
          <span className="mt-1 px-2 text-[11px] font-bold text-gray-800">{selected?.name}</span>
        </div>
      </div>

      {selected && (
        <div className="rounded-2xl bg-gray-50 p-4 text-center">
          <p className="text-sm font-bold text-gray-900">{selected.name}</p>
          <p className="mt-1 text-xs leading-relaxed text-gray-500">{selected.description}</p>
        </div>
      )}
    </section>
  );
}

function OptionSection({
  title, options, selectedId, onSelect,
}: {
  title: string;
  options: readonly { id: string; label?: string; name?: string; emoji?: string }[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="mt-6">
      <h3 className="mb-3 text-sm font-bold text-gray-900">{title}</h3>
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {options.map(o => {
          const sel = selectedId === o.id;
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => onSelect(o.id)}
              className={[
                'shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold transition',
                sel
                  ? 'border-rose-500 bg-rose-50 text-rose-700'
                  : 'border-gray-200 bg-white text-gray-600 hover:border-rose-300',
              ].join(' ')}
            >
              {o.emoji && <span className="mr-1">{o.emoji}</span>}
              {o.label ?? o.name}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function MyMakeupLook({
  preferences, recommendations, selectedOccasion, onBookService,
}: {
  preferences: MakeupLookPreferences;
  recommendations: any[];
  selectedOccasion: any;
  onBookService?: (service: any) => void;
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-rose-100 bg-white shadow-lg">
      <div className="relative overflow-hidden bg-gradient-to-br from-rose-600 via-pink-600 to-purple-600 p-6 text-white">
        <div className="absolute -right-12 -top-12 h-32 w-32 rounded-full opacity-20" style={{ backgroundColor: selectedOccasion?.hex }} />
        <div className="relative">
          <span className="text-xs font-semibold uppercase tracking-wider text-white/70">
            {makeupLookConfig.branding.resultTitle}
          </span>
          <h3 className="mt-1 text-2xl font-bold">{getLookTitle(preferences)}</h3>
          <p className="mt-2 text-xs text-white/80">Your personalised makeup recommendations</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px bg-gray-100">
        <ResultCell label="Occasion" value={selectedOccasion?.name ?? ''} accent={selectedOccasion?.hex} />
        <ResultCell label="Vibe"     value={getLabel(makeupLookConfig.vibes,    preferences.vibeId)} />
        <ResultCell label="Finish"   value={getLabel(makeupLookConfig.finishes, preferences.finishId)} />
        <ResultCell label="Coverage" value={getLabel(makeupLookConfig.coverages,preferences.coverageId)} />
        <ResultCell label="Duration" value={getLabel(makeupLookConfig.durations,preferences.durationId)} />
        <ResultCell label="Budget"   value={getLabel(makeupLookConfig.budgets,  preferences.budgetId)} />
        <ResultCell label="Skin Tone" value={getLabel(makeupLookConfig.skinTones, preferences.skinToneId)} />
        <ResultCell label="Face Shape" value={getLabel(makeupLookConfig.faceShapes, preferences.faceShapeId)} />
      </div>

      <div className="border-t border-gray-100 p-4">
        <p className="text-xs leading-relaxed text-gray-500">
          <strong className="text-gray-800">Why this works:</strong>{' '}
          {getLookDescription(preferences)}
        </p>
      </div>

      <div className="border-t border-gray-100 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h4 className="font-bold text-gray-900">Recommended for you</h4>
            <p className="text-[11px] text-gray-500">Matched from our makeup services</p>
          </div>
          <Sparkles size={18} className="text-rose-500" />
        </div>

        {recommendations.length === 0 ? (
          <div className="rounded-2xl bg-gray-50 p-4 text-center">
            <div className="text-2xl">💄</div>
            <p className="mt-1 text-xs font-semibold text-gray-800">
              Your look can be customised in-studio.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {recommendations.map(service => (
              <div key={service.id ?? service.slug} className="rounded-2xl border border-gray-100 p-3">
                <div className="flex gap-3">
                  {service.image && (
                    <img src={service.image} alt={service.title} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <h5 className="line-clamp-2 text-sm font-bold text-gray-900">{service.title}</h5>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-bold text-rose-600">₹{service.price}</span>
                      {onBookService && (
                        <button
                          type="button"
                          onClick={() => onBookService(service)}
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
    </div>
  );
}

function ResultCell({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="bg-white p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">{label}</div>
      <div className="mt-1 flex items-center gap-2 text-xs font-bold text-gray-800">
        {accent && <span className="h-4 w-4 shrink-0 rounded-full border border-white shadow" style={{ backgroundColor: accent }} />}
        <span className="truncate">{value}</span>
      </div>
    </div>
  );
}