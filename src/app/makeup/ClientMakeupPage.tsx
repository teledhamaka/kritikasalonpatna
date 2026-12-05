// kritika/src/app/makeup/ClientMakeupPage.tsx - SYNCHRONIZED WITH ALL CATEGORY PAGES
"use client";

import { useState, useRef, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { ArrowRight, TrendingUp, ChevronLeft, ChevronRight, MapPin, Phone } from 'lucide-react';

import { Service } from '../../types/service';
import { useBooking } from '../../context/BookingContext';
import TrendingCard from '../../components/TrendingCard';
import ServiceCard from '../../components/ServiceCard';
import { useIsMobile } from '../../hooks/useIsMobile';
import { useAutoScroll } from '../../hooks/useAutoScroll';
import { SCROLL_STYLE } from '../../constants/ui';
import { getServiceUrl } from '@/lib/utils/serviceUrl';

/* ── Modals (dynamic) ──────────────────────────────────────────────────── */

const ServiceDetailModal = dynamic(() => import('../../components/ServiceDetailModal'), { ssr: false });
const MakeupLookStudio   = dynamic(() => import('../../components/makeup/MakeupLookStudio'), { ssr: false });
const MakeupStyleQuiz    = dynamic(() => import('../../components/makeup/MakeupStyleQuiz'),  { ssr: false });
const MakeupAnalysis     = dynamic(() => import('../../components/MakeupAnalysis'),          { ssr: false });
const TestimonialCard    = dynamic(() => import('../../components/TestimonialCard'));
const BookingFlow        = dynamic(() => import('../../components/booking/BookingFlow'), { ssr: false });

interface ClientMakeupPageProps {
  allServices: Service[];
  trendingServices: Service[];
  /** Weighted average rating computed from all makeup services. */
  averageRating?: number;
  /** Sum of reviewCount across all makeup services. */
  totalReviews?: number;
}

/* Compact count formatter: 5324 → "5.3K+" */
const formatCompact = (n: number): string => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M+`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K+`;
  return `${n}+`;
};

// Subcategories preserved with original metadata strings intact
const MAKEUP_SUBCATEGORIES = [
  {
    id: 'bridal-makeup',
    title: 'Bridal Makeup',
    description: 'Complete bridal packages',
    image: '/images/makeup/complete_bridal_package.webp',
    icon: '👰',
    color: 'from-pink-500 to-rose-600',
    targetCategory: 'Bridal Makeup',
  },
  {
    id: 'special-occassions',
    title: 'Special Occasions',
    description: 'Pre-wedding makeup',
    image: '/images/makeup/bridal_HDLook.webp',
    icon: '💍',
    color: 'from-purple-500 to-pink-600',
    targetCategory: 'Special Occassions',
  },
  {
    id: 'quick-makeup',
    title: 'Quick Makeup',
    description: 'Glamorous reception styles',
    image: '/images/makeup/reception_airbrush.webp',
    icon: '✨',
    color: 'from-amber-500 to-red-600',
    targetCategory: 'Quick Makeup',
  },
  {
    id: 'camera-ready-makeup',
    title: 'Camera Ready Makeup',
    description: 'Camera-ready makeup',
    image: '/images/makeup/hd_makeup.webp',
    icon: '📸',
    color: 'from-blue-500 to-cyan-600',
    targetCategory: 'Camera Ready Makeup',
  },
  {
    id: 'bridal-packages',
    title: 'Bridal Packages',
    description: 'Exclusive bridal package deals',
    image: '/images/makeup/classic_bridal.webp',
    icon: '💎',
    color: 'from-rose-500 to-pink-600',
    targetCategory: 'Bridal Packages',
  },
] as const;

