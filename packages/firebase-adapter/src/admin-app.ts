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
  constructor(message?: string) {
    super(
      message ??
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

  const projectId = process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  if (isEmulatorMode()) {
    app = initializeApp({ projectId: projectId ?? 'sitelog-emulator' });
    return app;
  }

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (serviceAccountJson) {
    // Google's downloaded key file uses snake_case (project_id, client_email,
    // private_key); accept that raw format as well as camelCase, since the
    // docs tell people to paste the file verbatim.
    const raw = JSON.parse(serviceAccountJson) as Record<string, string | undefined>;
    const saProjectId = raw.project_id ?? raw.projectId;
    const clientEmail = raw.client_email ?? raw.clientEmail;
    const privateKey = raw.private_key ?? raw.privateKey;
    if (!saProjectId || !clientEmail || !privateKey) {
      throw new FirebaseAdminNotConfiguredError(
        'FIREBASE_SERVICE_ACCOUNT is set but is missing project_id, client_email, or private_key.',
      );
    }
    app = initializeApp({
      credential: cert({
        projectId: saProjectId,
        clientEmail,
        // Some env stores keep literal "\n" — restore real newlines.
        privateKey: privateKey.replace(/\\n/g, '\n'),
      }),
      projectId: saProjectId,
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
  try {
    firestore.settings({ ignoreUndefinedProperties: true });
  } catch {
    // settings() throws if already applied. Bundlers can instantiate this
    // module more than once (per chunk), but getFirestore(app) returns the
    // same underlying instance — the settings from the first instantiation
    // are already in force, so this is safe to swallow.
  }
  return firestore;
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}
