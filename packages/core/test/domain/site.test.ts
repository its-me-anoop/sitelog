import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  createSite,
  DEFAULT_TIMEZONE,
  DEFAULT_WORKING_DAYS,
  isValidWorkingDays,
} from '../../src/domain/site.js';

describe('isValidWorkingDays', () => {
  it('accepts the default Monday-Friday set', () => {
    expect(isValidWorkingDays([1, 2, 3, 4, 5])).toBe(true);
  });

  it('accepts a single working day', () => {
    expect(isValidWorkingDays([3])).toBe(true);
  });

  it('rejects an empty set', () => {
    expect(isValidWorkingDays([])).toBe(false);
  });

  it('rejects weekday indices outside 1..7', () => {
    expect(isValidWorkingDays([0, 1, 2])).toBe(false);
    expect(isValidWorkingDays([1, 8])).toBe(false);
  });

  it('rejects non-integer values', () => {
    expect(isValidWorkingDays([1.5])).toBe(false);
  });

  it('rejects duplicate weekday indices', () => {
    expect(isValidWorkingDays([1, 1, 2])).toBe(false);
  });

  it('accepts any non-empty, duplicate-free subset of 1..7 (property-based)', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 1, max: 7 }), { minLength: 1, maxLength: 7 }),
        (days) => {
          expect(isValidWorkingDays(days)).toBe(true);
        },
      ),
    );
  });
});

describe('createSite', () => {
  const baseInput = {
    id: 'site-1',
    orgId: 'org-1',
    name: 'Pembroke Surgery',
    address: { line1: '1 High St', city: 'London', postcode: 'SW1A 1AA', country: 'GB' },
    createdBy: 'u1',
    createdAt: new Date('2026-07-08T09:00:00.000Z'),
  };

  it('defaults timezone to Europe/London when not specified', () => {
    const site = createSite(baseInput);
    expect(site.timezone).toBe(DEFAULT_TIMEZONE);
  });

  it('defaults working days to Monday-Friday when not specified', () => {
    const site = createSite(baseInput);
    expect(site.workingDays).toEqual(DEFAULT_WORKING_DAYS);
  });

  it('defaults retired to false with no retiredAt', () => {
    const site = createSite(baseInput);
    expect(site.retired).toBe(false);
    expect(site.retiredAt).toBeNull();
  });

  it('defaults closures and bank holiday overrides to empty arrays', () => {
    const site = createSite(baseInput);
    expect(site.closures).toEqual([]);
    expect(site.bankHolidayOverrides).toEqual([]);
  });

  it('defaults bank holiday region to england-and-wales', () => {
    const site = createSite(baseInput);
    expect(site.bankHolidayRegion).toBe('england-and-wales');
  });

  it('accepts an explicit timezone override', () => {
    const site = createSite({ ...baseInput, timezone: 'Europe/Dublin' });
    expect(site.timezone).toBe('Europe/Dublin');
  });

  it('throws when given an empty working days array', () => {
    expect(() => createSite({ ...baseInput, workingDays: [] })).toThrow();
  });

  it('throws when given working day indices outside 1..7', () => {
    expect(() => createSite({ ...baseInput, workingDays: [0, 9] })).toThrow();
  });
});
