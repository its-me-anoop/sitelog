import type { AuditEvent } from '../../domain/audit-event.js';
import type { ChainState } from '../../audit/hash-chain.js';

/**
 * ADR-3: the per-site sequence counter is read/written as its own document,
 * not as fields on the `Site` document — kept here as a distinct method
 * pair so an implementation can honour that without coupling to
 * `SiteRepository`.
 *
 * `orgId` is threaded through every method alongside `siteId`, matching
 * every sibling repository in this file (`SiteRepository.getById(orgId,
 * siteId)`, etc.) — ARCHITECTURE.md §4's collection path is
 * `organisations/{orgId}/sites/{siteId}/auditEvents/{paddedSeq}`, which is
 * not addressable from `siteId` alone. Added by @sitelog/firebase-adapter's
 * author (apps/web build) as a minimal, blocking fix: the original
 * single-parameter signature made a faithful Firestore implementation of
 * this port impossible under the documented schema.
 */
export interface AuditEventRepository {
  getChainState(orgId: string, siteId: string): Promise<ChainState>;

  /** Appends `event` and persists `nextState` atomically (AUD-4: this must
   * happen in the same transaction as the state change the event describes). */
  append(orgId: string, siteId: string, event: AuditEvent, nextState: ChainState): Promise<void>;

  listBySeqRange(
    orgId: string,
    siteId: string,
    fromSeq: number,
    toSeq: number,
  ): Promise<AuditEvent[]>;
}
