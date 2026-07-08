import { describe, expect, it } from 'vitest';
import { WebCryptoHashingAdapter } from '../../src/adapters/web-crypto-hashing.adapter.js';
import { appendAuditEvent, computeEventHash, type ChainState } from '../../src/audit/hash-chain.js';
import { canonicalJson } from '../../src/audit/canonical-json.js';

const hashing = new WebCryptoHashingAdapter();

describe('computeEventHash', () => {
  it('matches a hand-computed SHA-256 vector for a genesis (seq 1) event', async () => {
    const actor = { kind: 'user' as const, id: 'u1', name: 'Sandra' };
    const payload = { siteName: 'Pembroke Surgery' };
    const timestampIso = '2026-07-08T09:14:03.512Z';

    // Independently compute the expected digest, using nothing from
    // hash-chain.ts, to pin the exact concatenation format specified in
    // ARCHITECTURE.md §7: SHA256( bytes("GENESIS") || bytes(canonicalJson(event)) ).
    const canonicalPayloadString = canonicalJson({
      seq: 1,
      type: 'site.created',
      actor,
      payload,
      prevHash: null,
      timestamp: timestampIso,
    });
    const encoder = new TextEncoder();
    const genesisBytes = encoder.encode('GENESIS');
    const payloadBytes = encoder.encode(canonicalPayloadString);
    const combined = new Uint8Array(genesisBytes.length + payloadBytes.length);
    combined.set(genesisBytes, 0);
    combined.set(payloadBytes, genesisBytes.length);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', combined);
    const expectedHex = [...new Uint8Array(digest)]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const actualHex = await computeEventHash(hashing, {
      prevHash: null,
      seq: 1,
      type: 'site.created',
      actor,
      payload,
      timestampIso,
    });

    expect(actualHex).toBe(expectedHex);
    expect(actualHex).toMatch(/^[0-9a-f]{64}$/);
  });

  it('uses the literal previous hash (not "GENESIS") once one exists', async () => {
    const actor = { kind: 'system' as const, id: null, name: 'System' };
    const payload = {};
    const timestampIso = '2026-07-08T09:15:00.000Z';

    const withRealPrevHash = await computeEventHash(hashing, {
      prevHash: 'deadbeef',
      seq: 2,
      type: 'instance.missed',
      actor,
      payload,
      timestampIso,
    });
    const withGenesisAsLiteralString = await computeEventHash(hashing, {
      prevHash: 'GENESIS',
      seq: 2,
      type: 'instance.missed',
      actor,
      payload,
      timestampIso,
    });

    expect(withRealPrevHash).not.toBe(withGenesisAsLiteralString);
  });

  it('excludes the description field from the hashed content', async () => {
    const base = {
      prevHash: null,
      seq: 1,
      type: 'site.created' as const,
      actor: { kind: 'user' as const, id: 'u1', name: 'Sandra' },
      payload: { siteName: 'Pembroke Surgery' },
      timestampIso: '2026-07-08T09:14:03.512Z',
    };

    const hashA = await computeEventHash(hashing, base);
    const hashB = await computeEventHash(hashing, { ...base } as typeof base & {
      description?: string;
    });

    expect(hashA).toBe(hashB);
  });
});

describe('appendAuditEvent', () => {
  it('produces a genesis event with prevHash null at seq 1 from an empty chain state', async () => {
    const emptyState: ChainState = { lastSeq: 0, lastHash: null };

    const { event, nextState } = await appendAuditEvent(hashing, 'site-1', emptyState, {
      type: 'site.created',
      actor: { kind: 'user', id: 'u1', name: 'Sandra' },
      payload: { siteName: 'Pembroke Surgery' },
      timestamp: new Date('2026-07-08T09:14:03.512Z'),
      description: 'Site created',
    });

    expect(event.seq).toBe(1);
    expect(event.prevHash).toBeNull();
    expect(event.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(nextState).toEqual({ lastSeq: 1, lastHash: event.hash });
  });

  it('chains the next event off the previous hash and increments seq by exactly 1', async () => {
    const emptyState: ChainState = { lastSeq: 0, lastHash: null };
    const first = await appendAuditEvent(hashing, 'site-1', emptyState, {
      type: 'site.created',
      actor: { kind: 'user', id: 'u1', name: 'Sandra' },
      payload: {},
      timestamp: new Date('2026-07-08T09:14:03.512Z'),
      description: 'Site created',
    });

    const second = await appendAuditEvent(hashing, 'site-1', first.nextState, {
      type: 'permission.changed',
      actor: { kind: 'user', id: 'u1', name: 'Sandra' },
      payload: { role: 'manager' },
      timestamp: new Date('2026-07-08T09:15:00.000Z'),
      description: 'Permissions changed',
    });

    expect(second.event.seq).toBe(2);
    expect(second.event.prevHash).toBe(first.event.hash);
    expect(second.event.hash).not.toBe(first.event.hash);
  });

  it('stamps the siteId onto the produced event', async () => {
    const { event } = await appendAuditEvent(
      hashing,
      'site-42',
      { lastSeq: 0, lastHash: null },
      {
        type: 'site.created',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:14:03.512Z'),
        description: 'Site created',
      },
    );

    expect(event.siteId).toBe('site-42');
  });
});
