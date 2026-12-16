/**
 * Error types raised by the core registry and profile engine.
 *
 * Every error lists all the validation issues that caused it, so a caller can
 * report every problem in a single pass instead of one round trip per issue.
 */

/** Base class of every error raised by the core package. */
export class RegulationLedgerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RegulationLedgerError';
  }
}

/** Raised when a schema registry declaration is malformed. */
export class InvalidRegistryError extends RegulationLedgerError {
  /** Every validation issue found in the declaration. */
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid schema registry: ${issues.join('; ')}`);
    this.name = 'InvalidRegistryError';
    this.issues = Object.freeze([...issues]);
  }
}

/** Raised when a PyME profile is malformed. */
export class InvalidProfileError extends RegulationLedgerError {
  /** Every validation issue found in the profile. */
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid PyME profile: ${issues.join('; ')}`);
    this.name = 'InvalidProfileError';
    this.issues = Object.freeze([...issues]);
  }
}
