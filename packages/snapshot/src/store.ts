/**
 * The store of the snapshots and of the evidence ledger of a directory.
 *
 * The store owns two rules the rest of the package depends on:
 *
 * - A snapshot is immutable. It is written once, and a later write of the
 *   same identifier with a different content is refused; the stored bytes are
 *   never rewritten and never repaired.
 * - The evidence ledger is append-only. A record is added at the end of the
 *   ledger and links to the hash of the record before it. The persisted state
 *   is read as untrusted: when it is malformed or when it breaks the chain
 *   rules, the store refuses the operation and writes nothing.
 */

import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import {
  GENESIS_HASH,
  ImmutableSnapshotError,
  InvalidEvidenceError,
  InvalidLedgerStateError,
  InvalidSnapshotError,
  LedgerIntegrityError,
  SnapshotNotFoundError,
  createEvidenceRecord,
  isCanonicalTimestamp,
  isHashDigest,
  ledgerFilePath,
  parseEvidence,
  parseSnapshot,
  readTextFile,
  serializeEvidence,
  serializeSnapshot,
  snapshotFilePath,
  snapshotHash,
  snapshotsDirectory,
  validateEvidenceInput,
  verifyChain,
  verifyLedgerDirectory,
} from './integrity.js';
import type {
  EvidenceInput,
  EvidenceRecord,
  IntegrityReport,
  NormSnapshot,
  SnapshotWriteResult,
} from './integrity.js';

/** The snapshots and the evidence ledger of one directory. */
export interface LedgerStore {
  /** Absolute path of the directory the store owns. */
  readonly root: string;
  /** Absolute path of the directory the snapshots are stored in. */
  readonly snapshotsDirectory: string;
  /** Absolute path of the ledger file. */
  readonly ledgerPath: string;
  /** Stores a snapshot, refusing to rewrite it with a different content. */
  writeSnapshot(snapshot: NormSnapshot): SnapshotWriteResult;
  /** Reads a stored snapshot and checks that it still matches its hash. */
  readSnapshot(id: string): NormSnapshot;
  /** Appends a record to the ledger and returns the record that was added. */
  appendEvidence(input: EvidenceInput): EvidenceRecord;
  /** Reads every record of the ledger and checks that the chain holds. */
  readEvidence(): readonly EvidenceRecord[];
  /** Verifies the ledger and the snapshots it refers to. */
  verify(): IntegrityReport;
}

/**
 * Opens the store of a directory.
 *
 * The directory is created when the first snapshot is stored; nothing is
 * written by opening a store.
 */
export function createLedgerStore(root: string): LedgerStore {
  const resolvedRoot = resolve(root);
  const directory = snapshotsDirectory(resolvedRoot);
  const ledger = ledgerFilePath(resolvedRoot);

  function writeSnapshot(snapshot: NormSnapshot): SnapshotWriteResult {
    const issues = validateStoredSnapshot(snapshot);

    if (issues.length > 0) {
      throw new InvalidSnapshotError(issues);
    }

    const bytes = `${serializeSnapshot(snapshot)}\n`;
    const path = snapshotFilePath(resolvedRoot, snapshot.id);
    const stored = readTextFile(path);

    if (stored !== undefined) {
      if (stored === bytes) {
        return { path, written: false, hash: snapshot.hash };
      }

      throw new ImmutableSnapshotError(snapshot.id, storedSnapshotHash(stored), snapshot.hash);
    }

    mkdirSync(directory, { recursive: true });

    try {
      writeFileSync(path, bytes, { encoding: 'utf8', flag: 'wx' });
    } catch (error) {
      if (isAlreadyExistsError(error)) {
        const raced = readTextFile(path) ?? '';

        if (raced === bytes) {
          return { path, written: false, hash: snapshot.hash };
        }

        throw new ImmutableSnapshotError(snapshot.id, storedSnapshotHash(raced), snapshot.hash);
      }

      throw error;
    }

    return { path, written: true, hash: snapshot.hash };
  }

  function readSnapshot(id: string): NormSnapshot {
    const stored = readTextFile(snapshotFilePath(resolvedRoot, id));

    if (stored === undefined) {
      throw new SnapshotNotFoundError(id);
    }

    const parsed = parseSnapshot(stored);

    if (parsed.value === undefined) {
      throw new InvalidSnapshotError(parsed.issues);
    }

    return parsed.value;
  }

  function appendEvidence(input: EvidenceInput): EvidenceRecord {
    const issues = validateEvidenceInput(input);

    if (issues.length > 0) {
      throw new InvalidEvidenceError(issues);
    }

    const existing = readEvidence();
    const snapshot = readSnapshot(input.snapshotId);

    if (snapshot.hash !== input.snapshotHash) {
      throw new InvalidSnapshotError([
        `the stored snapshot "${input.snapshotId}" hashes ${snapshot.hash} and the evidence holds ${input.snapshotHash}`,
      ]);
    }

    const prevHash = existing[existing.length - 1]?.hash ?? GENESIS_HASH;
    const record = createEvidenceRecord(input, prevHash);

    const storedLedger = readTextFile(ledger);
    const separator = storedLedger !== undefined && !storedLedger.endsWith('\n') ? '\n' : '';

    mkdirSync(dirname(ledger), { recursive: true });
    appendFileSync(ledger, `${separator}${serializeEvidence(record)}\n`, 'utf8');

    return record;
  }

  function readEvidence(): readonly EvidenceRecord[] {
    const stored = readTextFile(ledger);

    if (stored === undefined) {
      return [];
    }

    const records: EvidenceRecord[] = [];
    const issues: string[] = [];

    for (const [lineIndex, line] of stored.split('\n').entries()) {
      if (line.trim() === '') {
        continue;
      }

      const parsed = parseEvidence(line);

      if (parsed.value === undefined) {
        issues.push(`line ${lineIndex + 1}: ${parsed.issues.join('; ')}`);

        continue;
      }

      records.push(parsed.value);
    }

    if (issues.length > 0) {
      throw new InvalidLedgerStateError(issues);
    }

    const report = verifyChain(records);

    if (!report.valid) {
      throw new LedgerIntegrityError(report.issues, report.brokenAt);
    }

    return Object.freeze(records);
  }

  function verify(): IntegrityReport {
    return verifyLedgerDirectory(resolvedRoot);
  }

  return Object.freeze({
    root: resolvedRoot,
    snapshotsDirectory: directory,
    ledgerPath: ledger,
    writeSnapshot,
    readSnapshot,
    appendEvidence,
    readEvidence,
    verify,
  });
}

/** Validates a snapshot before it is stored. */
function validateStoredSnapshot(snapshot: NormSnapshot): readonly string[] {
  const issues: string[] = [];

  if (typeof snapshot.id !== 'string' || snapshot.id.trim() === '') {
    issues.push('the snapshot id must be a non-empty string');
  }

  if (!isCanonicalTimestamp(snapshot.capturedAt)) {
    issues.push('the snapshot capture time must be an ISO 8601 instant with a timezone');
  }

  if (!isHashDigest(snapshot.hash)) {
    issues.push('the snapshot hash must be 64 hexadecimal characters');
  } else if (snapshotHash(snapshot) !== snapshot.hash) {
    issues.push('the snapshot hash does not match its content');
  }

  return issues;
}

/** Reads the hash a stored snapshot declares. */
function storedSnapshotHash(text: string): string {
  return parseSnapshot(text).value?.hash ?? 'unknown';
}

/** Tells whether an error reports a file that already exists. */
function isAlreadyExistsError(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'EEXIST';
}
