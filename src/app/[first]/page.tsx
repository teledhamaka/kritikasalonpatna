import type { Metadata } from 'next';
import Link from 'next/link';
import { permanentRedirect } from 'next/navigation';
import { MapPin, Phone } from 'lucide-react';
import { createServerClient } from '@/lib/supabase/server';
import { DISPLAY_PHONE, SITE_URL, TEL_URL } from '@/lib/site';

interface Props { params: Promise<{ first: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { first } = await params;
  const supabase = await createServerClient();
  const { data: location } = await supabase.from('locations').select('name, slug, description').eq('slug', first).single();
  if (!location) return { title: 'Not Found', robots: { index: false, follow: false } };
  return {
    title: `${location.name} Beauty Services | Kritika Ladies Beauty Parlour, Patna`,
    description: location.description || `Beauty services near ${location.name}, Patna from Kritika Ladies Beauty Parlour.`,
    alternates: { canonical: `${SITE_URL}/${location.slug}` },
    robots: { index: true, follow: true },
  };
}

export default async function LocationHubPage({ params }: Props) {
  const { first } = await params;
  const supabase = await createServerClient();
  const { data: location } = await supabase.from('locations').select('id, name, slug, landmark, description').eq('slug', first).single();
  if (!location) permanentRedirect('/');

  const { data: junctions } = await supabase
    .from('service_location_pages')
    .select('canonical_url, local_price, services(id, slug, title, image, short_description)')
    .eq('location_id', location.id)
    .eq('is_active', true);

  const services = (junctions ?? []).filter((j: any) => j.services?.slug);
  return (
    <div className="max-w-6xl mx-auto px-4 py-8 pb-24">
      <nav className="text-sm text-gray-500 mb-5"><Link href="/" className="hover:text-pink-600">Home</Link> <span aria-hidden>›</span> <span className="text-gray-800">{location.name}</span></nav>
      <header className="bg-white rounded-2xl border border-pink-100 p-6 mb-6">
        <div className="flex items-center gap-2 text-pink-600 text-sm font-semibold"><MapPin className="w-4 h-4" /> {location.landmark || location.name}, Patna</div>
        <h1 className="text-3xl font-bold text-gray-900 mt-2">Beauty Services Near {location.name}, Patna</h1>
        <p className="text-gray-600 mt-3 max-w-3xl">{location.description || `Explore available hair, nail, skin, makeup and beauty services at Kritika Ladies Beauty Parlour for customers around ${location.name}.`}</p>
        <a href={TEL_URL} className="inline-flex items-center gap-2 mt-5 bg-pink-600 text-white px-5 py-2.5 rounded-full font-semibold"><Phone className="w-4 h-4" /> Call {DISPLAY_PHONE}</a>
      </header>
      <section>
        <h2 className="text-xl font-bold text-gray-900 mb-4">Available Services in {location.name}</h2>
        {services.length === 0 ? <p className="text-gray-600">No location-specific services are currently published for this area.</p> :
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {services.map((j: any) => <Link key={`${j.services.id}-${j.canonical_url || ''}`} href={j.canonical_url || `/${location.slug}/${j.services.slug}`} className="bg-white border border-gray-100 rounded-xl p-4 hover:border-pink-300 transition-colors">
              <h3 className="font-semibold text-gray-900">{j.services.title} in {location.name}</h3>
              {j.services.short_description && <p className="text-sm text-gray-600 mt-1 line-clamp-2">{j.services.short_description}</p>}
              {j.local_price != null && <p className="text-pink-600 font-bold mt-2">₹{j.local_price}</p>}
            </Link>)}
          </div>}
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context':'https://schema.org','@type':'WebPage','url':`${SITE_URL}/${location.slug}`,'name':`Beauty Services Near ${location.name}, Patna`,'about':{'@type':'BeautySalon','name':'Kritika Ladies Beauty Parlour','url':SITE_URL}}) }} />
    </div>
  );
}
