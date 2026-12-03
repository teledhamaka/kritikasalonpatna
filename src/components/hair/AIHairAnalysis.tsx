'use client';

import { trackAI } from '@/lib/analytics';

import { ChangeEvent, useMemo, useState } from 'react';
import {
  ArrowRight,
  Camera,
  ImagePlus,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';

import {
  DEFAULT_HAIR_LOOK,
  getRecommendedServices,
  hairLookConfig,
  type HairLookPreferences,
} from '../../data/hair/hairLookData';

interface AIHairAnalysisProps {
  services: any[];
  onClose: () => void;
  onBookService?: (service: any) => void;
}

interface AnalysisResponse {
  success?: boolean;
  message?: string;
  preferences?: Partial<HairLookPreferences>;
  analysis?: {
    hairLength?: string;
    hairTexture?: string;
    currentStyle?: string;
    suggestedColours?: string[];
    suggestedStyles?: string[];
    suggestedFinish?: string;
    confidence?: number;
  };
}

const MAX_FILE_SIZE =
  hairLookConfig.aiAnalysis.maxFileSizeMB * 1024 * 1024;
const ACCEPTED_TYPES = hairLookConfig.aiAnalysis.acceptedTypes;

export default function AIHairAnalysis({
  services,
  onClose,
  onBookService,
}: AIHairAnalysisProps) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState('');

  const handleFile = (selectedFile: File) => {
    setError('');
    setResult(null);

    if (!ACCEPTED_TYPES.includes(selectedFile.type)) {
      setError('Please upload a JPG, PNG or WebP image.');
      return;
    }
    if (selectedFile.size > MAX_FILE_SIZE) {
      setError(`Please choose an image smaller than ${hairLookConfig.aiAnalysis.maxFileSizeMB} MB.`);
      return;
    }

    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) handleFile(selectedFile);
  };

  const clearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setResult(null);
    setError('');
  };

  const analyse = async () => {
    if (!file) {
      setError('Please upload a hair photo first.');
      return;
    }

    setIsAnalysing(true);
    trackAI('start', 'hair');
    setError('');

    try {
      const formData = new FormData();
      formData.append('image', file);

      const response = await fetch(hairLookConfig.aiAnalysis.endpoint, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.message || 'Unable to analyse the image right now.');
      }

      setResult(data);
      trackAI('complete', 'hair');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.',
      );
    } finally {
      setIsAnalysing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">

        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">✨</span>
              <h2 className="font-bold text-gray-900">AI Hair Analysis</h2>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              Discover hair styles that may suit your photo.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Hair Analysis"
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto">
          {!result ? (
            <UploadView
              file={file}
              previewUrl={previewUrl}
              isDragging={isDragging}
              isAnalysing={isAnalysing}
              error={error}
              onFileChange={onFileChange}
              onDrop={event => {
                event.preventDefault();
                setIsDragging(false);
                const dropped = event.dataTransfer.files?.[0];
                if (dropped) handleFile(dropped);
              }}
              onDragOver={event => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onClear={clearFile}
              onAnalyse={analyse}
            />
          ) : (
            <AnalysisResult
              result={result}
              services={services}
              onBookService={onBookService}
              onRetake={clearFile}
              onClose={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function UploadView({
  file,
  previewUrl,
  isDragging,
  isAnalysing,
  error,
  onFileChange,
  onDrop,
  onDragOver,
  onDragLeave,
  onClear,
  onAnalyse,
}: {
  file: File | null;
  previewUrl: string | null;
  isDragging: boolean;
  isAnalysing: boolean;
  error: string;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onDrop: (event: React.DragEvent<HTMLLabelElement>) => void;
  onDragOver: (event: React.DragEvent<HTMLLabelElement>) => void;
  onDragLeave: () => void;
  onClear: () => void;
  onAnalyse: () => void;
}) {
  return (
    <div className="p-5 sm:p-7">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-100 to-cyan-100 text-2xl">
          ✨
        </div>
        <h3 className="text-xl font-bold text-gray-900">Find your hair style</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gray-500">
          Upload a clear photo of your hair and get style suggestions for colour, cut, finish and treatments.
        </p>
      </div>

      {!previewUrl ? (
        <label
          htmlFor="ai-hair-photo"
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          className={[
            'flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 text-center transition sm:p-12',
            isDragging
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-200 bg-gray-50 hover:border-blue-300 hover:bg-blue-50/50',
          ].join(' ')}
        >
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-blue-500 shadow-sm">
            <ImagePlus size={28} />
          </div>
          <p className="font-bold text-gray-900">Upload a hair photo</p>
          <p className="mt-1 text-xs text-gray-500">
            JPG, PNG or WebP · Max {hairLookConfig.aiAnalysis.maxFileSizeMB} MB
          </p>
          <span className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white">
            Choose Photo
          </span>
          <input
            id="ai-hair-photo"
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            onChange={onFileChange}
            className="sr-only"
          />
        </label>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-gray-100 bg-gray-50">
          <div className="relative aspect-[4/3] w-full bg-gray-100">
            <img
              src={previewUrl}
              alt="Uploaded hair photo preview"
              className="h-full w-full object-contain"
            />
            <button
              type="button"
              onClick={onClear}
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/75"
              aria-label="Remove uploaded photo"
            >
              <X size={17} />
            </button>
          </div>

          <div className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-blue-500 shadow-sm">
              <Camera size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-gray-800">{file?.name}</p>
              {file && (
                <p className="text-[11px] text-gray-500">{formatFileSize(file.size)}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {!previewUrl && (
        <div className="mt-5 grid grid-cols-3 gap-2">
          <Tip icon="💡" text="Good lighting" />
          <Tip icon="📸" text="Clear photo" />
          <Tip icon="💇‍♀️" text="Show your hair" />
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl bg-red-50 p-3 text-center text-xs font-medium text-red-600">
          {error}
        </div>
      )}

      {previewUrl && (
        <button
          type="button"
          onClick={onAnalyse}
          disabled={isAnalysing}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 px-5 py-3.5 text-sm font-bold text-white shadow-md transition hover:from-blue-700 hover:to-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isAnalysing ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              Analysing your hair style...
            </>
          ) : (
            <>
              <Sparkles size={17} />
              Analyse My Hair Style
              <ArrowRight size={16} />
            </>
          )}
        </button>
      )}

      <p className="mt-5 text-center text-[10px] leading-relaxed text-gray-400">
        {hairLookConfig.aiAnalysis.disclaimer}
      </p>
    </div>
  );
}

function AnalysisResult({
  result,
  services,
  onBookService,
  onRetake,
  onClose,
}: {
  result: AnalysisResponse;
  services: any[];
  onBookService?: (service: any) => void;
  onRetake: () => void;
  onClose: () => void;
}) {
  const preferences = result.preferences;

  /*
   * FIX: always merge whatever the AI returned over DEFAULT_HAIR_LOOK
   * before calling getRecommendedServices. This guarantees a complete
   * HairLookPreferences object, so recommendations are ALWAYS produced
   * whenever at least one service in the catalogue can be scored.
   *
   * No more `isCompletePreferences()` type-guard that silently returns [].
   */
  const recommendations = useMemo(() => {
    const mergedPreferences: HairLookPreferences = {
      ...DEFAULT_HAIR_LOOK,
      ...(preferences ?? {}),
    };

    return getRecommendedServices(
      services,
      mergedPreferences,
    ).slice(0, hairLookConfig.aiAnalysis.maxRecommendations);
  }, [preferences, services]);

  return (
    <div className="p-5 sm:p-7">
      <div className="rounded-3xl bg-gradient-to-br from-blue-600 via-cyan-600 to-teal-600 p-6 text-center text-white">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/15 text-2xl">
          ✨
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-white/70">
          AI Hair Analysis
        </span>
        <h3 className="mt-1 text-2xl font-bold">Your Hair Style</h3>
        <p className="mt-2 text-sm text-white/80">
          Here are style directions you can explore.
        </p>
      </div>

      {result.analysis && (
        <div className="mt-5 grid grid-cols-2 gap-3">
          {result.analysis.hairLength && (
            <AnalysisCell label="Length" value={result.analysis.hairLength} />
          )}
          {result.analysis.hairTexture && (
            <AnalysisCell label="Texture" value={result.analysis.hairTexture} />
          )}
          {result.analysis.currentStyle && (
            <AnalysisCell label="Current Style" value={result.analysis.currentStyle} />
          )}
          {result.analysis.suggestedFinish && (
            <AnalysisCell label="Suggested Finish" value={result.analysis.suggestedFinish} />
          )}
        </div>
      )}

      {result.analysis?.suggestedColours?.length ? (
        <TagSection title="Colours to explore" items={result.analysis.suggestedColours} />
      ) : null}

      {result.analysis?.suggestedStyles?.length ? (
        <TagSection title="Styles to explore" items={result.analysis.suggestedStyles} />
      ) : null}

      {recommendations.length > 0 && (
        <div className="mt-6">
          <div className="mb-3">
            <h4 className="font-bold text-gray-900">Recommended services</h4>
            <p className="mt-1 text-xs text-gray-500">
              Matched from our actual hair service catalogue.
            </p>
          </div>

          <div className="space-y-3">
            {recommendations.map(service => (
              <div
                key={service.id ?? service.slug}
                className="rounded-2xl border border-gray-100 bg-white p-3 shadow-sm"
              >
                <div className="flex gap-3">
                  {service.image && (
                    <img
                      src={service.image}
                      alt={service.title}
                      className="h-16 w-16 shrink-0 rounded-xl object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h5 className="line-clamp-2 text-sm font-bold text-gray-900">
                      {service.title}
                    </h5>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="font-bold text-blue-600">₹{service.price}</span>
                      {onBookService && (
                        <button
                          type="button"
                          onClick={() => onBookService(service)}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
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
        </div>
      )}

      {recommendations.length === 0 && (
        <div className="mt-6 rounded-2xl bg-gray-50 p-5 text-center">
          <div className="text-3xl">💇‍♀️</div>
          <p className="mt-2 text-sm font-bold text-gray-800">
            Your hair stylist can personalise this look for you.
          </p>
          <p className="mt-1 text-xs leading-relaxed text-gray-500">
            Use the Colour Wheel or Hair Style Quiz to explore more specific combinations.
          </p>
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onRetake}
          className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          Analyse Another
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-700"
        >
          Done
        </button>
      </div>

      <p className="mt-5 text-center text-[10px] leading-relaxed text-gray-400">
        {hairLookConfig.aiAnalysis.disclaimer}
      </p>
    </div>
  );
}

function Tip({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="rounded-xl bg-gray-50 p-3 text-center">
      <div className="text-lg">{icon}</div>
      <div className="mt-1 text-[10px] font-medium text-gray-500">{text}</div>
    </div>
  );
}

function AnalysisCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-gray-50 p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
        {label}
      </div>
      <div className="mt-1 text-sm font-bold text-gray-800">{value}</div>
    </div>
  );
}

function TagSection({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="mt-5">
      <h4 className="mb-2 text-sm font-bold text-gray-900">{title}</h4>
      <div className="flex flex-wrap gap-2">
        {items.map(item => (
          <span
            key={item}
            className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}