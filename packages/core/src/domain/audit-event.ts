import type { JsonRecord } from '../audit/canonical-json.js';

/** AUD-7: system-originated events (e.g. scheduler marking an instance
 * missed) are attributed to "system" and are subject to the same chain. */
export type AuditActorKind = 'user' | 'guest' | 'system';

export interface AuditEventActor {
  kind: AuditActorKind;
  id: string | null;
  name: string;
}

/**
 * AUD-2's launch set. Kept as an open union (via the `string & {}` idiom) so
 * new event types can be added anywhere in the codebase without touching
 * `hash-chain.ts` or `verify-chain.ts`, which only operate on canonical
 * bytes (OCP, ARCHITECTURE.md §3).
 */
export type AuditEventType =
  | 'check.completed'
  | 'exception.raised'
  | 'corrective.recorded'
  | 'corrective.resolved'
  | 'entry.amended'
  | 'instance.missed'
  | 'instance.waived'
  | 'schedule.created'
  | 'schedule.changed'
  | 'permission.changed'
  | 'user.invited'
  | 'user.role_changed'
  | 'guest_link.created'
  | 'guest_link.accessed'
  | 'guest_link.revoked'
  | 'pack.exported'
  | 'auth.login'
  | 'auth.login_failed'
  | 'note.added'
  | 'site.created'
  | 'site.retired'
  | (string & Record<never, never>);

/**
 * A fully-formed, stored audit event — the Firestore document shape minus
 * the `paddedSeq` document-id detail (ARCHITECTURE.md §4).
 */
export interface AuditEvent {
  siteId: string;
  seq: number;
  type: AuditEventType;
  actor: AuditEventActor;
  payload: JsonRecord;
  /** `null` only for seq 1 (genesis). */
  prevHash: string | null;
  hash: string;
  timestamp: Date;
  /** Human-readable, NOT part of the hashed content. */
  description: string;
}
