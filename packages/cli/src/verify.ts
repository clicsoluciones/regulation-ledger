/**
 * The `verify` command: does the evidence ledger still hold every rule.
 *
 * The command opens the store of the ledger directory and asks it to verify
 * the chain of evidence records and the snapshots the records refer to. The
 * verification never writes and never repairs: a broken rule is reported, and
 * the stored state is left exactly as it was.
 */

import { createLedgerStore } from '@regulation-ledger/snapshot';

import { EXIT_NEGATIVE_RESULT, EXIT_OK, type CliResult } from './result.js';

/**
 * Verifies the evidence ledger of a directory.
 *
 * The directory is the one the store owns: the snapshots live under
 * `snapshots/` and the ledger under `evidence/chain.jsonl`.
 */
export function runVerify(ledgerDirectory: string): CliResult {
  const store = createLedgerStore(ledgerDirectory);
  const report = store.verify();
  const lines = [
    `ledger: ${store.ledgerPath}`,
    `records: ${report.recordCount}`,
    `status: ${report.valid ? 'VALID' : 'INVALID'}`,
  ];

  if (!report.valid) {
    lines.push(`broken at: ${report.brokenAt === undefined ? 'unknown' : report.brokenAt}`);
    lines.push('issues:');

    for (const issue of report.issues) {
      lines.push(`  - ${issue}`);
    }

    return {
      exitCode: EXIT_NEGATIVE_RESULT,
      stdout: `${lines.join('\n')}\n`,
      stderr: '',
    };
  }

  return { exitCode: EXIT_OK, stdout: `${lines.join('\n')}\n`, stderr: '' };
}
