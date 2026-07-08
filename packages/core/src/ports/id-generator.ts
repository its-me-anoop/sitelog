/** Injected so entity ids are deterministic and testable. */
export interface IdGenerator {
  newId(): string;
}
