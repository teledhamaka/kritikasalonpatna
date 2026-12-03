// src/lib/visionEngine.ts
/**
 * Kritika Vision Engine
 * ---------------------------------------------------------------------------
 * On-device face geometry + skin colour measurement using MediaPipe Face
 * Landmarker (468-point mesh). Runs 100% in the browser — the photo is only
 * sent to the server AFTER this runs, together with the measurements.
 *
 * Browser-only: import from client components ('use client') only.
 *
 * Install:
 *   npm i @mediapipe/tasks-vision@0.10.14 --save-exact
 * (keep MP_VERSION below identical to the installed version — the JS and the
 *  WASM files must match.)
 */
import type { FaceLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';

/* -------------------------------------------------------------------------- */
/* Config                                                                     */
/* -------------------------------------------------------------------------- */

const MP_VERSION = '0.10.14';

/**
 * Local copies first (fast + reliable on mobile networks), CDN as fallback.
 * Each WASM source is paired with a model source at the same index.
 */
const WASM_SOURCES = [
  '/mediapipe/wasm',
  `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`,
];
const MODEL_SOURCES = [
  '/models/face_landmarker.task',
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
];

const MAX_SIDE_PX = 1024; // downscale before analysis + upload: faster, and keeps the upload well under 8 MB
const JPEG_QUALITY = 0.88;

/* ---- Tunable thresholds (calibrate on real salon photos — see notes) ----- */

const MIN_FACE_WIDTH_RATIO = 0.22; // cheek-to-cheek width / image width
const MAX_YAW_RATIO = 0.18;        // |nose offset| / face width  (0 = frontal)
const MIN_SKIN_L = 22;             // CIELAB L* below this = too dark
const MAX_SKIN_L = 90;             // above this = overexposed
const MAX_CHEEK_L_DIFF = 12;       // left/right cheek L* difference = uneven light

const UNDERTONE_COOL_MAX_HUE = 50; // Lab hue angle (deg); below = cool
const UNDERTONE_WARM_MIN_HUE = 60; // at/above = warm; between = neutral

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type FaceShapeId = 'oval' | 'round' | 'heart' | 'square' | 'diamond' | 'long';
export type UndertoneId = 'warm' | 'cool' | 'neutral';
export type QualityIssueCode =
  | 'face_turned'
  | 'too_dark'
  | 'overexposed'
  | 'uneven_light'
  | 'face_small';

/** Human-readable tips for the UI (the server only ever sees the codes). */
export const QUALITY_MESSAGES: Record<QualityIssueCode, string> = {
  face_turned: 'look straight at the camera',
  too_dark: 'use brighter, softer light (face a window)',
  overexposed: 'avoid flash / harsh light on the face',
  uneven_light: 'avoid shadows on one side of the face',
  face_small: 'move a little closer to the camera',
};

export interface SkinToneSwatch {
  id: string;
  hex: string;
}

export interface FaceMetrics {
  lengthToWidth: number;   // face length / cheekbone width
  jawToCheek: number;      // jaw width / cheekbone width
  foreheadToCheek: number; // forehead width / cheekbone width
  chinToJaw: number;       // chin width / jaw width
}

export interface SkinMetrics {
  /** Visual colour proxy; not a diagnosis of inflammation. */
  redness: number;
  /** Camera/light-dependent lightness proxy; not proof of tanning. */
  tanLevel: number;
  /** Near-white specular highlight proxy; not a clinical sebum measurement. */
  oiliness: number;
  /** Local lightness variation proxy; not a validated dryness measurement. */
  textureVariance: number;
  /** Composite image appearance estimate; not a beauty or health score. */
  glow: number;
}

export interface VisionData {
  version: 1;
  skinMetrics?: SkinMetrics;
  faceShape: {
    id: FaceShapeId;
    confidence: number; // 0–1
    scores: Record<FaceShapeId, number>; // probabilities, sum ≈ 1
    metrics: FaceMetrics;
  };
  skinTone: {
    id: string; // one of the ids passed in opts.skinTones
    hex: string; // the colour actually measured from the face
    confidence: number; // 0–1
    lab: [number, number, number];
    ita: number; // Individual Typology Angle (deg)
  };
  undertone: {
    id: UndertoneId;
    confidence: number; // 0–1
    hueAngle: number;
  };
  quality: {
    score: number; // 0–1
    issues: QualityIssueCode[];
    yaw: number;
    faceWidthRatio: number;
    skinLightness: number;
    lightImbalance: number;
  };
}

export type VisionOutcome =
  | { ok: true; data: VisionData; imageFile: File; ms: number }
  | {
      ok: false;
      code: 'no_face' | 'multiple_faces' | 'image_unreadable' | 'engine_unavailable' | 'timeout';
      message: string;
      /** true → user must retake the photo; false → carry on without MediaPipe. */
      fatal: boolean;
    };

export interface AnalyzeOptions {
  skinTones: SkinToneSwatch[];
  timeoutMs?: number;
  debug?: boolean;
}

/* -------------------------------------------------------------------------- */
/* MediaPipe dev-log filter                                                   */
/* -------------------------------------------------------------------------- */

/**
 * TFLite/MediaPipe WASM writes INFO and WARNING messages to stderr (fd 2).
 * Browsers surface stderr writes as console.error, and Next.js 16's dev
 * overlay then shows them as red "Console Error"s even though they are
 * purely informational:
 *
 *   INFO: Created TensorFlow Lite XNNPACK delegate for CPU.
 *   W1023 18:40:23.414000 ... face_landmarker_graph.cc:180] ...
 *
 * This filter silences ONLY those exact patterns. Real errors from your code,
 * React, or third-party libraries are unaffected. Installed once per page load.
 */
let logFilterInstalled = false;

function installMediaPipeLogFilter(): void {
  if (logFilterInstalled || typeof window === 'undefined') return;
  logFilterInstalled = true;

  const NOISE_PATTERNS = [
    /^INFO:/,                                    // TFLite INFO logs (XNNPACK, etc.)
    /^W\d{4}\s+\d{2}:\d{2}:\d{2}\.\d+\s+\d+\s/,  // TFLite WARNING logs
    // Emscripten stack frames that accompany the INFO write above:
    /at\s+(Object\.put_char|Object\.write|_fd_write|doWritev|Module\._waitUntilIdle)/,
  ];

  const isMediaPipeNoise = (args: unknown[]): boolean => {
    for (const arg of args) {
      if (typeof arg !== 'string') continue;
      const trimmed = arg.trimStart();
      if (NOISE_PATTERNS.some(re => re.test(trimmed))) return true;
    }
    return false;
  };

  const nativeError = console.error.bind(console);
  const nativeWarn  = console.warn.bind(console);

  console.error = (...args: unknown[]) => {
    if (isMediaPipeNoise(args)) return;
    nativeError(...args);
  };
  console.warn = (...args: unknown[]) => {
    if (isMediaPipeNoise(args)) return;
    nativeWarn(...args);
  };
}

// Install as soon as this module is evaluated on the client — before any
// preloadVisionEngine() or analyzeFace() call can trigger the WASM load.
if (typeof window !== 'undefined') {
  installMediaPipeLogFilter();
}

/* -------------------------------------------------------------------------- */
/* Engine lifecycle (singleton, lazy, retry-able)                              */
/* -------------------------------------------------------------------------- */

let landmarkerPromise: Promise<FaceLandmarker> | null = null;

async function createLandmarker(): Promise<FaceLandmarker> {
  const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
  let lastError: unknown = null;

  for (let i = 0; i < WASM_SOURCES.length; i++) {
    try {
      const fileset = await FilesetResolver.forVisionTasks(WASM_SOURCES[i]);
      // CPU delegate on purpose: one still image per run, and it avoids the
      // WebGL-context failures common on low-end Android browsers.
      return await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_SOURCES[i], delegate: 'CPU' },
        runningMode: 'IMAGE',
        numFaces: 2,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      });
    } catch (err) {
      lastError = err;
      const isLast = i === WASM_SOURCES.length - 1;
      if (isLast) {
        console.warn(`[visionEngine] source #${i} failed (no more fallbacks):`, err);
      } else {
        // Expected in dev — CDN fallback fires when /public isn't self-hosted.
        console.debug(`[visionEngine] source #${i} failed, trying next:`, err);
      }
    }
  }
  throw lastError ?? new Error('MediaPipe could not be initialised');
}

