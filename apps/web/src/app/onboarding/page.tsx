import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { getFirebaseReadiness } from '@/lib/firebase-status';
import { FirebaseNotConfiguredPanel } from '@/components/firebase-not-configured-panel';
import { getCompositionRoot } from '@/lib/composition-root';
import { userOrgsCollection } from '@sitelog/firebase-adapter';
import { OnboardingWizard } from './onboarding-wizard';

export const metadata: Metadata = { title: 'Set up your organisation — SiteLog' };

export default async function OnboardingPage() {
  const readiness = getFirebaseReadiness();
  if (!readiness.ready) {
    return (
      <FirebaseNotConfiguredPanel
        adminConfigured={readiness.adminConfigured}
        clientConfigured={readiness.clientConfigured}
      />
    );
  }

  const actor = await getSession();
  if (!actor) {
    redirect('/login');
  }
  if (!actor.emailVerified) {
    redirect('/verify-email');
  }

  const { db } = getCompositionRoot();
  const orgsSnap = await userOrgsCollection(db, actor.uid).limit(1).get();
  const firstOrg = orgsSnap.docs[0];
  if (firstOrg) {
    redirect(`/org/${firstOrg.id}`);
  }

  return (
    <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center px-6 py-16">
      <OnboardingWizard />
    </div>
  );
}
