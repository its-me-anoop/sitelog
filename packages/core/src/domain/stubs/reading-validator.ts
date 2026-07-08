/**
 * M2+ stub. Shape-only, no implementation, no tests beyond type-level
 * compilation. SCH-2/LOG-2: readings are one or more named numeric fields,
 * each with a minimum/maximum/range validation rule and a unit; invalid
 * input must be flaggable inline with the rule stated in plain language.
 */

export type ReadingRule =
  | { kind: 'minimum'; value: number; unit: string }
  | { kind: 'maximum'; value: number; unit: string }
  | { kind: 'range'; min: number; max: number; unit: string };

export interface ReadingFieldDefinition {
  name: string;
  rule: ReadingRule;
}

export type ReadingValidationResult =
  | { valid: true }
  | { valid: false; message: string };

export interface ReadingValidator {
  /** Validates a single numeric value against its field's rule, returning a
   * plain-language message on failure (LOG-2: "must be at least 50°C"). */
  validate(field: ReadingFieldDefinition, value: number): ReadingValidationResult;

  /** True if any reading in the set is out of range — used to decide
   * whether a corrective action is required (LOG-4/CA-1). */
  hasException(fields: ReadingFieldDefinition[], values: Record<string, number>): boolean;
}
