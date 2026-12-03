// kritika/src/app/skin/ClientSkinPage.tsx
// SYNCHRONIZED with skin_services_audit_review_v2.json (4 categories, no rating fields)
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

const ServiceDetailModal = dynamic(() => import('../../components/ServiceDetailModal'), { ssr: false });
const BeautyQuiz = dynamic(() => import('../../components/BeautyQuiz'), { ssr: false });
const SkinAnalysis = dynamic(() => import('../../components/SkinAnalysis'), { ssr: false });
const TestimonialCard = dynamic(() => import('../../components/TestimonialCard'));
const BookingFlow = dynamic(() => import('../../components/booking/BookingFlow'), { ssr: false });
const SkinLookStudio = dynamic(() => import('../../components/skin/SkinLookStudio'), { ssr: false });
const SkinStyleQuiz = dynamic(() => import('../../components/skin/SkinStyleQuiz'), { ssr: false });

interface ClientSkinPageProps {
  allServices: Service[];
  trendingServices: Service[];
}

/**
 * FIXED: removed `skin-care-clinic` (no services in corrected JSON).
 * FIXED: `targetCategory` for eye/brow/lip uses comma form, not underscore.
 * FIXED: description for eye/brow/lip is now accurate.
 */
const SKIN_SUBCATEGORIES = [
  {
    id: 'facial-spa',
    title: 'Facial Spa',
    description: 'Hydra facial, gold, diamond & clarifying facials',
    image: '/images/skin/hydrafacial.webp',
    color: 'from-green-500 to-emerald-600',
    targetCategory: 'Facial Spa',
    icon: '💆‍♀️',
  },
  {
    id: 'body-care-wellness',
    title: 'Body Care & Wellness',
    description: 'Body polishing, ubtan & head massage',
    image: '/images/skin/kesar_body_polish.webp',
    color: 'from-teal-500 to-cyan-600',
    targetCategory: 'Body Care & Wellness',
    icon: '🧘‍♀️',
  },
  {
    id: 'hair-removal-services',
    title: 'Hair Removal Services',
    description: 'Waxing & threading',
    image: '/images/skin/arm_leg_wax.webp',
    color: 'from-amber-500 to-orange-600',
    targetCategory: 'Hair Removal Services',
    icon: '✨',
  },
  {
    id: 'eye-brow-lip-care',
    title: 'Eye, Brow & Lip Care',
    description: 'Lash extensions, brow styling & lip care',
    image: '/images/skin/eyelash_extensions.webp',
    color: 'from-rose-500 to-pink-600',
    targetCategory: 'Eye, Brow & Lip Care',
    icon: '👁️',
  },
] as const;

