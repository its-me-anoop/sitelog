import { describe, expect, it } from 'vitest';
import { paddedSeq } from '../src/collections.js';

describe('paddedSeq', () => {
  it('zero-pads to 10 digits so lexicographic order matches numeric order', () => {
    expect(paddedSeq(1)).toBe('0000000001');
    expect(paddedSeq(42)).toBe('0000000042');
    expect(paddedSeq(1234567890)).toBe('1234567890');
  });

  it('preserves lexicographic ordering across a range', () => {
    const seqs = [1, 2, 9, 10, 99, 100];
    const padded = seqs.map(paddedSeq);
    const sorted = [...padded].sort();
    expect(sorted).toEqual(padded);
  });
});
