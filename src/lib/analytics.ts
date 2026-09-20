// One client-side gateway for GA4 events used by the site's conversion funnel.
export type GA4EventParams = Record<string, string | number | boolean | undefined>;

export function trackEvent(eventName: string, params: GA4EventParams = {}): void {
  if (typeof window === 'undefined') return;
  const gtag = window.gtag;
  if (typeof gtag !== 'function') return;
  gtag('event', eventName, params);
}

export function trackServiceView(service: {
  id: string;
  title: string;
  category?: string | null;
  price?: number;
}): void {
  trackEvent('service_view', {
    service_id: service.id,
    service_name: service.title,
    service_category: service.category ?? undefined,
    value: typeof service.price === 'number' ? service.price : undefined,
    currency: 'INR',
  });
}

export function trackEngagement(action: 'like' | 'save' | 'share', contentType: string, contentId: string): void {
  trackEvent(`engagement_${action}`, {
    content_type: contentType,
    content_id: contentId,
  });
}

export function trackContact(channel: 'phone' | 'whatsapp', context?: string): void {
  trackEvent(`${channel}_click`, {
    context: context ?? undefined,
  });
}

export function trackBooking(
  action: 'start' | 'service_selected' | 'completed',
  params: GA4EventParams = {},
): void {
  trackEvent(`booking_${action}`, params);
}

export function trackQuiz(
  action: 'start' | 'complete' | 'book',
  params: GA4EventParams = {},
): void {
  trackEvent(`quiz_${action}`, params);
}

export function trackAI(
  action: 'start' | 'complete' | 'book',
  analysisType: string,
  params: GA4EventParams = {},
): void {
  trackEvent(`ai_analysis_${action}`, {
    analysis_type: analysisType,
    ...params,
  });
}
