// Legacy /forget-password URL — consolidated into /forgot-password.
import { permanentRedirect } from 'next/navigation';

export default function LegacyForgetPasswordPage() {
  permanentRedirect('/forgot-password');
}
