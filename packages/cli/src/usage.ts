/**
 * The help texts of the command line interface.
 *
 * Every text is a constant: the interface prints the same words on every run,
 * so the output of the command can be compared and asserted.
 */

/** Name the command line interface is invoked with. */
export const CLI_NAME = 'regulation-ledger';

/** Help of the interface as a whole. */
export const GENERAL_USAGE = `${CLI_NAME} <command> [options]

Commands:
  check    Report the published schemas that apply to a company profile
  verify   Verify the integrity of an evidence ledger directory

Options:
  -h, --help       Print this help text
  -V, --version    Print the version of the command line interface

Run "${CLI_NAME} <command> --help" for the options of a command.`;

/** Help of the `check` command. */
export const CHECK_USAGE = `${CLI_NAME} check --profile <profile.json>

Report the published schemas of the Colombian registry release that apply to a
company profile. The profile is a JSON document that carries the four facts
the applicability engine compares:

  {
    "sector": "7410",
    "numEmployees": 12,
    "riskClass": "II",
    "jurisdiction": "CO"
  }

Options:
  --profile <file>   Path of the JSON profile to check
  -h, --help         Print this help text

Exit codes:
  0  the check ran and at least one published schema applies
  1  the check ran and no published schema applies
  2  the command line is not usable
  3  the profile file is missing, unreadable or not a usable profile`;

/** Help of the `verify` command. */
export const VERIFY_USAGE = `${CLI_NAME} verify [--ledger <directory>]

Verify the integrity of an evidence ledger directory: the chain of evidence
records and the snapshots the records refer to. The verification never writes
and never repairs; a broken rule is reported.

Options:
  --ledger <directory>   Directory that holds the ledger (default: the current directory)
  -h, --help             Print this help text

Exit codes:
  0  the ledger holds no broken rule
  1  the ledger holds a broken rule
  2  the command line is not usable`;
