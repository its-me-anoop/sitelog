import type { Metadata } from 'next';
import { getFirebaseReadiness } from '@/lib/firebase-status';
import { FirebaseNotConfiguredPanel } from '@/components/firebase-not-configured-panel';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in — SiteLog' };

export default function LoginPage() {
  const readiness = getFirebaseReadiness();
  if (!readiness.ready) {
    return (
      <FirebaseNotConfiguredPanel
        adminConfigured={readiness.adminConfigured}
        clientConfigured={readiness.clientConfigured}
      />
    );
  }
  return <LoginForm />;
}
