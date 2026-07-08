/** ORG-2: a site's default timezone. */
export const DEFAULT_TIMEZONE = 'Europe/London';

/** ISO weekday: 1 = Monday .. 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** ORG-2's default working-day set: Monday to Friday. */
export const DEFAULT_WORKING_DAYS: Weekday[] = [1, 2, 3, 4, 5];

export interface Address {
  line1: string;
  line2?: string;
  city: string;
  postcode: string;
  country: string;
}

export type BankHolidayRegion = 'england-and-wales' | 'none';

export interface BankHolidayOverride {
  /** YYYY-MM-DD */
  date: string;
  action: 'add' | 'remove';
}

/** ORG-5: an ad-hoc closure date causes scheduled instances on that date to
 * be waived rather than missed. */
export interface SiteClosure {
  /** YYYY-MM-DD */
  date: string;
  reason: string;
}

export interface Site {
  id: string;
  orgId: string;
  name: string;
  address: Address;
  timezone: string;
  workingDays: Weekday[];
  bankHolidayRegion: BankHolidayRegion;
  bankHolidayOverrides: BankHolidayOverride[];
  closures: SiteClosure[];
  retired: boolean;
  retiredAt: Date | null;
  createdAt: Date;
  createdBy: string;
}

/**
 * A non-empty set of distinct weekday indices in 1..7. Guards against the
 * two invalid shapes that would silently break recurrence generation later:
 * an empty working-day set (nothing would ever be due), and out-of-range or
 * duplicate indices.
 */
export function isValidWorkingDays(days: readonly number[]): days is Weekday[] {
  if (days.length === 0) {
    return false;
  }
  if (new Set(days).size !== days.length) {
    return false;
  }
  return days.every((day) => Number.isInteger(day) && day >= 1 && day <= 7);
}

export interface CreateSiteInput {
  id: string;
  orgId: string;
  name: string;
  address: Address;
  createdBy: string;
  createdAt: Date;
  timezone?: string;
  workingDays?: readonly number[];
  bankHolidayRegion?: BankHolidayRegion;
}

export function createSite(input: CreateSiteInput): Site {
  const workingDays = input.workingDays ?? DEFAULT_WORKING_DAYS;
  if (!isValidWorkingDays(workingDays)) {
    throw new Error(
      'createSite: workingDays must be a non-empty set of distinct weekday indices (1..7)',
    );
  }

  return {
    id: input.id,
    orgId: input.orgId,
    name: input.name,
    address: input.address,
    timezone: input.timezone ?? DEFAULT_TIMEZONE,
    workingDays: [...workingDays],
    bankHolidayRegion: input.bankHolidayRegion ?? 'england-and-wales',
    bankHolidayOverrides: [],
    closures: [],
    retired: false,
    retiredAt: null,
    createdAt: input.createdAt,
    createdBy: input.createdBy,
  };
}
