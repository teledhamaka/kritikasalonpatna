"use client";

import { motion } from 'framer-motion';
import { Heart, Clock, ChevronRight } from 'lucide-react';
import { Service } from '../types/service';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { getServiceUrl } from '@/lib/utils/serviceUrl';
import { trackBooking, trackServiceView } from '@/lib/analytics';

interface ServiceCardProps {
  service: Service;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onAddToCart: () => void;
  onViewDetails?: () => void;
  variant?: 'compact' | 'detailed' | 'grid';
  locationSlug?: string;
  priority?: boolean;
}

interface Badge {
  label: string;
  bg: string;
  text: string;
  border?: string;
}

function formatPrice(service: Service): string {
  if (service.price != null && service.price > 0) return `₹${service.price}`;
  if (service.price === 0) return 'Free';
  if (service.priceNote) return service.priceNote;
  return 'Price on request';
}

function formatOriginalPrice(service: Service): string | null {
  if (service.originalPrice == null) return null;
  if (service.price == null) return null;
  if (service.originalPrice <= service.price) return null;
  return `₹${service.originalPrice}`;
}

function formatDuration(service: Service): string {
  if (service.durationText) return service.durationText;
  if (service.duration != null) return `${service.duration} min`;
  return 'Confirm at booking';
}

function durationISO(service: Service): string | undefined {
  return service.duration != null ? `PT${service.duration}M` : undefined;
}

