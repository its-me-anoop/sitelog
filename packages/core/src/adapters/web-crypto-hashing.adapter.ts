import type { HashingPort } from '../ports/hashing.js';

/**
 * ADR-7: a single HashingPort implementation, using the standard Web Crypto
 * API (`globalThis.crypto.subtle`), which is available as a global in both
 * Node 20+ and all target browsers — no Node-specific `crypto` import, so
 * this stays importable from `@sitelog/core` without breaking the
 * "zero framework imports" rule (Web Crypto is a platform standard).
 */
export class WebCryptoHashingAdapter implements HashingPort {
  async sha256Hex(prevHash: string, canonicalPayload: string): Promise<string> {
    const encoder = new TextEncoder();
    const prevBytes = encoder.encode(prevHash);
    const payloadBytes = encoder.encode(canonicalPayload);

    const combined = new Uint8Array(prevBytes.length + payloadBytes.length);
    combined.set(prevBytes, 0);
    combined.set(payloadBytes, prevBytes.length);

    const digest = await globalThis.crypto.subtle.digest('SHA-256', combined);
    return toHex(new Uint8Array(digest));
  }
}

function toHex(bytes: Uint8Array): string {
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}
