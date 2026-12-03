// src/app/layout.tsx — PRODUCTION READY
//
// - Google Fonts हटा दिया गया (warning का पक्का इलाज)
// - System font stack use किया गया — कोई network dependency नहीं
// - बाकी सारी SEO fixes बरकरार हैं

import type { Metadata, Viewport } from 'next';
import './globals.css';
import Script from 'next/script';

import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Providers } from './providers';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import GlobalFloatingUI from '@/components/GlobalFloatingUI';
import GA4ClickTracker from '@/components/GA4ClickTracker';

import seoData from '../../public/seo.json';
import { SITE_URL, absoluteUrl } from '@/lib/site';

// ────────────────────────────────────────────────────────────────────────────
// SITE-WIDE SEO DATA
// ────────────────────────────────────────────────────────────────────────────
const businessName = seoData.business.name;
const businessDescription = seoData.business.description;
const defaultTitle = `${businessName} - ${seoData.business.tagline}`;
const defaultOgImage = absoluteUrl('/icons/icon-512x512.png');

const instagramHandle =
  typeof seoData.business.socialMedia.instagram === 'string'
    ? seoData.business.socialMedia.instagram.replace(/^@/, '')
    : '';

// ────────────────────────────────────────────────────────────────────────────
// METADATA
// ────────────────────────────────────────────────────────────────────────────
export const metadata: Metadata = {
  title: {
    default: defaultTitle,
    template: `%s | ${businessName}`,
  },

  description: businessDescription,

  keywords: [
    ...seoData.seo.serviceSpecificKeywords.makeupServices.slice(0, 3),
    ...seoData.seo.serviceSpecificKeywords.hairServices.slice(0, 3),
    ...seoData.seo.serviceSpecificKeywords.skinServices.slice(0, 3),
    ...seoData.seo.serviceSpecificKeywords.nailServices.slice(0, 3),
    ...seoData.seo.locationBasedKeywords.ultraLocal.slice(0, 3),
  ].join(', '),

  authors: [{ name: businessName, url: SITE_URL }],
  creator: businessName,
  publisher: businessName,

  metadataBase: new URL(SITE_URL),
  alternates: { canonical: '/' },

  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: SITE_URL,
    siteName: businessName,
    title: defaultTitle,
    description: businessDescription,
    images: [
      {
        url: defaultOgImage,
        width: 512,
        height: 512,
        alt: businessName,
      },
    ],
  },

  twitter: {
    card: 'summary_large_image',
    title: defaultTitle,
    description: businessDescription,
    images: [defaultOgImage],
    ...(instagramHandle ? { creator: `@${instagramHandle}` } : {}),
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },

  verification: {
    google: 'Uj54YUbFFcOLdeffGXlZMH35yYC-N6HyO9Wdoxj_DXA',
  },

  icons: { icon: '/public/images/icons/apple-icon-180.png' },
  formatDetection: { telephone: false },

  other: {
    'geo.region': 'IN-BR',
    'geo.placename': `${seoData.business.address.city}, ${seoData.business.address.state}`,
    'geo.position': `${seoData.business.coordinates.latitude};${seoData.business.coordinates.longitude}`,
    ICBM: `${seoData.business.coordinates.latitude}, ${seoData.business.coordinates.longitude}`,
    'service-radius': seoData.business.serviceRadius,
  },
};

// ────────────────────────────────────────────────────────────────────────────
// VIEWPORT
// ────────────────────────────────────────────────────────────────────────────
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: '#ec4899',
  colorScheme: 'light',
};

// ────────────────────────────────────────────────────────────────────────────
// ROOT LAYOUT
// ────────────────────────────────────────────────────────────────────────────
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const fbPixelId = process.env.NEXT_PUBLIC_FB_PIXEL_ID;

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className="scroll-smooth h-full"
    >
      <head>
        {/* Google Analytics DNS prefetch */}
        <link rel="dns-prefetch" href="https://www.google-analytics.com" />

        {/* Favicon */}
        <link rel="icon" href="/icon.png" sizes="any" />

        {/* Mobile overflow protection + safe-area support */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
              .safe-area-inset {
                padding-left: env(safe-area-inset-left, 0px);
                padding-right: env(safe-area-inset-right, 0px);
                padding-bottom: env(safe-area-inset-bottom, 0px);
                padding-top: env(safe-area-inset-top, 0px);
              }

              @media (max-width: 768px) {
                html { overflow-x: hidden; }
                body { overflow-x: hidden; width: 100%; position: relative; }
              }
            `,
          }}
        />
      </head>

      <body
        className="
          font-sans
          bg-gradient-to-br from-pink-50 via-white to-purple-50
          min-h-screen h-full safe-area-inset overflow-x-hidden w-full relative
        "
      >
        <a
          href="#main-content"
          className="
            sr-only
            focus:not-sr-only
            focus:absolute
            focus:top-4
            focus:left-4
            bg-pink-600
            text-white
            px-4
            py-2
            rounded-lg
            z-[100]
          "
        >
          Skip to main content
        </a>

        <Providers>
          <header className="fixed top-0 left-0 right-0 z-[100] bg-white/95 backdrop-blur-md border-b border-pink-100">
            <Navbar />
          </header>

          <div className="flex flex-col min-h-screen pt-[72px] md:pt-[80px]">
            <main
              id="main-content"
              className="grow w-full relative overflow-x-hidden"
            >
              {children}
            </main>
            <Footer />
          </div>

          <GlobalFloatingUI />
          <GA4ClickTracker />
        </Providers>

        <Analytics />
        <SpeedInsights />

        {/* GOOGLE ANALYTICS 4 */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-MS55SP8K7E"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-MS55SP8K7E');
          `}
        </Script>

        {/* FACEBOOK PIXEL */}
        {fbPixelId && (
          <>
            <Script id="facebook-pixel" strategy="afterInteractive">
              {`
                !function(f,b,e,v,n,t,s)
                {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
                n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
                n.queue=[];t=b.createElement(e);t.async=!0;
                t.src=v;s=b.getElementsByTagName(e)[0];
                s.parentNode.insertBefore(t,s)}(window, document,'script',
                'https://connect.facebook.net/en_US/fbevents.js');
                fbq('init', '${fbPixelId}');
                fbq('track', 'PageView');
              `}
            </Script>
            <noscript>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                height="1"
                width="1"
                style={{ display: 'none' }}
                src={`https://www.facebook.com/tr?id=${fbPixelId}&ev=PageView&noscript=1`}
                alt=""
              />
            </noscript>
          </>
        )}
      </body>
    </html>
  );
}