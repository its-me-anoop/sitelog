/**
 * Canonical JSON serialization, per ARCHITECTURE.md §7.
 *
 * Rules:
 *  1. Object keys sorted lexicographically, recursively, at every nesting level.
 *  2. No insignificant whitespace.
 *  3. `undefined` values are never emitted; use explicit `null`.
 *  4. `NaN`/`Infinity` are rejected — the type boundary for this module.
 *  5. Timestamps must already be ISO-8601 UTC millisecond strings by the time
 *     they reach this function (see AuditEventCanonicalPayload below).
 *  6. Strings are hashed as their UTF-8 byte representation (done by the
 *     hashing adapter, not here).
 *  7. Only a fixed, explicit subset of an audit event's fields is ever part
 *     of the canonical payload — see AuditEventCanonicalPayload.
 */

export type JsonPrimitive = string | number | boolean | null;

export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue | undefined };

export type JsonRecord = { [key: string]: JsonValue | undefined };

/**
 * The fixed, explicit field whitelist that is hashed for every audit event.
 * Display-only fields (e.g. `description`) are deliberately excluded so a
 * future copy fix can never be mistaken for tampering.
 */
export interface AuditEventCanonicalPayload {
  seq: number;
  type: string;
  actor: JsonRecord;
  payload: JsonRecord;
  prevHash: string | null;
  /** ISO-8601, UTC, millisecond precision, e.g. "2026-07-08T09:14:03.512Z" */
  timestamp: string;
}

export function canonicalJson(value: JsonValue): string {
  return JSON.stringify(sortKeysDeep(value));
}

function sortKeysDeep(value: JsonValue): JsonValue {
  if (value === null) {
    return null;
  }

  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('canonicalJson: NaN and Infinity are not valid canonical values');
    }
    return value;
  }

  if (typeof value === 'object') {
    const sorted: { [key: string]: JsonValue } = {};
    for (const key of Object.keys(value).sort()) {
      const entry = (value as { [key: string]: JsonValue | undefined })[key];
      if (entry === undefined) {
        continue;
      }
      sorted[key] = sortKeysDeep(entry);
    }
    return sorted;
  }

  return value;
}
