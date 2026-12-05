// src/lib/engagement-client.ts
// One shared request for /api/engagement/summary. The home page and every category page render
// two components that both need it; they now share a single in-flight request and a 60 s cache.
export interface EngagementSummary {
  totals?: { likes: number; saves: number; shares: number };
  categories?: Record<string, {
    likes: number; saves: number; shares: number;
    serviceLikes: number; serviceSaves: number; serviceShares: number;
  }>;
}

let pending: Promise<EngagementSummary | null> | null = null;
let cached: { at: number; data: EngagementSummary | null } | null = null;
const TTL_MS = 60_000;

export function getEngagementSummary(): Promise<EngagementSummary | null> {
  if (cached && Date.now() - cached.at < TTL_MS) return Promise.resolve(cached.data);
  if (!pending) {
    pending = fetch('/api/engagement/summary', { cache: 'no-store' })
      .then(response => (response.ok ? (response.json() as Promise<EngagementSummary>) : null))
      .catch(() => null)
      .then(data => {
        cached = { at: Date.now(), data };
        pending = null;
        return data;
      });
  }
  return pending;
}
