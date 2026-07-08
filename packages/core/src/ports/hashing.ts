/**
 * ARCHITECTURE.md §7. `sha256Hex` hashes `bytes(prevHash) || bytes(canonicalPayload)`,
 * UTF-8 encoded, and returns lowercase hex. The caller (hash-chain.ts) is
 * responsible for substituting the literal `"GENESIS"` string when there is
 * no previous hash (seq 1).
 */
export interface HashingPort {
  sha256Hex(prevHash: string, canonicalPayload: string): Promise<string>;
}
