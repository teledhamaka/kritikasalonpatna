'use client';

// context/AuthContext.tsx
// Single auth/profile provider for www.kritikasalonpatna.com (Supabase Auth).
// - Supabase Auth is the only identity system; `profiles` mirrors auth.users 1:1.
// - The profile row is created here (and only here) if it does not exist yet.

import React, {
  createContext, useContext, useEffect,
  useState, useCallback, useMemo, useRef, ReactNode,
} from 'react';
import { supabase } from '@/lib/supabase/client';
import { withRetry } from '@/lib/utils/booking';
import { safeRedirectPath } from '@/lib/auth/redirect';
import { PROFILE_WRITABLE_FIELDS, profileSeedFromAuthUser } from '@/lib/profile-fields';
import type { Profile } from '@/types';

// ── Types ─────────────────────────────────────────────────────
export interface SignUpData {
  email:         string;
  password:      string;
  firstName:     string;
  lastName?:     string;
  referralCode?: string;
  next?:         string;
}

interface AuthResult {
  error?: string;
  user?: Profile;
  /** true when Supabase requires the user to confirm their email first */
  needsVerification?: boolean;
}

interface AuthContextType {
  profile:          Profile | null;
  isLoggedIn:       boolean;
  isInitializing:   boolean;
  loading:          boolean;
  googleLoading:    boolean;
  signUp:           (data: SignUpData) => Promise<AuthResult>;
  signIn:           (email: string, password: string) => Promise<AuthResult>;
  /** Exchange a Google ID token (from components/auth/GoogleSignInButton) for a Supabase session. */
  signInWithGoogleIdToken: (idToken: string, nonce: string) => Promise<{ error?: string }>;
  signOut:          () => Promise<void>;
  updateProfile:    (updates: Partial<Profile>) => Promise<{ error?: string }>;
  resetPassword:    (email: string) => Promise<{ error?: string }>;
  refreshProfile:   () => Promise<void>;
}

// Only PROFILE_WRITABLE_FIELDS (lib/profile-fields.ts) may be written from the browser - the
// same list /api/auth/profile enforces. Points, wallet and tier are server-managed
// (see supabase/auth-hardening.sql).
const PROFILE_WHITELIST = PROFILE_WRITABLE_FIELDS;

const ALREADY_REGISTERED = 'This email is already registered. Try signing in 💕';

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Incorrect email or password. Please try again 💕';
  if (m.includes('email not confirmed'))       return 'Please verify your email first, then try again.';
  if (m.includes('already registered'))        return ALREADY_REGISTERED;
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Too many attempts. Please wait a few minutes and try again.';
  return message;
}

