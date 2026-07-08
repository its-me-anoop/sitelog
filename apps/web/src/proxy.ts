import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/session-cookie-name';

/**
 * Coarse auth gate for the authenticated app shell (ARCHITECTURE.md §5).
 * Next 16 renamed `middleware.ts` to `proxy.ts` and defaults it to the
 * Node.js runtime (not Edge) — see the migration note in this task's final
 * summary. This is a *courtesy* redirect only: every server action and
 * page still calls `getSession()`/`authorize()` itself (see
 * src/lib/session.ts, src/lib/authorize.ts) and is the actual enforcement
 * point, per Next's own guidance not to rely on proxy alone for auth.
 *
 * This only checks *presence* of the cookie, not its validity — verifying
 * a Firebase session cookie requires the Admin SDK, which needs Firestore
 * network access; doing that on every matched request here would be a
 * needless round trip on top of the one every page already performs via
 * `getSession()`. An absent cookie is enough to redirect unauthenticated
 * users away from the app shell without a network call.
 */
export function proxy(request: NextRequest) {
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!hasSession) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/onboarding/:path*', '/org/:path*'],
};
