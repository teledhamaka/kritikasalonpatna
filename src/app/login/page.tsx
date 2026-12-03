// app/login/page.tsx (Server Component) — the only login route.
import type { Metadata } from 'next';
import { Suspense } from 'react';
import LoginClient from './LoginClient';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Sign In | Kritika Ladies Beauty Parlour, Patna',
  description: 'Sign in to manage your Kritika Ladies Beauty Parlour appointments, favourites and rewards.',
  alternates: { canonical: `${SITE_URL}/login` },
  robots: { index: false, follow: true },
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-cream" />}>
      <LoginClient />
    </Suspense>
  );
}