function getLandmarker(): Promise<FaceLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = createLandmarker().catch(err => {
      landmarkerPromise = null; // allow a retry on the next call
      throw err;
    });
  }
  return landmarkerPromise;
}

/** Call when the analysis modal opens so the model downloads while the user picks a photo. */
export function preloadVisionEngine(): void {
  if (typeof window === 'undefined') return;
  void getLandmarker().catch(() => {
    /* surfaced later by analyzeFace() */
  });
}

export function disposeVisionEngine(): void {
  const p = landmarkerPromise;
  landmarkerPromise = null;
  void p?.then(l => l.close()).catch(() => {});
}

/* -------------------------------------------------------------------------- */
/* Colour maths                                                               */
/* -------------------------------------------------------------------------- */

type Lab = [number, number, number];

const srgbToLinear = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};

function rgbToLab(r: number, g: number, b: number): Lab {
  const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
  const X = (R * 0.4124564 + G * 0.3575761 + B * 0.1804375) / 0.95047;
  const Y = R * 0.2126729 + G * 0.7151522 + B * 0.072175;
  const Z = (R * 0.0193339 + G * 0.119192 + B * 0.9503041) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

const median = (arr: number[]) => {
  if (arr.length === 0) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const deltaE = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const round = (v: number, dp = 3) => Math.round(v * 10 ** dp) / 10 ** dp;

/* -------------------------------------------------------------------------- */
/* Image loading / preparation                                                */
/* -------------------------------------------------------------------------- */

async function decodeImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; release: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      // 'from-image' applies EXIF rotation (phone selfies are often rotated).
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close() };
    } catch {
      /* fall through to <img> decoding */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

function canvasToFile(canvas: HTMLCanvasElement): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => {
        if (!blob) {
          // Never fall back to the original upload: it may be much larger than
          // the downscaled image and would bypass the engine's upload-size intent.
          reject(new Error('Could not encode the resized selfie.'));
          return;
        }
        resolve(new File([blob], 'selfie.jpg', { type: 'image/jpeg' }));
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}

/* -------------------------------------------------------------------------- */
/* Face shape                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * MediaPipe mesh indices used:
 *   10  forehead top      152 chin tip
 *   234 / 454 cheekbone edges (face width)
 *   172 / 397 jaw corners
 *   54 / 284  forehead sides
 *   149 / 378 chin sides
 *   1   nose tip (yaw estimate)
 */
function computeMetrics(lm: NormalizedLandmark[], W: number, H: number) {
  const P = (i: number) => ({ x: lm[i].x * W, y: lm[i].y * H }); // pixel space (aspect-correct)
  const d = (a: number, b: number) => Math.hypot(P(a).x - P(b).x, P(a).y - P(b).y);

  const faceLength = d(10, 152);
  const cheekW = d(234, 454);
  const jawW = d(172, 397);
  const foreheadW = d(54, 284);
  const chinW = d(149, 378);

  const nose = P(1);
  const dl = Math.hypot(nose.x - P(234).x, nose.y - P(234).y);
  const dr = Math.hypot(nose.x - P(454).x, nose.y - P(454).y);
  const yaw = (dl - dr) / Math.max(cheekW, 1);

  const metrics: FaceMetrics = {
    lengthToWidth: round(faceLength / cheekW),
    jawToCheek: round(jawW / cheekW),
    foreheadToCheek: round(foreheadW / cheekW),
    chinToJaw: round(chinW / jawW),
  };
  return { metrics, cheekW, yaw };
}

/**
 * Prototype-based classifier: each shape has an ideal ratio profile; the
 * closer the measured profile, the higher its probability.
 * These prototypes are STARTING VALUES — calibrate with ~30–50 labelled
 * clients (run with debug:true and compare to your stylists' calls).
 */
const SHAPE_PROTOTYPES: Record<FaceShapeId, FaceMetrics> = {
  oval:    { lengthToWidth: 1.30, jawToCheek: 0.78, foreheadToCheek: 0.84, chinToJaw: 0.62 },
  round:   { lengthToWidth: 1.15, jawToCheek: 0.85, foreheadToCheek: 0.86, chinToJaw: 0.64 },
  square:  { lengthToWidth: 1.17, jawToCheek: 0.92, foreheadToCheek: 0.90, chinToJaw: 0.74 },
  heart:   { lengthToWidth: 1.30, jawToCheek: 0.70, foreheadToCheek: 0.92, chinToJaw: 0.55 },
  diamond: { lengthToWidth: 1.32, jawToCheek: 0.72, foreheadToCheek: 0.76, chinToJaw: 0.58 },
  long:    { lengthToWidth: 1.50, jawToCheek: 0.80, foreheadToCheek: 0.84, chinToJaw: 0.64 },
};
const SHAPE_SIGMA: FaceMetrics = { lengthToWidth: 0.08, jawToCheek: 0.06, foreheadToCheek: 0.06, chinToJaw: 0.07 };

function classifyFaceShape(m: FaceMetrics) {
  const ids = Object.keys(SHAPE_PROTOTYPES) as FaceShapeId[];
  const raw = {} as Record<FaceShapeId, number>;
  let sum = 0;

  for (const id of ids) {
    const p = SHAPE_PROTOTYPES[id];
    const d2 =
      ((m.lengthToWidth - p.lengthToWidth) / SHAPE_SIGMA.lengthToWidth) ** 2 +
      ((m.jawToCheek - p.jawToCheek) / SHAPE_SIGMA.jawToCheek) ** 2 +
      ((m.foreheadToCheek - p.foreheadToCheek) / SHAPE_SIGMA.foreheadToCheek) ** 2 +
      ((m.chinToJaw - p.chinToJaw) / SHAPE_SIGMA.chinToJaw) ** 2;
    raw[id] = Math.exp(-0.5 * d2);
    sum += raw[id];
  }

  const scores = {} as Record<FaceShapeId, number>;
  let best: FaceShapeId = 'oval';
  for (const id of ids) {
    scores[id] = sum > 1e-9 ? round(raw[id] / sum) : 1 / ids.length;
    if (scores[id] > scores[best]) best = id;
  }
  return { id: best, confidence: scores[best], scores };
}

/* -------------------------------------------------------------------------- */
/* Skin sampling                                                              */
/* -------------------------------------------------------------------------- */

const SKIN_PATCHES: { index: number; zone: 'left' | 'right' | 'forehead' }[] = [
  { index: 205, zone: 'left' },
  { index: 50, zone: 'left' },
  { index: 425, zone: 'right' },
  { index: 280, zone: 'right' },
  { index: 151, zone: 'forehead' },
  { index: 108, zone: 'forehead' },
  { index: 337, zone: 'forehead' },
];

interface PatchStat {
  zone: 'left' | 'right' | 'forehead';
  lab: Lab;
  rgb: [number, number, number];
  specularRatio: number;
  textureStDev: number;
}

function samplePatch(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  cx: number,
  cy: number,
  r: number,
): Omit<PatchStat, 'zone'> | null {
  const x0 = Math.max(0, Math.floor(cx - r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const x1 = Math.min(W, Math.ceil(cx + r));
  const y1 = Math.min(H, Math.ceil(cy + r));
  const w = x1 - x0;
  const h = y1 - y0;
  if (w < 4 || h < 4) return null;

  const { data } = ctx.getImageData(x0, y0, w, h);
  const px: { L: number; a: number; b: number; r: number; g: number; bl: number }[] = [];
  let total = 0;
  let specularCount = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x0 + x - cx;
      const dy = y0 + y - cy;
      if (dx * dx + dy * dy > r * r) continue;
      const i = (y * w + x) * 4;
      if (data[i + 3] < 250) continue;
      total++;
      const [L, a, b] = rgbToLab(data[i], data[i + 1], data[i + 2]);
      if (L > 80 && Math.hypot(a, b) < 20) specularCount++;
      px.push({ L, a, b, r: data[i], g: data[i + 1], bl: data[i + 2] });
    }
  }
  if (px.length < 30) return null;

  const specularRatio = total > 0 ? specularCount / total : 0;
  px.sort((p, q) => p.L - q.L);
  const kept = px.slice(Math.floor(px.length * 0.12), Math.ceil(px.length * 0.82));
  if (kept.length === 0) return null;
  const mean = (k: 'L' | 'a' | 'b' | 'r' | 'g' | 'bl') => kept.reduce((s, p) => s + p[k], 0) / kept.length;
  const meanL = mean('L');
  const variance = kept.reduce((s, p) => s + (p.L - meanL) ** 2, 0) / kept.length;

  return {
    lab: [mean('L'), mean('a'), mean('b')],
    rgb: [mean('r'), mean('g'), mean('bl')],
    specularRatio,
    textureStDev: Math.sqrt(variance),
  };
}

function measureSkin(
  ctx: CanvasRenderingContext2D,
  lm: NormalizedLandmark[],
  W: number,
  H: number,
  cheekW: number,
) {
  const r = Math.max(6, cheekW * 0.035);
  const patches: PatchStat[] = [];

  for (const p of SKIN_PATCHES) {
    const s = samplePatch(ctx, W, H, lm[p.index].x * W, lm[p.index].y * H, r);
    if (s) patches.push({ zone: p.zone, ...s });
  }
  if (patches.length < 3) return null;

  // Reject outlier patches (hair fringe, specs, beard shadow, jewellery) vs the median.
  const med: Lab = [
    median(patches.map(p => p.lab[0])),
    median(patches.map(p => p.lab[1])),
    median(patches.map(p => p.lab[2])),
  ];
  const inliers = patches.filter(p => deltaE(p.lab, med) <= 10);
  const use = inliers.length >= 3 ? inliers : patches;

  const lab: Lab = [
    median(use.map(p => p.lab[0])),
    median(use.map(p => p.lab[1])),
    median(use.map(p => p.lab[2])),
  ];
  const rgb: [number, number, number] = [
    median(use.map(p => p.rgb[0])),
    median(use.map(p => p.rgb[1])),
    median(use.map(p => p.rgb[2])),
  ];

  const lLeft = median(use.filter(p => p.zone === 'left').map(p => p.lab[0]));
  const lRight = median(use.filter(p => p.zone === 'right').map(p => p.lab[0]));
  const imbalance = lLeft && lRight ? Math.abs(lLeft - lRight) : 0;

  return {
    lab, rgb, imbalance, patchCount: use.length,
    metrics: computeSkinMetrics(use, lab),
  };
}

function computeSkinMetrics(patches: PatchStat[], overallLab: Lab): SkinMetrics {
  const [L, a] = overallLab;
  const meanSpecular = patches.reduce((s, p) => s + p.specularRatio, 0) / Math.max(patches.length, 1);
  const meanTexture = patches.reduce((s, p) => s + p.textureStDev, 0) / Math.max(patches.length, 1);
  const forehead = patches.filter(p => p.zone === 'forehead');
  const cheeks = patches.filter(p => p.zone !== 'forehead');
  const foreheadSpec = forehead.length ? forehead.reduce((s, p) => s + p.specularRatio, 0) / forehead.length : 0;
  const cheekSpec = cheeks.length ? cheeks.reduce((s, p) => s + p.specularRatio, 0) / cheeks.length : 0;
  const tZoneContrast = Math.abs(foreheadSpec - cheekSpec);
  const redness = clamp01((a - 10) / 15);
  const tanLevel = clamp01((65 - L) / 30);
  const oiliness = clamp01(meanSpecular * 3 + tZoneContrast * 1.5);
  const textureVariance = clamp01(meanTexture / 8);
  const glow = clamp01(0.4 + (L - 50) / 50 - textureVariance * 0.3);
  return {
    redness: round(redness), tanLevel: round(tanLevel), oiliness: round(oiliness),
    textureVariance: round(textureVariance), glow: round(glow),
  };
}

export function deriveSkinTypeFromMetrics(m: SkinMetrics): {
  id: 'oily' | 'dry' | 'combination' | 'normal' | 'sensitive';
  confidence: number;
} {
  if (m.redness > 0.5) return { id: 'sensitive', confidence: clamp01(0.4 + m.redness * 0.5) };
  if (m.oiliness > 0.45) return { id: 'oily', confidence: clamp01(0.4 + m.oiliness * 0.4) };
  if (m.textureVariance > 0.55) return { id: 'dry', confidence: clamp01(0.4 + m.textureVariance * 0.4) };
  if (m.oiliness > 0.20) return { id: 'combination', confidence: 0.55 };
  return { id: 'normal', confidence: 0.5 };
}

function matchSkinTone(lab: Lab, swatches: SkinToneSwatch[]) {
  const scored = swatches
    .map(s => {
      const rgb = hexToRgb(s.hex);
      if (!rgb) return null;
      const sl = rgbToLab(...rgb);
      // Lightness dominates; chroma counts less (camera saturation varies a lot).
      const d = Math.hypot((lab[0] - sl[0]) * 1.0, (lab[1] - sl[1]) * 0.5, (lab[2] - sl[2]) * 0.6);
      return { id: s.id, d };
    })
    .filter((x): x is { id: string; d: number } => x !== null)
    .sort((a, b) => a.d - b.d);

  if (scored.length === 0) return null;
  const best = scored[0];
  const second = scored[1] ?? { d: best.d + 10 };
  const margin = (second.d - best.d) / (second.d + best.d + 1e-6);
  return { id: best.id, confidence: clamp01(0.35 + margin * 1.2) };
}

/* -------------------------------------------------------------------------- */
/* Main entry                                                                 */
/* -------------------------------------------------------------------------- */

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'timeout' })), ms);
    p.then(
      v => { clearTimeout(t); resolve(v); },
      e => { clearTimeout(t); reject(e); },
    );
  });
}