function getSmartBadge(service: Service, discountPct: number): Badge | null {
  if (service.eventCategory?.toLowerCase().includes('bridal'))
    return { label: '👰 Bridal', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border border-rose-200' };
  const anySvc = service as any;
  if (anySvc.isExclusive || anySvc.isLimited)
    return { label: '✦ Exclusive', bg: 'bg-purple-50', text: 'text-purple-700', border: 'border border-purple-200' };
  if (discountPct >= 20)
    return { label: `${discountPct}% OFF`, bg: 'bg-rose-500', text: 'text-white' };
  if (discountPct > 0)
    return { label: `${discountPct}% OFF`, bg: 'bg-rose-100', text: 'text-rose-700', border: 'border border-rose-200' };
  if (anySvc.badge)
    return { label: anySvc.badge, bg: 'bg-rose-50', text: 'text-rose-700', border: 'border border-rose-200' };
  return null;
}

const ServiceCard = ({
  service,
  isFavorite,
  onToggleFavorite,
  onAddToCart,
  priority = false,
}: ServiceCardProps) => {
  const [imageLoading, setImageLoading] = useState(true);

  const priceLabel = formatPrice(service);
  const originalLabel = formatOriginalPrice(service);
  const durationLabel = formatDuration(service);
  const durationDT = durationISO(service);

  const discountPercentage =
    service.originalPrice != null && service.price != null && service.originalPrice > service.price
      ? Math.round(((service.originalPrice - service.price) / service.originalPrice) * 100)
      : 0;

  const badge = getSmartBadge(service, discountPercentage);
  const servicePageUrl = getServiceUrl(service);
  const altText = `${service.title} at Kritika Ladies Beauty Parlour Patna`;
  const savings = service.originalPrice != null && service.price != null && service.originalPrice > service.price
    ? service.originalPrice - service.price
    : 0;

  return (
    <article
      className="group relative bg-white rounded-3xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden border border-rose-50 hover:border-rose-100 flex flex-col min-h-[420px]"
      data-service-id={service.id}
      data-category={service.category}
      data-location="Patna"
    >
      <div className="relative aspect-[4/3] overflow-hidden w-full isolation-auto">
        <Link
          href={servicePageUrl}
          className="w-full h-full block relative"
          aria-label={`View full details for ${service.title}`}
          prefetch={false}
        >
          <Image
            src={service.image || '/images/placeholder.jpg'}
            alt={altText}
            fill
            className={`object-cover transition-all duration-700 group-hover:scale-105 ${imageLoading ? 'scale-105 blur-md' : 'scale-100 blur-0'}`}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            priority={priority}
            quality={85}
            onLoad={() => setImageLoading(false)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity duration-300" />

          <div className="absolute bottom-3 left-3 flex items-center gap-1 bg-black/60 backdrop-blur-md text-white text-[11px] font-medium px-2.5 py-1 rounded-full pointer-events-none z-10">
            <Clock className="w-3 h-3" aria-hidden="true" />
            {durationDT ? (
              <time dateTime={durationDT}>{durationLabel}</time>
            ) : (
              <span>{durationLabel}</span>
            )}
          </div>
        </Link>

        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite();
          }}
          className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center bg-white/90 backdrop-blur-md rounded-full shadow-md hover:bg-white transition-all duration-200 z-20 group/fav"
          aria-label={isFavorite ? `Remove ${service.title} from wishlist` : `Save ${service.title} to wishlist`}
          aria-pressed={isFavorite}
        >
          <Heart
            className={`w-4 h-4 transition-all duration-300 group-hover/fav:scale-110 ${
              isFavorite ? 'fill-rose-500 text-rose-500' : 'text-gray-500 group-hover/fav:text-rose-500'
            }`}
          />
        </button>

        {badge && (
          <span
            className={`absolute top-3 left-3 text-xs font-bold px-2.5 py-1 rounded-full shadow-sm select-none z-20 ${badge.bg} ${badge.text} ${badge.border ?? ''}`}
            role="status"
            aria-label={badge.label}
          >
            {badge.label}
          </span>
        )}
      </div>

      <div className="p-4 md:p-5 flex flex-col flex-1">
        <p className="text-[11px] uppercase tracking-widest font-bold text-rose-400 mb-1.5">
          {service.primaryCategory || service.category}
        </p>

        <Link
          href={servicePageUrl}
          prefetch={false}
          className="focus:outline-none"
          onClick={() =>
            trackServiceView({
              id: service.id,
              title: service.title,
              category: service.category,
              price: service.price ?? 0,
            })
          }
        >
          <h3 className="font-semibold text-gray-900 text-base leading-snug line-clamp-3 mb-2 hover:text-rose-600 transition-colors focus:underline decoration-rose-500 decoration-2">
            {service.title}
          </h3>
        </Link>

        {(service.shortDescription || service.description) && (
          <p className="text-gray-500 text-xs leading-relaxed line-clamp-2 mb-3">
            {service.shortDescription || service.description}
          </p>
        )}

        {service.keyIngredients && service.keyIngredients.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {service.keyIngredients.slice(0, 3).map((item, idx) => (
              <span key={idx} className="bg-rose-50/60 text-rose-600 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-rose-100/70">
                {item}
              </span>
            ))}
          </div>
        )}

        <div className="pt-3 border-t border-rose-50 mb-3 mt-auto">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-xl font-black text-rose-600" aria-label={`Price: ${priceLabel}`}>
              {priceLabel}
            </span>
            {originalLabel && (
              <span className="text-sm text-gray-400 line-through font-medium">
                {originalLabel}
              </span>
            )}
          </div>
          {savings > 0 && (
            <p className="text-[11px] text-emerald-600 font-bold mt-0.5">
              Save ₹{savings} ({discountPercentage}% off)
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href={servicePageUrl}
            prefetch={false}
            className="flex items-center justify-center gap-1 py-2.5 rounded-2xl border-2 border-rose-100 text-rose-600 text-sm font-bold hover:bg-rose-50 hover:border-rose-200 active:scale-[0.98] transition-all focus:ring-2 focus:ring-rose-300 focus:outline-none"
            aria-label={`View full details and variations for ${service.title}`}
          >
            Details
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Link>

          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={(e) => {
              e.stopPropagation();
              trackBooking('start', {
                service_id: service.id,
                service_name: service.title,
                service_category: service.category ?? undefined,
                value: service.price ?? 0,
                currency: 'INR',
              });
              onAddToCart();
            }}
            className="flex items-center justify-center py-2.5 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 text-white text-sm font-bold hover:from-rose-600 hover:to-pink-600 hover:shadow-md transition-all shadow-sm focus:ring-2 focus:ring-rose-400 focus:outline-none"
            aria-label={`Book ${service.title} session now`}
            data-gtm="add-to-cart"
            data-service={service.title}
          >
            Book Now
          </motion.button>
        </div>
      </div>
    </article>
  );
};

export default ServiceCard;