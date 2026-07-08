import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { WebCryptoHashingAdapter } from '../../src/adapters/web-crypto-hashing.adapter.js';
import {
  appendAuditEvent,
  type AuditEventInput,
  type ChainState,
} from '../../src/audit/hash-chain.js';
import { verifyChain } from '../../src/audit/verify-chain.js';
import type { AuditEvent, AuditEventActor, AuditEventType } from '../../src/domain/audit-event.js';
import type { JsonRecord } from '../../src/audit/canonical-json.js';

const hashing = new WebCryptoHashingAdapter();

async function buildChain(siteId: string, inputs: AuditEventInput[]): Promise<AuditEvent[]> {
  let state: ChainState = { lastSeq: 0, lastHash: null };
  const events: AuditEvent[] = [];
  for (const input of inputs) {
    const { event, nextState } = await appendAuditEvent(hashing, siteId, state, input);
    events.push(event);
    state = nextState;
  }
  return events;
}

const eventInputArbitrary: fc.Arbitrary<AuditEventInput> = fc.record({
  type: fc.constantFrom<AuditEventType>(
    'site.created',
    'permission.changed',
    'user.invited',
    'auth.login',
    'auth.login_failed',
  ),
  actor: fc.record<AuditEventActor>({
    kind: fc.constantFrom('user', 'guest', 'system'),
    id: fc.option(fc.uuid(), { nil: null }),
    name: fc.string({ minLength: 1, maxLength: 20 }),
  }),
  payload: fc.dictionary(fc.string({ minLength: 1, maxLength: 10 }), fc.string({ maxLength: 20 }), {
    maxKeys: 4,
  }) as fc.Arbitrary<JsonRecord>,
  timestamp: fc
    .integer({
      min: Date.parse('2020-01-01T00:00:00.000Z'),
      max: Date.parse('2030-01-01T00:00:00.000Z'),
    })
    .map((ms) => new Date(ms)),
  description: fc.string({ maxLength: 30 }),
});

