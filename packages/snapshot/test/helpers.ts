import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createNormSnapshot } from '../src/index.js';
import type { NormReference, NormSnapshot } from '../src/index.js';

/** Creates a temporary directory outside the worktree for one test. */
export async function createTemporaryDirectory(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'regulation-ledger-snapshot-'));
}

/** Removes a temporary directory a test created. */
export async function removeTemporaryDirectory(path: string): Promise<void> {
  await rm(path, { recursive: true, force: true });
}

/** The norm the tests snapshot: the labour compliance checklist of the Colombian release. */
export const testNorm: NormReference = {
  registryId: 'co.normativa',
  registryVersion: '1.0.0',
  schemaId: 'co.sst.labour-compliance',
  schemaVersion: '1.0.0',
  jurisdiction: 'CO',
  title: 'Minimum labour compliance checklist (SG-SST)',
};

/** The capture time the tests use, so every hash of the suite is deterministic. */
export const testCapturedAt = '2026-12-16T00:00:00.000Z';

/** Builds a snapshot of the test norm with a fixed capture time. */
export function createTestSnapshot(
  payload: Readonly<Record<string, unknown>> = { checklist: ['sst-policy'] },
): NormSnapshot {
  return createNormSnapshot({
    id: 'co.sst.labour-compliance@1.0.0',
    capturedAt: testCapturedAt,
    norm: testNorm,
    payload,
  });
}
