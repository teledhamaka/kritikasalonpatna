// src/app/api/auth/logout/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/lib/auth/authService';
import { getBearerToken } from '@/lib/auth/api-session';

export async function POST(request: NextRequest) {
  try {
    await AuthService.signOut(getBearerToken(request));
    return NextResponse.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.json({ error: 'Logout failed' }, { status: 500 });
  }
}
