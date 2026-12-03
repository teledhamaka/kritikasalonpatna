// src/lib/auth/authService.ts
//
// Server-side auth for the /api/auth/* routes (used by the Flutter app and any
// non-browser client). Supabase Auth is the ONLY identity system, exactly like the
// web front end (context/AuthContext.tsx). There is no custom JWT any more:
//   - browsers get Supabase's own cookie (same name as the browser client),
//   - mobile clients get the Supabase session in the JSON body and send it back
//     as `Authorization: Bearer <access_token>` (see lib/auth/api-session.ts).
import 'server-only';
import type { Session, User } from '@supabase/supabase-js';
import { createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { siteUrl } from '@/lib/api-helpers';
import { pickPublicProfile, profileSeedFromAuthUser } from '@/lib/profile-fields';

export interface SessionPayload {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  expires_at: number | null;
}

export function toSessionPayload(session: Session | null): SessionPayload | null {
  if (!session) return null;
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    token_type: session.token_type,
    expires_in: session.expires_in,
    expires_at: session.expires_at ?? null,
  };
}

export class AuthService {
  /** Email + password. Uses the cookie-aware client so a browser caller is logged in too. */
  static async loginWithEmail(email: string, password: string) {
    const supabase = await createServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data.user || !data.session) throw new Error('Login failed');
    return { user: data.user, session: data.session };
  }

  /**
   * Native Google Sign-In (Flutter `google_sign_in` / web One Tap): exchange the Google
   * ID token for a Supabase session. Replaces the old server-side OAuth code flow
   * (/api/auth/google + /callback), which duplicated the web Google sign-in (components/auth/GoogleSignInButton).
   */
  static async loginWithGoogleIdToken(idToken: string, nonce?: string) {
    const supabase = await createServerClient();
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
      ...(nonce ? { nonce } : {}),
    });
    if (error) throw error;
    if (!data.user || !data.session) throw new Error('Login failed');
    return { user: data.user, session: data.session };
  }

  /**
   * Sign-up. `metadata` becomes auth user_metadata; the profile row is seeded from it by
   * the same function the browser uses (profileSeedFromAuthUser), so both paths agree.
   */
  static async signupWithEmail(email: string, password: string, metadata: Record<string, unknown>) {
    const supabase = await createServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { ...metadata, signup_method: 'email' },
        emailRedirectTo: `${siteUrl()}/auth/callback?next=/`,
      },
    });
    if (error) throw error;
    if (!data.user) throw new Error('Signup failed');

    // Supabase hides "email already exists" by returning a user with no identities.
    if (data.user.identities?.length === 0) throw new Error('User already registered');

    await this.ensureProfile(data.user);
    return { user: data.user, session: data.session, needsVerification: !data.session };
  }

  /** Create the profiles row if it does not exist yet. Never overwrites an existing row. */
  static async ensureProfile(user: User) {
    const admin = createAdminClient();
    const { error } = await admin
      .from('profiles')
      .upsert(profileSeedFromAuthUser(user), { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw error;
    return this.getProfile(user.id);
  }

  /** Public view of a profile (legacy credential columns can never leave the server). */
  static async getProfile(userId: string) {
    const admin = createAdminClient();
    const { data, error } = await admin.from('profiles').select('*').eq('id', userId).single();
    if (error) throw error;
    return pickPublicProfile(data);
  }

  static async updateProfile(userId: string, updates: Record<string, unknown>) {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select('*')
      .single();
    if (error) throw error;
    return pickPublicProfile(data);
  }

  /** Best-effort, same bookkeeping the browser does after signIn. */
  static async updateLoginStats(userId: string) {
    try {
      const admin = createAdminClient();
      const { data } = await admin.from('profiles').select('login_count').eq('id', userId).maybeSingle();
      if (!data) return;
      await admin
        .from('profiles')
        .update({ login_count: (data.login_count ?? 0) + 1, last_login_at: new Date().toISOString() })
        .eq('id', userId);
    } catch (error) {
      console.warn('Login stats not updated:', error);
    }
  }

  /**
   * Sends the reset e-mail. The link lands on /auth/callback (which exchanges the code / token
   * hash) and then /reset-password - the same path the web form uses.
   * Uses the cookie-aware client so the PKCE verifier is stored for the same browser.
   * Mobile apps should call supabase_flutter's resetPasswordForEmail directly (deep link).
   */
  static async resetPassword(email: string) {
    const supabase = await createServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl()}/auth/callback?next=/reset-password`,
    });
    if (error) throw error;
  }

  static async signOut(accessToken?: string | null) {
    const supabase = await createServerClient();
    await supabase.auth.signOut();
    if (accessToken) {
      // Bearer clients have no cookie; revoke their refresh token server-side.
      try {
        await createAdminClient().auth.admin.signOut(accessToken, 'local');
      } catch {
        /* token already invalid */
      }
    }
  }
}
