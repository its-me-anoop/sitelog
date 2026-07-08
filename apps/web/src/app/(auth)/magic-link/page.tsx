import type { Metadata } from 'next';
import { getFirebaseReadiness } from '@/lib/firebase-status';
import { FirebaseNotConfiguredPanel } from '@/components/firebase-not-configured-panel';
import { MagicLinkCompletion } from './magic-link-completion';

export const metadata: Metadata = { title: 'Signing you in — SiteLog' };

export default function MagicLinkPage() {
  const readiness = getFirebaseReadiness();
  if (!readiness.ready) {
    return (
      <FirebaseNotConfiguredPanel
        adminConfigured={readiness.adminConfigured}
        clientConfigured={readiness.clientConfigured}
      />
    );
  }
  return <MagicLinkCompletion />;
}
