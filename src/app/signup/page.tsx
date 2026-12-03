// app/signup/page.tsx (Server Component)
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loader } from 'lucide-react';
import SignupClient from './SignupClient';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Create Account | Kritika Ladies Beauty Parlour, Patna',
  description: 'Join Kritika Ladies Beauty Parlour for easy booking, birthday offers and loyalty rewards.',
  alternates: { canonical: `${SITE_URL}/signup` },
  robots: { index: false, follow: true },
};

function SignupLoading() {
  return (
    <div className="min-h-screen bg-cream flex items-center justify-center">
      <Loader className="w-8 h-8 text-rose-brand animate-spin" />
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<SignupLoading />}>
      <SignupClient />
    </Suspense>
  );
}
