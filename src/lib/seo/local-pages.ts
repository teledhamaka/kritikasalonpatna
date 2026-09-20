export interface LocalHub { slug: string; name: string; intro: string; landmarks: string[]; }
export interface LocalServicePage { area: string; service: string; title: string; description: string; }

export const LOCAL_HUBS: LocalHub[] = [
  { slug: 'bhootnath-road', name: 'Bhootnath Road', intro: 'Kritika Ladies Beauty Parlour is on Bhootnath Road, BH Colony, Patna, close to Bhootnath Metro.', landmarks: ['Bhootnath Metro Station', 'Bazar Samiti', 'Zero Mile', 'Patna Bypass'] },
  { slug: 'kankarbagh', name: 'Kankarbagh', intro: 'Beauty, hair, nail and makeup services for clients coming from Kankarbagh and nearby Patna neighbourhoods.', landmarks: ['Kankarbagh', 'Khemnichak', 'Bahadurpur Housing Colony'] },
  { slug: 'bahadurpur', name: 'Bahadurpur', intro: 'Beauty services for Bahadurpur and nearby residential areas, with the salon located on Bhootnath Road.', landmarks: ['Bahadurpur Housing Colony', 'Bhootnath Road', 'Bhootnath Metro'] },
];

const SERVICES = [
  ['hair-spa', 'Hair Spa'], ['haircut', 'Haircut'], ['hair-coloring', 'Hair Coloring'], ['keratin', 'Keratin Hair Service'], ['hair-styling', 'Hair Styling'],
  ['nail-art', 'Nail Art'], ['gel-nails', 'Gel Nails'], ['manicure', 'Manicure'], ['pedicure', 'Pedicure'], ['nail-extensions', 'Nail Extensions'],
  ['facial', 'Facial'], ['skin-care', 'Skin Care'], ['cleanup', 'Cleanup'], ['de-tan', 'De-Tan Care'], ['glow-facial', 'Glow Facial'],
  ['party-makeup', 'Party Makeup'], ['airbrush-makeup', 'Airbrush Makeup'], ['hd-makeup', 'HD Makeup'], ['eye-makeup', 'Eye Makeup'], ['makeup', 'Makeup Services'],
];

export const LOCAL_SERVICE_PAGES: LocalServicePage[] = LOCAL_HUBS.flatMap(hub => SERVICES.map(([service, label]) => ({
  area: hub.slug, service, title: `${label} near ${hub.name}, Patna | ${'Kritika Ladies Beauty Parlour'}`,
  description: `${label} services for women near ${hub.name}, Patna. Visit Kritika Ladies Beauty Parlour on Bhootnath Road for pricing, availability and booking.`,
})));

export function getLocalHub(slug: string) { return LOCAL_HUBS.find(x => x.slug === slug); }
export function getLocalService(area: string, service: string) { return LOCAL_SERVICE_PAGES.find(x => x.area === area && x.service === service); }
