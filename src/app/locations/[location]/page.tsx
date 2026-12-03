// app/locations/[location]/page.tsx
// Legacy URL family. The live location pages are /{location} and
// /{location}/{service} (app/[first]/...). Kept only so old links and
// indexed URLs resolve with a permanent redirect.
import { permanentRedirect } from 'next/navigation';

export default async function LegacyLocationRedirect({
  params,
}: {
  params: Promise<{ location: string }>;
}) {
  const { location } = await params;
  permanentRedirect(`/${location}`);
}
