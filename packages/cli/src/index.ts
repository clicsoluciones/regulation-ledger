/**
 * Public entry point of the command line interface package.
 *
 * The package owns the executable `regulation-ledger` and the two commands it
 * offers: `check` reports the published schemas that apply to a company
 * profile, and `verify` reports whether an evidence ledger still holds every
 * rule. Both commands read the published packages of the workspace and state
 * no obligation of their own.
 */

export { runCli } from './cli.js';
export { runCheck } from './check.js';
export { runVerify } from './verify.js';
export { registerWorkspaceSourceResolver } from './source-resolver.js';
export { EXIT_INPUT, EXIT_NEGATIVE_RESULT, EXIT_OK, EXIT_USAGE } from './result.js';
export type { CliResult } from './result.js';
export { CHECK_USAGE, CLI_NAME, GENERAL_USAGE, VERIFY_USAGE } from './usage.js';
export { CLI_VERSION } from './version.js';

/** Scoped name of the command line interface package inside the workspace. */
export const CLI_PACKAGE_NAME = '@regulation-ledger/cli';

/** Name of the executable the package publishes. */
export const CLI_BIN_NAME = 'regulation-ledger';

/** Immutable descriptor of the command line interface public surface. */
export interface CliPackageDescriptor {
  /** Scoped package name. */
  readonly name: string;
  /** Entry points the package advertises to its consumers. */
  readonly entryPoints: readonly string[];
  /** Name of the executable the package publishes. */
  readonly binName: string;
}

/** Descriptor of the command line interface, frozen to prevent accidental mutation. */
export const cliPackage: CliPackageDescriptor = Object.freeze({
  name: CLI_PACKAGE_NAME,
  entryPoints: Object.freeze([
    'CHECK_USAGE',
    'CLI_BIN_NAME',
    'CLI_NAME',
    'CLI_PACKAGE_NAME',
    'CLI_VERSION',
    'EXIT_INPUT',
    'EXIT_NEGATIVE_RESULT',
    'EXIT_OK',
    'EXIT_USAGE',
    'GENERAL_USAGE',
    'VERIFY_USAGE',
    'cliPackage',
    'registerWorkspaceSourceResolver',
    'runCheck',
    'runCli',
    'runVerify',
  ]),
  binName: CLI_BIN_NAME,
});