// ── Context ───────────────────────────────────────────────────
const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile,        setProfile]        = useState<Profile | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [loading,        setLoading]        = useState(false);
  const [googleLoading,  setGoogleLoading]  = useState(false);

  const fetchingRef       = useRef(false);
  const lastFetchedUserId = useRef<string | null>(null);
  const profileRef        = useRef<Profile | null>(null);

  useEffect(() => { profileRef.current = profile; }, [profile]);

  // ── fetchProfile (creates the row on first login) ─────────
  const fetchProfile = useCallback(async (userId: string) => {
    if (fetchingRef.current) return;
    if (lastFetchedUserId.current === userId && profileRef.current !== null) {
      setIsInitializing(false);
      return;
    }

    fetchingRef.current = true;
    try {
      const { data, error } = await withRetry(() =>
        supabase.from('profiles').select('*').eq('id', userId).single()
      );

      if (error?.code === 'PGRST116') {
        // No profile yet (Google users, or email users after confirmation).
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('No auth user for profile seeding');

        // Same seed the server uses (lib/profile-fields.ts) - full_name is NOT NULL + non-empty.
        const { error: createError } = await supabase
          .from('profiles')
          .upsert(profileSeedFromAuthUser(user), { onConflict: 'id', ignoreDuplicates: true });
        if (createError) throw createError;

        const { data: created, error: readError } = await supabase
          .from('profiles').select('*').eq('id', userId).single();
        if (readError) throw readError;
        setProfile(created as Profile);
      } else if (error) {
        throw error;
      } else {
        setProfile(data as Profile);
      }

      lastFetchedUserId.current = userId;
    } catch (err) {
      console.error('[auth] fetchProfile failed:', err);
      setProfile(null);
      lastFetchedUserId.current = null;
    } finally {
      setIsInitializing(false);
      fetchingRef.current = false;
    }
  }, []);

  // ── Session initialisation ────────────────────────────────
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) fetchProfile(session.user.id);
      else setIsInitializing(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') setGoogleLoading(false);
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        lastFetchedUserId.current = null;
        setIsInitializing(false);
        return;
      }
      if (session?.user) {
        if (event !== 'TOKEN_REFRESHED' || lastFetchedUserId.current !== session.user.id) {
          fetchProfile(session.user.id);
        }
      } else {
        setProfile(null);
        setIsInitializing(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  // ── signUp ────────────────────────────────────────────────
  const signUp = useCallback(async (data: SignUpData): Promise<AuthResult> => {
    setLoading(true);
    try {
      const next = safeRedirectPath(data.next);
      const { data: res, error } = await supabase.auth.signUp({
        email:    data.email.trim().toLowerCase(),
        password: data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
          data: {
            full_name:     `${data.firstName} ${data.lastName ?? ''}`.trim(),
            first_name:    data.firstName.trim(),
            last_name:     data.lastName?.trim() ?? '',
            signup_method: 'email',
            ...(data.referralCode ? { referral_code: data.referralCode } : {}),
          },
        },
      });
      if (error) return { error: friendlyAuthError(error.message) };

      // Supabase hides "email exists" by returning a user with no identities.
      if (res.user && res.user.identities?.length === 0) return { error: ALREADY_REGISTERED };

      // No session => email confirmation is switched on in Supabase.
      return { needsVerification: !res.session };
    } catch {
      return { error: 'Signup failed. Please try again.' };
    } finally {
      setLoading(false);
    }
  }, []);

  // ── signIn ────────────────────────────────────────────────
  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) return { error: friendlyAuthError(error.message) };

      // best-effort login stats (previously done only by the old duplicate login page)
      if (data.user) {
        void (async () => {
          try {
            const { data: row } = await supabase
              .from('profiles').select('login_count').eq('id', data.user.id).maybeSingle();
            if (row) {
              await supabase.from('profiles').update({
                login_count:   (row.login_count ?? 0) + 1,
                last_login_at: new Date().toISOString(),
              }).eq('id', data.user.id);
            }
          } catch { /* non-critical */ }
        })();
      }
      return {};
    } catch {
      return { error: 'Login failed. Please try again.' };
    } finally {
      setLoading(false);
    }
  }, []);

  // -- signInWithGoogleIdToken ------------------------------------------
  // Google's own sign-in runs on our page and hands back an ID token, so the visitor never
  // sees the Supabase project address. onAuthStateChange then loads the profile as usual.
  const signInWithGoogleIdToken = useCallback(async (idToken: string, nonce: string): Promise<{ error?: string }> => {
    setGoogleLoading(true);
    try {
      const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken, nonce });
      if (error) return { error: "Couldn't sign in with Google. Please try again." };
      return {};
    } catch {
      return { error: 'Google sign-in unavailable. Please use email.' };
    } finally {
      setGoogleLoading(false);
    }
  }, []);

  // ── signOut ───────────────────────────────────────────────
  const signOut = useCallback(async () => {
    setLoading(true);
    try {
      await supabase.auth.signOut();
      setProfile(null);
      lastFetchedUserId.current = null;
    } finally {
      setLoading(false);
    }
  }, []);

  // ── updateProfile ─────────────────────────────────────────
  const updateProfile = useCallback(async (updates: Partial<Profile>): Promise<{ error?: string }> => {
    if (!profile?.id) return { error: 'Not logged in.' };

    const safe: Record<string, unknown> = {};
    for (const key of PROFILE_WHITELIST) {
      if (key in updates) safe[key] = (updates as Record<string, unknown>)[key];
    }
    if (Object.keys(safe).length === 0) return {};

    if ('first_name' in safe || 'last_name' in safe) {
      const first = String(safe.first_name ?? profile.first_name ?? '');
      const last  = String(safe.last_name  ?? profile.last_name  ?? '');
      const full  = `${first} ${last}`.trim();
      if (full) safe.full_name = full;       // DB rejects empty full_name
      else delete safe.full_name;
    }

    setLoading(true);
    try {
      const { data, error } = await withRetry(() =>
        supabase.from('profiles')
          .update({ ...safe, updated_at: new Date().toISOString() })
          .eq('id', profile.id)
          .select('*')
          .single()
      );
      if (error) return { error: error.message };
      setProfile(data as Profile);
      return {};
    } catch {
      return { error: 'Couldn\'t save changes. Please try again.' };
    } finally {
      setLoading(false);
    }
  }, [profile]);

  // ── resetPassword ─────────────────────────────────────────
  const resetPassword = useCallback(async (email: string): Promise<{ error?: string }> => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo: `${window.location.origin}/auth/callback?next=/reset-password` }
      );
      if (error) return { error: friendlyAuthError(error.message) };
      return {};
    } catch {
      return { error: 'Couldn\'t send the reset link. Please try again.' };
    }
  }, []);

  // ── refreshProfile ────────────────────────────────────────
  const refreshProfile = useCallback(async () => {
    lastFetchedUserId.current = null;
    fetchingRef.current = false;
    const { data: { user } } = await supabase.auth.getUser();
    if (user) await fetchProfile(user.id);
  }, [fetchProfile]);

  const value = useMemo<AuthContextType>(() => ({
    profile,
    isLoggedIn: !!profile,
    isInitializing, loading, googleLoading,
    signUp, signIn, signInWithGoogleIdToken,
    signOut, updateProfile, resetPassword, refreshProfile,
  }), [
    profile, isInitializing, loading, googleLoading,
    signUp, signIn, signInWithGoogleIdToken,
    signOut, updateProfile, resetPassword, refreshProfile,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export { AuthContext };
