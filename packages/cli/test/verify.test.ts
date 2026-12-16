import { readFile, writeFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import {
  createTemporaryDirectory,
  removeTemporaryDirectory,
  runCliProcess,
  writeLedger,
} from './helpers.js';

describe('verify command', () => {
  it('reports a ledger that holds no broken rule', async () => {
    const directory = await createTemporaryDirectory();

    try {
      await writeLedger(directory);

      const result = runCliProcess(['verify', '--ledger', directory]);

      expect(result.status).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('records: 1');
      expect(result.stdout).toContain('status: VALID');
      expect(result.stdout).not.toContain('status: INVALID');
    } finally {
      await removeTemporaryDirectory(directory);
    }
  });

  it('reports the broken record of a tampered ledger', async () => {
    const directory = await createTemporaryDirectory();

    try {
      await writeLedger(directory);

      const ledger = `${directory}/evidence/chain.jsonl`;
      const tampered = (await readFile(ledger, 'utf8')).replace(
        '"checklist":["sst-policy"]',
        '"checklist":["annual-work-plan"]',
      );

      await writeFile(ledger, tampered, 'utf8');

      const result = runCliProcess(['verify', '--ledger', directory]);

      expect(result.status).toBe(1);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('records: 1');
      expect(result.stdout).toContain('status: INVALID');
      expect(result.stdout).toContain('broken at: 0');
      expect(result.stdout).toContain('  - record 0 hash does not match its content');
      expect(await readFile(ledger, 'utf8')).toBe(tampered);
    } finally {
      await removeTemporaryDirectory(directory);
    }
  });

  it('reports a directory that does not hold a ledger', async () => {
    const directory = await createTemporaryDirectory();

    try {
      const result = runCliProcess(['verify', '--ledger', `${directory}/absent`]);

      expect(result.status).toBe(1);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('records: 0');
      expect(result.stdout).toContain('status: INVALID');
      expect(result.stdout).toContain('  - ledger directory does not exist');
    } finally {
      await removeTemporaryDirectory(directory);
    }
  });

  it('verifies the ledger of the current directory when no directory is given', async () => {
    const directory = await createTemporaryDirectory();

    try {
      await writeLedger(directory);

      const result = runCliProcess(['verify'], directory);

      expect(result.status).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('records: 1');
      expect(result.stdout).toContain('status: VALID');
    } finally {
      await removeTemporaryDirectory(directory);
    }
  });
});
