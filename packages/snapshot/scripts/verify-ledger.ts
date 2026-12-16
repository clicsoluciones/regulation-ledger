#!/usr/bin/env node
/**
 * The integrity verifier of a regulation-ledger evidence directory.
 *
 * The script reads the ledger of a directory and the snapshots its records
 * refer to, and reports what it finds. It never writes and never repairs:
 * a tampered ledger is reported, not fixed.
 *
 * Usage:
 *
 *     node scripts/verify-ledger.ts <ledger-directory>
 *
 * The exit code is 0 when the ledger holds no broken rule, 1 when it does,
 * and 2 when the directory is missing from the arguments.
 */

import { ledgerFilePath, verifyLedgerDirectory } from '../src/integrity.ts';

/** Verifies the ledger of a directory and writes the report. */
function main(argv: readonly string[]): number {
  const root = argv[0];

  if (root === undefined) {
    process.stderr.write('usage: verify-ledger <ledger-directory>\n');

    return 2;
  }

  const report = verifyLedgerDirectory(root);
  const lines = [
    `ledger: ${ledgerFilePath(root)}`,
    `records: ${report.recordCount}`,
    `status: ${report.valid ? 'VALID' : 'INVALID'}`,
  ];

  if (!report.valid) {
    lines.push(`broken at: ${report.brokenAt === undefined ? 'unknown' : report.brokenAt}`);
    lines.push('issues:');

    for (const issue of report.issues) {
      lines.push(`  - ${issue}`);
    }
  }

  process.stdout.write(`${lines.join('\n')}\n`);

  return report.valid ? 0 : 1;
}

process.exitCode = main(process.argv.slice(2));
