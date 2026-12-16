import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createLedgerStore, createNormSnapshot } from '@regulation-ledger/snapshot';

/** The executable of the interface, loaded by a plain Node process. */
export const cliExecutable = fileURLToPath(new URL('../bin/regulation-ledger.ts', import.meta.url));

/** Root of the repository. */
export const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));

/** The local bin directory of the repository. */
export const localBinDirectory = join(repositoryRoot, 'node_modules', '.bin');

/** Runs the executable in a plain Node process and returns what it wrote. */
export function runCliProcess(
  args: readonly string[],
  cwd: string = repositoryRoot,
): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [cliExecutable, ...args], {
    encoding: 'utf8',
    cwd,
  });
}

/** Creates a temporary directory outside the worktree for one test. */
export async function createTemporaryDirectory(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'regulation-ledger-cli-'));
}

/** Removes a temporary directory a test created. */
export async function removeTemporaryDirectory(path: string): Promise<void> {
  await rm(path, { recursive: true, force: true });
}

/** Writes a file in a directory and returns its path. */
export async function writeDocument(
  directory: string,
  name: string,
  content: string,
): Promise<string> {
  const path = join(directory, name);

  await writeFile(path, content, 'utf8');

  return path;
}

/** The profile of a small Colombian company the published release applies to. */
export const applicableProfile = {
  sector: '7410',
  numEmployees: 12,
  riskClass: 'II',
  jurisdiction: 'CO',
} as const;

/**
 * Writes a ledger that holds one snapshot and one evidence record.
 *
 * The capture time is fixed, so the ledger of every run holds the same bytes.
 */
export async function writeLedger(directory: string): Promise<string> {
  const store = createLedgerStore(directory);
  const snapshot = createNormSnapshot({
    id: 'co.sst.labour-compliance@1.0.0',
    capturedAt: '2026-12-16T00:00:00.000Z',
    norm: {
      registryId: 'co.normativa',
      registryVersion: '1.0.0',
      schemaId: 'co.sst.labour-compliance',
      schemaVersion: '1.0.0',
      jurisdiction: 'CO',
      title: 'Minimum labour compliance checklist (SG-SST)',
    },
    payload: { checklist: ['sst-policy'] },
  });

  store.writeSnapshot(snapshot);
  store.appendEvidence({
    id: 'evidence-1',
    timestamp: '2026-12-16T00:00:00.000Z',
    domain: 'sst.colombia',
    snapshotId: snapshot.id,
    snapshotHash: snapshot.hash,
    payload: { checklist: ['sst-policy'] },
  });

  return directory;
}
