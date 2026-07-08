/**
 * M2+ stub. Shape-only, no implementation, no tests beyond type-level
 * compilation. SCH-4: `upcoming -> due -> overdue -> (completed |
 * completed_with_exception | missed | waived)`. Missed instances are
 * permanent; nothing ever converts a miss into a completion.
 */

export type InstanceState =
  | 'upcoming'
  | 'due'
  | 'overdue'
  | 'completed'
  | 'completed_with_exception'
  | 'missed'
  | 'waived';

export type InstanceStateTransitionEvent =
  | { kind: 'becameDue' }
  | { kind: 'graceExpired' }
  | { kind: 'entryLogged'; hasException: boolean }
  | { kind: 'siteClosed' };

export interface InstanceStateMachine {
  /**
   * Pure state transition function. Returns the next state for `current`
   * given `event`, or `current` unchanged if the event does not apply
   * (e.g. `entryLogged` after the instance is already `missed`).
   */
  transition(current: InstanceState, event: InstanceStateTransitionEvent): InstanceState;

  /** `missed` and `waived` are terminal: SCH-4's "nothing ever converts a
   * miss into a completion" guarantee. */
  isTerminal(state: InstanceState): boolean;
}
