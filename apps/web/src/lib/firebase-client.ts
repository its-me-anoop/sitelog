'use client';

import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

/**
 * Browser Firebase SDK — Auth only (ARCHITECTURE.md §2: client components
 * may only reach the Firebase client SDK for auth; every read/write of
 * domain data goes through the server). Lazily constructed so importing
 * this module never throws — env vars are read only when a caller actually
 * needs a Firebase handle, letting pages with no Firebase project
 * configured render a guidance panel instead of crashing at import time.
 */

export class FirebaseClientNotConfiguredError extends Error {
  constructor() {
    super(
      "Firebase client SDK is not configured. Copy apps/web/.env.example to .env.local and fill in your Firebase project's web app config.",
    );
  }
}

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  );
}

let app: FirebaseApp | undefined;

function getFirebaseApp(): FirebaseApp {
  if (app) {
    return app;
  }
  if (!isFirebaseClientConfigured()) {
    throw new FirebaseClientNotConfiguredError();
  }
  const existing = getApps();
  if (existing.length > 0 && existing[0]) {
    app = existing[0];
    return app;
  }
  app = initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  });
  return app;
}

let auth: Auth | undefined;

export function getFirebaseAuth(): Auth {
  if (auth) {
    return auth;
  }
  auth = getAuth(getFirebaseApp());
  return auth;
}
