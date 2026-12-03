// app/components/MakeupAnalysis.tsx
'use client';

import { WHATSAPP_NUMBER } from '@/lib/site';
import { useState, useRef, useEffect, useMemo } from 'react';
import { FiUpload, FiCamera, FiX, FiZap, FiStar, FiShield } from 'react-icons/fi';
import { supabase } from '@/lib/supabase/client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import {
  analyzeFace,
  preloadVisionEngine,
  QUALITY_MESSAGES,
  type VisionData,
  type VisionOutcome,
} from '../lib/visionEngine';

import {
  DEFAULT_MAKEUP_LOOK,
  MAKEUP_MAPPING,
  getLookDescription,
  getRecommendedServices,
  makeupLookConfig,
  type MakeupLookPreferences,
} from '../data/makeup/makeupLookData';

/* -------------------------------------------------------------------------- */
/* Props                                                                      */
/* -------------------------------------------------------------------------- */

interface MakeupAnalysisProps {
  services?: any[];
  onClose: () => void;
  onBookService?: (service: any) => void;
}

/* Fallback loader — used only when `services` prop is not provided. */
let fallbackMakeupServices: any[] = [];
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  fallbackMakeupServices = require('../../public/makeup_services.json') || [];
} catch (e) {
  console.error('Error loading makeup services:', e);
}

const CONSENT_STORAGE_KEY = 'makeup_analysis_consent_v1';

const getTimeBasedMessage = (): string => {
  const hour = new Date().getHours();
  if (hour >= 18) return '🌙 Evening-ready glam is best right now';
  if (hour >= 12) return '☀️ Perfect time for a daytime look';
  return '✨ Start your day with a fresh face';
};

const trackEvent = (name: string, params?: Record<string, any>) => {
  if (typeof window !== 'undefined' && (window as any).gtag) {
    (window as any).gtag('event', name, params);
  }
  if (process.env.NODE_ENV === 'development') console.log('📊 Event:', name, params);
};

/** Compact payload sent to /api/ai-makeup-analysis — only what the server uses. */
function buildVisionPayload(data: VisionData) {
  return {
    version: 1 as const,
    faceShape: {
      id: data.faceShape.id,
      confidence: data.faceShape.confidence,
      scores: data.faceShape.scores,
      metrics: data.faceShape.metrics,
    },
    skinTone: {
      id: data.skinTone.id,
      confidence: data.skinTone.confidence,
      hex: data.skinTone.hex,
      lab: data.skinTone.lab,
      ita: data.skinTone.ita,
    },
    undertone: {
      id: data.undertone.id,
      confidence: data.undertone.confidence,
      hueAngle: data.undertone.hueAngle,
    },
    quality: {
      score: data.quality.score,
      issues: data.quality.issues,
      yaw: data.quality.yaw,
      faceWidthRatio: data.quality.faceWidthRatio,
      skinLightness: data.quality.skinLightness,
      lightImbalance: data.quality.lightImbalance,
    },
  };
}

interface AnalysisPayload {
  skinTone: string;
  undertone: string;
  faceShape: string;
  currentLook: string;
  visibleFeatures: string[];
  suggestedColors: string[];
  suggestedStyles: string[];
}

