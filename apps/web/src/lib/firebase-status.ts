import 'server-only';
import { isFirebaseAdminConfigured } from '@sitelog/firebase-adapter';

/**
 * Server-side readiness check used by every page that needs Firebase
 * (auth pages, onboarding, the authenticated app shell). Lets those pages
 * render a "Firebase not configured" guidance panel instead of crashing
 * when the app is run with placeholder/empty env vars — e.g. so the
 * landing page keeps working before a Firebase project exists (task
 * requirement: "the app must BUILD with no env vars set").
 */
export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  );
}

export function getFirebaseReadiness(): {
  adminConfigured: boolean;
  clientConfigured: boolean;
  ready: boolean;
} {
  const adminConfigured = isFirebaseAdminConfigured();
  const clientConfigured = isFirebaseClientConfigured();
  return { adminConfigured, clientConfigured, ready: adminConfigured && clientConfigured };
}