export async function analyzeFace(file: File, opts: AnalyzeOptions): Promise<VisionOutcome> {
  const started = performance.now();
  const timeoutMs = opts.timeoutMs ?? 20000;

  try {
    return await withTimeout(run(), timeoutMs);
  } catch (err: any) {
    if (err?.code === 'timeout') {
      return { ok: false, code: 'timeout', message: 'Face mapping took too long.', fatal: false };
    }
    console.warn('[visionEngine] unexpected failure', err);
    return { ok: false, code: 'engine_unavailable', message: 'Face mapping is unavailable.', fatal: false };
  }

  async function run(): Promise<VisionOutcome> {
    /* 1 — decode + downscale ------------------------------------------------ */
    let decoded: Awaited<ReturnType<typeof decodeImage>>;
    try {
      decoded = await decodeImage(file);
    } catch {
      return {
        ok: false,
        code: 'image_unreadable',
        message: 'We could not read this photo. Please try a JPG or PNG selfie.',
        fatal: true,
      };
    }

    if (
      !Number.isFinite(decoded.width) ||
      !Number.isFinite(decoded.height) ||
      decoded.width < 1 ||
      decoded.height < 1
    ) {
      decoded.release();
      return {
        ok: false,
        code: 'image_unreadable',
        message: 'This photo has invalid dimensions. Please choose another image.',
        fatal: true,
      };
    }

    const scale = Math.min(1, MAX_SIDE_PX / Math.max(decoded.width, decoded.height));
    const W = Math.max(1, Math.round(decoded.width * scale));
    const H = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      decoded.release();
      return { ok: false, code: 'engine_unavailable', message: 'Canvas unavailable.', fatal: false };
    }
    try {
      ctx.drawImage(decoded.source, 0, 0, W, H);
    } finally {
      decoded.release();
    }

    /* 2 — landmarks ---------------------------------------------------------- */
    let landmarker: FaceLandmarker;
    try {
      landmarker = await getLandmarker();
    } catch {
      return { ok: false, code: 'engine_unavailable', message: 'Face mapping is unavailable.', fatal: false };
    }

    const result = landmarker.detect(canvas);
    const faces = result.faceLandmarks ?? [];

    if (faces.length === 0) {
      return {
        ok: false,
        code: 'no_face',
        message: 'We could not see your face clearly. Please upload a well-lit, front-facing selfie.',
        fatal: true,
      };
    }

    // Pick the largest face; reject group photos where a 2nd face is comparable in size.
    const area = (f: NormalizedLandmark[]) => {
      const xs = f.map(p => p.x), ys = f.map(p => p.y);
      return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    };
    const ranked = [...faces].sort((a, b) => area(b) - area(a));
    if (ranked.length > 1 && area(ranked[1]) > area(ranked[0]) * 0.35) {
      return {
        ok: false,
        code: 'multiple_faces',
        message: 'We found more than one face. Please upload a selfie with only you in it.',
        fatal: true,
      };
    }
    const lm = ranked[0];

    /* 3 — geometry ----------------------------------------------------------- */
    const { metrics, cheekW, yaw } = computeMetrics(lm, W, H);
    const metricValues = Object.values(metrics);
    if (
      cheekW < 1 ||
      !Number.isFinite(yaw) ||
      metricValues.some(value => !Number.isFinite(value))
    ) {
      return {
        ok: false,
        code: 'no_face',
        message: 'We could not measure your face reliably. Please try a clear, front-facing selfie.',
        fatal: true,
      };
    }
    const shape = classifyFaceShape(metrics);

    /* 4 — colour ------------------------------------------------------------- */
    const skin = measureSkin(ctx, lm, W, H, cheekW);
    if (!skin) {
      return {
        ok: false,
        code: 'no_face',
        message: 'We could not read your skin clearly. Please try a brighter, front-facing selfie.',
        fatal: true,
      };
    }
    const [L, a, b] = skin.lab;
    const tone = matchSkinTone(skin.lab, opts.skinTones);
    const ita = (Math.atan2(L - 50, b) * 180) / Math.PI;

    const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    let undertone: UndertoneId = 'neutral';
    let undertoneConf: number;
    if (hue < UNDERTONE_COOL_MAX_HUE) {
      undertone = 'cool';
      undertoneConf = clamp01(0.4 + (UNDERTONE_COOL_MAX_HUE - hue) / 12);
    } else if (hue >= UNDERTONE_WARM_MIN_HUE) {
      undertone = 'warm';
      undertoneConf = clamp01(0.4 + (hue - UNDERTONE_WARM_MIN_HUE) / 12);
    } else {
      const edge = Math.min(hue - UNDERTONE_COOL_MAX_HUE, UNDERTONE_WARM_MIN_HUE - hue); // 0..5
      undertoneConf = clamp01(0.75 - edge * 0.06);
    }

    /* 5 — quality ------------------------------------------------------------ */
    const faceWidthRatio = cheekW / W;
    const issues: QualityIssueCode[] = [];
    let q = 1;
    if (Math.abs(yaw) > MAX_YAW_RATIO)        { issues.push('face_turned'); q -= 0.25; }
    if (L < MIN_SKIN_L)                        { issues.push('too_dark'); q -= 0.35; }
    if (L > MAX_SKIN_L)                        { issues.push('overexposed'); q -= 0.35; }
    if (skin.imbalance > MAX_CHEEK_L_DIFF)     { issues.push('uneven_light'); q -= 0.2; }
    if (faceWidthRatio < MIN_FACE_WIDTH_RATIO) { issues.push('face_small'); q -= 0.2; }
    const quality = clamp01(q);

    // Lighting uncertainty directly reduces how much we trust colour readings.
    const colourTrust = 0.5 + 0.5 * quality;
    const data: VisionData = {
      version: 1,
      faceShape: { id: shape.id, confidence: round(shape.confidence), scores: shape.scores, metrics },
      skinTone: {
        id: tone?.id ?? 'medium',
        hex: toHex(...skin.rgb),
        confidence: round((tone?.confidence ?? 0) * colourTrust),
        lab: [round(L, 1), round(a, 1), round(b, 1)],
        ita: round(ita, 1),
      },
      undertone: { id: undertone, confidence: round(undertoneConf * colourTrust), hueAngle: round(hue, 1) },
      quality: {
        score: round(quality, 2),
        issues,
        yaw: round(yaw),
        faceWidthRatio: round(faceWidthRatio),
        skinLightness: round(L, 1),
        lightImbalance: round(skin.imbalance, 1),
      },
      skinMetrics: skin.metrics,
    };

    if (opts.debug) {
      // Use this to calibrate thresholds against your stylists' judgement.
      // eslint-disable-next-line no-console
      console.table({ ...metrics, ...shape.scores, L: data.skinTone.lab[0], a: data.skinTone.lab[1], b: data.skinTone.lab[2], hue: data.undertone.hueAngle, ita: data.skinTone.ita });
    }

    const imageFile = await canvasToFile(canvas);
    return { ok: true, data, imageFile, ms: Math.round(performance.now() - started) };
  }
}
