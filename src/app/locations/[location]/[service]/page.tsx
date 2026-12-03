// app/locations/[location]/[service]/page.tsx
// Legacy URL family (see ../page.tsx). Redirects to the location hub because
// the static service slugs used here never matched the live service slugs.
import { permanentRedirect } from 'next/navigation';

export default async function LegacyLocationServiceRedirect({
  params,
}: {
  params: Promise<{ location: string; service: string }>;
}) {
  const { location } = await params;
  permanentRedirect(`/${location}`);
}
