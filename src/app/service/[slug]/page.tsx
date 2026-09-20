import type { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';
import { getServiceBySlug, getAllServiceSlugs } from '@/lib/services/service-mapper';

function slugifyCategory(category: string): string {
  return category
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function generateStaticParams() {
  return getAllServiceSlugs().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  if (!service) {
    return {
      title: 'Service Not Found | Kritika Salon Patna',
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `${service.title} | Kritika Ladies Beauty Parlour Patna`,
    robots: { index: false, follow: true },
  };
}

export default async function ServicePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  if (!service) permanentRedirect('/');

  const categorySlug = service.category
  ? slugifyCategory(service.category)
  : 'services';

permanentRedirect(`/${categorySlug}/${service.slug}`);
}
