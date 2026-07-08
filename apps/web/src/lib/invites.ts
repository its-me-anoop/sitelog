import type { Invite } from '@sitelog/core';

/** Kept as its own tiny helper (rather than inline `Date.now()` in a
 * component body) so the impure clock read happens in a plain function,
 * not inside a Server Component's render body. */
export function isInviteExpired(invite: Invite): boolean {
  return invite.expiresAt.getTime() < Date.now();
}
