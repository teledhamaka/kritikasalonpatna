// lib/ai-rate-limit.ts
// Best-effort abuse protection for AI image-analysis endpoints.
// Only a SHA-256 digest is kept in memory; raw IP/user-agent values are never persisted.

import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;
const buckets = new Map<string, number[]>();

function getClientIdentity(request: NextRequest): string {
  // Vercel/proxies commonly provide x-forwarded-for. We use only the first
  // address and hash the complete identity before putting it in memory.
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const ip = (forwarded?.split(',')[0]?.trim() || realIp || 'unknown').slice(0, 100);
  const userAgent = (request.headers.get('user-agent') || 'unknown').slice(0, 300);
  const secret = process.env.ENGAGEMENT_HASH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'kritika-ai-rate-limit';
  return createHash('sha256').update(`${secret}:${ip}:${userAgent}`).digest('hex');
}

export function checkAIRateLimit(request: NextRequest): { allowed: boolean; response?: NextResponse } {
  const key = getClientIdentity(request);
  const now = Date.now();
  const recent = (buckets.get(key) || []).filter(timestamp => now - timestamp < WINDOW_MS);

  if (recent.length >= MAX_REQUESTS) {
    const retryAfter = Math.max(1, Math.ceil((WINDOW_MS - (now - recent[0])) / 1000));
    return {
      allowed: false,
      response: NextResponse.json(
        {
          success: false,
          message: 'Too many analysis requests. Please try again in a few minutes.',
          retryAfter,
        },
        { status: 429, headers: { 'Retry-After': String(retryAfter), 'Cache-Control': 'no-store' } },
      ),
    };
  }

  recent.push(now);
  buckets.set(key, recent);

  if (buckets.size > 2000) {
    for (const [bucketKey, timestamps] of buckets) {
      if (!timestamps.some(timestamp => now - timestamp < WINDOW_MS)) buckets.delete(bucketKey);
    }
  }

  return { allowed: true };
}
