import { Service } from '@/types/service';

export interface BusinessStats {
  averageRating: number;
  totalReviews: number;
  totalRatedServices: number;
}

export function getServiceReviewCount(service: Pick<Service, 'reviewCount'>): number {
  const count = Number(service.reviewCount);
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
}

export function getServiceRating(service: Pick<Service, 'rating'>): number {
  const rating = Number(service.rating);
  return Number.isFinite(rating) && rating >= 1 && rating <= 5 ? rating : 0;
}

/**
 * Calculates catalog statistics. These values should NOT be emitted as
 * public AggregateRating structured data unless the underlying review data
 * has independently been verified as genuine customer reviews.
 */
export function calculateRatingStats(services: Service[]): BusinessStats {
  let weightedRating = 0;
  let totalReviews = 0;
  let simpleRating = 0;
  let ratedServices = 0;

  for (const service of services) {
    const rating = getServiceRating(service);
    const reviews = getServiceReviewCount(service);
    if (rating <= 0) continue;

    ratedServices += 1;
    simpleRating += rating;

    if (reviews > 0) {
      weightedRating += rating * reviews;
      totalReviews += reviews;
    }
  }

  const averageRating =
    totalReviews > 0
      ? weightedRating / totalReviews
      : ratedServices > 0
        ? simpleRating / ratedServices
        : 0;

  return {
    averageRating: Math.round(averageRating * 10) / 10,
    totalReviews,
    totalRatedServices: ratedServices,
  };
}

export function getCategoryReviewCount(services: Service[], category: string): number {
  return services
    .filter(service => service.category?.toLowerCase() === category.toLowerCase())
    .reduce((total, service) => total + getServiceReviewCount(service), 0);
}

export function getTotalServiceReviewCount(services: Service[]): number {
  return services.reduce((total, service) => total + getServiceReviewCount(service), 0);
}

export function formatCompactCount(value: number): string {
  const count = Math.max(0, Math.floor(Number(value) || 0));
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M+`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K+`;
  return `${count}+`;
}
