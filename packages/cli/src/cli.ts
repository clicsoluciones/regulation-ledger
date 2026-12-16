/**
 * The command line of the interface.
 *
 * The command line is parsed here and nowhere else: every command receives the
 * values it was given and returns the result of its work. The interface never
 * writes to the process streams by itself, so a run always produces the same
 * text.
 */

import { runCheck } from './check.js';
import { EXIT_OK, EXIT_USAGE, type CliResult } from './result.js';
import { CHECK_USAGE, CLI_NAME, GENERAL_USAGE, VERIFY_USAGE } from './usage.js';
import { CLI_VERSION } from './version.js';
import { runVerify } from './verify.js';

/** The result of parsing the options of a command. */
type OptionParse =
  | { readonly kind: 'help' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'options'; readonly values: ReadonlyMap<string, string> };

/**
 * Runs the command line interface.
 *
 * The arguments are the ones that follow the name of the executable.
 */
export function runCli(argv: readonly string[]): CliResult {
  const command = argv[0];

  if (command === undefined) {
    return usageError('a command is required');
  }

  if (command === '--help' || command === '-h' || command === 'help') {
    return { exitCode: EXIT_OK, stdout: `${GENERAL_USAGE}\n`, stderr: '' };
  }

  if (command === '--version' || command === '-V') {
    return { exitCode: EXIT_OK, stdout: `${CLI_VERSION}\n`, stderr: '' };
  }

  if (command === 'check') {
    return runCheckCommand(argv.slice(1));
  }

  if (command === 'verify') {
    return runVerifyCommand(argv.slice(1));
  }

  return usageError(`unknown command "${command}"`);
}

/** Runs the `check` command with the options that follow it. */
function runCheckCommand(args: readonly string[]): CliResult {
  const parsed = parseOptions(args, ['--profile']);

  if (parsed.kind === 'help') {
    return { exitCode: EXIT_OK, stdout: `${CHECK_USAGE}\n`, stderr: '' };
  }

  if (parsed.kind === 'error') {
    return usageError(parsed.message, CHECK_USAGE);
  }

  const profilePath = parsed.values.get('--profile');

  if (profilePath === undefined) {
    return usageError('the "check" command needs the "--profile" option', CHECK_USAGE);
  }

  return runCheck(profilePath);
}

/** Runs the `verify` command with the options that follow it. */
function runVerifyCommand(args: readonly string[]): CliResult {
  const parsed = parseOptions(args, ['--ledger']);

  if (parsed.kind === 'help') {
    return { exitCode: EXIT_OK, stdout: `${VERIFY_USAGE}\n`, stderr: '' };
  }

  if (parsed.kind === 'error') {
    return usageError(parsed.message, VERIFY_USAGE);
  }

  return runVerify(parsed.values.get('--ledger') ?? '.');
}

/**
 * Parses the options of a command.
 *
 * Only the options the command declares are accepted, every option needs a
 * value, and an option is given at most once.
 */
function parseOptions(args: readonly string[], allowed: readonly string[]): OptionParse {
  const values = new Map<string, string>();

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];

    if (argument === undefined) {
      break;
    }

    if (argument === '--help' || argument === '-h') {
      return { kind: 'help' };
    }

    if (!argument.startsWith('--')) {
      return { kind: 'error', message: `unexpected argument "${argument}"` };
    }

    const separator = argument.indexOf('=');
    const name = separator === -1 ? argument : argument.slice(0, separator);

    if (!allowed.includes(name)) {
      return { kind: 'error', message: `unknown option "${name}"` };
    }

    if (values.has(name)) {
      return { kind: 'error', message: `option "${name}" is given more than once` };
    }

    let value: string;

    if (separator === -1) {
      const next = args[index + 1];

      if (next === undefined || next.startsWith('--')) {
        return { kind: 'error', message: `option "${name}" needs a value` };
      }

      value = next;
      index += 1;
    } else {
      value = argument.slice(separator + 1);

      if (value === '') {
        return { kind: 'error', message: `option "${name}" needs a value` };
      }
    }

    values.set(name, value);
  }

  return { kind: 'options', values };
}

/** Reports a command line that cannot be used. */
function usageError(message: string, usage: string = GENERAL_USAGE): CliResult {
  return {
    exitCode: EXIT_USAGE,
    stdout: '',
    stderr: `${CLI_NAME}: ${message}\n\n${usage}\n`,
  };
}
