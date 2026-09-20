"use client";

import { useState, useRef, useDeferredValue, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  MapPin,
  Sparkles,
  Zap,
  Phone,
  Award,
  TrendingUp,
  Heart,
  ArrowRight,
  Gift,
} from "lucide-react";

import { HomepageService } from "../types/HomepageService";
import { useBooking } from "../context/BookingContext";
import ServiceSkeleton from "../components/ServiceSkeleton";
import TrendingCard from "../components/TrendingCard";
import ServiceCard from "../components/ServiceCard";
import { useIsMobile } from "../hooks/useIsMobile";
import { useAutoScroll } from "../hooks/useAutoScroll";
import { SCROLL_STYLE } from "../constants/ui";
import { getServiceUrl } from "../utils/serviceUrl";
import BusinessEngagementSummary from "../components/BusinessEngagementSummary";

const BeautyQuiz = dynamic(
  () => import("../components/BeautyQuiz"),
  { ssr: false }
);

const SkinAnalysis = dynamic(
  () => import("../components/SkinAnalysis"),
  { ssr: false }
);

const BookingFlow = dynamic(
  () => import("../components/booking/BookingFlow"),
  { ssr: false }
);

/*
 * Homepage category navigation.
 *
 * Keep this list small and focused for mobile.
 * These are category hubs, not individual service URLs.
 */
const HORIZONTAL_CATEGORIES = [
  {
    id: "combo",
    title: "Combo Packages",
    description: "Complete packages, best savings",
    image: "/images/combos/korean-glass-skin.webp",
    link: "/combo",
  },
  {
    id: "bridal",
    title: "Bridal Makeup",
    description: "Complete bridal packages",
    image: "/images/makeup/complete_bridal_package.webp",
    link: "/bridal",
  },
  {
    id: "makeup",
    title: "Makeup Services",
    description: "HD, airbrush & party looks",
    image: "/images/makeup/matte_hd_makeup.webp",
    link: "/makeup",
  },
  {
    id: "hair",
    title: "Hair Services",
    description: "Spa, keratin, coloring",
    image: "/images/hair/nano_plastia.webp",
    link: "/hair",
  },
  {
    id: "skin",
    title: "Skin Care",
    description: "Facials, hydrafacial & more",
    image: "/images/skin/hydrafacial.webp",
    link: "/skin",
  },
  {
    id: "nails",
    title: "Nail Art",
    description: "Manicure & extensions",
    image: "/images/nails/bridal_luxury_nail.webp",
    link: "/nails",
  },
] as const;

interface ClientHomePageProps {
  trendingServices: HomepageService[];
  comboServices: HomepageService[];
  bridalServices: HomepageService[];

  topServices: {
    makeup: HomepageService[];
    hair: HomepageService[];
    skin: HomepageService[];
    nails: HomepageService[];
  };

  /**
   * Real total service count across the complete catalogue.
   * Expected current value from server data: 151.
   */
  totalServiceCount?: number;

  /**
   * Weighted average rating from genuine service/review data.
   */
  averageRating?: number;

  /**
   * Genuine review count.
   */
  totalReviews?: number;

  /**
   * Programmatic internal-link paths.
   */
  localSeoPaths?: string[];

  /**
   * Category/service SEO paths.
   */
  categorySeoPaths?: string[];
}

/**
 * Compact count formatter.
 *
 * Examples:
 * 5324 -> 5.3K+
 * 1200 -> 1.2K+
 * 350  -> 350+
 */