export default function ClientMakeupPage({
  allServices,
  trendingServices,
  averageRating = 0,
  totalReviews = 0,
}: ClientMakeupPageProps) {
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [showServiceDetail, setShowServiceDetail] = useState(false);
  const [bookingStep, setBookingStep] = useState<'browsing' | 'booking'>('browsing');
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  /* NEW: Makeup discovery tools */
  const [showMakeupLookStudio, setShowMakeupLookStudio] = useState(false);
  const [showMakeupStyleQuiz, setShowMakeupStyleQuiz] = useState(false);
  const [showMakeupAnalysis, setShowMakeupAnalysis] = useState(false);

  const scrollRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const trendingScrollRef = useRef<HTMLDivElement>(null);

  const isMobile = useIsMobile();
  useAutoScroll(trendingScrollRef, { enabled: !isMobile && trendingServices.length >= 3 });

  const { addToCart } = useBooking();

  const servicesByCategory = useMemo(() => {
    const map = new Map<string, Service[]>();
    MAKEUP_SUBCATEGORIES.forEach(cat => {
      const filtered = allServices.filter(s => s.category === cat.targetCategory);
      map.set(cat.id, filtered);
    });
    return map;
  }, [allServices]);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }, []);

  const scrollCategory = (direction: 'left' | 'right', categoryId: string) => {
    const el = scrollRefs.current[categoryId];
    if (!el) return;
    const scrollAmount = isMobile ? 220 : 320;
    el.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: 'smooth' });
  };

  /* ── Handlers for the discovery-tool "Book" buttons ──────────────────── */

  const handleBookFromStudio = useCallback(
    (service: Service) => {
      addToCart(service);
      setShowMakeupLookStudio(false);
    },
    [addToCart],
  );

  const handleBookFromQuiz = useCallback(
    (service: Service) => {
      addToCart(service);
      setShowMakeupStyleQuiz(false);
    },
    [addToCart],
  );

  const handleBookFromAnalysis = useCallback(
    (service: Service) => {
      addToCart(service);
      setShowMakeupAnalysis(false);
    },
    [addToCart],
  );

  if (bookingStep === 'booking') {
    return <BookingFlow onBack={() => setBookingStep('browsing')} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-white to-purple-50 safe-area-inset overflow-x-hidden w-full">
      <main className="max-w-7xl mx-auto px-4 py-6 pb-6 md:pb-8 safe-area-inset w-full overflow-x-hidden">

        {/* ── TRENDING ─────────────────────────────────────────────────────── */}
        {trendingServices.length > 0 && (
          <section className="bg-gradient-to-r from-rose-50 via-purple-50 to-pink-50 rounded-2xl p-4 mb-6 border border-rose-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="bg-gradient-to-br from-rose-500 to-pink-500 rounded-full w-10 h-10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="font-bold text-gray-900 text-lg">Trending Makeup Looks</h2>
                  <p className="text-xs text-gray-600">Most booked {trendingServices.length} this week</p>
                </div>
              </div>
              <span className="bg-white text-rose-600 text-xs font-bold px-3 py-1 rounded-full border border-rose-200">
                {trendingServices.length} Trending
              </span>
            </div>

            <div
              ref={trendingScrollRef}
              className={`flex pb-3 ${isMobile ? 'overflow-x-auto space-x-3 scrollbar-hide' : 'overflow-hidden space-x-3'}`}
              style={SCROLL_STYLE}
            >
              {trendingServices.map((service, idx) => (
                <TrendingCard
                  key={service.id}
                  service={service}
                  href={getServiceUrl(service)}
                  onAddToCart={e => { e.preventDefault(); addToCart(service); }}
                  isMobile={isMobile}
                  priority={idx === 0}
                  accent="rose"
                />
              ))}
              <div
                className={`flex-shrink-0 bg-gradient-to-br from-rose-100 to-pink-100 rounded-xl border-2 border-dashed border-rose-200 flex flex-col items-center justify-center text-center cursor-pointer hover:from-rose-200 hover:to-pink-200 transition-colors group ${
                  isMobile ? 'min-w-[130px] p-3' : 'min-w-[150px] p-4'
                }`}
                onClick={() => document.getElementById('makeup-services-start')?.scrollIntoView({ behavior: 'smooth' })}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    document.getElementById('makeup-services-start')?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
              >
                <span className="text-3xl mb-1 group-hover:scale-110 transition-transform">✨</span>
                <p className="font-bold text-gray-800 text-sm">All Services</p>
                <p className="text-xs text-gray-600 mt-0.5">{allServices.length}+ services</p>
                <ArrowRight className="w-4 h-4 text-rose-600 mt-1.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-white rounded-xl p-3 flex items-center justify-between border border-pink-100 shadow-sm">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className="w-8 h-8 bg-pink-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-4 h-4 text-pink-600" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-700 text-sm truncate">Visit Us</p>
                    <p className="text-xs text-gray-500 truncate">
                      Near Bhootnath Metro Station, Patna
                    </p>
                  </div>
                </div>
                <a
                  href="https://maps.google.com/?q=Kritika+Ladies+Beauty+Parlour+Patna"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-pink-600 text-sm font-medium hover:underline whitespace-nowrap ml-2"
                  aria-label="Get directions to Kritika Ladies Beauty Parlour"
                >
                  Directions →
                </a>
              </div>

              <div className="bg-white rounded-xl p-3 flex items-center justify-between border border-pink-100 shadow-sm">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className="w-8 h-8 bg-pink-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <Phone className="w-4 h-4 text-pink-600" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-700 text-sm truncate">Call Us</p>
                    <a
                      href="tel:+919650461390"
                      className="text-xs text-gray-500 hover:text-pink-600"
                    >
                      +91-9650461390
                    </a>
                  </div>
                </div>
                <div className="flex flex-col items-end text-right">
                  <p className="text-xs text-gray-500">Mon–Sun: 9AM–9PM</p>
                  {/* <p className="text-xs text-gray-500">Sat–Sun: 9AM–9PM</p> */}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── DISCOVERY TOOLS (3-card layout, matches nails/hair/skin) ──────── */}
        <section className="mb-8" aria-labelledby="makeup-look-heading">
          <div className="mb-4 text-center">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-rose-200 bg-white px-3 py-1 text-xs font-bold text-rose-600 shadow-sm">
              ✨ Personalised Makeup Styling
            </div>
            <h2 id="makeup-look-heading" className="text-xl font-bold text-gray-900">
              Find Your Perfect Makeup Look
            </h2>
            <p className="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-gray-500">
              Pick your occasion, take the quiz, or upload a selfie. We&apos;ll match you with real services from our catalogue.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {/* OCCASION WHEEL */}
            <button
              type="button"
              onClick={() => setShowMakeupLookStudio(true)}
              className="group rounded-2xl border-2 border-rose-200 bg-gradient-to-br from-rose-50 via-white to-pink-50 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-lg active:scale-[0.98]"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 via-pink-500 to-purple-400 text-2xl shadow-md transition-transform group-hover:scale-110">
                💄
              </div>
              <h3 className="text-sm font-bold text-rose-800">Occasion Wheel</h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-600">
                Start with the event and build your complete makeup look.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600">
                Explore Occasions <ArrowRight className="h-3 w-3" />
              </span>
            </button>

            {/* STYLE QUIZ */}
            <button
              type="button"
              onClick={() => setShowMakeupStyleQuiz(true)}
              className="group rounded-2xl border-2 border-pink-200 bg-gradient-to-br from-pink-50 via-white to-rose-50 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-lg active:scale-[0.98]"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-rose-500 text-2xl shadow-md transition-transform group-hover:scale-110">
                💋
              </div>
              <h3 className="text-sm font-bold text-pink-800">Makeup Style Quiz</h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-600">
                5 quick questions — get a look matched to your event and vibe.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-pink-200 bg-white px-3 py-1.5 text-xs font-semibold text-pink-600">
                Start Quiz <ArrowRight className="h-3 w-3" />
              </span>
            </button>

            {/* AI ANALYSIS */}
            <button
              type="button"
              onClick={() => setShowMakeupAnalysis(true)}
              className="group rounded-2xl border-2 border-fuchsia-200 bg-gradient-to-br from-fuchsia-50 via-white to-purple-50 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-fuchsia-300 hover:shadow-lg active:scale-[0.98]"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 to-purple-600 text-2xl shadow-md transition-transform group-hover:scale-110">
                ✨
              </div>
              <h3 className="text-sm font-bold text-fuchsia-800">AI Makeup Analysis</h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-600">
                Upload a selfie for real AI-powered skin tone &amp; look analysis.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-fuchsia-200 bg-white px-3 py-1.5 text-xs font-semibold text-fuchsia-600">
                Analyse My Look <ArrowRight className="h-3 w-3" />
              </span>
            </button>
          </div>
        </section>

        {/* ── HORIZONTAL SECTIONS FOR EACH SUBCATEGORY ──────────────────────── */}
        <div id="makeup-services-start">
          {MAKEUP_SUBCATEGORIES.map(category => {
            const services = servicesByCategory.get(category.id) || [];
            if (services.length === 0) return null;

            return (
              <section key={category.id} data-category={category.targetCategory} className="mb-10">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl" role="img" aria-label={category.title}>{category.icon}</span>
                    <h2 className="text-lg font-bold text-gray-800">{category.title}</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => scrollCategory('left', category.id)}
                      className="w-8 h-8 rounded-full bg-white border border-rose-200 shadow-sm flex items-center justify-center hover:bg-rose-50 transition-colors"
                      aria-label={`Scroll left across ${category.title}`}
                    >
                      <ChevronLeft className="w-4 h-4 text-rose-600" />
                    </button>
                    <button
                      onClick={() => scrollCategory('right', category.id)}
                      className="w-8 h-8 rounded-full bg-white border border-rose-200 shadow-sm flex items-center justify-center hover:bg-rose-50 transition-colors"
                      aria-label={`Scroll right across ${category.title}`}
                    >
                      <ChevronRight className="w-4 h-4 text-rose-600" />
                    </button>
                  </div>
                </div>

                <div
                  ref={el => { scrollRefs.current[category.id] = el; }}
                  className="flex overflow-x-auto scrollbar-hide space-x-3 pb-2 snap-x snap-mandatory"
                  style={SCROLL_STYLE}
                >
                  {services.map((service, idx) => (
                    <div key={service.id} className="snap-start flex-shrink-0 w-[175px] md:w-[200px]">
                      <ServiceCard
                        service={service}
                        isFavorite={favorites.has(service.id)}
                        onToggleFavorite={() => toggleFavorite(service.id)}
                        onAddToCart={() => addToCart(service)}
                        onViewDetails={() => { setSelectedService(service); setShowServiceDetail(true); }}
                        variant="compact"
                        locationSlug="makeup"
                        priority={idx === 0}
                      />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        

        {/* ── WHY CHOOSE US ─────────────────────────────────────────────────── */}
        <section className="bg-gradient-to-r from-rose-50 via-pink-50 to-purple-50 rounded-2xl p-6 mb-6 border border-rose-200">
          <h2 className="text-xl font-bold text-gray-800 mb-4 text-center">Why Brides Love Kritika Makeup ✨</h2>

          <div className="flex justify-center mb-5">
            <div className="inline-flex items-center gap-2 bg-white border-2 border-amber-300 text-amber-800 px-4 py-2 rounded-full text-sm font-bold shadow-sm">
              ✨ Makeup Artists
            </div>
          </div>

          <div className={`grid gap-4 text-center ${averageRating > 0 && totalReviews > 0 ? 'grid-cols-3' : 'grid-cols-1'}`}>
            <div className="flex flex-col items-center">
              <div className="text-3xl mb-1" role="img" aria-label="Styles">💄</div>
              <div className="text-2xl font-bold text-gray-900">{allServices.length}+</div>
              <div className="text-xs text-gray-500">Makeup Styles</div>
            </div>
            {/* Only shown once real, verified reviews exist - no placeholder numbers. */}
            {averageRating > 0 && totalReviews > 0 && (
              <>
            <div className="flex flex-col items-center">
              <div className="text-3xl mb-1" role="img" aria-label="Rating">⭐</div>
              <div className="text-2xl font-bold text-gray-900">
                {averageRating.toFixed(1)}
              </div>
              <div className="text-xs text-gray-500">
                {`${formatCompact(totalReviews)} Reviews`}
              </div>
            </div>
            <div className="flex flex-col items-center">
              <div className="text-3xl mb-1" role="img" aria-label="Brides">👰</div>
              <div className="text-2xl font-bold text-gray-900">
                {formatCompact(totalReviews)}
              </div>
              <div className="text-xs text-gray-500">Happy Brides</div>
            </div>
              </>
            )}
          </div>

          <div className="mt-6 text-center">
            <div className="inline-flex flex-col sm:flex-row items-center gap-1 sm:gap-2 bg-white text-green-600 font-bold text-sm px-4 py-2 rounded-full border border-green-200 shadow-sm">
              <span>Open Hours</span>
              <span className="text-gray-600 font-normal">
                All Day 9:00 AM – 9:00 PM
              </span>
            </div>
          </div>
        </section>

        {/* ── TESTIMONIALS ─────────────────────────────────────────────────── */}
        <section className="mb-6" aria-label="Customer testimonials">
          <h2 className="text-xl font-bold text-gray-800 mb-4 text-center">Real Bridal Transformations</h2>
          <div className="flex overflow-x-auto space-x-4 pb-4 scrollbar-hide" style={SCROLL_STYLE}>
            <TestimonialCard name="Neha S." text="My bridal makeup was absolutely stunning! Kritika made me feel like a princess." image="/images/makeup/bridal.webp" />
            <TestimonialCard name="Ritu M." text="Airbrush makeup lasted all night. Professional and friendly service." image="/images/makeup/airbrush.webp" />
            <TestimonialCard name="Anjali K." text="Best party makeup in town – highly recommend!" image="/images/makeup/party.webp" />
          </div>
        </section>

        {/* ── PROMO BANNER ─────────────────────────────────────────────────── */}
        <section className="bg-gradient-to-r from-rose-100 via-pink-100 to-purple-100 rounded-2xl p-6 text-center border border-rose-200">
          <div className="inline-flex items-center gap-1.5 bg-rose-500 text-white text-xs font-bold px-3 py-1.5 rounded-full mb-3">
            ✨ BRIDAL OFFER
          </div>
          <h3 className="text-lg font-bold text-gray-800 mb-1">20% Off on Bridal Makeup Packages</h3>
          <p className="text-gray-500 text-sm mb-4">Book your trial today!</p>
          <button
            onClick={() => {
              const bridalSection = document.querySelector('[data-category="Bridal Makeup"]');
              if (bridalSection) bridalSection.scrollIntoView({ behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-rose-500 to-pink-500 text-white text-sm font-bold px-5 py-2.5 rounded-full shadow-sm hover:shadow-md transition-all"
          >
            Explore Bridal <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </main>

      {/* ── MODALS ───────────────────────────────────────────────────────────── */}

      {selectedService && showServiceDetail && (
        <ServiceDetailModal
          service={selectedService}
          isOpen={showServiceDetail}
          onClose={() => setShowServiceDetail(false)}
          onAddToCart={(service: Service) => addToCart(service)}
          activeFaq={activeFaq}
          setActiveFaq={setActiveFaq}
        />
      )}

      {showMakeupLookStudio && (
        <MakeupLookStudio
          services={allServices}
          onClose={() => setShowMakeupLookStudio(false)}
          onBookService={handleBookFromStudio}
        />
      )}

      {showMakeupStyleQuiz && (
        <MakeupStyleQuiz
          services={allServices}
          onClose={() => setShowMakeupStyleQuiz(false)}
          onBookService={handleBookFromQuiz}
        />
      )}

      {showMakeupAnalysis && (
        <MakeupAnalysis
          services={allServices}
          onClose={() => setShowMakeupAnalysis(false)}
          onBookService={handleBookFromAnalysis}
        />
      )}
    </div>
  );
}