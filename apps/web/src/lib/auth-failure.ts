import { actionError, type ActionResult } from './action-result';

/** Shared mapping from `authorize()`'s failure reasons to the typed
 * `ActionResult` every server action returns (RBAC-9: never a silent
 * no-op). Kept as one function so every action's 403/401 messaging stays
 * consistent. */
export function mapAuthFailure<T = never>(
  reason: 'unauthenticated' | 'no-membership' | 'forbidden',
): ActionResult<T> {
  switch (reason) {
    case 'unauthenticated':
      return actionError('unauthenticated', 'Sign in to continue.');
    case 'no-membership':
      return actionError('no-membership', "You're not a member of this organisation.");
    case 'forbidden':
      return actionError('forbidden', "You don't have permission to do that.");
  }
}
