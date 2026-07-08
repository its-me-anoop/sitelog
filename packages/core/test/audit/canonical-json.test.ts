import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { canonicalJson, type JsonValue } from '../../src/audit/canonical-json.js';

describe('canonicalJson', () => {
  it('produces identical output regardless of key insertion order', () => {
    const a = { b: 1, a: 2, c: 3 };
    const b = { c: 3, a: 2, b: 1 };

    expect(canonicalJson(a)).toBe(canonicalJson(b));
  });

  it('sorts keys lexicographically at every nesting level', () => {
    const value = { z: { y: 1, x: 2 }, a: 1 };

    expect(canonicalJson(value)).toBe('{"a":1,"z":{"x":2,"y":1}}');
  });

  it('emits no insignificant whitespace', () => {
    const value = { a: 1, b: [1, 2, 3] };

    expect(canonicalJson(value)).toBe('{"a":1,"b":[1,2,3]}');
  });

  it('preserves array element order (arrays are not sorted)', () => {
    const value = { list: [3, 1, 2] };

    expect(canonicalJson(value)).toBe('{"list":[3,1,2]}');
  });

  it('sorts keys of objects nested inside arrays', () => {
    const value = { list: [{ b: 1, a: 2 }] };

    expect(canonicalJson(value)).toBe('{"list":[{"a":2,"b":1}]}');
  });

  it('omits keys whose value is undefined rather than emitting them', () => {
    const value = { a: 1, b: undefined };

    expect(canonicalJson(value)).toBe('{"a":1}');
  });

  it('emits explicit null as "null", never dropping it', () => {
    const value = { a: null };

    expect(canonicalJson(value)).toBe('{"a":null}');
  });

  it('rejects NaN at the type boundary', () => {
    expect(() => canonicalJson({ a: Number.NaN })).toThrow();
  });

  it('rejects Infinity at the type boundary', () => {
    expect(() => canonicalJson({ a: Number.POSITIVE_INFINITY })).toThrow();
  });

  it('excludes fields not present on the value (whitelisting is the caller\'s job via the input shape)', () => {
    // canonicalJson itself only sees what it's given; the field whitelist for
    // audit events is enforced by AuditEventCanonicalPayload's type + the
    // buildCanonicalPayload constructor (see hash-chain.test.ts), not here.
    const value = { seq: 1, type: 'x' };

    expect(canonicalJson(value)).toBe('{"seq":1,"type":"x"}');
  });

  it('is a pure function: identical input always yields identical output', () => {
    fc.assert(
      fc.property(jsonValueArbitrary(), (value) => {
        expect(canonicalJson(value)).toBe(canonicalJson(value));
      }),
    );
  });

  it('serialize(parse(serialize(x))) is stable for any JSON value', () => {
    fc.assert(
      fc.property(jsonValueArbitrary(), (value) => {
        const once = canonicalJson(value);
        const roundTripped = JSON.parse(once) as JsonValue;
        const twice = canonicalJson(roundTripped);

        expect(twice).toBe(once);
      }),
    );
  });
});

function jsonValueArbitrary(): fc.Arbitrary<JsonValue> {
  const { json } = fc.letrec<{ json: JsonValue }>((tie) => ({
    json: fc.oneof(
      { depthSize: 'small' },
      fc.constant(null),
      fc.boolean(),
      fc.double({ noNaN: true, noDefaultInfinity: true }),
      fc.string(),
      fc.array(tie('json') as fc.Arbitrary<JsonValue>, { maxLength: 5 }),
      fc.dictionary(fc.string(), tie('json') as fc.Arbitrary<JsonValue>, { maxKeys: 5 }),
    ),
  }));
  return json;
}
