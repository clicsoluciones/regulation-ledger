import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { createSchemaRegistry } from '@regulation-ledger/core';

import {
  ImmutableSnapshotError,
  InvalidSnapshotError,
  canonicalJson,
  createLedgerStore,
  createNormSnapshot,
  createSnapshotFromSchema,
  sha256Hex,
  snapshotHash,
} from '../src/index.js';
import type { NormSnapshot } from '../src/index.js';

import {
  createTemporaryDirectory,
  createTestSnapshot,
  removeTemporaryDirectory,
  testCapturedAt,
  testNorm,
} from './helpers.js';

describe('norm snapshot', () => {
  it('hashes the snapshot over the canonical form of its body', () => {
    const snapshot = createTestSnapshot();

    const expected = sha256Hex(
      canonicalJson({
        capturedAt: snapshot.capturedAt,
        id: snapshot.id,
        norm: snapshot.norm,
        payload: snapshot.payload,
      }),
    );

    expect(snapshot.hash).toBe(expected);
    expect(snapshot.hash).toBe(snapshotHash(snapshot));
    expect(snapshot.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('hashes equal content the same way whatever the order of the keys', () => {
    const first = createTestSnapshot({ checklist: ['a'], owner: { name: 'x', id: 1 } });
    const second = createTestSnapshot({ owner: { id: 1, name: 'x' }, checklist: ['a'] });

    expect(second.hash).toBe(first.hash);
  });

  it('freezes the snapshot and the payload it carries', () => {
    const snapshot = createTestSnapshot();

    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.payload)).toBe(true);
    expect(Object.isFrozen(snapshot.norm)).toBe(true);
    expect(() => {
      (snapshot as unknown as Record<string, unknown>)['id'] = 'other';
    }).toThrow(TypeError);
  });

  it('rejects a declaration that is not a snapshot', () => {
    expect(() =>
      createNormSnapshot({
        id: '',
        capturedAt: testCapturedAt,
        norm: testNorm,
        payload: {},
      }),
    ).toThrow(InvalidSnapshotError);

    expect(() =>
      createNormSnapshot({
        id: 'co.sst.labour-compliance@1.0.0',
        capturedAt: '16/12/2026',
        norm: testNorm,
        payload: {},
      }),
    ).toThrow(InvalidSnapshotError);
  });

  it('derives the norm reference from a published schema', () => {
    const registry = createSchemaRegistry({
      id: 'co.normativa',
      version: 'v1.0.0',
      schemas: [
        {
          id: 'co.sst.labour-compliance',
          version: '1.0.0',
          title: 'Minimum labour compliance checklist (SG-SST)',
          applicability: {
            jurisdiction: 'CO',
            riskClasses: ['II'],
            sectors: ['all'],
            minEmployees: 5,
            maxEmployees: 20,
          },
          jsonSchema: { type: 'object', properties: { company: { type: 'string' } } },
        },
      ],
    });

    const snapshot = createSnapshotFromSchema(registry.schemas[0]!, {
      registryId: registry.id,
      registryVersion: registry.version,
      capturedAt: testCapturedAt,
    });

    expect(snapshot.id).toBe('co.sst.labour-compliance@1.0.0');
    expect(snapshot.capturedAt).toBe(testCapturedAt);
    expect(snapshot.norm).toEqual({
      registryId: 'co.normativa',
      registryVersion: '1.0.0',
      schemaId: 'co.sst.labour-compliance',
      schemaVersion: '1.0.0',
      jurisdiction: 'CO',
      title: 'Minimum labour compliance checklist (SG-SST)',
    });
    expect(snapshot.payload).toEqual({
      type: 'object',
      properties: { company: { type: 'string' } },
    });
    expect(snapshot.hash).toBe(snapshotHash(snapshot));
  });
});

describe('stored snapshot', () => {
  it('stores the snapshot as canonical bytes and keeps them on a second write', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot = createTestSnapshot();

      const first = store.writeSnapshot(snapshot);
      const bytes = readFileSync(first.path, 'utf8');

      expect(first.written).toBe(true);
      expect(bytes).toBe(`${canonicalJson({ ...snapshot })}\n`);

      const second = store.writeSnapshot(snapshot);

      expect(second.written).toBe(false);
      expect(second.path).toBe(first.path);
      expect(readFileSync(first.path, 'utf8')).toBe(bytes);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('refuses to rewrite a snapshot with a different content and keeps the stored bytes', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const stored = store.writeSnapshot(createTestSnapshot());
      const bytes = readFileSync(stored.path, 'utf8');
      const files = readdirSync(store.snapshotsDirectory).sort();

      const conflicting = createNormSnapshot({
        id: 'co.sst.labour-compliance@1.0.0',
        capturedAt: testCapturedAt,
        norm: testNorm,
        payload: { checklist: ['annual-work-plan'] },
      });

      expect(() => store.writeSnapshot(conflicting)).toThrow(ImmutableSnapshotError);
      expect(readFileSync(stored.path, 'utf8')).toBe(bytes);
      expect(readdirSync(store.snapshotsDirectory).sort()).toEqual(files);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('reports the hash of the stored content when a rewrite is refused', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot = createTestSnapshot();
      store.writeSnapshot(snapshot);

      const conflicting = createNormSnapshot({
        id: 'co.sst.labour-compliance@1.0.0',
        capturedAt: testCapturedAt,
        norm: testNorm,
        payload: { checklist: ['annual-work-plan'] },
      });

      let caught: unknown;

      try {
        store.writeSnapshot(conflicting);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(ImmutableSnapshotError);
      expect((caught as ImmutableSnapshotError).snapshotId).toBe(snapshot.id);
      expect((caught as ImmutableSnapshotError).storedHash).toBe(snapshot.hash);
      expect((caught as ImmutableSnapshotError).requestedHash).toBe(conflicting.hash);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('refuses to read a snapshot whose bytes were tampered', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot = createTestSnapshot();
      const stored = store.writeSnapshot(snapshot);

      const tampered = readFileSync(stored.path, 'utf8').replace(
        '"checklist":["sst-policy"]',
        '"checklist":["annual-work-plan"]',
      );
      writeFileSync(stored.path, tampered, 'utf8');

      let caught: unknown;

      try {
        store.readSnapshot(snapshot.id);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(InvalidSnapshotError);
      expect((caught as InvalidSnapshotError).message).toContain('does not match its content');
      expect((caught as InvalidSnapshotError).message).toContain(snapshot.hash);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('reports a snapshot that is not stored', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);

      expect(() => store.readSnapshot('co.sst.labour-compliance@1.0.0')).toThrow(/is not stored/);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });

  it('refuses to store a snapshot whose hash does not match its content', async () => {
    const root = await createTemporaryDirectory();

    try {
      const store = createLedgerStore(root);
      const snapshot: NormSnapshot = { ...createTestSnapshot(), hash: '0'.repeat(64) };

      expect(() => store.writeSnapshot(snapshot)).toThrow(InvalidSnapshotError);
      expect(existsSync(store.snapshotsDirectory)).toBe(false);
    } finally {
      await removeTemporaryDirectory(root);
    }
  });
});
