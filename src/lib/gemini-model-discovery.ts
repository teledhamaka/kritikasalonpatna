// src/lib/gemini-model-discovery.ts

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

type GeminiModel = {
  name: string;
  supportedGenerationMethods?: string[];
};

// Cache the model list for 5 minutes to avoid hitting the endpoint on every request
let cachedModels: string[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function getAvailableGeminiModels(
  apiKey: string,
  forceRefresh = false,
): Promise<string[]> {
  const now = Date.now();

  if (!forceRefresh && cachedModels && now - cacheTimestamp < CACHE_TTL_MS) {
    return cachedModels;
  }

  const res = await fetch(
    `${GEMINI_API_BASE}/models?key=${apiKey}&pageSize=100`,
  );

  if (!res.ok) {
    throw new Error(`Failed to list models: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  const models: GeminiModel[] = data.models ?? [];

  const available = models
    .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
    .map(m => m.name.replace(/^models\//, ''))
    .filter(name =>
      name.includes('gemini') &&
      !name.includes('embedding') &&
      !name.includes('image') &&
      !name.includes('tts') &&
      !name.includes('robotics') &&
      !name.includes('audio'),
    );

  cachedModels = available;
  cacheTimestamp = now;

  return available;
}

/**
 * Returns an ordered list of model names to try, preferring stable Flash models
 * over preview/experimental ones.
 */
export function rankModels(models: string[], preferred?: string): string[] {
  const unique = Array.from(new Set(models));

  return unique.sort((a, b) => {
    // 1. Explicitly preferred model always first
    if (preferred) {
      if (a === preferred) return -1;
      if (b === preferred) return 1;
    }

    // 2. Stable (no preview/exp) before unstable
    const aStable = !a.includes('preview') && !a.includes('exp') ? 1 : 0;
    const bStable = !b.includes('preview') && !b.includes('exp') ? 1 : 0;
    if (aStable !== bStable) return bStable - aStable;

    // 3. Flash models before Pro (faster + cheaper for this use case)
    const aFlash = a.includes('flash') ? 1 : 0;
    const bFlash = b.includes('flash') ? 1 : 0;
    if (aFlash !== bFlash) return bFlash - aFlash;

    // 4. Newer version numbers first (higher = newer)
    const aVer = parseFloat(a.match(/(\d+\.\d+)/)?.[1] ?? '0');
    const bVer = parseFloat(b.match(/(\d+\.\d+)/)?.[1] ?? '0');
    return bVer - aVer;
  });
}