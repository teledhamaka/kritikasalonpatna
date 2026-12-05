// src/app/gallery/page.tsx
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { BUSINESS, SITE_URL, whatsappLink } from '@/lib/site';
import { ROUTES } from '@/constants/Routes';

const TITLE = `Beauty Gallery | ${BUSINESS.name}, Patna`;
const DESCRIPTION =
  'Hair, nail, skin and makeup looks from the services at Kritika Ladies Beauty Parlour, Bhootnath Road, Patna. Ask us on WhatsApp for examples of the look you want.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/gallery` },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/gallery`,
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: '/images/makeup/complete_bridal_package.webp', alt: 'Bridal makeup package at Kritika Ladies Beauty Parlour, Patna' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/images/makeup/complete_bridal_package.webp'],
  },
};

// Every picture has its own alt text and links to the matching service page.
// To show real client work, replace `src` with your own photographs (with the client's consent)
// and keep the group, alt and href fields.
const ITEMS = [
  { group: 'Hair', src: '/images/hair/hair_spa.webp', alt: 'Hair spa service at Kritika Ladies Beauty Parlour, Patna', href: ROUTES.HAIR },
  { group: 'Hair', src: '/images/hair/nano_plastia.webp', alt: 'Nanoplastia hair smoothening service, Patna', href: ROUTES.HAIR },
  { group: 'Nails', src: '/images/nails/bridal_luxury_nail.webp', alt: 'Bridal luxury nail art design, Patna', href: ROUTES.NAIL },
  { group: 'Skin', src: '/images/skin/hydrafacial.webp', alt: 'Hydra facial service for glowing skin, Patna', href: ROUTES.SKIN },
  { group: 'Makeup', src: '/images/makeup/matte_hd_makeup.webp', alt: 'Matte HD makeup look, Patna', href: ROUTES.MAKEUP },
  { group: 'Bridal', src: '/images/makeup/complete_bridal_package.webp', alt: 'Complete bridal makeup package, Patna', href: ROUTES.BRIDAL },
] as const;

export default function GalleryPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-10 pb-24">
      <h1 className="text-3xl font-bold text-gray-900 text-center">Beauty Gallery</h1>
      <p className="text-center text-gray-600 mt-2 max-w-2xl mx-auto">
        A look at the hair, nail, skin and makeup services we offer. Tap a picture to see the matching services and prices.
      </p>

      <ul className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-8">
        {ITEMS.map(item => (
          <li key={item.src}>
            <Link href={item.href} className="group block">
              <div className="relative aspect-square overflow-hidden rounded-2xl bg-pink-50">
                <Image
                  src={item.src}
                  alt={item.alt}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  sizes="(max-width:768px) 50vw, 33vw"
                />
              </div>
              <span className="mt-2 block text-center text-sm font-medium text-gray-700">{item.group}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-10 rounded-2xl bg-pink-50 p-6 text-center">
        <p className="text-gray-700">Want to see examples of a particular look before you book?</p>
        <a
          href={whatsappLink('Hi! I would like to see examples of the look I want. Can you share some?')}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block rounded-full bg-green-600 px-6 py-3 font-semibold text-white hover:bg-green-700"
        >
          Ask on WhatsApp
        </a>
      </div>
    </div>
  );
}