describe('verifyChain', () => {
  it('reports intact for an empty chain', async () => {
    const result = await verifyChain(hashing, []);
    expect(result).toEqual({ intact: true });
  });

  it('reports intact for a single hand-built genesis event', async () => {
    const [events] = [
      await buildChain('site-1', [
        {
          type: 'site.created',
          actor: { kind: 'user', id: 'u1', name: 'Sandra' },
          payload: { siteName: 'Pembroke Surgery' },
          timestamp: new Date('2026-07-08T09:14:03.512Z'),
          description: 'Site created',
        },
      ]),
    ];

    expect(await verifyChain(hashing, events)).toEqual({ intact: true });
  });

  it('any well-formed event list chains and verifies intact (property-based)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(eventInputArbitrary, { minLength: 1, maxLength: 12 }),
        async (inputs) => {
          const events = await buildChain('site-1', inputs);
          const result = await verifyChain(hashing, events);
          expect(result).toEqual({ intact: true });
        },
      ),
      { numRuns: 30 },
    );
  });

  it('chains are deterministic across runs: rebuilding from the same inputs yields identical hashes', async () => {
    const inputs: AuditEventInput[] = [
      {
        type: 'site.created',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: { siteName: 'Pembroke Surgery' },
        timestamp: new Date('2026-07-08T09:14:03.512Z'),
        description: 'Site created',
      },
      {
        type: 'permission.changed',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: { role: 'manager' },
        timestamp: new Date('2026-07-08T09:15:00.000Z'),
        description: 'Permissions changed',
      },
    ];

    const runA = await buildChain('site-1', inputs);
    const runB = await buildChain('site-1', inputs);

    expect(runA.map((e) => e.hash)).toEqual(runB.map((e) => e.hash));
  });

  it("tampering with a payload field of an arbitrary event is detected at exactly that event's sequence (property-based)", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(eventInputArbitrary, { minLength: 2, maxLength: 8 }),
        fc.integer({ min: 0 }),
        async (inputs, indexSeed) => {
          const events = await buildChain('site-1', inputs);
          const tamperIndex = indexSeed % events.length;
          const tampered = events.map((e, i) =>
            i === tamperIndex ? { ...e, payload: { ...e.payload, tamper: 'evidence' } } : e,
          );

          const result = await verifyChain(hashing, tampered);

          expect(result).toEqual({ intact: false, brokenAtSeq: events[tamperIndex]!.seq });
        },
      ),
      { numRuns: 30 },
    );
  });

  it("tampering with the actor field of an arbitrary event is detected at exactly that event's sequence (property-based)", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(eventInputArbitrary, { minLength: 2, maxLength: 8 }),
        fc.integer({ min: 0 }),
        async (inputs, indexSeed) => {
          const events = await buildChain('site-1', inputs);
          const tamperIndex = indexSeed % events.length;
          const tampered = events.map((e, i) =>
            i === tamperIndex
              ? { ...e, actor: { ...e.actor, name: `${e.actor.name}-tampered` } }
              : e,
          );

          const result = await verifyChain(hashing, tampered);

          expect(result).toEqual({ intact: false, brokenAtSeq: events[tamperIndex]!.seq });
        },
      ),
      { numRuns: 30 },
    );
  });

  it("tampering with the type field of an arbitrary event is detected at exactly that event's sequence", async () => {
    const events = await buildChain('site-1', [
      {
        type: 'site.created',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:14:03.512Z'),
        description: 'Site created',
      },
      {
        type: 'permission.changed',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:15:00.000Z'),
        description: 'Permissions changed',
      },
    ]);

    const tampered = events.map((e, i) => (i === 1 ? { ...e, type: 'user.invited' as const } : e));

    expect(await verifyChain(hashing, tampered)).toEqual({ intact: false, brokenAtSeq: 2 });
  });

  it("tampering with the timestamp field of an arbitrary event is detected at exactly that event's sequence", async () => {
    const events = await buildChain('site-1', [
      {
        type: 'site.created',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:14:03.512Z'),
        description: 'Site created',
      },
    ]);

    const tampered = events.map((e) => ({ ...e, timestamp: new Date('2099-01-01T00:00:00.000Z') }));

    expect(await verifyChain(hashing, tampered)).toEqual({ intact: false, brokenAtSeq: 1 });
  });

  it('tampering with the seq field of an arbitrary later event is detected', async () => {
    const events = await buildChain('site-1', [
      {
        type: 'site.created',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:14:03.512Z'),
        description: 'Site created',
      },
      {
        type: 'permission.changed',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:15:00.000Z'),
        description: 'Permissions changed',
      },
    ]);

    const tampered = events.map((e, i) => (i === 1 ? { ...e, seq: 5 } : e));

    const result = await verifyChain(hashing, tampered);
    expect(result.intact).toBe(false);
  });

  it('deleting an event breaks verification at the gap left behind', async () => {
    const events = await buildChain('site-1', [
      {
        type: 'site.created',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:14:03.512Z'),
        description: 'Site created',
      },
      {
        type: 'permission.changed',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:15:00.000Z'),
        description: 'Permissions changed',
      },
      {
        type: 'user.invited',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:16:00.000Z'),
        description: 'User invited',
      },
    ]);

    // Delete seq 2, leaving [1, 3].
    const withGap = [events[0]!, events[2]!];

    expect(await verifyChain(hashing, withGap)).toEqual({ intact: false, brokenAtSeq: 2 });
  });

  it('reordering events breaks verification at the point the order diverges', async () => {
    const events = await buildChain('site-1', [
      {
        type: 'site.created',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:14:03.512Z'),
        description: 'Site created',
      },
      {
        type: 'permission.changed',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:15:00.000Z'),
        description: 'Permissions changed',
      },
      {
        type: 'user.invited',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:16:00.000Z'),
        description: 'User invited',
      },
    ]);

    const reordered = [events[0]!, events[2]!, events[1]!];

    expect(await verifyChain(hashing, reordered)).toEqual({ intact: false, brokenAtSeq: 2 });
  });

  it('a chain whose genesis event carries a non-null prevHash is broken at seq 1', async () => {
    const events = await buildChain('site-1', [
      {
        type: 'site.created',
        actor: { kind: 'user', id: 'u1', name: 'Sandra' },
        payload: {},
        timestamp: new Date('2026-07-08T09:14:03.512Z'),
        description: 'Site created',
      },
    ]);

    const tampered = events.map((e) => ({ ...e, prevHash: 'not-actually-null' }));

    expect(await verifyChain(hashing, tampered)).toEqual({ intact: false, brokenAtSeq: 1 });
  });
});
