// app/components/SkinAnalysis.tsx
'use client';

import { WHATSAPP_NUMBER } from '@/lib/site';
import { useState, useRef, useEffect } from 'react';
import { FiUpload, FiCamera, FiX, FiZap, FiStar } from 'react-icons/fi';
import { supabase } from '@/lib/supabase/client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import {
  DEFAULT_SKIN_LOOK,
  SKIN_MAPPING,
  getProtocolDescription,
  getRecommendedServices,
  skinLookConfig,
  type SkinLookPreferences,
} from '@/data/skin/skinLookData';
import {
  analyzeFace,
  preloadVisionEngine,
  QUALITY_MESSAGES,
  deriveSkinTypeFromMetrics,
  type VisionData,
} from '@/lib/visionEngine';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */


const GLOW_BY_TYPE: Record<string, number>      = { oily: 7, dry: 6, combination: 8, normal: 9, sensitive: 7 };
const HYDRATION_BY_TYPE: Record<string, number> = { oily: 8, dry: 4, combination: 6, normal: 7, sensitive: 5 };

const getTimeBasedMessage = (): string => {
  const hour = new Date().getHours();
  if (hour >= 18) return '🌙 Evening glow treatments are best right now';
  if (hour >= 12) return '☀️ Perfect time for instant glow';
  return '✨ Start your day with fresh skin';
};

const getUniquenessText = (skinType: string): string =>
  ({ oily: 'common', dry: 'less common', combination: 'most common', normal: 'common', sensitive: 'rare' }[skinType] ?? 'common');

const trackEvent = (name: string, params?: Record<string, any>) => {
   try {
    if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
      (window as any).gtag('event', name, params);
    }
  } catch {
    /* analytics must never break the app */
  }
  if (process.env.NODE_ENV === 'development') console.log('📊 Event:', name, params);
};

/* -------------------------------------------------------------------------- */
/* Result shapes                                                              */
/* -------------------------------------------------------------------------- */

interface AnalysisPayload {
  skinType: string;
  concerns: string[];
  glowScore?: number;
  hydrationLevel?: number;
  ageGroup: string;
  visibleConcerns?: string[];
  currentCondition?: string;
  suggestedTreatments?: string[];
  suggestedIngredients?: string[];
}

interface AnalysisState {
  analysis: AnalysisPayload;
  preferences: SkinLookPreferences;
  recommendations: any[];
}


interface AISkinAnalysisProps {
  services?: any[];
  onClose: () => void;
  onBookService?: (service: any) => void;
}



/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */


