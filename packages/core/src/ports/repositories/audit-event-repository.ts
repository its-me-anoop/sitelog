import type { AuditEvent } from '../../domain/audit-event.js';
import type { ChainState } from '../../audit/hash-chain.js';

/**
 * ADR-3: the per-site sequence counter is read/written as its own document,
 * not as fields on the `Site` document — kept here as a distinct method
 * pair so an implementation can honour that without coupling to
 * `SiteRepository`.
 */
export interface AuditEventRepository {
  getChainState(siteId: string): Promise<ChainState>;

  /** Appends `event` and persists `nextState` atomically (AUD-4: this must
   * happen in the same transaction as the state change the event describes). */
  append(siteId: string, event: AuditEvent, nextState: ChainState): Promise<void>;

  listBySeqRange(siteId: string, fromSeq: number, toSeq: number): Promise<AuditEvent[]>;
}
