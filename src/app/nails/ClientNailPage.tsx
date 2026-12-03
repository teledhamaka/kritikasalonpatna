// kritika/src/app/nails/ClientNailPage.tsx
"use client";

import { useState, useRef, useCallback, useMemo,} from "react";
import dynamic from "next/dynamic";
import {ArrowRight, ChevronLeft, ChevronRight, TrendingUp, MapPin, Phone} from "lucide-react";
import { Service } from "../../types/service";
import { useBooking } from "../../context/BookingContext";
import TrendingCard from "../../components/TrendingCard";
import ServiceCard from "../../components/ServiceCard";
import { useIsMobile } from "../../hooks/useIsMobile";
import { useAutoScroll } from "../../hooks/useAutoScroll";
import { SCROLL_STYLE } from "../../constants/ui";
import { getServiceUrl } from "@/lib/utils/serviceUrl";

/* -------------------------------------------------------------------------- */
/* DYNAMIC COMPONENTS                                                         */
/* -------------------------------------------------------------------------- */

const ServiceDetailModal = dynamic(
  () => import("../../components/ServiceDetailModal"),
  { ssr: false }
);

const TestimonialCard = dynamic(
  () => import("../../components/TestimonialCard")
);

const BookingFlow = dynamic(
  () => import("../../components/booking/BookingFlow"),
  { ssr: false }
);

const NailLookStudio = dynamic(
  () => import("../../components/nails/NailLookStudio"),
  { ssr: false }
);

const NailArtQuiz = dynamic(
  () => import("../../components/nails/NailArtQuiz"),
  { ssr: false }
);

const AINailAnalysis = dynamic(
  () => import("../../components/nails/AINailAnalysis"),
  { ssr: false }
);

/* -------------------------------------------------------------------------- */
/* TYPES                                                                      */
/* -------------------------------------------------------------------------- */

interface ClientNailsPageProps {
  allServices: Service[];
  trendingServices: Service[];
  /** Weighted average rating computed from all nail services. */
  averageRating?: number;
  /** Sum of reviewCount across all nail services. */
  totalReviews?: number;
}

/* -------------------------------------------------------------------------- */
/* HELPERS                                                                    */
/* -------------------------------------------------------------------------- */

/** Compact count formatter: 5324 → "5.3K+" */
const formatCompact = (n: number): string => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M+`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K+`;
  return `${n}+`;
};

/* -------------------------------------------------------------------------- */
/* NAIL SUBCATEGORIES                                                         */
/* -------------------------------------------------------------------------- */

const NAIL_SUBCATEGORIES = [
  {
    id: "manicure",
    title: "Manicure",
    description: "Classic & spa manicures",
    image: "/images/nails/gel_manicure.webp",
    color: "from-purple-500 to-pink-600",
    targetCategory: "Manicure",
    icon: "💅",
  },
  {
    id: "nail-art",
    title: "Nail Art",
    description: "Creative & trendy designs",
    image: "/images/nails/nail_art.webp",
    color: "from-pink-500 to-rose-600",
    targetCategory: "Nail Art",
    icon: "🎨",
  },
  {
    id: "pedicure",
    title: "Pedicure",
    description: "Relaxing foot treatments",
    image: "/images/nails/luxury_pedicure.webp",
    color: "from-amber-500 to-orange-600",
    targetCategory: "Pedicure",
    icon: "🦶",
  },
  {
    id: "nail-salon",
    title: "Nail Salon",
    description: "Full-service nail care",
    image: "/images/nails/nail_extension.webp",
    color: "from-blue-500 to-indigo-600",
    targetCategory: "Nail Salon",
    icon: "✨",
  },
  {
    id: "bridal-nails",
    title: "Bridal Nails",
    description: "Elegant nail designs for special occasions",
    image: "/images/nails/bridal_nails.webp",
    color: "from-rose-500 to-pink-600",
    targetCategory: "Bridal Nails",
    icon: "💎",
  },
] as const;

/* -------------------------------------------------------------------------- */
/* PAGE                                                                       */
/* -------------------------------------------------------------------------- */

