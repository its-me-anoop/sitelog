import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  FirebaseAdminNotConfiguredError,
  getAdminApp,
  isFirebaseAdminConfigured,
} from '../src/admin-app.js';

const ENV_KEYS = [
  'FIREBASE_SERVICE_ACCOUNT',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'FIREBASE_PROJECT_ID',
  'FIRESTORE_EMULATOR_HOST',
  'FIREBASE_AUTH_EMULATOR_HOST',
] as const;

describe('admin-app configuration detection', () => {
  const original: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      original[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (original[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = original[key];
      }
    }
  });

  it('reports not configured when no env vars are set (apps/web must build with placeholders)', () => {
    expect(isFirebaseAdminConfigured()).toBe(false);
  });

  it('throws a typed error rather than an opaque SDK error when unconfigured', () => {
    expect(() => getAdminApp()).toThrow(FirebaseAdminNotConfiguredError);
  });

  it('reports configured once an emulator host is set', () => {
    process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080';
    expect(isFirebaseAdminConfigured()).toBe(true);
  });
});