interface AnalysisState {
  analysis: AnalysisPayload;
  preferences: MakeupLookPreferences;
  recommendations: any[];
}

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function AIMakeupAnalysis({
  services,
  onClose,
  onBookService,
}: MakeupAnalysisProps) {
  const allMakeupServices = useMemo(
    () => (Array.isArray(services) && services.length > 0 ? services : fallbackMakeupServices),
    [services],
  );

  const pathname = usePathname();
  const locationSlug = pathname ? pathname.split('/').pop() || 'kankarbagh' : 'kankarbagh';

  const [mode, setMode] = useState<'welcome' | 'camera'>('welcome');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [results, setResults] = useState<AnalysisState | null>(null);
  const [showAgePrompt, setShowAgePrompt] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qualityWarnings, setQualityWarnings] = useState<string[]>([]);

  // Consent flow
  const [showConsent, setShowConsent] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);
  const [pendingAction, setPendingAction] = useState<'camera' | 'upload' | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<any>(null);

  const [userEvent, setUserEvent] = useState<string>('');
  const [userSkinTone, setUserSkinTone] = useState<string>('');

  const skinToneSwatches = useMemo(
    () =>
      makeupLookConfig.skinTones
        .filter((t): t is typeof t & { hex: string } =>
          typeof t.hex === 'string' && t.hex.length > 0)
        .map(t => ({ id: t.id, hex: t.hex })),
    [],
  );

  /* --------------------------------------------------------------------- */
  /* Mount effects                                                          */
  /* --------------------------------------------------------------------- */

  useEffect(() => {
    const savedEvent = localStorage.getItem('user_makeup_event');
    const savedTone = localStorage.getItem('user_makeup_skin_tone');
    if (savedEvent) setUserEvent(savedEvent);
    if (savedTone) setUserSkinTone(savedTone);

    if (makeupLookConfig.aiAnalysis.requiresConsent) {
      setConsentGiven(localStorage.getItem(CONSENT_STORAGE_KEY) === 'accepted');
    } else {
      setConsentGiven(true);
    }
  }, []);

  useEffect(() => {
    if (makeupLookConfig.aiAnalysis.clientVision?.enabled !== false) {
      preloadVisionEngine();
    }
  }, []);

  /* --------------------------------------------------------------------- */
  /* Consent gate                                                           */
  /* --------------------------------------------------------------------- */

  const needsConsent = (): boolean =>
    makeupLookConfig.aiAnalysis.requiresConsent === true &&
    makeupLookConfig.aiAnalysis.privacy?.consentRequiredBeforeUpload === true &&
    !consentGiven;

  const runWithConsent = (action: 'camera' | 'upload') => {
    if (needsConsent()) {
      setPendingAction(action);
      setShowConsent(true);
      return;
    }
    if (action === 'camera') startCamera();
    else openGalleryNow();
  };

  const acceptConsent = () => {
    localStorage.setItem(CONSENT_STORAGE_KEY, 'accepted');
    setConsentGiven(true);
    setShowConsent(false);
    trackEvent('makeup_analysis_consent_accepted');
    const action = pendingAction;
    setPendingAction(null);
    if (action === 'camera') startCamera();
    else if (action === 'upload') openGalleryNow();
  };

  const declineConsent = () => {
    setShowConsent(false);
    setPendingAction(null);
    trackEvent('makeup_analysis_consent_declined');
  };

  /* --------------------------------------------------------------------- */
  /* QUICK ANALYSIS — no photo                                              */
  /* --------------------------------------------------------------------- */

  const runQuickAnalysis = async () => {
    setIsAnalyzing(true);
    setErrorMsg(null);
    setQualityWarnings([]);
    trackEvent('makeup_analysis_quick_started');
    await new Promise(r => setTimeout(r, 900));

    const occasionId = userEvent || 'party';
    const skinToneId = userSkinTone || 'medium';

    const preferences: MakeupLookPreferences = {
      ...DEFAULT_MAKEUP_LOOK,
      occasionId,
      skinToneId,
    };

    const recommendations = getRecommendedServices(allMakeupServices, preferences);

    const analysis: AnalysisPayload = {
      skinTone: skinToneId,
      undertone: 'neutral',
      faceShape: preferences.faceShapeId,
      currentLook: 'bare',
      visibleFeatures: [],
      suggestedColors: ['Rose', 'Berry', 'Champagne'],
      suggestedStyles: ['Soft Glam', 'Natural'],
    };

    setResults({ analysis, preferences, recommendations });
    setIsAnalyzing(false);
    setMode('welcome');
    void logToSupabase(preferences, recommendations, 'quick');
    trackEvent('makeup_analysis_completed', { occasion: occasionId, recommendations_count: recommendations.length });
  };

  /* --------------------------------------------------------------------- */
  /* PHOTO ANALYSIS — MediaPipe → Gemini                                    */
  /* --------------------------------------------------------------------- */

  const runPhotoAnalysis = async (file: File) => {
    setIsAnalyzing(true);
    setErrorMsg(null);
    setQualityWarnings([]);
    setResults(null);
    trackEvent('makeup_analysis_photo_started');

    try {
      /* 1 — On-device vision (MediaPipe) ---------------------------------- */
      let vision: VisionData | null = null;
      let imageToSend: File = file;

      if (makeupLookConfig.aiAnalysis.clientVision?.enabled !== false) {
        const outcome: VisionOutcome = await analyzeFace(file, {
          skinTones: skinToneSwatches,
          timeoutMs: 15000,
          debug: process.env.NODE_ENV === 'development',
        }).catch((err): VisionOutcome => ({
          ok: false,
          code: 'engine_unavailable',
          message: err instanceof Error ? err.message : 'Face mapping failed.',
          fatal: false,
        }));

        if (outcome.ok) {
          vision = outcome.data;
          imageToSend = outcome.imageFile;
          if (outcome.data.quality.issues.length > 0) {
            setQualityWarnings(outcome.data.quality.issues.map(i => QUALITY_MESSAGES[i]));
          }
          trackEvent('makeup_analysis_vision_completed', {
            face_shape: outcome.data.faceShape.id,
            skin_tone: outcome.data.skinTone.id,
            undertone: outcome.data.undertone.id,
            quality: outcome.data.quality.score,
            ms: outcome.ms,
          });
        } else if (outcome.fatal) {
          // no_face / multiple_faces / image_unreadable — user must retake.
          setErrorMsg(outcome.message);
          trackEvent('makeup_analysis_vision_fatal', { code: outcome.code });
          return;
        } else {
          // engine_unavailable / timeout — fall back to Gemini-only
          console.warn('[visionEngine] non-fatal, continuing with Gemini-only:', outcome.code, outcome.message);
          trackEvent('makeup_analysis_vision_fallback', { code: outcome.code });
        }
      }

      /* 2 — Call the API with image (+ optional vision payload) ----------- */
      const formData = new FormData();
      formData.append('image', imageToSend);
      if (vision) formData.append('mediaPipeData', JSON.stringify(buildVisionPayload(vision)));

      const response = await fetch(makeupLookConfig.aiAnalysis.endpoint, {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.message || 'Unable to analyse the photo right now.');
      }

      const preferences: MakeupLookPreferences = {
        ...DEFAULT_MAKEUP_LOOK,
        ...(data?.preferences ?? {}),
      };

      const recommendations = getRecommendedServices(allMakeupServices, preferences);

      const analysis: AnalysisPayload = {
        skinTone:         data?.analysis?.skinTone        ?? preferences.skinToneId,
        undertone:        data?.analysis?.undertone       ?? vision?.undertone.id ?? 'neutral',
        faceShape:        data?.analysis?.faceShape       ?? preferences.faceShapeId,
        currentLook:      data?.analysis?.currentLook     ?? 'bare',
        visibleFeatures:  data?.analysis?.visibleFeatures ?? [],
        suggestedColors:  data?.analysis?.suggestedColors ?? [],
        suggestedStyles:  data?.analysis?.suggestedStyles ?? [],
      };

      setResults({ analysis, preferences, recommendations });
      void logToSupabase(preferences, recommendations, 'photo');
      trackEvent('makeup_analysis_photo_completed', {
        skin_tone: analysis.skinTone,
        recommendations_count: recommendations.length,
        vision_used: Boolean(vision),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsAnalyzing(false);
      setMode('welcome');
    }
  };

  const logToSupabase = async (
    prefs: MakeupLookPreferences,
    recommendations: any[],
    mode: 'quick' | 'photo',
  ) => {
    try {
      await supabase.from('ai_makeup_analysis_logs').insert({
        occasion: prefs.occasionId,
        skin_tone: prefs.skinToneId,
        finish: prefs.finishId,
        recommended_services: recommendations.map(r => r.slug),
        mode,
        created_at: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error tracking analysis:', error);
    }
  };

  const trackConversion = async (serviceSlug: string, method: 'book' | 'whatsapp') => {
    localStorage.setItem('last_viewed_service', serviceSlug);
    trackEvent('makeup_analysis_conversion', { service_slug: serviceSlug, method });
    try {
      await supabase.from('conversion_logs').insert({
        service_slug: serviceSlug,
        location: locationSlug,
        conversion_method: method,
        source: 'makeup_analysis',
        created_at: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error tracking conversion:', error);
    }
  };

  const handleBook = (service: any) => {
    void trackConversion(service.slug, 'book');
    if (onBookService) onBookService(service);
  };

  /* --------------------------------------------------------------------- */
  /* Camera                                                                 */
  /* --------------------------------------------------------------------- */

  const startCamera = async () => {
    setCameraError(null);
    trackEvent('makeup_analysis_camera_started');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      setMode('camera');
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          cameraRef.current = stream;
        }
      }, 100);
    } catch (err: any) {
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Please allow camera access.'
          : 'No camera found on this device.',
      );
      trackEvent('makeup_analysis_camera_error', { error: err?.name });
    }
  };

  const stopCamera = () => {
    if (cameraRef.current) {
      cameraRef.current.getTracks().forEach((t: any) => t.stop());
      cameraRef.current = null;
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(video, 0, 0);
    setSelectedImage(canvas.toDataURL('image/jpeg'));
    stopCamera();
    trackEvent('makeup_analysis_photo_captured');

    canvas.toBlob(
      blob => {
        if (!blob) return;
        const file = new File([blob], 'selfie.jpg', { type: 'image/jpeg' });
        void runPhotoAnalysis(file);
      },
      'image/jpeg',
      0.92,
    );
  };

  const openGallery = () => runWithConsent('upload');

  const openGalleryNow = () => {
    galleryInputRef.current?.click();
    trackEvent('makeup_analysis_upload_clicked');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setSelectedImage(ev.target?.result as string);
    reader.readAsDataURL(file);
    trackEvent('makeup_analysis_image_uploaded');
    void runPhotoAnalysis(file);
  };

  const reset = () => {
    setResults(null);
    setSelectedImage(null);
    setMode('welcome');
    setCameraError(null);
    setErrorMsg(null);
    setQualityWarnings([]);
    trackEvent('makeup_analysis_reset');
  };

  /* =================================================================== */
  /* CONSENT MODAL                                                        */
  /* =================================================================== */

  if (showConsent) {
    return (
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60] p-4">
        <div className="bg-white rounded-3xl p-6 max-w-md w-full">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <FiShield size={20} />
            </div>
            <h3 className="font-bold text-lg text-gray-900">Before we continue</h3>
          </div>
          <p className="text-sm leading-relaxed text-gray-600 mb-5">
            {makeupLookConfig.aiAnalysis.consentText}
          </p>
          <div className="flex flex-col gap-2">
            <button
              onClick={acceptConsent}
              className="w-full bg-gradient-to-r from-rose-500 to-purple-600 text-white py-3 rounded-xl font-bold hover:shadow-lg transition"
            >
              ✅ I agree, continue
            </button>
            <button
              onClick={declineConsent}
              className="w-full bg-gray-100 text-gray-700 py-3 rounded-xl font-semibold hover:bg-gray-200 transition"
            >
              Cancel
            </button>
          </div>
          <p className="mt-4 text-[10px] leading-relaxed text-gray-400 text-center">
            We do not store your selfie in our database. Analysis data is used only to generate your recommendations.
          </p>
        </div>
      </div>
    );
  }

  /* =================================================================== */
  /* RESULTS SCREEN                                                       */
  /* =================================================================== */

  if (results && results.recommendations.length > 0) {
    const { analysis, preferences, recommendations } = results;
    const hero = recommendations[0];
    const supporting = recommendations.slice(1, 3);
    const lookDescription = getLookDescription(preferences);

    return (
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 overflow-y-auto">
        <div className="bg-white rounded-3xl p-6 max-w-2xl w-full my-8 max-h-[90vh] overflow-y-auto">

          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold bg-gradient-to-r from-rose-600 to-purple-600 bg-clip-text text-transparent">
              ✨ Your Makeup Report
            </h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
              <FiX size={24} />
            </button>
          </div>

          <div className="rounded-3xl bg-gradient-to-br from-rose-600 via-pink-600 to-purple-600 p-6 text-center text-white mb-6">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/15 text-2xl">💄</div>
            <span className="text-xs font-semibold uppercase tracking-wider text-white/70">AI Makeup Analysis</span>
            <h3 className="mt-1 text-2xl font-bold">Your Makeup Look</h3>
            <p className="mt-2 text-sm text-white/80">{lookDescription}</p>
          </div>

          {qualityWarnings.length > 0 && (
            <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              <strong>📸 Photo tip:</strong> {qualityWarnings.join(' · ')}. Retake in softer, even light for sharper shade matches next time.
            </div>
          )}

          <div className="mb-6">
            <h3 className="font-bold text-lg mb-3">🔍 Face Analysis</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Skin Tone</p>
                <p className="font-bold capitalize">{analysis.skinTone}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Undertone</p>
                <p className="font-bold capitalize">{analysis.undertone}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Face Shape</p>
                <p className="font-bold capitalize">{analysis.faceShape}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Current Look</p>
                <p className="font-bold capitalize">{analysis.currentLook}</p>
              </div>
            </div>
          </div>

          {analysis.suggestedColors.length > 0 && (
            <div className="mb-6 rounded-2xl bg-rose-50 p-4">
              <p className="text-xs font-bold text-rose-800 mb-2">🎨 Colours that suit you</p>
              <div className="flex flex-wrap gap-2">
                {analysis.suggestedColors.map((c, i) => (
                  <span key={i} className="bg-white text-rose-700 text-xs font-semibold px-3 py-1 rounded-full">{c}</span>
                ))}
              </div>
            </div>
          )}

          {analysis.suggestedStyles.length > 0 && (
            <div className="mb-6 rounded-2xl bg-purple-50 p-4">
              <p className="text-xs font-bold text-purple-800 mb-2">💫 Styles to explore</p>
              <div className="flex flex-wrap gap-2">
                {analysis.suggestedStyles.map((s, i) => (
                  <span key={i} className="bg-white text-purple-700 text-xs font-semibold px-3 py-1 rounded-full">{s}</span>
                ))}
              </div>
            </div>
          )}

          <div className="mb-6">
            <h3 className="font-bold text-lg mb-3 flex items-center gap-2">
              <FiStar className="text-rose-600" /> 🎯 Perfect Match For You
            </h3>
            <div className="bg-gradient-to-br from-rose-50 to-pink-50 rounded-2xl p-5 border-2 border-rose-200">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h4 className="font-bold text-xl text-gray-900">{hero.title}</h4>
                  <p className="text-sm text-gray-600 mt-1">{hero.shortDescription || lookDescription}</p>
                </div>
                <div className="text-right flex-shrink-0 ml-4">
                  <div className="text-2xl font-bold text-rose-600">₹{hero.price}</div>
                  {hero.originalPrice && <div className="text-sm text-gray-400 line-through">₹{hero.originalPrice}</div>}
                </div>
              </div>
              <div className="flex gap-2 mb-4">
                <span className="text-xs bg-rose-100 text-rose-700 px-3 py-1 rounded-full font-medium">Top match</span>
                <span className="text-xs bg-purple-100 text-purple-700 px-3 py-1 rounded-full font-medium">{hero.duration} min</span>
              </div>

              {onBookService ? (
                <button
                  type="button"
                  onClick={() => handleBook(hero)}
                  className="w-full bg-gradient-to-r from-rose-500 to-purple-600 text-white py-3 rounded-xl font-bold block text-center shadow-lg hover:shadow-xl transition"
                >
                  🔥 Book {hero.title} Now
                </button>
              ) : (
                <Link
                  href={`/makeup/${hero.slug}`}
                  onClick={() => handleBook(hero)}
                  className="w-full bg-gradient-to-r from-rose-500 to-purple-600 text-white py-3 rounded-xl font-bold block text-center shadow-lg hover:shadow-xl transition"
                >
                  🔥 Book {hero.title} Now
                </Link>
              )}
            </div>
          </div>

          {supporting.length > 0 && (
            <div className="mb-6">
              <h3 className="font-bold text-lg mb-3">✨ Also Recommended</h3>
              <div className="space-y-3">
                {supporting.map((rec, idx) => (
                  <div key={rec.id ?? rec.slug ?? idx} className="bg-gray-50 rounded-xl p-4">
                    <div className="flex justify-between items-center">
                      <div className="flex-1">
                        <h4 className="font-bold text-gray-900">{rec.title}</h4>
                        <p className="text-xs text-gray-500 mt-1">{rec.shortDescription || rec.category}</p>
                      </div>
                      <div className="text-right ml-4">
                        <div className="text-lg font-bold text-purple-600">₹{rec.price}</div>
                        {onBookService ? (
                          <button type="button" onClick={() => handleBook(rec)} className="inline-block mt-2 text-rose-500 text-sm font-medium hover:text-rose-600">
                            Book →
                          </button>
                        ) : (
                          <Link href={`/makeup/${rec.slug}`} onClick={() => handleBook(rec)} className="inline-block mt-2 text-rose-500 text-sm font-medium hover:text-rose-600">
                            Book →
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-purple-50 rounded-xl p-4 mb-6 text-center">
            <p className="text-sm text-purple-600">{getTimeBasedMessage()}</p>
            <p className="text-xs text-red-500 mt-2 font-semibold">⚡ Limited slots today – book early to avoid waiting</p>
          </div>

          <div className="bg-gray-50 rounded-xl p-4 mb-6">
            <p className="text-xs text-gray-600 space-y-1">
              🎯 Based on your {analysis.skinTone} skin tone + {analysis.faceShape} face shape<br />
              📊 Matched from our live makeup-services catalogue<br />
              🔬 AI + expert curated recommendations
            </p>
          </div>

          <div className="flex gap-3">
            {onBookService ? (
              <button type="button" onClick={() => handleBook(hero)} className="flex-1 bg-gradient-to-r from-rose-500 to-purple-600 text-white py-3 rounded-xl font-bold text-center shadow-lg">
                🔥 Book Your Makeup Look
              </button>
            ) : (
              <Link href={`/makeup/${hero.slug}`} onClick={() => handleBook(hero)} className="flex-1 bg-gradient-to-r from-rose-500 to-purple-600 text-white py-3 rounded-xl font-bold text-center shadow-lg">
                🔥 Book Your Makeup Look
              </Link>
            )}
            <button
              onClick={() => {
                const msg = `Hi! I completed AI Makeup Analysis ✨\n\nRecommended: ${hero.title}\n\nCan I book for today/tomorrow?`;
                window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank');
                void trackConversion(hero.slug, 'whatsapp');
              }}
              className="flex-1 bg-green-500 text-white py-3 rounded-xl font-bold shadow-lg hover:bg-green-600 transition"
            >
              📲 WhatsApp
            </button>
          </div>

          <button onClick={reset} className="w-full mt-4 text-rose-600 underline text-sm">
            ← Start over
          </button>
        </div>
      </div>
    );
  }

  /* =================================================================== */
  /* LOADING                                                             */
  /* =================================================================== */

  if (isAnalyzing) {
    return (
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
        <div className="bg-white rounded-3xl p-8 text-center max-w-sm mx-4">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-rose-600 mx-auto mb-4" />
          <h3 className="font-bold text-xl mb-2">Analyzing Your Look...</h3>
          <p className="text-sm text-gray-600">Using AI to find your perfect makeup</p>
        </div>
      </div>
    );
  }

  /* =================================================================== */
  /* WELCOME                                                             */
  /* =================================================================== */

  if (mode === 'welcome') {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-3xl p-6 max-w-md w-full">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-rose-600">✨ AI Makeup Analysis</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
              <FiX size={24} />
            </button>
          </div>

          <button
            onClick={runQuickAnalysis}
            className="w-full bg-gradient-to-r from-yellow-400 to-orange-500 text-white py-4 rounded-2xl font-bold text-lg mb-4 flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition"
          >
            <FiZap className="text-xl" /> ⚡ Quick Analysis (10 seconds)
          </button>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-gray-500">or</span>
            </div>
          </div>

          <button
            onClick={() => runWithConsent('camera')}
            className="w-full bg-rose-100 text-rose-700 py-3 rounded-2xl font-medium flex items-center justify-center gap-2 mb-3 hover:bg-rose-200 transition"
          >
            <FiCamera /> Take a selfie (advanced)
          </button>

          <button
            onClick={() => runWithConsent('upload')}
            className="w-full bg-gray-100 text-gray-700 py-3 rounded-2xl font-medium flex items-center justify-center gap-2 hover:bg-gray-200 transition"
          >
            <FiUpload /> Upload photo
          </button>

          <input
            type="file"
            ref={galleryInputRef}
            onChange={handleImageUpload}
            accept="image/*"
            className="hidden"
          />

          {cameraError && <p className="text-red-500 text-sm mt-3 text-center">{cameraError}</p>}
          {errorMsg && <p className="text-red-500 text-sm mt-3 text-center">{errorMsg}</p>}

          {(!userEvent || !userSkinTone) && (
            <button
              onClick={() => setShowAgePrompt(true)}
              className="w-full mt-4 text-sm text-rose-500 underline hover:text-rose-600"
            >
              Tell us about your event for better results →
            </button>
          )}

          <p className="mt-5 text-center text-[10px] leading-relaxed text-gray-400">
            {makeupLookConfig.aiAnalysis.disclaimer}
          </p>
        </div>
      </div>
    );
  }

  /* =================================================================== */
  /* CAMERA                                                              */
  /* =================================================================== */

  if (mode === 'camera') {
    return (
      <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-3xl p-4 max-w-lg w-full">
          <div className="relative mb-4">
            <video ref={videoRef} autoPlay playsInline className="w-full rounded-2xl" />
            <canvas ref={canvasRef} className="hidden" />
          </div>

          {cameraError && <p className="text-red-500 text-sm mb-3 text-center">{cameraError}</p>}

          <div className="flex gap-3">
            <button
              onClick={capturePhoto}
              className="flex-1 bg-rose-600 text-white py-3 rounded-xl font-bold hover:bg-rose-700 transition"
            >
              📸 Capture Photo
            </button>
            <button
              onClick={() => { stopCamera(); setMode('welcome'); }}
              className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-xl font-bold hover:bg-gray-300 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* =================================================================== */
  /* EVENT / SKIN-TONE PROMPT                                            */
  /* =================================================================== */

  if (showAgePrompt) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-3xl p-6 max-w-sm w-full">
          <h3 className="font-bold text-lg mb-2">✨ A little about you</h3>
          <p className="text-sm text-gray-500 mb-4">This helps us personalise your makeup report.</p>

          <select
            className="w-full p-3 border border-gray-300 rounded-xl mb-3 focus:border-rose-500 focus:outline-none"
            value={userEvent}
            onChange={e => setUserEvent(e.target.value)}
          >
            <option value="">What&apos;s the occasion?</option>
            {makeupLookConfig.occasions.map(o => (
              <option key={o.id} value={o.id}>{o.emoji} {o.name}</option>
            ))}
          </select>

          <select
            className="w-full p-3 border border-gray-300 rounded-xl mb-4 focus:border-rose-500 focus:outline-none"
            value={userSkinTone}
            onChange={e => setUserSkinTone(e.target.value)}
          >
            <option value="">Your skin tone</option>
            {makeupLookConfig.skinTones.map(s => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>

          <button
            onClick={() => {
              if (userEvent && userSkinTone) {
                localStorage.setItem('user_makeup_event', userEvent);
                localStorage.setItem('user_makeup_skin_tone', userSkinTone);
                setShowAgePrompt(false);
                trackEvent('makeup_analysis_profile_saved', { event: userEvent, skin_tone: userSkinTone });
              } else {
                alert('Please select both event and skin tone');
              }
            }}
            className="w-full bg-rose-600 text-white py-3 rounded-xl font-bold hover:bg-rose-700 transition"
          >
            Save &amp; Continue
          </button>

          <button
            onClick={() => setShowAgePrompt(false)}
            className="w-full mt-3 text-gray-500 text-sm hover:text-gray-700"
          >
            Skip for now
          </button>
        </div>
      </div>
    );
  }

  return null;
}
