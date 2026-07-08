import {
  appendAuditEvent,
  type AuditEvent,
  type AuditEventActor,
  type AuditEventType,
  type ChainState,
  type Clock,
  type HashingPort,
  type JsonRecord,
} from '@sitelog/core';
import type { DocumentReference, Firestore, Transaction } from 'firebase-admin/firestore';
import {
  ORG_LEVEL_CHAIN_SCOPE_ID,
  orgAuditChainStateDoc,
  orgAuditEventDoc,
  siteAuditChainStateDoc,
  siteAuditEventDoc,
} from './collections.js';
import { auditEventToFirestore } from './converters.js';

const GENESIS_STATE: ChainState = { lastSeq: 0, lastHash: null };

/** The event-shaped part of a write — everything the caller needs to
 * describe about the audit entry; `siteId`/`seq`/`hash`/`prevHash` are
 * filled in by this helper, not the caller (SRP: callers describe *what*
 * happened, this module owns *how* it gets sequenced and hashed). */
export interface AuditedEventDescription {
  type: AuditEventType;
  actor: AuditEventActor;
  payload: JsonRecord;
  description: string;
}

export interface AuditedTransactionBuildResult<T> {
  /** Value returned to the caller of `run*AuditedTransaction` once the
   * transaction commits. */
  result: T;
  event: AuditedEventDescription;
}

export interface AuditedTransactionDeps {
  db: Firestore;
  hashing: HashingPort;
  clock: Clock;
}

/**
 * The write-path helper from ARCHITECTURE.md §6: verify → mutate → audit
 * append, all inside one Firestore transaction, so AUD-4 ("an entry save
 * that fails to write its audit event rolls back entirely") holds
 * structurally rather than by convention. Permission checks happen
 * *before* this is called (see apps/web/src/lib/authorize.ts) — this
 * helper's job starts at "the mutation is authorized, now commit it".
 *
 * `build` receives the transaction (so it can `tx.get`/`tx.set` whatever
 * domain documents it needs), the current chain state, and the single
 * `Date` captured for this attempt (re-captured on every Firestore retry,
 * per ARCHITECTURE.md §6's "serverTimestamp() vs. hash-chain tension"
 * resolution) — and must return the domain result plus the audit event to
 * append. This function does not call `tx.set` on the domain documents
 * itself; that stays the caller's responsibility so this module has
 * exactly one job (sequencing + hashing + committing the audit event).
 */
async function runAuditedTransaction<T>(
  deps: AuditedTransactionDeps,
  chainStateRef: DocumentReference,
  eventDocRef: (seq: number) => DocumentReference,
  scopeId: string,
  build: (
    tx: Transaction,
    chainState: ChainState,
    timestamp: Date,
  ) => Promise<AuditedTransactionBuildResult<T>>,
): Promise<T> {
  return deps.db.runTransaction(async (tx) => {
    const timestamp = deps.clock.now();
    const stateSnap = await tx.get(chainStateRef);
    const chainState = stateSnap.exists ? (stateSnap.data() as ChainState) : GENESIS_STATE;

    const { result, event: eventDescription } = await build(tx, chainState, timestamp);

    const { event, nextState } = await appendAuditEvent(deps.hashing, scopeId, chainState, {
      type: eventDescription.type,
      actor: eventDescription.actor,
      payload: eventDescription.payload,
      timestamp,
      description: eventDescription.description,
    });

    tx.set(eventDocRef(event.seq), auditEventToFirestore(event satisfies AuditEvent));
    tx.set(chainStateRef, nextState);

    return result;
  });
}

/** Site-scoped audited transaction — the common case (site.created,
 * checks, schedules, etc. in later milestones). */
export function runSiteAuditedTransaction<T>(
  deps: AuditedTransactionDeps,
  orgId: string,
  siteId: string,
  build: (
    tx: Transaction,
    chainState: ChainState,
    timestamp: Date,
  ) => Promise<AuditedTransactionBuildResult<T>>,
): Promise<T> {
  return runAuditedTransaction(
    deps,
    siteAuditChainStateDoc(deps.db, orgId, siteId),
    (seq) => siteAuditEventDoc(deps.db, orgId, siteId, seq),
    siteId,
    build,
  );
}

/**
 * Org-scoped audited transaction — used for org-level events that have no
 * natural site (currently only `auth.login`/`auth.login_failed`, plus
 * membership/invite/permission events which are also org-scoped, not
 * site-scoped). See `collections.ts`'s `ORG_LEVEL_CHAIN_SCOPE_ID` doc
 * comment for why this chain exists even though ARCHITECTURE.md §4 only
 * specifies a per-site chain.
 */
export function runOrgAuditedTransaction<T>(
  deps: AuditedTransactionDeps,
  orgId: string,
  build: (
    tx: Transaction,
    chainState: ChainState,
    timestamp: Date,
  ) => Promise<AuditedTransactionBuildResult<T>>,
): Promise<T> {
  return runAuditedTransaction(
    deps,
    orgAuditChainStateDoc(deps.db, orgId),
    (seq) => orgAuditEventDoc(deps.db, orgId, seq),
    ORG_LEVEL_CHAIN_SCOPE_ID,
    build,
  );
}
