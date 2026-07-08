/**
 * M2+ stub. Shape-only — see ARCHITECTURE.md's explicit non-goals for M1
 * ("checks, RRULE schedules ... are not designed here"). No implementation,
 * no tests beyond type-level compilation, until that milestone starts.
 *
 * SCH-3/SCH-6: RRULE-based recurrences that must be timezone- and DST-safe;
 * the same rule set must produce identical instance sequences across DST
 * transitions, leap years and month-end boundaries.
 */

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'annual';

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  /** Only meaningful for `weekly`/`monthly`: ISO weekday(s) or day-of-month. */
  byWeekday?: number[];
  byMonthDay?: number;
  /** e.g. "first Monday" style positional recurrence for `monthly`. */
  bySetPosition?: number;
  dueTime: string; // "HH:mm", site-local
  /** Default: end of the due day. */
  graceWindowMinutes?: number;
  effectiveFrom: Date;
}

export interface RecurrenceEngine {
  /**
   * Materialises due instance timestamps for `rule` within `[fromDate, toDate)`,
   * in the site's IANA timezone, honouring working days, bank holidays and
   * closures. Must be pure and deterministic: identical inputs (including
   * `timezone`) always produce an identical output sequence.
   */
  generateOccurrences(
    rule: RecurrenceRule,
    window: { fromDate: Date; toDate: Date; timezone: string },
  ): Date[];
}
