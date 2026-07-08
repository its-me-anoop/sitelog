import type { IdGenerator } from '@sitelog/core';

/** `globalThis.crypto.randomUUID()` — same Web Crypto global core's
 * `WebCryptoHashingAdapter` already relies on (ADR-7), so this needs no
 * extra Node-only import either. */
export class UuidIdGenerator implements IdGenerator {
  newId(): string {
    return globalThis.crypto.randomUUID();
  }
}
