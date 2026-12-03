'use client';

// src/components/auth/GoogleSignInButton.tsx
//
// "Sign in with Google" that runs on OUR page (Google Identity Services). The Google popup
// shows our app name/logo (Google Auth Platform -> Branding), not "…supabase.co", because the
// browser never leaves our site: Google hands us an ID token and we give it to Supabase
// (signInWithIdToken). Supabase only verifies it behind the scenes.
//
// Setup: NEXT_PUBLIC_GOOGLE_CLIENT_ID = the same OAuth Web client ID that is configured in
// Supabase -> Authentication -> Providers -> Google. Authorized JavaScript origins in Google
// Cloud: https://www.kritikasalonpatna.com, https://kritikasalonpatna.com, http://localhost:3000.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';

interface GoogleCredentialResponse {
  credential?: string;
}
interface GoogleIdApi {
  initialize: (config: Record<string, unknown>) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

const GSI_SRC = 'https://accounts.google.com/gsi/client';
let gsiPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiPromise) {
    gsiPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GSI_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gsiPromise = null; // allow a retry
        reject(new Error('Google script failed to load'));
      };
      document.head.appendChild(script);
    });
  }
  return gsiPromise;
}

/** Supabase needs the RAW nonce; Google must be given its SHA-256 (hex). */
async function createNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const raw = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  return { raw, hashed };
}

interface Props {
  text?: 'signin_with' | 'signup_with' | 'continue_with';
  disabled?: boolean;
  onError?: (message: string) => void;
}

export default function GoogleSignInButton({ text = 'continue_with', disabled = false, onError }: Props) {
  const { signInWithGoogleIdToken, googleLoading } = useAuth();
  const holder = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  // Always call the latest callbacks without re-initialising Google.
  const latest = useRef({ signInWithGoogleIdToken, onError });
  latest.current = { signInWithGoogleIdToken, onError };

  const setup = useCallback(async () => {
    if (!clientId || !holder.current) return;
    try {
      await loadGoogleScript();
      const api = window.google?.accounts.id;
      if (!api || !holder.current) throw new Error('Google API unavailable');

      const nonce = await createNonce();
      api.initialize({
        client_id: clientId,
        nonce: nonce.hashed,
        ux_mode: 'popup',
        auto_select: false,
        use_fedcm_for_prompt: true,
        callback: async (response: GoogleCredentialResponse) => {
          if (!response.credential) {
            latest.current.onError?.('Google did not return a sign-in. Please try again.');
            return;
          }
          const { error } = await latest.current.signInWithGoogleIdToken(response.credential, nonce.raw);
          if (error) {
            latest.current.onError?.(error);
            void setup(); // a fresh nonce for the next attempt
          }
        },
      });

      holder.current.innerHTML = '';
      api.renderButton(holder.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text,
        shape: 'pill',
        logo_alignment: 'center',
        width: Math.min(400, Math.max(200, Math.floor(holder.current.offsetWidth || 320))),
      });
      setFailed(false);
    } catch (error) {
      console.error('[GoogleSignInButton]', error);
      setFailed(true);
    }
  }, [clientId, text]);

  useEffect(() => {
    void setup();
  }, [setup]);

  if (!clientId) {
    return (
      <p className="text-center text-xs text-red-600">
        Google sign-in is not configured (NEXT_PUBLIC_GOOGLE_CLIENT_ID).
      </p>
    );
  }

  return (
    <div
      className={`relative w-full ${disabled || googleLoading ? 'pointer-events-none opacity-60' : ''}`}
      aria-busy={googleLoading}
    >
      <div ref={holder} className="flex min-h-[44px] w-full justify-center" />
      {googleLoading && <p className="mt-2 text-center text-xs text-gray-500">Signing you in…</p>}
      {failed && (
        <p className="mt-2 text-center text-xs text-gray-500">
          Google couldn&apos;t load.{' '}
          <button type="button" onClick={() => void setup()} className="underline">
            Try again
          </button>{' '}
          or use email below.
        </p>
      )}
    </div>
  );
}
