import type { HashingPort } from '../ports/hashing.js';
import type { AuditEvent, AuditEventActor, AuditEventType } from '../domain/audit-event.js';
import {
  canonicalJson,
  type AuditEventCanonicalPayload,
  type JsonRecord,
  type JsonValue,
} from './canonical-json.js';

/** Literal substituted for a missing previous hash, per ARCHITECTURE.md §7,
 * so seq 1 is still deterministically verifiable and distinguishable from a
 * chain that starts mid-sequence. */
export const GENESIS_MARKER = 'GENESIS';

export interface ChainState {
  lastSeq: number;
  lastHash: string | null;
}

export interface ComputeEventHashInput {
  prevHash: string | null;
  seq: number;
  type: AuditEventType;
  actor: AuditEventActor;
  payload: JsonRecord;
  /** ISO-8601 UTC millisecond string. */
  timestampIso: string;
}

/** `buildCanonicalPayload` from ARCHITECTURE.md §6 — constructs the fixed,
 * explicit field whitelist that gets hashed. `description` never appears
 * here even if present on the caller's input. */
export function buildCanonicalPayload(input: ComputeEventHashInput): AuditEventCanonicalPayload {
  return {
    seq: input.seq,
    type: input.type,
    actor: { kind: input.actor.kind, id: input.actor.id, name: input.actor.name },
    payload: input.payload,
    prevHash: input.prevHash,
    timestamp: input.timestampIso,
  };
}

/**
 * `hash(n) = SHA256( bytes(prevHash(n-1) ?? "GENESIS") || bytes(canonicalJson(event(n))) )`
 */
export async function computeEventHash(
  hashing: HashingPort,
  input: ComputeEventHashInput,
): Promise<string> {
  // AuditEventCanonicalPayload is constructed exclusively from JSON-safe
  // primitives above (see buildCanonicalPayload); this is the one trusted
  // boundary where it is treated as the broader JsonValue canonicalJson
  // operates on.
  const canonicalPayload = canonicalJson(buildCanonicalPayload(input) as unknown as JsonValue);
  return hashing.sha256Hex(input.prevHash ?? GENESIS_MARKER, canonicalPayload);
}

export interface AuditEventInput {
  type: AuditEventType;
  actor: AuditEventActor;
  payload: JsonRecord;
  timestamp: Date;
  description: string;
}

/**
 * Appends one event to a site's hash chain: assigns the next sequence
 * number, links it to the prior hash, computes its hash, and returns both
 * the fully-formed event and the chain state a caller should persist next
 * (mirrors the transactional shape in ARCHITECTURE.md §6, minus the
 * Firestore transaction itself).
 */
export async function appendAuditEvent(
  hashing: HashingPort,
  siteId: string,
  chainState: ChainState,
  input: AuditEventInput,
): Promise<{ event: AuditEvent; nextState: ChainState }> {
  const seq = chainState.lastSeq + 1;
  const prevHash = chainState.lastHash;
  const timestampIso = toCanonicalTimestamp(input.timestamp);

  const hash = await computeEventHash(hashing, {
    prevHash,
    seq,
    type: input.type,
    actor: input.actor,
    payload: input.payload,
    timestampIso,
  });

  const event: AuditEvent = {
    siteId,
    seq,
    type: input.type,
    actor: input.actor,
    payload: input.payload,
    prevHash,
    hash,
    timestamp: input.timestamp,
    description: input.description,
  };

  return { event, nextState: { lastSeq: seq, lastHash: hash } };
}

function toCanonicalTimestamp(date: Date): string {
  return date.toISOString();
}
