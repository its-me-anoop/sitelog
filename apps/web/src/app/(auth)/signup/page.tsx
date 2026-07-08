import type { Metadata } from 'next';
import { getFirebaseReadiness } from '@/lib/firebase-status';
import { FirebaseNotConfiguredPanel } from '@/components/firebase-not-configured-panel';
import { SignupForm } from './signup-form';

export const metadata: Metadata = { title: 'Sign up — SiteLog' };

export default function SignupPage() {
  const readiness = getFirebaseReadiness();
  if (!readiness.ready) {
    return (
      <FirebaseNotConfiguredPanel
        adminConfigured={readiness.adminConfigured}
        clientConfigured={readiness.clientConfigured}
      />
    );
  }
  return <SignupForm />;
}
