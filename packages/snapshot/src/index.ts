/**
 * Public entry point of the snapshot package.
 *
 * The package owns the immutable snapshot of the norm that was applied and
 * the append-only evidence ledger that chains every record to the one
 * before it with a SHA-256 hash. It also owns the verifier that checks a
 * stored ledger and the snapshots it refers to.
 *
 * The persisted state is read as untrusted: a snapshot that no longer
 * matches its hash, or a ledger that no longer chains, is reported and never
 * repaired.
 */

export {
  CanonicalizationError,
  GENESIS_HASH,
  HASH_ALGORITHM,
  ImmutableSnapshotError,
  InvalidEvidenceError,
  InvalidLedgerStateError,
  InvalidSnapshotError,
  LedgerIntegrityError,
  LedgerSnapshotError,
  SnapshotNotFoundError,
  canonicalJson,
  createEvidenceRecord,
  evidenceHash,
  isCanonicalTimestamp,
  isHashDigest,
  ledgerFilePath,
  parseEvidence,
  parseSnapshot,
  readTextFile,
  serializeEvidence,
  serializeSnapshot,
  sha256Hex,
  snapshotFilePath,
  snapshotHash,
  snapshotsDirectory,
  validateEvidenceInput,
  verifyChain,
  verifyLedgerDirectory,
  verifyLedgerText,
} from './integrity.js';
export type {
  EvidenceInput,
  EvidenceRecord,
  IntegrityReport,
  NormReference,
  NormSnapshot,
  ParseResult,
  SnapshotWriteResult,
} from './integrity.js';

export { createNormSnapshot, createSnapshotFromSchema } from './snapshot.js';
export type { NormSnapshotInput, SnapshotFromSchemaOptions } from './snapshot.js';

export { createLedgerStore } from './store.js';
export type { LedgerStore } from './store.js';

/** Scoped name of the snapshot package inside the workspace. */
export const SNAPSHOT_PACKAGE_NAME = '@regulation-ledger/snapshot';

/** Immutable descriptor of the snapshot package public surface. */
export interface SnapshotPackageDescriptor {
  /** Scoped package name. */
  readonly name: string;
  /** Entry points the package advertises to its consumers. */
  readonly entryPoints: readonly string[];
}

/** Descriptor of the snapshot package, frozen to prevent accidental mutation. */
export const snapshotPackage: SnapshotPackageDescriptor = Object.freeze({
  name: SNAPSHOT_PACKAGE_NAME,
  entryPoints: Object.freeze([
    'CanonicalizationError',
    'GENESIS_HASH',
    'HASH_ALGORITHM',
    'ImmutableSnapshotError',
    'InvalidEvidenceError',
    'InvalidLedgerStateError',
    'InvalidSnapshotError',
    'LedgerIntegrityError',
    'LedgerSnapshotError',
    'SNAPSHOT_PACKAGE_NAME',
    'SnapshotNotFoundError',
    'canonicalJson',
    'createEvidenceRecord',
    'createLedgerStore',
    'createNormSnapshot',
    'createSnapshotFromSchema',
    'evidenceHash',
    'isCanonicalTimestamp',
    'isHashDigest',
    'ledgerFilePath',
    'parseEvidence',
    'parseSnapshot',
    'readTextFile',
    'serializeEvidence',
    'serializeSnapshot',
    'sha256Hex',
    'snapshotFilePath',
    'snapshotHash',
    'snapshotPackage',
    'snapshotsDirectory',
    'validateEvidenceInput',
    'verifyChain',
    'verifyLedgerDirectory',
    'verifyLedgerText',
  ]),
});