export default function AISkinAnalysis({
  services,
  onClose,
  onBookService,
}: AISkinAnalysisProps) {
  const pathname = usePathname();
  const locationSlug = pathname ? pathname.split('/').pop() || 'kankarbagh' : 'kankarbagh';

  const [mode, setMode] = useState<'welcome' | 'camera'>('welcome');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [results, setResults] = useState<AnalysisState | null>(null);
  const [userAge, setUserAge] = useState<number | null>(null);
  const [userName, setUserName] = useState<string>('');
  const [userSkinType, setUserSkinType] = useState<string>('');
  const [showAgePrompt, setShowAgePrompt] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [photoConsent, setPhotoConsent] = useState(false);
  const [loadedSkinServices, setLoadedSkinServices] = useState<any[]>([]);
  const availableSkinServices = services?.length ? services : loadedSkinServices;

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<any>(null);

  useEffect(() => {
    if (skinLookConfig.aiAnalysis.clientVision.enabled) preloadVisionEngine();
  }, []);

  useEffect(() => {
    if (services?.length) return;
    let cancelled = false;
    fetch('/skin_services.json', { cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error(`skin_services.json returned ${response.status}`);
        return response.json();
      })
      .then((payload: unknown) => {
        const rows = Array.isArray(payload)
          ? payload
          : payload && typeof payload === 'object' && 'services' in payload && Array.isArray((payload as any).services)
            ? (payload as any).services
            : [];
        if (!cancelled) setLoadedSkinServices(rows.filter((row: any) => row && typeof row === 'object'));
      })
      .catch(error => {
        console.error('[SkinAnalysis] Could not load /skin_services.json:', error);
        if (!cancelled) setLoadedSkinServices([]);
      });
    return () => { cancelled = true; };
  }, [services]);

  useEffect(() => {
    const savedAge = localStorage.getItem('user_age');
    const savedName = localStorage.getItem('user_name');
    const savedSkin = localStorage.getItem('user_skin_type');
    if (savedAge) setUserAge(parseInt(savedAge));
    if (savedName) setUserName(savedName);
    if (savedSkin) setUserSkinType(savedSkin);
  }, []);

  /* --------------------------------------------------------------------- */
  /* QUICK ANALYSIS — no photo. Uses shared recommender.                    */
  /* --------------------------------------------------------------------- */

  const runQuickAnalysis = async () => {
    setIsAnalyzing(true);
    setErrorMsg(null);
    trackEvent('skin_analysis_quick_started');
    await new Promise(r => setTimeout(r, 900));

    const skinType = userSkinType || 'combination';
    const concerns =
      skinType === 'oily'      ? ['Oiliness', 'Large pores'] :
      skinType === 'dry'       ? ['Dryness', 'Flakiness'] :
      skinType === 'sensitive' ? ['Redness', 'Irritation'] :
                                 ['Dullness', 'Uneven tone'];

    const ageGroup = SKIN_MAPPING.ageToId(userAge);

    const preferences: SkinLookPreferences = {
      ...DEFAULT_SKIN_LOOK,
      skinTypeId: SKIN_MAPPING.skinTypeToId(skinType),
      concernId: SKIN_MAPPING.concernToId(concerns[0]),
      ageGroupId: ageGroup,
    };

    const recommendations = getRecommendedServices(availableSkinServices, preferences);

    const analysis: AnalysisPayload = {
      skinType,
      concerns,
      glowScore: GLOW_BY_TYPE[skinType] ?? 7,
      hydrationLevel: HYDRATION_BY_TYPE[skinType] ?? 6,
      ageGroup,
    };

    setResults({ analysis, preferences, recommendations });
    setIsAnalyzing(false);
    setMode('welcome');

    void logToSupabase({ skinType, concerns, ageGroup }, recommendations, 'quick');
    trackEvent('skin_analysis_completed', { skin_type: skinType, age_group: ageGroup, recommendations_count: recommendations.length });
  };

  /* --------------------------------------------------------------------- */
  /* PHOTO ANALYSIS — real Gemini call                                      */
  /* --------------------------------------------------------------------- */

  const runPhotoAnalysis = async (file: File) => {
    if (!photoConsent) {
      setErrorMsg('Please agree to the photo-processing notice before sending a selfie for AI analysis.');
      return;
    }
    const maxBytes = skinLookConfig.aiAnalysis.maxFileSizeMB * 1024 * 1024;
    if (!skinLookConfig.aiAnalysis.acceptedTypes.includes(file.type)) {
      setErrorMsg('Please choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > maxBytes) {
      setErrorMsg(`Please choose an image smaller than ${skinLookConfig.aiAnalysis.maxFileSizeMB} MB.`);
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);
    trackEvent('skin_analysis_photo_started');

    try {
      let uploadFile = file;
      let visionPayload: Record<string, unknown> | null = null;

      if (skinLookConfig.aiAnalysis.clientVision.enabled) {
        const outcome = await analyzeFace(file, {
          skinTones: skinLookConfig.skinTypes.filter(s => !!s.hex).map(s => ({ id: s.id, hex: s.hex! })),
          timeoutMs: 20000,
        });
        if (outcome.ok) {
          uploadFile = outcome.imageFile;
          const v: VisionData = outcome.data;
          const derivedSkinType = v.skinMetrics ? deriveSkinTypeFromMetrics(v.skinMetrics) : null;
          visionPayload = {
            version: v.version,
            skinType: derivedSkinType ? { id: derivedSkinType.id, confidence: derivedSkinType.confidence } : undefined,
            skinTone: v.skinTone,
            undertone: v.undertone,
            quality: v.quality,
            metrics: v.skinMetrics,
          };
          if (v.quality.issues.length) {
            const tips = v.quality.issues.map(issue => QUALITY_MESSAGES[issue]).filter(Boolean);
            if (tips.length) setErrorMsg(`Photo quality tips: ${tips.join('; ')}.`);
          }
        } else if (outcome.fatal || skinLookConfig.aiAnalysis.clientVision.required) {
          throw new Error(outcome.message);
        } else {
          console.warn('[SkinAnalysis] On-device vision unavailable; continuing with photo AI only:', outcome.message);
        }
      }

      const formData = new FormData();
      formData.append('image', uploadFile);
      formData.append('consent', 'true');
      if (visionPayload && skinLookConfig.aiAnalysis.clientVision.sendDerivedMetrics) {
        formData.append('mediaPipeData', JSON.stringify(visionPayload));
      }

      const response = await fetch(skinLookConfig.aiAnalysis.endpoint, { method: 'POST', body: formData });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.success === false) {
        throw new Error(data?.message || 'Unable to analyse the photo right now.');
      }

      const preferences: SkinLookPreferences = {
        ...DEFAULT_SKIN_LOOK,
        ...(data?.preferences ?? {}),
      };
      const recommendations = getRecommendedServices(availableSkinServices, preferences);
      const skinTypeRaw: string = data?.analysis?.skinType ?? preferences.skinTypeId;
      const concerns: string[] = data?.analysis?.visibleConcerns?.length
        ? data.analysis.visibleConcerns
        : data?.analysis?.suggestedTreatments?.slice(0, 2) ?? ['Glow discovery'];

      const analysis: AnalysisPayload = {
        skinType: skinTypeRaw,
        concerns,
        glowScore: typeof data?.analysis?.glowScore === 'number' ? data.analysis.glowScore : undefined,
        hydrationLevel: typeof data?.analysis?.hydrationLevel === 'number' ? data.analysis.hydrationLevel : undefined,
        ageGroup: preferences.ageGroupId,
        visibleConcerns: data?.analysis?.visibleConcerns,
        currentCondition: data?.analysis?.currentCondition,
        suggestedTreatments: data?.analysis?.suggestedTreatments,
        suggestedIngredients: data?.analysis?.suggestedIngredients,
      };

      setResults({ analysis, preferences, recommendations });
      void logToSupabase({ skinType: skinTypeRaw, concerns, ageGroup: preferences.ageGroupId }, recommendations, 'photo');
      trackEvent('skin_analysis_photo_completed', {
        skin_type: analysis.skinType,
        recommendations_count: recommendations.length,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsAnalyzing(false);
      setMode('welcome');
    }
  };

  /* --------------------------------------------------------------------- */
  /* Supabase + tracking                                                    */
  /* --------------------------------------------------------------------- */

  const logToSupabase = async (
    input: { skinType: string; concerns: string[]; ageGroup: string },
    recommendations: any[],
    mode: 'quick' | 'photo',
  ) => {
    try {
      await supabase.from('ai_skin_analysis_logs').insert({
        skin_type: input.skinType,
        concerns: input.concerns,
        age_group: input.ageGroup,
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
    trackEvent('skin_analysis_conversion', { service_slug: serviceSlug, method });
    try {
      await supabase.from('conversion_logs').insert({
        service_slug: serviceSlug,
        location: locationSlug,
        conversion_method: method,
        source: 'skin_analysis',
        created_at: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error tracking conversion:', error);
    }
  };

  /* --------------------------------------------------------------------- */
  /* Camera                                                                 */
  /* --------------------------------------------------------------------- */

  const startCamera = async () => {
    if (!photoConsent) {
      setErrorMsg('Please agree to the photo-processing notice before using the camera.');
      return;
    }
    setErrorMsg(null);
    setCameraError(null);
    trackEvent('skin_analysis_camera_started');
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
      trackEvent('skin_analysis_camera_error', { error: err?.name });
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
    if (!video.videoWidth || !video.videoHeight) {
      setCameraError('Camera is not ready yet. Please wait a moment and try again.');
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Could not capture the photo. Please try again.');
      return;
    }
    ctx.drawImage(video, 0, 0);
    setSelectedImage(canvas.toDataURL('image/jpeg'));
    stopCamera();
    trackEvent('skin_analysis_photo_captured');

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

  const openGallery = () => {
    if (!photoConsent) {
      setErrorMsg('Please agree to the photo-processing notice before uploading a selfie.');
      return;
    }
    setErrorMsg(null);
    galleryInputRef.current?.click();
    trackEvent('skin_analysis_upload_clicked');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!photoConsent) {
      setErrorMsg('Please agree to the photo-processing notice before uploading a selfie.');
      return;
    }

    const reader = new FileReader();
    reader.onload = ev => setSelectedImage(ev.target?.result as string);
    reader.readAsDataURL(file);

    trackEvent('skin_analysis_image_uploaded');
    void runPhotoAnalysis(file);
  };

  const reset = () => {
    setResults(null);
    setSelectedImage(null);
    setMode('welcome');
    setCameraError(null);
    setErrorMsg(null);
    trackEvent('skin_analysis_reset');
  };

  /* =================================================================== */
  /* RESULTS SCREEN                                                       */
  /* =================================================================== */

  if (results && results.recommendations.length > 0) {
    const { analysis, preferences, recommendations } = results;
    const hero = recommendations[0];
    const supporting = recommendations.slice(1, 3);
    const uniquenessText = getUniquenessText(analysis.skinType);
    const protocolDescription = getProtocolDescription(preferences);
    const heroCategoryPath = hero.categorySlug || 'skin';

    return (
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 overflow-y-auto">
        <div className="bg-white rounded-3xl p-6 max-w-2xl w-full my-8 max-h-[90vh] overflow-y-auto">

          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              ✨ Your Glow Report
            </h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
              <FiX size={24} />
            </button>
          </div>

          <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-2xl p-6 mb-6 text-center">
            <div className="text-6xl font-bold text-purple-600 mb-2">{analysis.glowScore == null ? '—' : `${analysis.glowScore}/10`}</div>
            <p className="text-gray-700 font-medium">Visual Glow Estimate</p>
            <p className="text-sm text-gray-500 mt-1">Based on {analysis.skinType} skin analysis</p>
          </div>

          <div className="mb-6">
            <h3 className="font-bold text-lg mb-3">🔍 Skin Analysis</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Skin Type</p>
                <p className="font-bold capitalize">{analysis.skinType}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Visual hydration estimate</p>
                <p className="font-bold">{analysis.hydrationLevel == null ? 'Not estimated' : `${analysis.hydrationLevel}/10`}</p>
              </div>
            </div>
            <div className="bg-gray-50 rounded-xl p-4 mt-3">
              <p className="text-xs text-gray-500 mb-2">Main Concerns</p>
              <div className="flex flex-wrap gap-2">
                {analysis.concerns.length ? (
                  analysis.concerns.map((c, i) => (
                    <span key={i} className="bg-white px-3 py-1 rounded-full text-sm">{c}</span>
                  ))
                ) : (
                  <span className="text-xs text-gray-400">No specific concerns detected</span>
                )}
              </div>
            </div>
          </div>

          {analysis.suggestedIngredients && analysis.suggestedIngredients.length > 0 && (
            <div className="mb-6 rounded-2xl bg-emerald-50 p-4">
              <p className="text-xs font-bold text-emerald-800 mb-2">🧪 Ingredients to look for</p>
              <div className="flex flex-wrap gap-2">
                {analysis.suggestedIngredients.map((ing, i) => (
                  <span key={i} className="bg-white text-emerald-700 text-xs font-semibold px-3 py-1 rounded-full">
                    {ing}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mb-6 rounded-2xl bg-emerald-50 p-4">
            <p className="text-xs leading-relaxed text-emerald-800">
              <strong>Your protocol:</strong> {protocolDescription}
            </p>
          </div>

          <div className="mb-6">
            <h3 className="font-bold text-lg mb-3 flex items-center gap-2">
              <FiStar className="text-pink-600" /> 🎯 Perfect Match For You
            </h3>
            <div className="bg-gradient-to-br from-pink-50 to-purple-50 rounded-2xl p-5 border-2 border-pink-200">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h4 className="font-bold text-xl text-gray-900">{hero.title}</h4>
                  <p className="text-sm text-gray-600 mt-1">{hero.shortDescription || protocolDescription}</p>
                </div>
                <div className="text-right flex-shrink-0 ml-4">
                  <div className="text-2xl font-bold text-pink-600">₹{hero.price}</div>
                  {hero.originalPrice && (
                    <div className="text-sm text-gray-400 line-through">₹{hero.originalPrice}</div>
                  )}
                </div>
              </div>
              <div className="flex gap-2 mb-4">
                <span className="text-xs bg-pink-100 text-pink-700 px-3 py-1 rounded-full font-medium">Top match</span>
                <span className="text-xs bg-purple-100 text-purple-700 px-3 py-1 rounded-full font-medium">{hero.duration} min</span>
              </div>
              <Link
                href={`/${heroCategoryPath}/${hero.slug}/${locationSlug}`}
                onClick={() => trackConversion(hero.slug, 'book')}
                className="w-full bg-gradient-to-r from-pink-500 to-purple-600 text-white py-3 rounded-xl font-bold block text-center shadow-lg hover:shadow-xl transition"
              >
                🔥 Book {hero.title} Now
              </Link>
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
                        <Link
                          href={`/${rec.categorySlug || 'skin'}/${rec.slug}/${locationSlug}`}
                          onClick={() => trackConversion(rec.slug, 'book')}
                          className="inline-block mt-2 text-pink-500 text-sm font-medium hover:text-pink-600"
                        >
                          Book →
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-purple-50 rounded-xl p-4 mb-6 text-center">
            <p className="text-sm text-purple-600">{getTimeBasedMessage()}</p>
            <p className="text-sm text-purple-600 mt-1">✨ Perfect before: Parties • Birthdays • Events • Weddings</p>
            <p className="text-xs text-red-500 mt-2 font-semibold">⚡ Limited slots today – book early to avoid waiting</p>
          </div>

          <div className="bg-gray-50 rounded-xl p-4 mb-6">
            <p className="text-xs text-gray-600 space-y-1">
              🎯 Based on your {analysis.skinType} skin{analysis.concerns[0] ? ` + ${analysis.concerns[0]}` : ''}<br />
              📊 Matched from our live skin-services catalogue<br />
              🔬 AI + expert curated recommendations<br />
              🔍 Your skin type is {uniquenessText} among our users
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              href={`/${heroCategoryPath}/${hero.slug}/${locationSlug}`}
              onClick={() => trackConversion(hero.slug, 'book')}
              className="flex-1 bg-gradient-to-r from-pink-500 to-purple-600 text-white py-3 rounded-xl font-bold text-center shadow-lg"
            >
              🔥 Book Your Glow Session
            </Link>
            <button
              onClick={() => {
                const msg = `Hi! I completed AI Skin Analysis ✨\n\nMy visual glow estimate: ${analysis.glowScore == null ? 'not available' : `${analysis.glowScore}/10`}\nRecommended: ${hero.title}\n\nCan I book for today/tomorrow?`;
                window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank');
                trackConversion(hero.slug, 'whatsapp');
              }}
              className="flex-1 bg-green-500 text-white py-3 rounded-xl font-bold shadow-lg hover:bg-green-600 transition"
            >
              📲 WhatsApp
            </button>
          </div>

          <button onClick={reset} className="w-full mt-4 text-purple-600 underline text-sm">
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
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-purple-600 mx-auto mb-4" />
          <h3 className="font-bold text-xl mb-2">Analyzing Your Skin...</h3>
          <p className="text-sm text-gray-600">Using AI to find your perfect treatments</p>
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
            <h2 className="text-xl font-bold text-purple-600">✨ AI Skin Analysis</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
              <FiX size={24} />
            </button>
          </div>

          <label className="flex items-start gap-2 text-xs leading-relaxed text-gray-600 mb-4">
            <input
              type="checkbox"
              className="mt-1 accent-purple-600"
              checked={photoConsent}
              onChange={event => setPhotoConsent(event.target.checked)}
            />
            <span>{skinLookConfig.aiAnalysis.consentText}</span>
          </label>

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
            onClick={startCamera}
            className="w-full bg-purple-100 text-purple-700 py-3 rounded-2xl font-medium flex items-center justify-center gap-2 mb-3 hover:bg-purple-200 transition"
          >
            <FiCamera /> Take a selfie (advanced)
          </button>

          <button
            onClick={openGallery}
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

          {(!userAge || !userName || !userSkinType) && (
            <button
              onClick={() => setShowAgePrompt(true)}
              className="w-full mt-4 text-sm text-purple-500 underline hover:text-purple-600"
            >
              Tell us about yourself for better results →
            </button>
          )}

          <p className="mt-5 text-center text-[10px] leading-relaxed text-gray-400">
            {skinLookConfig.aiAnalysis.disclaimer}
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
              className="flex-1 bg-purple-600 text-white py-3 rounded-xl font-bold hover:bg-purple-700 transition"
            >
              📸 Capture Photo
            </button>
            <button
              onClick={() => {
                stopCamera();
                setMode('welcome');
              }}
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
  /* AGE / NAME PROMPT                                                   */
  /* =================================================================== */

  if (showAgePrompt) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-3xl p-6 max-w-sm w-full">
          <h3 className="font-bold text-lg mb-2">✨ A little about you</h3>
          <p className="text-sm text-gray-500 mb-4">This helps us personalise your glow report.</p>

          <input
            type="text"
            placeholder="Your name (optional)"
            className="w-full p-3 border border-gray-300 rounded-xl mb-3 focus:border-purple-500 focus:outline-none"
            value={userName}
            onChange={e => setUserName(e.target.value)}
          />

          <input
            type="number"
            placeholder="Your age"
            className="w-full p-3 border border-gray-300 rounded-xl mb-3 focus:border-purple-500 focus:outline-none"
            value={userAge ?? ''}
            onChange={e => setUserAge(parseInt(e.target.value) || null)}
          />

          <select
            className="w-full p-3 border border-gray-300 rounded-xl mb-4 focus:border-purple-500 focus:outline-none"
            value={userSkinType}
            onChange={e => setUserSkinType(e.target.value)}
          >
            <option value="">Select skin type</option>
            <option value="oily">Oily</option>
            <option value="dry">Dry</option>
            <option value="combination">Combination</option>
            <option value="normal">Normal</option>
            <option value="sensitive">Sensitive</option>
          </select>

          <button
            onClick={() => {
              if (userAge && userSkinType) {
                localStorage.setItem('user_age', userAge.toString());
                localStorage.setItem('user_name', userName);
                localStorage.setItem('user_skin_type', userSkinType);
                setShowAgePrompt(false);
                trackEvent('skin_analysis_profile_saved', { age: userAge, skin_type: userSkinType });
              } else {
                alert('Please fill in your age and skin type');
              }
            }}
            className="w-full bg-purple-600 text-white py-3 rounded-xl font-bold hover:bg-purple-700 transition"
          >
            Save & Continue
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
