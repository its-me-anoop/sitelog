import { getApps, initializeApp, cert, applicationDefault, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getAuth, type Auth } from 'firebase-admin/auth';

/**
 * Admin SDK singleton (server-only). Lazily initialised on first use, never
 * at module-import time — apps/web must be able to build and render pages
 * with zero env vars configured (see ARCHITECTURE.md §5, task item 7), and
 * eagerly constructing the Admin App at import time would crash that build.
 *
 * Credential resolution order, matching apps/web/.env.example:
 *   1. `FIREBASE_SERVICE_ACCOUNT` — a JSON service-account key, as a string
 *      (the usual shape for Vercel env vars, which don't support files).
 *   2. `GOOGLE_APPLICATION_CREDENTIALS` — a file path, resolved by
 *      `applicationDefault()` (local dev / GCP-hosted runtimes).
 *   3. Emulator mode — `FIRESTORE_EMULATOR_HOST` / `FIREBASE_AUTH_EMULATOR_HOST`
 *      set: any project id will do, the Admin SDK's emulator client picks up
 *      the emulator host from those env vars automatically.
 */

export class FirebaseAdminNotConfiguredError extends Error {
  constructor() {
    super(
      'Firebase Admin SDK is not configured. Set FIREBASE_SERVICE_ACCOUNT (JSON) or ' +
        'GOOGLE_APPLICATION_CREDENTIALS, or point FIRESTORE_EMULATOR_HOST / ' +
        'FIREBASE_AUTH_EMULATOR_HOST at a running emulator. See apps/web/.env.example.',
    );
  }
}

let app: App | undefined;

function isEmulatorMode(): boolean {
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);
}

function isConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      isEmulatorMode() ||
      (process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
  );
}

/** Whether the environment has enough configuration to initialise the Admin
 * SDK. Used by apps/web to render a "Firebase not configured" guidance panel
 * instead of crashing when pages are rendered with no env vars set. */
export function isFirebaseAdminConfigured(): boolean {
  return isConfigured();
}

export function getAdminApp(): App {
  if (app) {
    return app;
  }

  if (!isConfigured()) {
    throw new FirebaseAdminNotConfiguredError();
  }

  const existing = getApps();
  if (existing.length > 0 && existing[0]) {
    app = existing[0];
    return app;
  }

  const projectId = (process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);

  if (isEmulatorMode()) {
    app = initializeApp({ projectId: projectId ?? 'sitelog-emulator' });
    return app;
  }

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (serviceAccountJson) {
    const serviceAccount = JSON.parse(serviceAccountJson) as {
      projectId: string;
      clientEmail: string;
      privateKey: string;
    };
    app = initializeApp({
      credential: cert({
        projectId: serviceAccount.projectId,
        clientEmail: serviceAccount.clientEmail,
        // Vercel env vars store literal "\n" — restore real newlines.
        privateKey: serviceAccount.privateKey.replace(/\\n/g, '\n'),
      }),
      projectId: serviceAccount.projectId,
    });
    return app;
  }

  app = projectId
    ? initializeApp({ credential: applicationDefault(), projectId })
    : initializeApp({ credential: applicationDefault() });
  return app;
}

let firestore: Firestore | undefined;

export function getAdminFirestore(): Firestore {
  if (firestore) {
    return firestore;
  }
  firestore = getFirestore(getAdminApp());
  firestore.settings({ ignoreUndefinedProperties: true });
  return firestore;
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}
