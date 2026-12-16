/**
 * The result of one run of the command line interface.
 *
 * The interface never writes to the process streams itself: it returns what it
 * would have written, so the same call always produces the same output and a
 * caller can decide where the text goes.
 */

/** The result of one run of the command line interface. */
export interface CliResult {
  /** Exit code the run ends with. */
  readonly exitCode: number;
  /** Text the run writes to the standard output. */
  readonly stdout: string;
  /** Text the run writes to the standard error stream. */
  readonly stderr: string;
}

/** The run did what it was asked to do. */
export const EXIT_OK = 0;

/** The run did its work and the result of that work is negative. */
export const EXIT_NEGATIVE_RESULT = 1;

/** The command line is not usable. */
export const EXIT_USAGE = 2;

/** The input the command was given is missing, unreadable or not usable. */
export const EXIT_INPUT = 3;