const formatCompact = (n: number): string => {
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1)}M+`;
  }

  if (n >= 1_000) {
    return `${(n / 1_000).toFixed(1)}K+`;
  }

  return `${n}+`;
};

export default function ClientHomePage({
  trendingServices,
  comboServices,
  bridalServices,
  topServices,
  totalServiceCount,
  averageRating = 0,
  totalReviews = 0,
  localSeoPaths = [],
  categorySeoPaths = [],
}: ClientHomePageProps) {
  const { addToCart } = useBooking();

  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  const [showBeautyQuiz, setShowBeautyQuiz] = useState(false);

  const [showSkinAnalysis, setShowSkinAnalysis] = useState(false);

  const [
    bookingStep,
    setBookingStep,
  ] = useState<"browsing" | "booking">("browsing");

  const trendingScrollRef = useRef<HTMLDivElement>(null);

  const categoryScrollRef = useRef<HTMLDivElement>(null);

  const deferredFavorites = useDeferredValue(favorites);

  const isMobile = useIsMobile();

  useAutoScroll(trendingScrollRef, {
    enabled: !isMobile && trendingServices.length >= 3,
  });

  /*
   * IMPORTANT:
   *
   * Do not manufacture a service count from the few services
   * displayed on the homepage.
   *
   * The homepage currently has 151+ services in the complete
   * catalogue. That number should come from totalServiceCount
   * supplied by the server.
   *
   * If the value is unavailable, we simply don't display a
   * potentially misleading number.
   */
  const displayedServiceCount =
    typeof totalServiceCount === "number" && totalServiceCount > 0
      ? totalServiceCount
      : null;

  const scrollCategories = (
    direction: "left" | "right"
  ) => {
    const el = categoryScrollRef.current;

    if (!el) return;

    const amount = isMobile ? 220 : 320;

    el.scrollBy({
      left: direction === "left" ? -amount : amount,
      behavior: "smooth",
    });
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  };

  const handleAddToCart = (
    service: HomepageService
  ) => {
    addToCart({
      id: service.id,
      title: service.title,
      price: service.price,
      image:
        service.image ||
        "/images/placeholder.webp",
    } as any);
  };

  const formatPathLabel = (path: string) =>
    path
      .replace(/^\//, "")
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  /*
   * Booking mode.
   */
  if (bookingStep === "booking") {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center">
            <ServiceSkeleton />
          </div>
        }
      >
        <BookingFlow
          onBack={() =>
            setBookingStep("browsing")
          }
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-purple-50 safe-area-inset overflow-x-hidden w-full">
      <main className="max-w-7xl mx-auto px-4 py-6 pb-6 md:pb-8 safe-area-inset w-full overflow-x-hidden">

        {/* ============================================================
            TRENDING SERVICES
        ============================================================ */}
        {trendingServices.length > 0 && (
          <section
            aria-labelledby="trending-services-heading"
            className="bg-gradient-to-r from-yellow-50 via-pink-50 to-purple-50 rounded-2xl p-4 mb-6 border border-pink-200"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="bg-gradient-to-br from-pink-500 to-rose-500 rounded-full w-10 h-10 flex items-center justify-center">
                  <TrendingUp
                    className="w-5 h-5 text-white"
                    aria-hidden="true"
                  />
                </div>

                <div>
                  <h2
                    id="trending-services-heading"
                    className="font-bold text-gray-900 text-lg"
                  >
                    Trending Services
                  </h2>

                  <p className="text-xs text-gray-600">
                    Popular services this week
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="bg-white text-pink-600 text-xs font-bold px-3 py-1 rounded-full border border-pink-200">
                  {trendingServices.length} Trending
                </span>

                <Link
                  href="/trending"
                  prefetch
                  className="hidden md:flex items-center text-pink-600 text-sm font-medium hover:underline"
                >
                  View All
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Link>
              </div>
            </div>

            <div
              ref={trendingScrollRef}
              className={`flex pb-3 mb-4 ${
                isMobile
                  ? "overflow-x-auto space-x-3 scrollbar-hide"
                  : "overflow-hidden space-x-3"
              }`}
              style={SCROLL_STYLE}
            >
              {trendingServices.map(
                (service, idx) => (
                  <TrendingCard
                    key={service.id}
                    service={service}
                    href={getServiceUrl(service)}
                    onAddToCart={(e) => {
                      e.preventDefault();
                      handleAddToCart(service);
                    }}
                    isMobile={isMobile}
                    priority={idx === 0}
                    accent="pink"
                  />
                )
              )}

              <Link
                href="/trending"
                prefetch
                className={`flex-shrink-0 bg-gradient-to-br from-pink-100 to-purple-100 rounded-xl border-2 border-dashed border-pink-200 flex flex-col items-center justify-center text-center cursor-pointer hover:from-pink-200 hover:to-purple-200 transition-colors group ${
                  isMobile
                    ? "min-w-[130px] p-3"
                    : "min-w-[150px] p-4"
                }`}
              >
                <span
                  className="text-3xl mb-1 group-hover:scale-110 transition-transform"
                  aria-hidden="true"
                >
                  🔥
                </span>

                <p className="font-bold text-gray-800 text-sm">
                  View All
                </p>

                <p className="text-xs text-gray-600 mt-0.5">
                  Trending services
                </p>

                <ArrowRight
                  className="w-4 h-4 text-pink-600 mt-1.5 group-hover:translate-x-1 transition-transform"
                  aria-hidden="true"
                />
              </Link>
            </div>

            {/* Local visit / call information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">

              <div className="bg-white rounded-xl p-3 flex items-center justify-between border border-pink-100 shadow-sm">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className="w-8 h-8 bg-pink-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <MapPin
                      className="w-4 h-4 text-pink-600"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-700 text-sm truncate">
                      Visit Us
                    </p>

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
                    <Phone
                      className="w-4 h-4 text-pink-600"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-700 text-sm truncate">
                      Call Us
                    </p>

                    <a
                      href="tel:+919650461390"
                      className="text-xs text-gray-500 hover:text-pink-600"
                    >
                      +91-9650461390
                    </a>
                  </div>
                </div>

                <div className="flex flex-col items-end text-right">
                  <p className="text-xs text-gray-500">
                    Mon–Fri: 9AM–8PM
                  </p>

                  <p className="text-xs text-gray-500">
                    Sat–Sun: 9AM–9PM
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================
            BEAUTY DISCOVERY TOOLS
        ============================================================ */}
        <section
          aria-labelledby="beauty-discovery-heading"
          className="mb-6"
        >
          <h2
            id="beauty-discovery-heading"
            className="text-lg font-bold text-gray-800 mb-3 text-center flex items-center justify-center gap-2"
          >
            <Zap
              className="w-5 h-5 text-pink-600"
              aria-hidden="true"
            />

            Apna Perfect Look Discover Karo
          </h2>

          <div className="grid grid-cols-2 gap-3">

            <button
              type="button"
              onClick={() =>
                setShowBeautyQuiz(true)
              }
              className="bg-gradient-to-br from-pink-50 to-purple-100 p-4 rounded-xl hover:shadow-lg transition-all flex flex-col items-center text-center border-2 border-pink-200 active:scale-[0.98]"
              aria-label="Start Beauty Profile Quiz"
            >
              <span
                className="text-3xl mb-2"
                aria-hidden="true"
              >
                💫
              </span>

              <h3 className="font-bold text-purple-800 text-sm">
                Beauty Profile Quiz
              </h3>

              <p className="text-xs text-gray-600 mt-1">
                Apke liye suitable services discover karo.
              </p>

              <span className="mt-3 bg-white text-pink-600 font-semibold py-1.5 px-3 rounded-full text-xs border border-pink-300">
                Start Quiz
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setShowSkinAnalysis(true)
              }
              className="bg-gradient-to-br from-purple-50 to-pink-100 p-4 rounded-xl hover:shadow-lg transition-all flex flex-col items-center text-center border-2 border-purple-200 active:scale-[0.98]"
              aria-label="Start AI Skin Analysis"
            >
              <span
                className="text-3xl mb-2"
                aria-hidden="true"
              >
                ✨
              </span>

              <h3 className="font-bold text-purple-800 text-sm">
                AI Skin Analysis
              </h3>

              <p className="text-xs text-gray-600 mt-1">
                Personalised skincare guidance pao.
              </p>

              <span className="mt-3 bg-white text-purple-600 font-semibold py-1.5 px-3 rounded-full text-xs border border-purple-300">
                Analyse Skin
              </span>
            </button>

          </div>
        </section>

        <section aria-labelledby="community-engagement-heading" className="mb-8">
          <div className="text-center mb-3">
            <h2 id="community-engagement-heading" className="text-lg font-bold text-gray-800">
              Kritika Salon Community
            </h2>
            <p className="text-xs text-gray-500 mt-1">Live likes, shares and saves across our service catalogue</p>
          </div>
          <BusinessEngagementSummary />
        </section>

        {/* ============================================================
            TRENDING CATEGORIES
        ============================================================ */}
        <section
          aria-labelledby="trending-categories-heading"
          className="mb-8"
        >
          <div className="flex items-center justify-between mb-4">

            <div className="flex items-center gap-2">
              <TrendingUp
                className="w-5 h-5 text-pink-600"
                aria-hidden="true"
              />

              <h2
                id="trending-categories-heading"
                className="text-lg font-bold text-gray-800"
              >
                Trending Categories
              </h2>
            </div>

            <div className="hidden md:flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  scrollCategories("left")
                }
                className="w-9 h-9 rounded-full bg-white border border-pink-100 shadow-sm flex items-center justify-center hover:bg-pink-50 transition-colors"
                aria-label="Scroll categories left"
              >
                ←
              </button>

              <button
                type="button"
                onClick={() =>
                  scrollCategories("right")
                }
                className="w-9 h-9 rounded-full bg-white border border-pink-100 shadow-sm flex items-center justify-center hover:bg-pink-50 transition-colors"
                aria-label="Scroll categories right"
              >
                →
              </button>
            </div>

          </div>

          <div
            ref={categoryScrollRef}
            className="flex overflow-x-auto scrollbar-hide space-x-3 pb-2 snap-x snap-mandatory"
            style={SCROLL_STYLE}
          >
            {HORIZONTAL_CATEGORIES.map(
              (cat) => (
                <Link
                  key={cat.id}
                  href={cat.link}
                  prefetch
                  className="snap-start flex-shrink-0 w-[115px] md:w-[130px] bg-white rounded-2xl p-3 text-left shadow-sm hover:shadow-md transition-all active:scale-[0.98] border border-pink-100"
                >
                  <div className="relative w-14 h-14 mx-auto rounded-full overflow-hidden mb-2 shadow-sm">
                    <Image
                      src={cat.image}
                      alt={cat.title}
                      width={56}
                      height={56}
                      className="object-cover w-full h-full"
                    />
                  </div>

                  <h3 className="font-bold text-gray-800 text-sm text-center leading-tight line-clamp-2">
                    {cat.title}
                  </h3>

                  <p className="hidden md:block text-gray-500 text-[10px] mt-1 text-center leading-snug line-clamp-2">
                    {cat.description}
                  </p>

                  <div className="mt-2 flex justify-center">
                    <span className="inline-flex items-center text-[10px] font-medium text-pink-600 bg-pink-50 px-2 py-0.5 rounded-full">
                      View More
                      <ArrowRight
                        className="w-3 h-3 ml-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              )
            )}
          </div>
        </section>

        {/* ============================================================
            COMBO PACKAGES
        ============================================================ */}
        {comboServices.length > 0 && (
          <section
            aria-labelledby="combo-packages-heading"
            className="mb-10"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Gift
                  className="w-5 h-5 text-pink-600"
                  aria-hidden="true"
                />

                <h2
                  id="combo-packages-heading"
                  className="text-lg font-bold text-gray-800"
                >
                  Popular Combo Packages
                </h2>
              </div>

              <Link
                href="/combo"
                prefetch
                className="text-pink-600 text-sm font-medium flex items-center gap-1 hover:underline"
              >
                View All
                <ArrowRight
                  className="w-3.5 h-3.5"
                  aria-hidden="true"
                />
              </Link>
            </div>

            <div className="mb-3 bg-gradient-to-r from-amber-50 to-pink-50 rounded-xl p-3 border-l-4 border-pink-500">
              <p className="text-sm text-gray-700">
                🎁 Explore combo packages for makeup, hair,
                skin & nails.
              </p>
            </div>

            <div
              className={
                isMobile
                  ? "grid grid-cols-2 gap-3"
                  : "grid grid-cols-2 lg:grid-cols-4 gap-4"
              }
            >
              {comboServices.map(
                (service, idx) => (
                  <div
                    key={service.id}
                    className="border-2 border-pink-200 rounded-xl overflow-hidden bg-white"
                  >
                    <ServiceCard
                      service={service as any}
                      isFavorite={deferredFavorites.has(
                        service.id
                      )}
                      onToggleFavorite={() =>
                        toggleFavorite(service.id)
                      }
                      onAddToCart={() =>
                        handleAddToCart(service)
                      }
                      variant={
                        isMobile
                          ? "compact"
                          : "detailed"
                      }
                      priority={idx === 0}
                    />
                  </div>
                )
              )}
            </div>
          </section>
        )}

        {/* ============================================================
            BRIDAL SERVICES
        ============================================================ */}
        {bridalServices.length > 0 && (
          <section
            aria-labelledby="bridal-services-heading"
            className="mb-10"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Heart
                  className="w-5 h-5 text-pink-600"
                  aria-hidden="true"
                />

                <h2
                  id="bridal-services-heading"
                  className="text-lg font-bold text-gray-800"
                >
                  Popular Bridal Services
                </h2>
              </div>

              <Link
                href="/bridal"
                prefetch
                className="text-pink-600 text-sm font-medium flex items-center gap-1 hover:underline"
              >
                View All
                <ArrowRight
                  className="w-3.5 h-3.5"
                  aria-hidden="true"
                />
              </Link>
            </div>

            <div
              className="flex overflow-x-auto scrollbar-hide space-x-3 pb-2 snap-x snap-mandatory"
              style={SCROLL_STYLE}
            >
              {bridalServices.map(
                (service, idx) => (
                  <div
                    key={service.id}
                    className="snap-start flex-shrink-0 w-[175px] md:w-[200px]"
                  >
                    <ServiceCard
                      service={service as any}
                      isFavorite={deferredFavorites.has(
                        service.id
                      )}
                      onToggleFavorite={() =>
                        toggleFavorite(service.id)
                      }
                      onAddToCart={() =>
                        handleAddToCart(service)
                      }
                      variant="compact"
                      priority={idx === 0}
                    />
                  </div>
                )
              )}
            </div>
          </section>
        )}

        {/* ============================================================
            TOP SERVICES
        ============================================================ */}
        {[
          {
            key: "makeup",
            label: "Makeup",
            icon: "💄",
            link: "/makeup",
            services: topServices.makeup,
          },
          {
            key: "hair",
            label: "Hair",
            icon: "💇‍♀️",
            link: "/hair",
            services: topServices.hair,
          },
          {
            key: "skin",
            label: "Skin",
            icon: "✨",
            link: "/skin",
            services: topServices.skin,
          },
          {
            key: "nails",
            label: "Nails",
            icon: "💅",
            link: "/nails",
            services: topServices.nails,
          },
        ].map((cat) =>
          cat.services.length === 0 ? null : (
            <section
              key={cat.key}
              aria-labelledby={`${cat.key}-services-heading`}
              className="mb-10"
            >
              <div className="flex items-center justify-between mb-3">
                <h2
                  id={`${cat.key}-services-heading`}
                  className="text-lg font-bold text-gray-800 flex items-center gap-2"
                >
                  <span
                    className="text-2xl"
                    aria-hidden="true"
                  >
                    {cat.icon}
                  </span>

                  Top {cat.label} Services
                </h2>

                <Link
                  href={cat.link}
                  prefetch
                  className="text-pink-600 text-sm font-medium flex items-center gap-1 hover:underline"
                >
                  View All
                  <ArrowRight
                    className="w-3.5 h-3.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>

              <div
                className="flex overflow-x-auto scrollbar-hide space-x-3 pb-2 snap-x snap-mandatory"
                style={SCROLL_STYLE}
              >
                {cat.services.map(
                  (service, idx) => (
                    <div
                      key={service.id}
                      className="snap-start flex-shrink-0 w-[175px] md:w-[200px]"
                    >
                      <ServiceCard
                        service={service as any}
                        isFavorite={deferredFavorites.has(
                          service.id
                        )}
                        onToggleFavorite={() =>
                          toggleFavorite(service.id)
                        }
                        onAddToCart={() =>
                          handleAddToCart(service)
                        }
                        variant="compact"
                        priority={idx === 0}
                      />
                    </div>
                  )
                )}
              </div>
            </section>
          )
        )}

        {/* ============================================================
            WHY CHOOSE US
        ============================================================ */}
        <section
          aria-labelledby="why-choose-us-heading"
          className="bg-gradient-to-r from-pink-100 via-purple-100 to-rose-100 rounded-2xl p-6 mb-6 border-2 border-pink-200"
        >
          <h2
            id="why-choose-us-heading"
            className="text-xl font-bold text-gray-800 mb-4 text-center"
          >
            Why Choose Kritika Ladies Beauty Parlour?
          </h2>

          <div className="flex justify-center mb-5">
            <div className="inline-flex items-center gap-2 bg-white border-2 border-amber-300 text-amber-800 px-4 py-2 rounded-full text-sm font-bold shadow-sm text-center">
              🎓 Lakmé Academy Delhi Trained Cosmetologist
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 text-center">

            {/* REAL SERVICE COUNT */}
            <div className="flex flex-col items-center">
              <Sparkles
                className="w-8 h-8 text-purple-600 mb-2"
                aria-hidden="true"
              />

              <div className="text-2xl font-bold text-gray-900">
                {displayedServiceCount !== null
                  ? `${displayedServiceCount}+`
                  : "—"}
              </div>

              <div className="text-xs text-gray-600">
                Services
              </div>
            </div>

            {/* REAL RATING / REVIEW DATA */}
            <div className="flex flex-col items-center">
              <Award
                className="w-8 h-8 text-pink-600 mb-2"
                aria-hidden="true"
              />

              <div className="text-2xl font-bold text-gray-900">
                {averageRating > 0
                  ? averageRating.toFixed(1)
                  : "—"}
              </div>

              <div className="text-xs text-gray-600">
                ⭐{" "}
                {totalReviews > 0
                  ? `${formatCompact(totalReviews)} Reviews`
                  : "Reviews"}
              </div>
            </div>

            {/* DO NOT CALL REVIEW COUNT "HAPPY CLIENTS" */}
            <div className="flex flex-col items-center">
              <Heart
                className="w-8 h-8 text-rose-600 mb-2"
                aria-hidden="true"
              />

              <div className="text-2xl font-bold text-gray-900">
                {totalReviews > 0
                  ? formatCompact(totalReviews)
                  : "—"}
              </div>

              <div className="text-xs text-gray-600">
                Reviews
              </div>
            </div>

          </div>

          <div className="mt-6 text-center">
            <div className="inline-flex flex-col sm:flex-row items-center gap-1 sm:gap-2 bg-white text-green-600 font-bold text-sm px-4 py-2 rounded-full border border-green-200 shadow-sm">
              <span>Open Hours</span>

              <span className="text-gray-600 font-normal">
                Mon–Fri 9:00 AM – 8:00 PM
              </span>

              <span className="hidden sm:inline text-gray-400">
                •
              </span>

              <span className="text-gray-600 font-normal">
                Sat–Sun 9:00 AM – 9:00 PM
              </span>
            </div>
          </div>
        </section>

        {/* ============================================================
            IMPORTANT:
            Fake testimonials have been removed.
            
            Do NOT show names/photos/quotes unless these come from
            genuine customer reviews or real user-generated content.
            
            When real review data is available, we can add a proper
            Google-review-driven component here.
        ============================================================ */}

        {/* ============================================================
            BRIDAL CTA
        ============================================================ */}
        <section
          aria-labelledby="bridal-booking-heading"
          className="bg-gradient-to-r from-pink-100 to-purple-100 rounded-xl p-6 text-center border-2 border-pink-200 mb-10"
        >
          <div className="inline-flex items-center bg-pink-500 text-white text-xs font-bold px-3 py-1 rounded-full mb-2">
            <Sparkles
              className="mr-1 w-3 h-3"
              aria-hidden="true"
            />

            BRIDAL BOOKINGS
          </div>

          <h2
            id="bridal-booking-heading"
            className="text-lg font-bold text-gray-800"
          >
            Plan Your Bridal Look
          </h2>

          <p className="text-sm text-gray-600 mt-1">
            Explore bridal makeup packages and choose
            a look that suits your occasion.
          </p>

          <Link
            href="/bridal"
            prefetch
            className="inline-flex items-center justify-center gap-1 mt-4 bg-pink-600 text-white font-semibold px-5 py-2.5 rounded-full hover:bg-pink-700 transition-colors"
          >
            Explore Bridal Packages
            <ArrowRight
              className="w-4 h-4"
              aria-hidden="true"
            />
          </Link>
        </section>

        {/* ============================================================
            SEO / INTERNAL LINK FOOTER
        ============================================================ */}
        <footer className="mt-12 pt-8 border-t border-pink-100 bg-white rounded-2xl p-6 shadow-inner">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

            {localSeoPaths.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-gray-800 mb-4 flex items-center gap-2">
                  <MapPin
                    className="w-4 h-4 text-pink-500"
                    aria-hidden="true"
                  />

                  Popular Services Near Landmarks
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {localSeoPaths.map(
                    (path) => (
                      <Link
                        key={path}
                        href={path}
                        className="text-xs text-gray-600 hover:text-pink-600 hover:underline transition-colors py-1 block truncate"
                        title={`Explore services near ${
                          formatPathLabel(path)
                            .split("Near")[1] ||
                          "your area"
                        }`}
                      >
                        📍{" "}
                        {formatPathLabel(path)}
                      </Link>
                    )
                  )}
                </div>
              </div>
            )}

            {categorySeoPaths.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-gray-800 mb-4 flex items-center gap-2">
                  <Sparkles
                    className="w-4 h-4 text-purple-500"
                    aria-hidden="true"
                  />

                  Specialized Beauty Categories
                </h3>

                <div className="grid grid-cols-2 gap-2">
                  {categorySeoPaths.map(
                    (path) => (
                      <Link
                        key={path}
                        href={path}
                        className="text-xs text-gray-600 hover:text-purple-600 hover:underline font-medium transition-colors py-1 block"
                      >
                        ✨{" "}
                        {formatPathLabel(path)}{" "}
                        Services
                      </Link>
                    )
                  )}
                </div>
              </div>
            )}

          </div>

          <div className="mt-8 pt-4 border-t border-gray-100 text-center">
            <p className="text-[11px] text-gray-400">
              © {new Date().getFullYear()} Kritika Ladies
              Beauty Parlour, Patna.
            </p>
          </div>
        </footer>

      </main>

      {/* ============================================================
          MODALS
      ============================================================ */}
      {showBeautyQuiz && (
        <BeautyQuiz
          onClose={() =>
            setShowBeautyQuiz(false)
          }
        />
      )}

      {showSkinAnalysis && (
        <SkinAnalysis
          onClose={() =>
            setShowSkinAnalysis(false)
          }
        />
      )}
    </div>
  );
}