export default function ClientNailsPage({
  allServices,
  trendingServices,
  averageRating = 0,
  totalReviews = 0,
}: ClientNailsPageProps) {
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [showServiceDetail, setShowServiceDetail] = useState(false);

  /* Nail discovery state */
  const [showNailLookStudio, setShowNailLookStudio] = useState(false);
  const [showNailQuiz, setShowNailQuiz] = useState(false);
  const [showAIAnalysis, setShowAIAnalysis] = useState(false);

  /* Page state */
  const [bookingStep, setBookingStep] = useState<"browsing" | "booking">("browsing");
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  const scrollRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const trendingScrollRef = useRef<HTMLDivElement>(null);

  const isMobile = useIsMobile();

  useAutoScroll(trendingScrollRef, {
    enabled: !isMobile && trendingServices.length >= 3,
  });

  const { addToCart } = useBooking();

  const handleBookService = useCallback(
    (service: Service) => {
      addToCart(service);
    },
    [addToCart]
  );

  const servicesByCategory = useMemo(() => {
    const map = new Map<string, Service[]>();
    NAIL_SUBCATEGORIES.forEach(category => {
      const filtered = allServices.filter(
        service => service.category === category.targetCategory
      );
      map.set(category.id, filtered);
    });
    return map;
  }, [allServices]);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites(previous => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const scrollCategory = (
    direction: "left" | "right",
    categoryId: string
  ) => {
    const element = scrollRefs.current[categoryId];
    if (!element) return;

    const scrollAmount = isMobile ? 220 : 320;
    element.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  if (bookingStep === "booking") {
    return <BookingFlow onBack={() => setBookingStep("browsing")} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-purple-50 safe-area-inset overflow-x-hidden w-full">
      <main className="mx-auto w-full max-w-7xl overflow-x-hidden px-4 py-6 pb-6 safe-area-inset md:pb-8">

        {/* ================================================================== */}
        {/* TRENDING NAIL SERVICES                                             */}
        {/* ================================================================== */}

        {trendingServices.length > 0 && (
          <section className="mb-6 rounded-2xl border border-pink-200 bg-gradient-to-r from-pink-50 via-purple-50 to-rose-50 p-4">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-rose-500">
                  <TrendingUp className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">
                    Trending Nail Services
                  </h2>
                  <p className="text-xs text-gray-600">
                    Most booked {trendingServices.length} this week
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-pink-200 bg-white px-3 py-1 text-xs font-bold text-pink-600">
                {trendingServices.length} Trending
              </span>
            </div>

            <div
              ref={trendingScrollRef}
              className={`flex pb-3 ${
                isMobile
                  ? "scrollbar-hide space-x-3 overflow-x-auto"
                  : "space-x-3 overflow-hidden"
              }`}
              style={SCROLL_STYLE}
            >
              {trendingServices.map((service, index) => (
                <TrendingCard
                  key={service.id}
                  service={service}
                  href={getServiceUrl(service)}
                  onAddToCart={event => {
                    event.preventDefault();
                    addToCart(service);
                  }}
                  isMobile={isMobile}
                  priority={index === 0}
                  accent="pink"
                />
              ))}

              <div
                className={`group flex flex-shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-pink-200 bg-gradient-to-br from-pink-100 to-rose-100 text-center transition-colors hover:from-pink-200 hover:to-rose-200 ${
                  isMobile ? "min-w-[130px] p-3" : "min-w-[150px] p-4"
                }`}
                onClick={() =>
                  document
                    .getElementById("nails-services-start")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
                role="button"
                tabIndex={0}
              >
                <span className="mb-1 text-3xl transition-transform group-hover:scale-110">
                  ✨
                </span>
                <p className="text-sm font-bold text-gray-800">All Services</p>
                <p className="mt-0.5 text-xs text-gray-600">
                  {allServices.length}+ choices
                </p>
                <ArrowRight className="mt-1.5 h-4 w-4 text-pink-600 transition-transform group-hover:translate-x-1" />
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

        {/* ================================================================== */}
        {/* NAIL LOOK DISCOVERY                                                */}
        {/* ================================================================== */}

        <section className="mb-8" aria-labelledby="nail-look-heading">
          <div className="mb-4 text-center">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-pink-200 bg-white px-3 py-1 text-xs font-bold text-pink-600 shadow-sm">
              ✨ Personalised Nail Styling
            </div>
            <h2
              id="nail-look-heading"
              className="text-xl font-bold text-gray-900"
            >
              Find Your Perfect Nail Look
            </h2>
            <p className="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-gray-500">
              Choose a colour, tell us your style, or upload a nail photo.
              We&apos;ll help you discover a look that matches you.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {/* COLOUR WHEEL */}
            <button
              type="button"
              onClick={() => setShowNailLookStudio(true)}
              className="group rounded-2xl border-2 border-purple-200 bg-gradient-to-br from-purple-50 via-white to-pink-50 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-purple-300 hover:shadow-lg active:scale-[0.98]"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-purple-500 via-pink-500 to-orange-400 text-2xl shadow-md transition-transform group-hover:scale-110">
                🎨
              </div>
              <h3 className="text-sm font-bold text-purple-800">
                Nail Colour Wheel
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-600">
                Start with your favourite colour and build your complete nail look.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-purple-200 bg-white px-3 py-1.5 text-xs font-semibold text-purple-600">
                Explore Colours
                <ArrowRight className="h-3 w-3" />
              </span>
            </button>

            {/* NAIL ART QUIZ */}
            <button
              type="button"
              onClick={() => setShowNailQuiz(true)}
              className="group rounded-2xl border-2 border-pink-200 bg-gradient-to-br from-pink-50 via-white to-rose-50 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-lg active:scale-[0.98]"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-rose-500 text-2xl shadow-md transition-transform group-hover:scale-110">
                💅
              </div>
              <h3 className="text-sm font-bold text-pink-800">
                Nail Art Quiz
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-600">
                Tell us your occasion, outfit and style. We&apos;ll match your nail look.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-pink-200 bg-white px-3 py-1.5 text-xs font-semibold text-pink-600">
                Start Quiz
                <ArrowRight className="h-3 w-3" />
              </span>
            </button>

            {/* AI NAIL ANALYSIS */}
            <button
              type="button"
              onClick={() => setShowAIAnalysis(true)}
              className="group rounded-2xl border-2 border-fuchsia-200 bg-gradient-to-br from-fuchsia-50 via-white to-purple-50 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-fuchsia-300 hover:shadow-lg active:scale-[0.98]"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 to-purple-600 text-2xl shadow-md transition-transform group-hover:scale-110">
                ✨
              </div>
              <h3 className="text-sm font-bold text-fuchsia-800">
                AI Nail Analysis
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-600">
                Upload a nail photo for personalised colour, shape and style suggestions.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-fuchsia-200 bg-white px-3 py-1.5 text-xs font-semibold text-fuchsia-600">
                Analyse My Nails
                <ArrowRight className="h-3 w-3" />
              </span>
            </button>
          </div>
        </section>

        {/* ================================================================== */}
        {/* NAIL SERVICES                                                      */}
        {/* ================================================================== */}

        <div id="nails-services-start">
          {NAIL_SUBCATEGORIES.map(category => {
            const services = servicesByCategory.get(category.id) || [];
            if (services.length === 0) return null;

            return (
              <section
                key={category.id}
                className="mb-10"
                data-category={category.title}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{category.icon}</span>
                    <h2 className="text-lg font-bold text-gray-800">
                      {category.title}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => scrollCategory("left", category.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-pink-200 bg-white shadow-sm transition-colors hover:bg-pink-50"
                      aria-label={`Scroll ${category.title} left`}
                    >
                      <ChevronLeft className="h-4 w-4 text-pink-600" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollCategory("right", category.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-pink-200 bg-white shadow-sm transition-colors hover:bg-pink-50"
                      aria-label={`Scroll ${category.title} right`}
                    >
                      <ChevronRight className="h-4 w-4 text-pink-600" />
                    </button>
                  </div>
                </div>

                <div
                  ref={element => {
                    scrollRefs.current[category.id] = element;
                  }}
                  className="scrollbar-hide flex snap-x snap-mandatory space-x-3 overflow-x-auto pb-2"
                  style={SCROLL_STYLE}
                >
                  {services.map((service, index) => (
                    <div
                      key={service.id}
                      className="w-[175px] flex-shrink-0 snap-start md:w-[200px]"
                    >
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
                        locationSlug="nails"
                        priority={index === 0}
                      />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>        

        {/* ================================================================== */}
        {/* WHY CHOOSE US                                                      */}
        {/* ================================================================== */}

        <section className="mb-6 rounded-2xl border border-pink-200 bg-gradient-to-r from-pink-50 via-purple-50 to-rose-50 p-6">
          <h2 className="mb-4 text-center text-xl font-bold text-gray-800">
            Why Clients Love Kritika Nail Studio ✨
          </h2>

          <div className="mb-5 flex justify-center">
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-amber-300 bg-white px-4 py-2 text-sm font-bold text-amber-800 shadow-sm">
              🏆 Premium Nail Artists & Hygienic Studio
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="flex flex-col items-center">
              <div className="mb-1 text-3xl">💅</div>
              <div className="text-2xl font-bold text-gray-900">
                {allServices.length}+
              </div>
              <div className="text-xs text-gray-500">Nail Services</div>
            </div>

            <div className="flex flex-col items-center">
              <div className="mb-1 text-3xl">⭐</div>
              <div className="text-2xl font-bold text-gray-900">
                {averageRating > 0 ? averageRating.toFixed(1) : "—"}
              </div>
              <div className="text-xs text-gray-500">
                {totalReviews > 0
                  ? `${formatCompact(totalReviews)} Reviews`
                  : "Customer reviews"}
              </div>
            </div>

            <div className="flex flex-col items-center">
              <div className="mb-1 text-3xl">👤</div>
              <div className="text-2xl font-bold text-gray-900">
                {totalReviews > 0 ? formatCompact(totalReviews) : "—"}
              </div>
              <div className="text-xs text-gray-500">Happy Clients</div>
            </div>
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

        {/* ================================================================== */}
        {/* TESTIMONIALS                                                       */}
        {/* ================================================================== */}

        <section className="mb-6" aria-label="Customer testimonials">
          <h2 className="mb-4 text-center text-xl font-bold text-gray-800">
            Nail Transformations
          </h2>
          <div
            className="scrollbar-hide flex space-x-4 overflow-x-auto pb-4"
            style={SCROLL_STYLE}
          >
            <TestimonialCard
              name="Priya S."
              text="The gel manicure lasted 3 weeks! Best nail art in town."
              image="/images/nails/manicure.webp"
            />
            <TestimonialCard
              name="Ananya R."
              text="Loved my acrylic extensions – perfect shape and durability."
              image="/images/nails/extensions.webp"
            />
            <TestimonialCard
              name="Maya T."
              text="Nail art is stunning. They replicated my Pinterest board perfectly!"
              image="/images/nails/nailart.webp"
            />
          </div>
        </section>

        {/* ================================================================== */}
        {/* PROMO BANNER                                                        */}
        {/* ================================================================== */}

        <section className="rounded-2xl border border-pink-200 bg-gradient-to-r from-pink-100 via-purple-100 to-rose-100 p-6 text-center">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-pink-500 px-3 py-1.5 text-xs font-bold text-white">
            ✨ NAIL SALE
          </div>
          <h3 className="mb-1 text-lg font-bold text-gray-800">
            20% OFF on All Gel & Acrylic Services
          </h3>
          <p className="mb-4 text-sm text-gray-500">
            Get the perfect set for any occasion!
          </p>
          <button
            type="button"
            onClick={() => {
              const salonSection = document.querySelector(
                '[data-category="Nail Salon"]'
              );
              if (salonSection) {
                salonSection.scrollIntoView({ behavior: "smooth" });
              }
            }}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:shadow-md"
          >
            Explore Nail Deals
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>

      </main>

      {/* ==================================================================== */}
      {/* SERVICE DETAIL MODAL                                                 */}
      {/* ==================================================================== */}

      {selectedService && showServiceDetail && (
        <ServiceDetailModal
          service={selectedService}
          isOpen={showServiceDetail}
          onClose={() => setShowServiceDetail(false)}
          onAddToCart={service => addToCart(service)}
          activeFaq={activeFaq}
          setActiveFaq={setActiveFaq}
        />
      )}

      {/* ==================================================================== */}
      {/* NAIL LOOK STUDIO                                                     */}
      {/* ==================================================================== */}

      {showNailLookStudio && (
        <NailLookStudio
          services={allServices}
          onClose={() => setShowNailLookStudio(false)}
          onBookService={handleBookService}
        />
      )}

      {/* ==================================================================== */}
      {/* NAIL ART QUIZ                                                        */}
      {/* ==================================================================== */}

      {showNailQuiz && (
        <NailArtQuiz
          services={allServices}
          onClose={() => setShowNailQuiz(false)}
          onBookService={handleBookService}
        />
      )}

      {/* ==================================================================== */}
      {/* AI NAIL ANALYSIS                                                     */}
      {/* ==================================================================== */}

      {showAIAnalysis && (
        <AINailAnalysis
          services={allServices}
          onClose={() => setShowAIAnalysis(false)}
          onBookService={handleBookService}
        />
      )}

    </div>
  );
}