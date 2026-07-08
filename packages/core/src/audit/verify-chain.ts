import type { HashingPort } from '../ports/hashing.js';
import type { AuditEvent } from '../domain/audit-event.js';
import { computeEventHash } from './hash-chain.js';

export type ChainVerificationResult = { intact: true } | { intact: false; brokenAtSeq: number };

/**
 * ARCHITECTURE.md §7: a pure function taking an ordered array of stored
 * events and recomputing each hash from its `(prevHash, canonicalPayload)`.
 * Checks, per event in array order:
 *   1. `seq` is exactly one greater than the running expected sequence
 *      (catches deletions and reordering — a gap or an out-of-order event
 *      both fail this check before any hash is even recomputed).
 *   2. `prevHash` matches the previous event's recomputed hash (`null` only
 *      permitted for the first event in the array).
 *   3. The stored `hash` matches the recomputed hash of this event's
 *      canonical payload (catches tampering with any hashed field: `type`,
 *      `actor`, `payload`, `timestamp`, `seq`, or `prevHash` itself).
 *
 * `brokenAtSeq` is the expected sequence number at the point of the first
 * failure — for tampering that's the tampered event's own seq; for a
 * deletion it's the seq of the missing link; for a reorder it's the seq at
 * which the array's actual order first diverges from the expected order.
 */
export async function verifyChain(
  hashing: HashingPort,
  events: readonly AuditEvent[],
): Promise<ChainVerificationResult> {
  let expectedSeq = 1;
  let expectedPrevHash: string | null = null;

  for (const event of events) {
    if (event.seq !== expectedSeq) {
      return { intact: false, brokenAtSeq: expectedSeq };
    }

    if (event.prevHash !== expectedPrevHash) {
      return { intact: false, brokenAtSeq: expectedSeq };
    }

    const recomputedHash = await computeEventHash(hashing, {
      prevHash: event.prevHash,
      seq: event.seq,
      type: event.type,
      actor: event.actor,
      payload: event.payload,
      timestampIso: event.timestamp.toISOString(),
    });

    if (recomputedHash !== event.hash) {
      return { intact: false, brokenAtSeq: expectedSeq };
    }

    expectedSeq += 1;
    expectedPrevHash = event.hash;
  }

  return { intact: true };
}
