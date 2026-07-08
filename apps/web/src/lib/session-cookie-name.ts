/** Shared between src/lib/session.ts (server-only) and src/proxy.ts (which
 * cannot import "server-only" code) — kept as its own file so the cookie
 * name has exactly one definition. */
export const SESSION_COOKIE_NAME = 'sitelog_session';
