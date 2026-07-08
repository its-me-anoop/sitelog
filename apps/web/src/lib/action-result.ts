/**
 * Every server action returns this shape rather than throwing across the
 * server/client boundary or silently no-opping — RBAC-9 requires a missing
 * permission to surface as a typed result the UI can render, never a
 * silent failure.
 */
export type ActionErrorCode =
  | 'unauthenticated'
  | 'email-not-verified'
  | 'no-membership'
  | 'forbidden'
  | 'not-found'
  | 'invalid-input'
  | 'owner-role-immutable'
  | 'stripe-not-configured'
  | 'unexpected';

export type ActionResult<T> =
  { ok: true; data: T } | { ok: false; error: { code: ActionErrorCode; message: string } };

export function actionOk<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function actionError<T = never>(code: ActionErrorCode, message: string): ActionResult<T> {
  return { ok: false, error: { code, message } };
}
