/** Injected so timestamps are deterministic and testable — never `new Date()`
 * called directly from anywhere except a Clock implementation. */
export interface Clock {
  now(): Date;
}
