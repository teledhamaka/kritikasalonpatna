import { NextRequest, NextResponse } from 'next/server';
import { getSession, SessionData } from './session';

export async function requireAuth(request: NextRequest): Promise<SessionData> {
  const session = await getSession();
  if (!session) throw new Error('Unauthorized');
  return session as unknown as SessionData;
}

export function withAuth(
  handler: (request: NextRequest, session: SessionData) => Promise<NextResponse>
) {
  return async (request: NextRequest) => {
    try {
      const session = await getSession();
      if (!session) {
        return NextResponse.json(
          { success: false, error: 'Not authenticated' },
          { status: 401 }
        );
      }
      return handler(request, session as unknown as SessionData);
    } catch (error: any) {
      return NextResponse.json(
        { success: false, error: error.message || 'Authentication failed' },
        { status: 401 }
      );
    }
  };
}

export async function optionalAuth(request: NextRequest): Promise<SessionData | null> {
  try {
    const session = await getSession();
    return (session as unknown as SessionData) ?? null;
  } catch {
    return null;
  }
}

export function requireRole(session: SessionData, allowedRoles: string[]): boolean {
  return true;
}