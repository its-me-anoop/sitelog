import type { AuditEvent, AuditEventRepository, ChainState } from '@sitelog/core';
import type { Firestore } from 'firebase-admin/firestore';
import {
  paddedSeq,
  siteAuditChainStateDoc,
  siteAuditEventDoc,
  siteAuditEventsCollection,
} from './collections.js';
import {
  auditEventFromFirestore,
  auditEventToFirestore,
  type FirestoreAuditEvent,
} from './converters.js';

const GENESIS_STATE: ChainState = { lastSeq: 0, lastHash: null };

/**
 * Read-side/standalone implementation of `AuditEventRepository`. The
 * transactional append itself (mutation + audit event in one commit, AUD-4)
 * is `appendAuditEventInTransaction` in `transactional-write.ts` — this
 * class's `append()` is provided to satisfy the port contract (e.g. for a
 * one-off backfill) but production write paths always go through the
 * shared transactional helper, never through this method directly.
 */
export class FirestoreAuditEventRepository implements AuditEventRepository {
  constructor(private readonly db: Firestore) {}

  async getChainState(orgId: string, siteId: string): Promise<ChainState> {
    const snap = await siteAuditChainStateDoc(this.db, orgId, siteId).get();
    if (!snap.exists) {
      return GENESIS_STATE;
    }
    return snap.data() as ChainState;
  }

  async append(
    orgId: string,
    siteId: string,
    event: AuditEvent,
    nextState: ChainState,
  ): Promise<void> {
    await this.db.runTransaction(async (tx) => {
      tx.set(siteAuditEventDoc(this.db, orgId, siteId, event.seq), auditEventToFirestore(event));
      tx.set(siteAuditChainStateDoc(this.db, orgId, siteId), nextState);
    });
  }

  async listBySeqRange(
    orgId: string,
    siteId: string,
    fromSeq: number,
    toSeq: number,
  ): Promise<AuditEvent[]> {
    if (toSeq < fromSeq) {
      return [];
    }
    const refs = Array.from({ length: toSeq - fromSeq + 1 }, (_, i) =>
      siteAuditEventDoc(this.db, orgId, siteId, fromSeq + i),
    );
    const snaps = await this.db.getAll(...refs);
    return snaps
      .filter((snap) => snap.exists)
      .map((snap) => auditEventFromFirestore(snap.data() as FirestoreAuditEvent))
      .sort((a, b) => a.seq - b.seq);
  }
}

export { paddedSeq };
export { siteAuditEventsCollection };
