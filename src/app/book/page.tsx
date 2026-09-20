// Legacy /book URL — permanently consolidated into the canonical /booking route.
import { permanentRedirect } from 'next/navigation';

export default function LegacyBookPage() {
  permanentRedirect('/booking');
}
