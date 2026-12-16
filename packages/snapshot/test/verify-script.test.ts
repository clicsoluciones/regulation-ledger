import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { createLedgerStore } from '../src/index.js';

import {
  createTemporaryDirectory,
  createTestSnapshot,
  removeTemporaryDirectory,
} from './helpers.js';

/** The verifier script, loaded directly by a plain Node process. */
const verifierScript = fileURLToPath(new URL('../scripts/verify-ledger.ts', import.meta.url));

/** Runs the verifier script and returns its result. */
function runVerifier(root?: string): ReturnType<typeof spawnSync> {
  return spawnSync(process.execPath, [verifierScript, ...(root === undefined ? [] : [root])], {
    encoding: 'utf8',
  });
}

describe('integrity verification script', () => {
  it('exits with zero and reports a valid ledger', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot = createTestSnapshot();
      store.writeSnapshot(snapshot);
      store.appendEvidence({
        id: 'evidence-1',
        timestamp: '2026-12-16T00:00:00.000Z',
        domain: 'sst.colombia',
        snapshotId: snapshot.id,
        snapshotHash: snapshot.hash,
        payload: { checklist: ['sst-policy'] },
      });

      const result = runVerifier(root);

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('status: VALID');
      expect(result.stdout).toContain('records: 1');
      expect(result.stderr).toBe('');
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('exits with one and reports the broken record of a tampered ledger', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot = createTestSnapshot();
      store.writeSnapshot(snapshot);
      store.appendEvidence({
        id: 'evidence-1',
        timestamp: '2026-12-16T00:00:00.000Z',
        domain: 'sst.colombia',
        snapshotId: snapshot.id,
        snapshotHash: snapshot.hash,
        payload: { checklist: ['sst-policy'] },
      });

      const tampered = readFileSync(store.ledgerPath, 'utf8').replace(
        '"checklist":["sst-policy"]',
        '"checklist":["annual-work-plan"]',
      );
      writeFileSync(store.ledgerPath, tampered, 'utf8');

      const result = runVerifier(root);

      expect(result.status).toBe(1);
      expect(result.stdout).toContain('status: INVALID');
      expect(result.stdout).toContain('broken at: 0');
      expect(result.stdout).toContain('record 0 hash does not match its content');
      expect(result.stderr).toBe('');
      expect(readFileSync(store.ledgerPath, 'utf8')).toBe(tampered);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('exits with two and explains the usage when the directory is missing', () => {
    const result = runVerifier();

    expect(result.status).toBe(2);
    expect(result.stderr).toContain('usage: verify-ledger <ledger-directory>');
    expect(result.stdout).toBe('');
  });

  it('does not report a valid ledger for a directory that does not exist', async () => {
    const root = await createTemporaryDirectory();
    const missing = `${root}/not-stored`;

    try {
      const result = runVerifier(missing);

      expect(result.status).toBe(1);
      expect(result.stdout).toContain('status: INVALID');
      expect(result.stdout).toContain(missing);
      expect(result.stdout).not.toContain('status: VALID');
    } finally {
      await removeTemporaryDirectory(root);
    }
  });
});
