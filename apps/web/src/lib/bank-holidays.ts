/**
 * Static England & Wales bank holiday dataset for site onboarding (ORG-2).
 *
 * Not part of `@sitelog/core`: core's `Site` domain type only stores a
 * `bankHolidayRegion` selector plus caller-supplied overrides
 * (packages/core/src/domain/site.ts) — the calendar of *which dates* the
 * region implies is deliberately kept as UI-layer reference data, not a
 * core concern, so a later region addition (Scotland, Northern Ireland)
 * or a data refresh for a new year never touches `@sitelog/core`.
 *
 * Source: gov.uk bank holiday announcements for England and Wales
 * (https://www.gov.uk/bank-holidays), current as of 2026-07-08. Only 2026
 * and 2027 are shipped — enough to cover onboarding and the first renewal
 * cycle; extend this table (not core) when later years are announced.
 */

export interface BankHoliday {
  /** YYYY-MM-DD */
  date: string;
  title: string;
}

export const ENGLAND_AND_WALES_BANK_HOLIDAYS: readonly BankHoliday[] = [
  // 2026
  { date: "2026-01-01", title: "New Year's Day" },
  { date: "2026-04-03", title: "Good Friday" },
  { date: "2026-04-06", title: "Easter Monday" },
  { date: "2026-05-04", title: "Early May bank holiday" },
  { date: "2026-05-25", title: "Spring bank holiday" },
  { date: "2026-08-31", title: "Summer bank holiday" },
  { date: "2026-12-25", title: "Christmas Day" },
  { date: "2026-12-28", title: "Boxing Day (substitute day)" },
  // 2027
  { date: "2027-01-01", title: "New Year's Day" },
  { date: "2027-03-26", title: "Good Friday" },
  { date: "2027-03-29", title: "Easter Monday" },
  { date: "2027-05-03", title: "Early May bank holiday" },
  { date: "2027-05-31", title: "Spring bank holiday" },
  { date: "2027-08-30", title: "Summer bank holiday" },
  { date: "2027-12-27", title: "Christmas Day (substitute day)" },
  { date: "2027-12-28", title: "Boxing Day (substitute day)" },
] as const;

export function bankHolidaysForYear(year: number): BankHoliday[] {
  return ENGLAND_AND_WALES_BANK_HOLIDAYS.filter((holiday) => holiday.date.startsWith(String(year)));
}
