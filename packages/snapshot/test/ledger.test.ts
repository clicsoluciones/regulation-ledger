import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  GENESIS_HASH,
  InvalidLedgerStateError,
  InvalidSnapshotError,
  LedgerIntegrityError,
  SnapshotNotFoundError,
  canonicalJson,
  createLedgerStore,
  evidenceHash,
  sha256Hex,
} from '../src/index.js';

import {
  createTemporaryDirectory,
  createTestSnapshot,
  removeTemporaryDirectory,
} from './helpers.js';

describe('append-only evidence chain', () => {
  it('adds a line separator before appending when the stored ledger has no final newline', async () => {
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

      const before = readFileSync(store.ledgerPath, 'utf8').replace(/\n$/, '');
      writeFileSync(store.ledgerPath, before, 'utf8');

      store.appendEvidence({
        id: 'evidence-2',
        timestamp: '2026-12-16T01:00:00.000Z',
        domain: 'sst.colombia',
        snapshotId: snapshot.id,
        snapshotHash: snapshot.hash,
        payload: { checklist: ['annual-work-plan'] },
      });

      const after = readFileSync(store.ledgerPath, 'utf8');

      expect(after.startsWith(before)).toBe(true);
      expect(after.slice(before.length)).toMatch(/^\n\{"domain":/);
      expect(store.readEvidence()).toHaveLength(2);
      expect(store.verify().valid).toBe(true);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('adds a line separator before appending when the stored ledger has trailing whitespace', async () => {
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

      const before = `${readFileSync(store.ledgerPath, 'utf8').replace(/\n$/, '')} `;
      writeFileSync(store.ledgerPath, before, 'utf8');

      store.appendEvidence({
        id: 'evidence-2',
        timestamp: '2026-12-16T01:00:00.000Z',
        domain: 'sst.colombia',
        snapshotId: snapshot.id,
        snapshotHash: snapshot.hash,
        payload: { checklist: ['annual-work-plan'] },
      });

      const after = readFileSync(store.ledgerPath, 'utf8');

      expect(after.startsWith(before)).toBe(true);
      expect(after.slice(before.length)).toMatch(/^\n\{"domain":/);
      expect(store.readEvidence()).toHaveLength(2);
      expect(store.verify().valid).toBe(true);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('chains the first record to the genesis hash', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot = createTestSnapshot();
      store.writeSnapshot(snapshot);

      const record = store.appendEvidence({
        id: 'evidence-1',
        timestamp: '2026-12-16T00:00:00.000Z',
        domain: 'sst.colombia',
        snapshotId: snapshot.id,
        snapshotHash: snapshot.hash,
        payload: { checklist: ['sst-policy'] },
      });

      expect(record.prevHash).toBe(GENESIS_HASH);
      expect(GENESIS_HASH).toBe('0'.repeat(64));
      expect(readFileSync(store.ledgerPath, 'utf8').split('\n').filter(Boolean)).toHaveLength(1);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('links every record to the hash of the previous one', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot = createTestSnapshot();
      store.writeSnapshot(snapshot);

      const first = store.appendEvidence({
        id: 'evidence-1',
        timestamp: '2026-12-16T00:00:00.000Z',
        domain: 'sst.colombia',
        snapshotId: snapshot.id,
        snapshotHash: snapshot.hash,
        payload: { checklist: ['sst-policy'] },
      });
      const second = store.appendEvidence({
        id: 'evidence-2',
        timestamp: '2026-12-16T01:00:00.000Z',
        domain: 'sst.colombia',
        snapshotId: snapshot.id,
        snapshotHash: snapshot.hash,
        payload: { checklist: ['annual-work-plan'] },
      });

      expect(second.prevHash).toBe(first.hash);
      expect(store.readEvidence().map((record) => record.id)).toEqual(['evidence-1', 'evidence-2']);
      expect(store.verify().valid).toBe(true);
      expect(store.verify().recordCount).toBe(2);
      expect(store.verify().brokenAt).toBeUndefined();
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('hashes the record over the canonical form of its body', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot = createTestSnapshot();
      store.writeSnapshot(snapshot);

      const record = store.appendEvidence({
        id: 'evidence-1',
        timestamp: '2026-12-16T00:00:00.000Z',
        domain: 'sst.colombia',
        snapshotId: snapshot.id,
        snapshotHash: snapshot.hash,
        payload: { checklist: ['sst-policy'] },
      });

      const expected = sha256Hex(
        canonicalJson({
          domain: record.domain,
          id: record.id,
          payload: record.payload,
          prevHash: record.prevHash,
          snapshotHash: record.snapshotHash,
          snapshotId: record.snapshotId,
          timestamp: record.timestamp,
        }),
      );

      expect(record.hash).toBe(expected);
      expect(record.hash).toBe(evidenceHash(record));
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('refuses to append to a tampered ledger and keeps the stored bytes', async () => {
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

      let caught: unknown;

      try {
        store.appendEvidence({
          id: 'evidence-2',
          timestamp: '2026-12-16T01:00:00.000Z',
          domain: 'sst.colombia',
          snapshotId: snapshot.id,
          snapshotHash: snapshot.hash,
          payload: { checklist: ['annual-work-plan'] },
        });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(LedgerIntegrityError);
      expect((caught as LedgerIntegrityError).brokenAt).toBe(0);
      expect(readFileSync(store.ledgerPath, 'utf8')).toBe(tampered);
      expect(readFileSync(store.ledgerPath, 'utf8').split('\n').filter(Boolean)).toHaveLength(1);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('refuses to append to a ledger that holds a malformed line', async () => {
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

      const malformed = `not a record\n${readFileSync(store.ledgerPath, 'utf8')}`;
      writeFileSync(store.ledgerPath, malformed, 'utf8');

      expect(() =>
        store.appendEvidence({
          id: 'evidence-2',
          timestamp: '2026-12-16T01:00:00.000Z',
          domain: 'sst.colombia',
          snapshotId: snapshot.id,
          snapshotHash: snapshot.hash,
          payload: { checklist: ['annual-work-plan'] },
        }),
      ).toThrow(InvalidLedgerStateError);
      expect(readFileSync(store.ledgerPath, 'utf8')).toBe(malformed);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('refuses to append evidence that refers to a snapshot that is not stored', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);

      expect(() =>
        store.appendEvidence({
          id: 'evidence-1',
          timestamp: '2026-12-16T00:00:00.000Z',
          domain: 'sst.colombia',
          snapshotId: 'co.sst.labour-compliance@1.0.0',
          snapshotHash: '0'.repeat(64),
          payload: { checklist: ['sst-policy'] },
        }),
      ).toThrow(SnapshotNotFoundError);
      expect(existsSync(store.ledgerPath)).toBe(false);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('refuses to append evidence that refers to a tampered snapshot', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot = createTestSnapshot();
      const stored = store.writeSnapshot(snapshot);

      writeFileSync(
        stored.path,
        readFileSync(stored.path, 'utf8').replace(
          '"checklist":["sst-policy"]',
          '"checklist":["annual-work-plan"]',
        ),
        'utf8',
      );

      expect(() =>
        store.appendEvidence({
          id: 'evidence-1',
          timestamp: '2026-12-16T00:00:00.000Z',
          domain: 'sst.colombia',
          snapshotId: snapshot.id,
          snapshotHash: snapshot.hash,
          payload: { checklist: ['sst-policy'] },
        }),
      ).toThrow(InvalidSnapshotError);
      expect(existsSync(store.ledgerPath)).toBe(false);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('refuses to append evidence that holds a hash the snapshot does not have', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot = createTestSnapshot();
      store.writeSnapshot(snapshot);

      expect(() =>
        store.appendEvidence({
          id: 'evidence-1',
          timestamp: '2026-12-16T00:00:00.000Z',
          domain: 'sst.colombia',
          snapshotId: snapshot.id,
          snapshotHash: 'a'.repeat(64),
          payload: { checklist: ['sst-policy'] },
        }),
      ).toThrow(InvalidSnapshotError);
      expect(existsSync(store.ledgerPath)).toBe(false);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });
});

describe('integrity verification', () => {
  it('reports the first record whose content was tampered', async () => {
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
      store.appendEvidence({
        id: 'evidence-2',
        timestamp: '2026-12-16T01:00:00.000Z',
        domain: 'sst.colombia',
        snapshotId: snapshot.id,
        snapshotHash: snapshot.hash,
        payload: { checklist: ['annual-work-plan'] },
      });

      const tampered = readFileSync(store.ledgerPath, 'utf8').replace(
        '"checklist":["annual-work-plan"]',
        '"checklist":["fire-extinguisher-checks"]',
      );
      writeFileSync(store.ledgerPath, tampered, 'utf8');

      const report = store.verify();

      expect(report.valid).toBe(false);
      expect(report.recordCount).toBe(2);
      expect(report.brokenAt).toBe(1);
      expect(report.issues).toContain('record 1 hash does not match its content');
      expect(readFileSync(store.ledgerPath, 'utf8')).toBe(tampered);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('reports a record that no longer links to the previous one', async () => {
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
      store.appendEvidence({
        id: 'evidence-2',
        timestamp: '2026-12-16T01:00:00.000Z',
        domain: 'sst.colombia',
        snapshotId: snapshot.id,
        snapshotHash: snapshot.hash,
        payload: { checklist: ['annual-work-plan'] },
      });

      const lines = readFileSync(store.ledgerPath, 'utf8').split('\n');
      lines[1] = lines[1]!.replace(/"prevHash":"[0-9a-f]{64}"/, `"prevHash":"${'b'.repeat(64)}"`);
      const broken = lines.join('\n');
      writeFileSync(store.ledgerPath, broken, 'utf8');

      const report = store.verify();

      expect(report.valid).toBe(false);
      expect(report.brokenAt).toBe(1);
      expect(report.issues).toContain('record 1 does not link to the previous record');
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('reports a snapshot that no longer matches the record that refers to it', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot = createTestSnapshot();
      const stored = store.writeSnapshot(snapshot);
      store.appendEvidence({
        id: 'evidence-1',
        timestamp: '2026-12-16T00:00:00.000Z',
        domain: 'sst.colombia',
        snapshotId: snapshot.id,
        snapshotHash: snapshot.hash,
        payload: { checklist: ['sst-policy'] },
      });

      const tampered = readFileSync(stored.path, 'utf8').replace(
        '"checklist":["sst-policy"]',
        '"checklist":["annual-work-plan"]',
      );
      writeFileSync(stored.path, tampered, 'utf8');

      const report = store.verify();

      expect(report.valid).toBe(false);
      expect(report.brokenAt).toBe(0);
      expect(report.issues.join(' ')).toContain('fails verification');
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('reports a ledger that holds a malformed line without repairing it', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      mkdirSync(dirname(store.ledgerPath), { recursive: true });
      writeFileSync(store.ledgerPath, 'not a record\n', 'utf8');

      const report = store.verify();

      expect(report.valid).toBe(false);
      expect(report.recordCount).toBe(0);
      expect(report.issues.join(' ')).toContain('not valid JSON');
      expect(readFileSync(store.ledgerPath, 'utf8')).toBe('not a record\n');
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('reports an empty directory as a valid empty ledger', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const report = store.verify();

      expect(report.valid).toBe(true);
      expect(report.recordCount).toBe(0);
      expect(report.issues).toEqual([]);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });
});