export default function ClientSkinPage({ allServices, trendingServices }: ClientSkinPageProps) {
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [showServiceDetail, setShowServiceDetail] = useState(false);
  const [showBeautyQuiz, setShowBeautyQuiz] = useState(false);
  const [showSkinLookStudio, setShowSkinLookStudio] = useState(false);
  const [showSkinStyleQuiz, setShowSkinStyleQuiz] = useState(false);
  const [showSkinAnalysis, setShowSkinAnalysis] = useState(false);
  const [bookingStep, setBookingStep] = useState<'browsing' | 'booking'>('browsing');
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  const scrollRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const trendingScrollRef = useRef<HTMLDivElement>(null);

  const isMobile = useIsMobile();
  useAutoScroll(trendingScrollRef, { enabled: !isMobile && trendingServices.length >= 3 });

  const { addToCart } = useBooking();

  const servicesByCategory = useMemo(() => {
    const map = new Map<string, Service[]>();
    SKIN_SUBCATEGORIES.forEach((cat) => {
      const filtered = allServices.filter((s) => s.category === cat.targetCategory);
      map.set(cat.id, filtered);
    });
    return map;
  }, [allServices]);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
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

  if (bookingStep === 'booking') {
    return <BookingFlow onBack={() => setBookingStep('browsing')} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-pink-50 safe-area-inset overflow-x-hidden w-full">
      <main className="max-w-7xl mx-auto px-4 py-6 pb-6 md:pb-8 safe-area-inset w-full overflow-x-hidden">

        {/* ── TRENDING ─────────────────────────────────────────────────── */}
        {trendingServices.length > 0 && (
          <section className="bg-gradient-to-r from-green-50 via-pink-50 to-emerald-50 rounded-2xl p-4 mb-6 border border-green-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="bg-gradient-to-br from-green-500 to-emerald-500 rounded-full w-10 h-10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-white" />
                </div>
                <div>
                  {/* FIXED: "Most booked this week" was unverifiable after bookingCount removal */}
                  <h2 className="font-bold text-gray-900 text-lg">Featured Skin Services</h2>
                  <p className="text-xs text-gray-600">{trendingServices.length} popular picks this season</p>
                </div>
              </div>
              <span className="bg-white text-green-600 text-xs font-bold px-3 py-1 rounded-full border border-green-200">
                {trendingServices.length} Featured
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
                  onAddToCart={(e) => {
                    e.preventDefault();
                    addToCart(service);
                  }}
                  isMobile={isMobile}
                  priority={idx === 0}
                  accent="green"
                />
              ))}
              <div
                className={`flex-shrink-0 bg-gradient-to-br from-green-100 to-emerald-100 rounded-xl border-2 border-dashed border-green-200 flex flex-col items-center justify-center text-center cursor-pointer hover:from-green-200 hover:to-emerald-200 transition-colors group ${
                  isMobile ? 'min-w-[130px] p-3' : 'min-w-[150px] p-4'
                }`}
                onClick={() => document.getElementById('skin-services-start')?.scrollIntoView({ behavior: 'smooth' })}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    document.getElementById('skin-services-start')?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
              >
                <span className="text-3xl mb-1 group-hover:scale-110 transition-transform">✨</span>
                <p className="font-bold text-gray-800 text-sm">All Services</p>
                <p className="text-xs text-gray-600 mt-0.5">{allServices.length}+ services</p>
                <ArrowRight className="w-4 h-4 text-green-600 mt-1.5 group-hover:translate-x-1 transition-transform" />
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
                    <p className="text-xs text-gray-500 truncate">Near Bhootnath Metro Station, Patna</p>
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
                    <a href="tel:+919650461390" className="text-xs text-gray-500 hover:text-pink-600">
                      +91 96504 61390
                    </a>
                  </div>
                </div>
                <div className="flex flex-col items-end text-right">
                  <p className="text-xs text-gray-500">Mon–Sun: 9AM–9PM</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── DISCOVERY TOOLS ─────────────────────────────────────────── */}
        <section className="mb-8" aria-labelledby="skin-look-heading">
          <div className="mb-4 text-center">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-bold text-emerald-600 shadow-sm">
              ✨ Personalised Skin Styling
            </div>
            <h2 id="skin-look-heading" className="text-xl font-bold text-gray-900">
              Find Your Perfect Skin Protocol
            </h2>
            <p className="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-gray-500">
              Pick your skin type, tell us your concerns, or upload a selfie. We&apos;ll help you discover a protocol that matches you.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setShowSkinLookStudio(true)}
              className="group rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-lg active:scale-[0.98]"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-400 text-2xl shadow-md transition-transform group-hover:scale-110">
                🎨
              </div>
              <h3 className="text-sm font-bold text-emerald-800">Skin Type Wheel</h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-600">
                Start with your skin type and build your complete skin protocol.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-600">
                Explore Skin Types <ArrowRight className="h-3 w-3" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowSkinStyleQuiz(true)}
              className="group rounded-2xl border-2 border-teal-200 bg-gradient-to-br from-teal-50 via-white to-emerald-50 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-lg active:scale-[0.98]"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-cyan-500 text-2xl shadow-md transition-transform group-hover:scale-110">
                💆‍♀️
              </div>
              <h3 className="text-sm font-bold text-teal-800">Skin Style Quiz</h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-600">
                Tell us your concerns, goals and age. We&apos;ll match your skin protocol.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-600">
                Start Quiz <ArrowRight className="h-3 w-3" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowSkinAnalysis(true)}
              className="group rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-cyan-50 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-lg active:scale-[0.98]"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-2xl shadow-md transition-transform group-hover:scale-110">
                ✨
              </div>
              <h3 className="text-sm font-bold text-emerald-800">AI Skin Analysis</h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-600">
                Upload a selfie for personalised skin-type &amp; concern suggestions.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-600">
                Analyse My Skin <ArrowRight className="h-3 w-3" />
              </span>
            </button>
          </div>
        </section>

        {/* ── SUBCATEGORY SECTIONS ────────────────────────────────────── */}
        <div id="skin-services-start">
          {SKIN_SUBCATEGORIES.map((category) => {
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
                      className="w-8 h-8 rounded-full bg-white border border-green-200 shadow-sm flex items-center justify-center hover:bg-green-50 transition-colors"
                      aria-label={`Scroll left across ${category.title}`}
                    >
                      <ChevronLeft className="w-4 h-4 text-green-600" />
                    </button>
                    <button
                      onClick={() => scrollCategory('right', category.id)}
                      className="w-8 h-8 rounded-full bg-white border border-green-200 shadow-sm flex items-center justify-center hover:bg-green-50 transition-colors"
                      aria-label={`Scroll right across ${category.title}`}
                    >
                      <ChevronRight className="w-4 h-4 text-green-600" />
                    </button>
                  </div>
                </div>

                <div
                  ref={(el) => { scrollRefs.current[category.id] = el; }}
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
                        onViewDetails={() => {
                          setSelectedService(service);
                          setShowServiceDetail(true);
                        }}
                        variant="compact"
                        locationSlug="skin"
                        priority={idx === 0}
                      />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {/* ── WHY CHOOSE US ───────────────────────────────────────────── */}
        <section className="bg-gradient-to-r from-green-50 via-pink-50 to-emerald-50 rounded-2xl p-6 mb-6 border border-green-200">
          <h2 className="text-xl font-bold text-gray-800 mb-4 text-center">Why Clients Choose Kritika Salon ✨</h2>

          <div className="flex justify-center mb-5">
            <div className="inline-flex items-center gap-2 bg-white border-2 border-amber-300 text-amber-800 px-4 py-2 rounded-full text-sm font-bold shadow-sm">
              🎓 Lakmé Academy Trained Cosmetologist
            </div>
          </div>

          {/* FIXED: replaced "—" rating and "—" happy-clients with honest, verifiable stats */}
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="flex flex-col items-center">
              <div className="text-3xl mb-1" role="img" aria-label="Services">💆‍♀️</div>
              <div className="text-2xl font-bold text-gray-900">{allServices.length}+</div>
              <div className="text-xs text-gray-500">Skin Services</div>
            </div>
            <div className="flex flex-col items-center">
              <div className="text-3xl mb-1" role="img" aria-label="Categories">🏷️</div>
              <div className="text-2xl font-bold text-gray-900">{SKIN_SUBCATEGORIES.length}</div>
              <div className="text-xs text-gray-500">Service Categories</div>
            </div>
            <div className="flex flex-col items-center">
              <div className="text-3xl mb-1" role="img" aria-label="Same day">⏱️</div>
              <div className="text-2xl font-bold text-gray-900">Same Day</div>
              <div className="text-xs text-gray-500">Appointments</div>
            </div>
          </div>

          <div className="mt-6 text-center">
            <div className="inline-flex flex-col sm:flex-row items-center gap-1 sm:gap-2 bg-white text-green-600 font-bold text-sm px-4 py-2 rounded-full border border-green-200 shadow-sm">
              <span>Open Hours</span>
              <span className="text-gray-600 font-normal">All Day 9:00 AM – 9:00 PM</span>
            </div>
          </div>
        </section>

        {/* ── TESTIMONIALS ────────────────────────────────────────────── */}
        {/* FIXED: removed non-existent "laser treatment" and banned "skin treatment" */}
        <section className="mb-6" aria-label="Customer testimonials">
          <h2 className="text-xl font-bold text-gray-800 mb-4 text-center">What Our Clients Say</h2>
          <div className="flex overflow-x-auto space-x-4 pb-4 scrollbar-hide" style={SCROLL_STYLE}>
            <TestimonialCard
              name="Priya S."
              text="The diamond facial left my skin feeling fresh and looking radiant for my cousin's wedding."
              image="/images/skin/diamond_facial.webp"
            />
            <TestimonialCard
              name="Ananya R."
              text="Loved the hydrating facial — skin felt smooth and refreshed the next morning."
              image="/images/skin/hydrafacial.webp"
            />
            <TestimonialCard
              name="Maya T."
              text="Booked the bridal glow facial before my sister's sangeet — very happy with the results and the team."
              image="/images/skin/bridal_glow_prep_facial.webp"
            />
          </div>
        </section>

        {/* ── PROMO BANNER ────────────────────────────────────────────── */}
        {/* FIXED: 35% → 20% to match actual diamond-radiance discount in JSON */}
        <section className="bg-gradient-to-r from-green-100 via-pink-100 to-emerald-100 rounded-2xl p-6 text-center border border-green-200">
          <div className="inline-flex items-center gap-1.5 bg-green-500 text-white text-xs font-bold px-3 py-1.5 rounded-full mb-3">
            ✨ LIMITED OFFER
          </div>
          <h3 className="text-lg font-bold text-gray-800 mb-1">20% OFF on Diamond Radiance Facial</h3>
          <p className="text-gray-500 text-sm mb-4">Refresh, hydrate, and save this season.</p>
          <button
            onClick={() => {
              const facialSection = document.querySelector('[data-category="Facial Spa"]');
              if (facialSection) facialSection.scrollIntoView({ behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 text-white text-sm font-bold px-5 py-2.5 rounded-full shadow-sm hover:shadow-md transition-all"
          >
            Explore Facials <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </main>

      {/* Modals */}
      {selectedService && showServiceDetail && (
        <ServiceDetailModal
          service={selectedService}
          isOpen={showServiceDetail}
          onClose={() => setShowServiceDetail(false)}
          onAddToCart={(s) => addToCart(s)}
          activeFaq={activeFaq}
          setActiveFaq={setActiveFaq}
        />
      )}
      {showBeautyQuiz && <BeautyQuiz onClose={() => setShowBeautyQuiz(false)} />}
      {showSkinAnalysis && <SkinAnalysis onClose={() => setShowSkinAnalysis(false)} />}
      {showSkinLookStudio && (
        <SkinLookStudio
          services={allServices}
          onClose={() => setShowSkinLookStudio(false)}
          onBookService={(s) => {
            addToCart(s);
            setShowSkinLookStudio(false);
          }}
        />
      )}
      {showSkinStyleQuiz && (
        <SkinStyleQuiz
          services={allServices}
          onClose={() => setShowSkinStyleQuiz(false)}
          onBookService={(s) => {
            addToCart(s);
            setShowSkinStyleQuiz(false);
          }}
        />
      )}
    </div>
  );
}