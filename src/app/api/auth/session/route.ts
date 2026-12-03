// src/app/api/auth/session/route.ts
// "Am I signed in?" for cookie (web) and bearer (mobile) callers.
import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/lib/auth/authService';
import { getAuthUser } from '@/lib/auth/api-session';
import { NO_STORE_HEADERS } from '@/lib/api-helpers';

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: 'No active session' }, { status: 401, headers: NO_STORE_HEADERS });
    }
    const profile = await AuthService.getProfile(user.id).catch(() => null);
    return NextResponse.json(
      { success: true, user: { id: user.id, email: user.email, ...(profile ?? {}) } },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error('Session check error:', error);
    return NextResponse.json({ error: 'Session check failed' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
