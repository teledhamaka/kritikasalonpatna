// src/lib/auth/admin.ts
// Minimal fail-closed protection for private admin API routes.
// Set ADMIN_API_SECRET in the server environment (never NEXT_PUBLIC_*).

import { NextRequest, NextResponse } from 'next/server';

const ADMIN_HEADER = 'authorization';

export function requireAdmin(request: NextRequest): NextResponse | null {
  const expected = process.env.ADMIN_API_SECRET;

  // Never allow an admin endpoint to run when the secret is missing.
  if (!expected) {
    return NextResponse.json(
      { success: false, error: 'Admin API is not configured.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const authorization = request.headers.get(ADMIN_HEADER) || '';
  const prefix = 'Bearer ';

  if (!authorization.startsWith(prefix)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const supplied = authorization.slice(prefix.length).trim();
  if (!supplied || supplied !== expected) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  return null;
}
