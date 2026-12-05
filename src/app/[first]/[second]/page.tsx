// app/[first]/[second]/page.tsx
import { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Phone,
  MessageCircle,
  Clock,
  Star,
  Sparkles,
  MapPin,
  Bookmark,
  ArrowRight,
} from 'lucide-react';

import { createServerClient } from '@/lib/supabase/server';
import { createStaticClient } from '@/lib/supabase/static-client';
import { SITE_URL, TEL_URL, whatsappLink } from '@/lib/site';
import { getCategoryHub } from '@/lib/services/category-hub';

interface PageProps {
  params: Promise<{ first: string; second: string }>;
}

// Turns a human-readable category value ("Bridal Combo") into a URL-safe
// segment ("bridal-combo"). Every place that builds or compares a category
// URL must go through this — .toLowerCase() alone was leaving raw spaces
// in the URL (e.g. /bridal%20combo/...), which browsers percent-encode
// and which then never matches a plain `first.toLowerCase() !== ...`
// comparison consistently, causing repeated redirect/refetch loops.
function slugifyCategory(category?: string | null): string {
  if (!category) return '';
  return category
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Falls back to the numeric `duration` (minutes) column when `duration_text`
// is null — e.g. for rows (like migrated combos) whose source data only had
// a number, not a pre-formatted label. Never fabricates a value: if neither
// column has real data, this returns null and the caller's existing `&&`
// guard hides the stat entirely, same as before.
function resolveDurationText(
  durationText?: string | null,
  durationMinutes?: number | null
): string | null {
  if (durationText) return durationText;
  if (typeof durationMinutes === 'number' && durationMinutes > 0) {
    if (durationMinutes >= 60) {
      const hours = Math.floor(durationMinutes / 60);
      const mins = durationMinutes % 60;
      return mins > 0 ? `${hours}h ${mins}m` : `${hours}-hour session`;
    }
    return `${durationMinutes} minutes`;
  }
  return null;
}

// ─── Static generation (unchanged) ─────────────────────────────────────────
export async function generateStaticParams() {
  const supabase = createStaticClient();
  const { data: pages } = await supabase
    .from('service_location_pages')
    .select('locations(slug), services(slug)')
    .eq('is_active', true);
  const locationPairs = (pages ?? [])
    .map((p: any) => ({ first: p.locations?.slug, second: p.services?.slug }))
    .filter((p: any) => p.first && p.second);
  const { data: services } = await supabase
    .from('services')
    .select('category, slug')
    .eq('is_active', true);
  const categoryPairs = (services ?? [])
    .filter((s: any) => s.category)
    .map((s: any) => ({ first: slugifyCategory(s.category), second: s.slug }));
  const allPairs = [...locationPairs, ...categoryPairs];
  const uniqueMap = new Map<string, { first: string; second: string }>();
  for (const pair of allPairs) {
    const key = `${pair.first}|${pair.second}`;
    if (!uniqueMap.has(key)) uniqueMap.set(key, pair);
  }
  return Array.from(uniqueMap.values());
}

export const revalidate = 86400;

// ─── Shared service card ────────────────────────────────────────────────────
// Single source of truth for the card markup. Price and duration are laid out
// on a single row (price left, duration right) so they never stack on mobile.
// Rating and booking count are demoted to a small muted line underneath so
// they can't push the price+duration row into wrapping.
interface ServiceCardProps {
  service: any;
  finalPrice: number;
  savings: number;
  locationName?: string;
  headlineSuffix?: string;
  whatsappMessage: string;
  showBookingCount?: boolean;
}

function ServiceCard({
  service,
  finalPrice,
  savings,
  locationName,
  headlineSuffix,
  whatsappMessage,
  showBookingCount,
}: ServiceCardProps) {
  const durationDisplay = resolveDurationText(service.duration_text, service.duration);
  const hasSecondaryStats =
    !!service.rating || (showBookingCount && (service.booking_count ?? 0) > 0);

  return (
    <div className="group relative bg-white rounded-2xl border border-rose-100/60 overflow-hidden mb-8 shadow-[0_1px_3px_rgba(0,0,0,0.04),0_4px_16px_-4px_rgba(254,205,211,0.35)] hover:shadow-[0_2px_6px_rgba(0,0,0,0.05),0_12px_32px_-8px_rgba(254,205,211,0.5)] transition-all duration-300 hover:-translate-y-0.5">
      {service.image && (
        <div className="relative aspect-[16/10] overflow-hidden bg-rose-50">
          <Image
            src={service.image}
            alt={service.title}
            fill
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/5 to-transparent" />

          {locationName && (
            <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4">
              <span className="inline-flex items-center gap-1.5 bg-white/95 backdrop-blur-sm text-rose-700 text-[11px] font-medium px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full border border-rose-100/40 shadow-sm">
                <MapPin className="w-3 h-3" aria-hidden="true" />
                {locationName}
              </span>
            </div>
          )}

          {service.is_best_seller && (
            <div className="absolute top-3 left-3 sm:top-4 sm:left-4">
              <span className="inline-flex items-center gap-1.5 bg-rose-600/95 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full tracking-wide shadow-lg shadow-rose-900/25">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                Best Seller
              </span>
            </div>
          )}

          {savings > 0 && (
            <div className="absolute top-3 right-3 sm:top-4 sm:right-4">
              <span className="inline-flex items-center bg-emerald-600/95 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full shadow-lg shadow-emerald-900/25">
                Save ₹{savings}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="p-5 sm:p-6">
        {/* Title + description */}
        <div className="mb-4">
          <h1 className="text-xl sm:text-2xl font-serif text-gray-900 font-medium leading-snug tracking-tight mb-1.5">
            {service.title}
            {headlineSuffix}
          </h1>
          {service.short_description && (
            <p className="text-gray-500 text-sm leading-relaxed font-light">
              {service.short_description}
            </p>
          )}
        </div>

        {/* Price + duration — always on one line */}
        <div className="mb-5 pb-4 border-b border-gray-100">
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex items-baseline gap-2 whitespace-nowrap">
              <span className="text-2xl sm:text-3xl font-serif font-light text-rose-700 tracking-tight">
                ₹{finalPrice}
              </span>
              {service.original_price && service.original_price > finalPrice && (
                <span className="text-sm sm:text-base text-gray-400 line-through font-light">
                  ₹{service.original_price}
                </span>
              )}
            </div>

            {durationDisplay && (
              <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-gray-500 whitespace-nowrap shrink-0">
                <Clock className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                {durationDisplay}
              </span>
            )}
          </div>

          {/* Secondary stats — rating + bookings, muted small line */}
          {hasSecondaryStats && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2.5 text-xs text-gray-500">
              {service.rating && (
                <span className="inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {service.rating} ({service.review_count || 0} reviews)
                </span>
              )}
              {showBookingCount && (service.booking_count ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Bookmark className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                  {service.booking_count.toLocaleString()}+ sessions
                </span>
              )}
            </div>
          )}
        </div>

        {/* CTAs */}
        <div className="flex gap-2.5 sm:gap-3">
          <a
            href={TEL_URL}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl font-medium text-sm transition-colors shadow-sm shadow-rose-600/25"
          >
            <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Call to Book</span>
          </a>
          <a
            href={whatsappLink(whatsappMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl font-medium text-sm transition-colors shadow-sm shadow-emerald-600/25"
          >
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
}

// ─── Shared sticky mobile CTA ───────────────────────────────────────────────
// The location view previously had `pb-40` on mobile but no sticky bar to
// justify it — that was 10rem of dead space at the bottom of every location
// page. Same colors as the in-card buttons (Call = rose, WhatsApp = emerald).
function StickyMobileCTA({ whatsappMessage }: { whatsappMessage: string }) {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-rose-100/60 p-3 flex gap-3 z-[80] lg:hidden shadow-[0_-4px_16px_rgba(0,0,0,0.04)]">
      <a
        href={TEL_URL}
        className="flex-1 inline-flex items-center justify-center gap-2 bg-rose-600 active:bg-rose-800 text-white py-3 rounded-xl font-medium text-sm shadow-sm"
      >
        <Phone className="w-4 h-4" aria-hidden="true" />
        Call Now
      </a>
      <a
        href={whatsappLink(whatsappMessage)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-600 active:bg-emerald-800 text-white py-3 rounded-xl font-medium text-sm shadow-sm"
      >
        <MessageCircle className="w-4 h-4" aria-hidden="true" />
        WhatsApp
      </a>
    </div>
  );
}

// ─── Metadata ───────────────────────────────────────────────────────────────
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { first, second: serviceSlug } = await params;
  const supabase = await createServerClient();

  const { data: location } = await supabase
    .from('locations')
    .select('id, name, slug')
    .eq('slug', first)
    .single();

  const { data: service } = await supabase
    .from('services')
    .select('id, title, short_description, image, category, seo_keywords, slug')
    .eq('slug', serviceSlug)
    .single();

  if (!service) {
    return { title: 'Not Found', robots: { index: false, follow: false } };
  }

  // This service's ONE authoritative category URL. Whatever the requested
  // "first" segment was (a real location, the real category, or any other
  // string that still resolves here because generateStaticParams/dynamicParams
  // doesn't reject it), every variant points its canonical tag at either its
  // true location URL or this single category URL — never at itself when
  // "itself" isn't the intended canonical. This is what stops
  // /hair-treatment/x, /hair/x, /anything/x from being read as N separate
  // duplicate pages by Google.
  const categoryCanonical = `${SITE_URL}/${slugifyCategory(service.category)}/${service.slug}`;

  if (location) {
    const { data: junction } = await supabase
      .from('service_location_pages')
      .select('meta_title, meta_description, canonical_url')
      .eq('location_id', location.id)
      .eq('service_id', service.id)
      .eq('is_active', true)
      .single();

    // location matched, but this location doesn't actually offer this
    // service — don't present it as if it does.
    if (!junction) {
      return { title: 'Not Found', robots: { index: false, follow: false } };
    }

    const canonical = junction.canonical_url
      ? `${SITE_URL}${junction.canonical_url.startsWith('/') ? '' : '/'}${junction.canonical_url}`
      : `${SITE_URL}/${location.slug}/${service.slug}`;

    const title = junction.meta_title || `${service.title} in ${location.name} | Kritika Salon`;
    const description = junction.meta_description || service.short_description;

    return {
      title,
      description,
      alternates: { canonical },
      robots: { index: true, follow: true },
      openGraph: {
        type: 'website',
        url: canonical,
        title,
        description,
        images: service.image ? [{ url: service.image }] : [],
      },
    };
  }

  // No location match. Any first-segment that isn't the service's real
  // category redirects (see the page component below) before this ever
  // reaches a person or a crawler — so this metadata only actually needs
  // to describe the one canonical URL.
  return {
    title: `${service.title} in Patna | Best ${service.category} Service | Kritika Salon`,
    description: `${service.short_description}. Professional beauty service in Patna with Lakme-certified experts, premium products, hygienic salon environment, and affordable pricing.`,
    keywords: [
      ...(service.seo_keywords || []),
      `${service.title} in Patna`,
      `best ${service.category} in Patna`,
      `${service.title} near me`,
      `Kritika Ladies Parlour Patna`,
    ],
    alternates: { canonical: categoryCanonical },
    robots: { index: true, follow: true },
    openGraph: {
      type: 'website',
      url: categoryCanonical,
      title: `${service.title} in Patna | Kritika Salon`,
      description: service.short_description,
      images: service.image ? [{ url: service.image }] : [],
    },
  };
}

// ─── Page Component ─────────────────────────────────────────────────────────
export default async function DynamicServicePage({ params }: PageProps) {
  const { first, second: serviceSlug } = await params;
  const supabase = await createServerClient();

  const { data: service } = await supabase
    .from('services')
    .select('*')
    .eq('slug', serviceSlug)
    .single();
  if (!service) permanentRedirect('/');

  const { data: location } = await supabase
    .from('locations')
    .select('*')
    .eq('slug', first)
    .single();

  // ─────────────────────────────────────────────────────────────
  // ALIAS CONSOLIDATION
  // Any first-segment that isn't a real location AND isn't the service's
  // real category (e.g. /hair-treatment/x when services.category is "hair")
  // permanently redirects to the one canonical category URL. With traffic
  // still under 1,000/month, this is the cheapest possible moment to collapse
  // every duplicate alias into a single URL that can actually accumulate
  // ranking signal — waiting until there's real traffic on the aliases only
  // makes the eventual consolidation more disruptive, not less necessary.
  // ─────────────────────────────────────────────────────────────
  if (!location && first.toLowerCase() !== slugifyCategory(service.category)) {
    permanentRedirect(`/${slugifyCategory(service.category)}/${service.slug}`);
  }

  // ─────────────────────────────────────────────────────────────
  // LOCATION-SPECIFIC PAGE VIEW
  // ─────────────────────────────────────────────────────────────
  if (location) {
    const { data: junction } = await supabase
      .from('service_location_pages')
      .select('*')
      .eq('service_id', service.id)
      .eq('location_id', location.id)
      .eq('is_active', true)
      .single();

    // This location doesn't actually offer this service — a real location
    // slug isn't enough on its own to justify rendering the page.
    if (!junction) permanentRedirect('/');

    const finalPrice = junction?.local_price ?? service.price;
    const savings = service.original_price ? service.original_price - finalPrice : 0;
    const landmarks = junction?.nearby_landmarks ?? [location.landmark];
    const highlights = junction?.local_highlights ?? [];

    const pageUrl = junction.canonical_url
      ? `${SITE_URL}${junction.canonical_url.startsWith('/') ? '' : '/'}${junction.canonical_url}`
      : `${SITE_URL}/${location.slug}/${service.slug}`;

    const breadcrumbJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: location.name, item: `${SITE_URL}/${location.slug}` },
        { '@type': 'ListItem', position: 3, name: service.title, item: pageUrl },
      ],
    };

    const serviceJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Service',
      serviceType: service.title,
      provider: {
        '@type': 'BeautySalon',
        name: 'Kritika Ladies Beauty Parlour',
        url: SITE_URL,
      },
      areaServed: { '@type': 'Place', name: `${location.name}, Patna` },
      offers: {
        '@type': 'Offer',
        price: finalPrice,
        priceCurrency: 'INR',
        url: pageUrl,
      },
    };

    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }} />

        <div className="max-w-3xl mx-auto px-4 py-6 pb-40 md:pb-28">
          <nav className="text-sm text-gray-400 mb-5 flex items-center gap-1.5 flex-wrap">
            <Link href="/" className="hover:text-rose-500 transition-colors">Home</Link>
            <span className="text-gray-300" aria-hidden="true">/</span>
            <Link href={`/${location.slug}`} className="hover:text-rose-500 transition-colors">{location.name}</Link>
            <span className="text-gray-300" aria-hidden="true">/</span>
            <span className="text-gray-600">{service.title}</span>
          </nav>

          <ServiceCard
            service={service}
            finalPrice={finalPrice}
            savings={savings}
            locationName={location.name}
            headlineSuffix={` in ${location.name}, Patna`}
            whatsappMessage={`Hi, I want to book ${service.title} at ${location.name}`}
          />

          {landmarks[0] && (
            <p className="-mt-3 mb-6 inline-flex items-center gap-1.5 text-xs text-emerald-700">
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              Just {landmarks[0].toLowerCase().includes('metro') ? '2–3 mins walk' : '5–7 mins'} from {landmarks[0]}
            </p>
          )}

          {highlights.length > 0 && (
            <div className="bg-rose-50/40 border border-rose-100/60 rounded-2xl p-6 mb-8">
              <h2 className="font-serif text-rose-800 font-medium mb-4 flex items-center gap-2">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                Why Choose Us in {location.name}
              </h2>
              <ul className="space-y-3">
                {highlights.map((item: string, i: number) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-gray-600 leading-relaxed">
                    <span className="text-rose-400 mt-1 text-xs shrink-0" aria-hidden="true">✦</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {junction?.local_description && (
            <article
              className="prose prose-rose max-w-none mb-10 selection:bg-rose-100"
              dangerouslySetInnerHTML={{ __html: junction.local_description }}
            />
          )}

          <div className="text-center">
            <Link
              href="/blog"
              className="text-sm text-rose-600 hover:text-rose-700 underline underline-offset-4 decoration-rose-300 hover:decoration-rose-500 transition-colors"
            >
              Read more hair &amp; beauty guides on our blog →
            </Link>
          </div>
        </div>

        <StickyMobileCTA whatsappMessage={`Hi, I want to book ${service.title} at ${location.name}`} />
      </>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // CATEGORY-ONLY PAGE VIEW (GENERIC LANDINGS)
  // ─────────────────────────────────────────────────────────────
  const finalPrice = service.price;
  const savings = service.original_price ? service.original_price - finalPrice : 0;
  const canonicalUrl = `${SITE_URL}/${slugifyCategory(service.category)}/${service.slug}`;

  // /{category-slug} is not a real page — link to the hub that lists it instead.
  const hub = getCategoryHub(slugifyCategory(service.category));

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      ...(hub ? [{ '@type': 'ListItem', position: 2, name: hub.label, item: `${SITE_URL}${hub.href}` }] : []),
      { '@type': 'ListItem', position: hub ? 3 : 2, name: service.title, item: canonicalUrl },
    ],
  };

  const serviceJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    serviceType: service.title,
    provider: {
      '@type': 'BeautySalon',
      name: 'Kritika Ladies Beauty Parlour',
      url: SITE_URL,
    },
    areaServed: { '@type': 'City', name: 'Patna' },
    offers: {
      '@type': 'Offer',
      price: finalPrice,
      priceCurrency: 'INR',
      url: canonicalUrl,
    },
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 pb-40 md:pb-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }} />

      <nav className="text-sm text-gray-400 mb-5 flex items-center gap-1.5 flex-wrap">
        <Link href="/" className="hover:text-rose-500 transition-colors">Home</Link>
        <span className="text-gray-300" aria-hidden="true">/</span>
        {hub && (
          <>
            <Link href={hub.href} className="hover:text-rose-500 transition-colors">{hub.label}</Link>
            <span className="text-gray-300" aria-hidden="true">/</span>
          </>
        )}
        <span className="text-gray-600">{service.title}</span>
      </nav>

      {service.seo_keywords?.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-5">
          {service.seo_keywords.slice(0, 5).map((kw: string) => (
            <span
              key={kw}
              className="bg-rose-50/60 text-rose-600 text-xs px-3 py-1 rounded-full border border-rose-100/50"
            >
              {kw}
            </span>
          ))}
        </div>
      )}

      <ServiceCard
        service={service}
        finalPrice={finalPrice}
        savings={savings}
        whatsappMessage={`Hi, I want to book ${service.title}`}
        showBookingCount
      />

      <div
        className="prose prose-rose max-w-none mb-10"
        dangerouslySetInnerHTML={{ __html: service.generic_description }}
      />

      {service.faqs?.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: service.faqs.map((faq: any) => ({
                '@type': 'Question',
                name: faq.question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: faq.answer,
                },
              })),
            }),
          }}
        />
      )}

      <div className="text-center mb-4">
        <Link
          href="/blog"
          className="text-sm text-rose-600 hover:text-rose-700 underline underline-offset-4 decoration-rose-300 hover:decoration-rose-500 transition-colors"
        >
          Read more hair &amp; beauty guides on our blog →
        </Link>
      </div>

      <div className="bg-rose-50/60 border border-rose-100/80 rounded-2xl p-6 text-center mt-12 shadow-sm">
        <h2 className="text-xl font-serif font-medium text-rose-800 mb-2">Ready to glow?</h2>
        <p className="text-sm text-gray-600 mb-6 leading-relaxed">
          Book your personalized {service.title} experience today at our Bhootnath Road branch — just 2 minutes from the metro exit.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <a
            href={TEL_URL}
            className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white px-6 py-2.5 rounded-xl font-medium text-sm transition-colors shadow-sm shadow-rose-600/25"
          >
            <Phone className="w-4 h-4" aria-hidden="true" />
            Call Now
          </a>
          <Link
            href="/booking"
            className="inline-flex items-center gap-2 bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 transition-colors px-6 py-2.5 rounded-xl font-medium text-sm shadow-sm"
          >
            Book Online
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <StickyMobileCTA whatsappMessage={`Hi, I want to book ${service.title}`} />
    </div>
  );
}