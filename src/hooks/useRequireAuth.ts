'use client';

// hooks/useRequireAuth.ts
// Replaces the copy-pasted "if (!isLoggedIn) router.push('/login')" effects.
// Waits for the session to be restored (isInitializing) BEFORE redirecting,
// so a logged-in user refreshing /profile is no longer bounced to /login.

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { loginPath } from '@/lib/auth/redirect';

export function useRequireAuth() {
  const router = useRouter();
  const pathname = usePathname();
  const auth = useAuth();
  const { isInitializing, isLoggedIn } = auth;

  useEffect(() => {
    if (!isInitializing && !isLoggedIn) router.replace(loginPath(pathname));
  }, [isInitializing, isLoggedIn, pathname, router]);

  return { ...auth, ready: !isInitializing && isLoggedIn };
}
