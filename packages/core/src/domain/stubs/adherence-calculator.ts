/**
 * M2+ stub. Shape-only, no implementation, no tests beyond type-level
 * compilation. DSH-2: adherence = instances completed on time / instances
 * scheduled, excluding waived. Late completions count against on-time
 * adherence but are distinguished from misses.
 */

export interface AdherenceInput {
  scheduledCount: number;
  completedOnTimeCount: number;
  completedLateCount: number;
  missedCount: number;
  waivedCount: number;
}

export interface AdherenceResult {
  /** 0..1 */
  adherenceRate: number;
}

export interface AdherenceCalculator {
  calculate(input: AdherenceInput): AdherenceResult;
}
