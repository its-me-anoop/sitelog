import 'server-only';
import { cookies } from 'next/headers';
import { getAdminAuth } from '@sitelog/firebase-adapter';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { SESSION_COOKIE_NAME } from './session-cookie-name';

/**
 * Session cookie mint/verify (ARCHITECTURE.md §5). Every Server Component,
 * Server Action and Route Handler reads this cookie and trusts nothing
 * else as an identity source — no client-asserted uid is ever accepted on
 * the write path.
 */

export { SESSION_COOKIE_NAME };

/** NFR-5: 12h absolute expiry. */
const SESSION_EXPIRES_IN_MS = 12 * 60 * 60 * 1000;

/** ARCHITECTURE.md §5's "pragmatic approximation" of idle expiry: reissue a
 * fresh 12h cookie once the current one is older than 1h, using the
 * session cookie's own `iat` claim (embedded by the Admin SDK at mint time)
 * rather than a hand-rolled claim. */
const REISSUE_AFTER_MS = 60 * 60 * 1000;

export async function mintSessionCookie(
  idToken: string,
): Promise<{ cookie: string; expiresInMs: number }> {
  const cookie = await getAdminAuth().createSessionCookie(idToken, {
    expiresIn: SESSION_EXPIRES_IN_MS,
  });
  return { cookie, expiresInMs: SESSION_EXPIRES_IN_MS };
}

export async function setSessionCookie(cookieValue: string, expiresInMs: number): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(expiresInMs / 1000),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export interface Actor {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  decoded: DecodedIdToken;
}

/** Verifies the session cookie for the current request. Returns `null` if
 * there is no cookie, it's expired, or it's been revoked (e.g. after a
 * security-sensitive role change) — callers redirect to `/login`. */
export async function getSession(): Promise<Actor | null> {
  const store = await cookies();
  const cookie = store.get(SESSION_COOKIE_NAME)?.value;
  if (!cookie) {
    return null;
  }
  try {
    const decoded = await getAdminAuth().verifySessionCookie(cookie, true);
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      emailVerified: decoded.email_verified ?? false,
      decoded,
    };
  } catch {
    return null;
  }
}

/** Whether the current session cookie is old enough that `proxy.ts` should
 * mint a fresh one from the still-valid underlying refresh token. */
export function shouldReissue(decoded: DecodedIdToken): boolean {
  const issuedAtMs = decoded.iat * 1000;
  return Date.now() - issuedAtMs > REISSUE_AFTER_MS;
}

export async function revokeSessions(uid: string): Promise<void> {
  await getAdminAuth().revokeRefreshTokens(uid);
}
