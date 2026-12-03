'use client';

import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, RotateCcw, Sparkles, X } from 'lucide-react';

import {
  DEFAULT_SKIN_LOOK,
  getLookTitle,
  getProtocolDescription,
  getRecommendedServices,
  getSelectedSkinType,
  getLabel,
  skinLookConfig,
  type SkinLookPreferences,
} from '../../data/skin/skinLookData';

interface Props {
  services: any[];
  onClose: () => void;
  onBookService?: (service: any) => void;
}

type SelectionKey = keyof SkinLookPreferences;

export default function SkinLookStudio({ services, onClose, onBookService }: Props) {
  const [preferences, setPreferences] = useState<SkinLookPreferences>(DEFAULT_SKIN_LOOK);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const recommendations = useMemo(
    () => getRecommendedServices(services, preferences),
    [services, preferences],
  );

  const selectedType = getSelectedSkinType(preferences);

  const update = (key: SelectionKey, value: string) =>
    setPreferences(p => ({ ...p, [key]: value }));

  const reset = () => {
    setPreferences(DEFAULT_SKIN_LOOK);
    setShowAdvanced(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">

        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">🎨</span>
              <h2 className="font-bold text-gray-900">{skinLookConfig.branding.title}</h2>
            </div>
            <p className="mt-1 text-xs text-gray-500">{skinLookConfig.branding.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Skin Look Studio"
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto">
          <div className="grid gap-6 p-5 lg:grid-cols-[1.15fr_.85fr] sm:p-7">

            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-600">
                <Sparkles size={13} />
                {skinLookConfig.branding.badge}
              </div>

              <SkinTypeWheel
                selectedId={preferences.skinTypeId}
                onSelect={id => update('skinTypeId', id)}
              />

              <OptionSection title="What's your main concern?" options={skinLookConfig.concerns}  selectedId={preferences.concernId}  onSelect={v => update('concernId', v)} />
              <OptionSection title="Your age group?"          options={skinLookConfig.ageGroups} selectedId={preferences.ageGroupId} onSelect={v => update('ageGroupId', v)} />
              <OptionSection title="What's your goal?"        options={skinLookConfig.goals}     selectedId={preferences.goalId}     onSelect={v => update('goalId', v)} />

              <button
                type="button"
                onClick={() => setShowAdvanced(p => !p)}
                className="mt-5 flex w-full items-center justify-between rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-left text-sm font-bold text-gray-800"
              >
                <span>Fine-tune my skin protocol</span>
                {showAdvanced ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>

              {showAdvanced && (
                <div className="mt-3 space-y-4">
                  <OptionSection title="Treatment area"   options={skinLookConfig.areas}       selectedId={preferences.areaId}      onSelect={v => update('areaId', v)} />
                  <OptionSection title="Intensity"        options={skinLookConfig.intensities} selectedId={preferences.intensityId} onSelect={v => update('intensityId', v)} />
                  <OptionSection title="Frequency"        options={skinLookConfig.frequencies} selectedId={preferences.frequencyId} onSelect={v => update('frequencyId', v)} />
                  <OptionSection title="Treatment family" options={skinLookConfig.categories}  selectedId={preferences.categoryId}  onSelect={v => update('categoryId', v)} />
                </div>
              )}
            </div>

            <div className="lg:sticky lg:top-0 lg:self-start">
              <MySkinProtocol
                preferences={preferences}
                recommendations={recommendations}
                selectedType={selectedType}
                onBookService={onBookService}
              />
              <button
                type="button"
                onClick={reset}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                <RotateCcw size={15} />
                Reset Protocol
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function SkinTypeWheel({ selectedId, onSelect }: { selectedId: string; onSelect: (id: string) => void }) {
  const types = skinLookConfig.skinTypes;
  const selected = types.find(t => t.id === selectedId);

  return (
    <section>
      <div className="mb-3">
        <h3 className="text-lg font-bold text-gray-900">Choose your skin type</h3>
        <p className="text-xs text-gray-500">Start with the type that matches you best.</p>
      </div>

      <div className="relative mx-auto mb-5 aspect-square w-full max-w-[330px]">
        <div className="absolute inset-0 rounded-full border border-gray-200 bg-white shadow-inner" />

        {types.map((t, i) => {
          const angle = (360 / types.length) * i - 90;
          const radius = 42;
          const x = 50 + radius * Math.cos((angle * Math.PI) / 180);
          const y = 50 + radius * Math.sin((angle * Math.PI) / 180);
          const isSel = selectedId === t.id;

          return (
            <button
              key={t.id}
              type="button"
              aria-label={`Choose ${t.name}`}
              onClick={() => onSelect(t.id)}
              className="absolute -translate-x-1/2 -translate-y-1/2 transition-transform hover:scale-110"
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <span
                className={[
                  'block h-12 w-12 rounded-full border-4 border-white shadow-lg sm:h-14 sm:w-14',
                  isSel ? 'ring-4 ring-emerald-300 ring-offset-2' : '',
                ].join(' ')}
                style={{ backgroundColor: t.hex }}
              />
              {isSel && (
                <span className="absolute inset-0 flex items-center justify-center text-white drop-shadow">
                  <Check size={17} />
                </span>
              )}
            </button>
          );
        })}

        <div className="absolute left-1/2 top-1/2 flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-8 border-white bg-white text-center shadow-lg">
          <span
            className="mb-1 h-7 w-7 rounded-full shadow"
            style={{ backgroundColor: selected?.hex ?? '#C9A66B' }}
          />
          <span className="px-2 text-[11px] font-bold text-gray-800">{selected?.name}</span>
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
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                  : 'border-gray-200 bg-white text-gray-600 hover:border-emerald-300',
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

function MySkinProtocol({
  preferences, recommendations, selectedType, onBookService,
}: {
  preferences: SkinLookPreferences;
  recommendations: any[];
  selectedType: any;
  onBookService?: (service: any) => void;
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-lg">
      <div className="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 p-6 text-white">
        <div className="absolute -right-12 -top-12 h-32 w-32 rounded-full opacity-20" style={{ backgroundColor: selectedType?.hex }} />
        <div className="relative">
          <span className="text-xs font-semibold uppercase tracking-wider text-white/70">
            {skinLookConfig.branding.resultTitle}
          </span>
          <h3 className="mt-1 text-2xl font-bold">{getLookTitle(preferences)}</h3>
          <p className="mt-2 text-xs text-white/80">Your personalised skin protocol</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px bg-gray-100">
        <ResultCell label="Skin Type" value={selectedType?.name ?? ''}                 accent={selectedType?.hex} />
        <ResultCell label="Concern"   value={getLabel(skinLookConfig.concerns,    preferences.concernId)} />
        <ResultCell label="Age Group" value={getLabel(skinLookConfig.ageGroups,   preferences.ageGroupId)} />
        <ResultCell label="Goal"      value={getLabel(skinLookConfig.goals,       preferences.goalId)} />
        <ResultCell label="Area"      value={getLabel(skinLookConfig.areas,       preferences.areaId)} />
        <ResultCell label="Intensity" value={getLabel(skinLookConfig.intensities, preferences.intensityId)} />
        <ResultCell label="Frequency" value={getLabel(skinLookConfig.frequencies, preferences.frequencyId)} />
        <ResultCell label="Family"    value={getLabel(skinLookConfig.categories,  preferences.categoryId)} />
      </div>

      <div className="border-t border-gray-100 p-4">
        <p className="text-xs leading-relaxed text-gray-500">
          <strong className="text-gray-800">Why this works:</strong>{' '}
          {getProtocolDescription(preferences)}
        </p>
      </div>

      <div className="border-t border-gray-100 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h4 className="font-bold text-gray-900">Recommended for you</h4>
            <p className="text-[11px] text-gray-500">Matched from our skin services</p>
          </div>
          <Sparkles size={18} className="text-emerald-500" />
        </div>

        {recommendations.length === 0 ? (
          <div className="rounded-2xl bg-gray-50 p-4 text-center">
            <div className="text-2xl">💆‍♀️</div>
            <p className="mt-1 text-xs font-semibold text-gray-800">
              Your protocol can be customised in-studio.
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
                      <span className="font-bold text-emerald-600">₹{service.price}</span>
                      {onBookService && (
                        <button
                          type="button"
                          onClick={() => onBookService(service)}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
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