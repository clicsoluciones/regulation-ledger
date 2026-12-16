/**
 * The integrity core of the snapshot package.
 *
 * The module holds the rules the whole ledger rests on: the canonical
 * serialization, the SHA-256 hash of a snapshot and of an evidence record,
 * the genesis value of the chain, the chain rules themselves, and the
 * verification of a ledger stored on disk.
 *
 * It depends on Node built-ins only: it imports nothing from the rest of the
 * package. That is what lets `scripts/verify-ledger.ts` load it directly and
 * verify a ledger with a plain `node` process, without a build step and
 * without the workspace dependency graph.
 */

import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Base class of every error raised by the snapshot package. */
export class LedgerSnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LedgerSnapshotError';
  }
}

/** Raised when a value cannot be serialized in canonical form. */
export class CanonicalizationError extends LedgerSnapshotError {
  /** Path of the offending value inside the serialized structure. */
  readonly path: string;

  constructor(path: string, reason: string) {
    super(`Invalid canonical value at "${path}": ${reason}`);
    this.name = 'CanonicalizationError';
    this.path = path;
  }
}

/** Raised when a snapshot declaration, or a stored snapshot, is malformed. */
export class InvalidSnapshotError extends LedgerSnapshotError {
  /** Every issue found in the declaration. */
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid snapshot: ${issues.join('; ')}`);
    this.name = 'InvalidSnapshotError';
    this.issues = Object.freeze([...issues]);
  }
}

/** Raised when the snapshot an evidence record refers to is not stored. */
export class SnapshotNotFoundError extends LedgerSnapshotError {
  /** Identifier of the snapshot that is missing. */
  readonly snapshotId: string;

  constructor(snapshotId: string) {
    super(`Snapshot "${snapshotId}" is not stored`);
    this.name = 'SnapshotNotFoundError';
    this.snapshotId = snapshotId;
  }
}

/** Raised when a stored snapshot would be rewritten with a different content. */
export class ImmutableSnapshotError extends LedgerSnapshotError {
  /** Identifier of the snapshot that is already stored. */
  readonly snapshotId: string;
  /** Hash of the content that is stored. */
  readonly storedHash: string;
  /** Hash of the content that was offered. */
  readonly requestedHash: string;

  constructor(snapshotId: string, storedHash: string, requestedHash: string) {
    super(
      `Snapshot "${snapshotId}" is immutable: the stored content hashes ${storedHash} and the offered content hashes ${requestedHash}`,
    );
    this.name = 'ImmutableSnapshotError';
    this.snapshotId = snapshotId;
    this.storedHash = storedHash;
    this.requestedHash = requestedHash;
  }
}

/** Raised when an evidence declaration is malformed. */
export class InvalidEvidenceError extends LedgerSnapshotError {
  /** Every issue found in the declaration. */
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid evidence: ${issues.join('; ')}`);
    this.name = 'InvalidEvidenceError';
    this.issues = Object.freeze([...issues]);
  }
}

/** Raised when the persisted ledger cannot be read as a ledger. */
export class InvalidLedgerStateError extends LedgerSnapshotError {
  /** Every issue found in the persisted state. */
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid ledger state: ${issues.join('; ')}`);
    this.name = 'InvalidLedgerStateError';
    this.issues = Object.freeze([...issues]);
  }
}

/** Raised when the persisted ledger breaks the chain rules. */
export class LedgerIntegrityError extends LedgerSnapshotError {
  /** Every issue found in the persisted chain. */
  readonly issues: readonly string[];
  /** Index of the first record that breaks the chain. */
  readonly brokenAt: number | undefined;

  constructor(issues: readonly string[], brokenAt?: number) {
    super(`Broken evidence chain: ${issues.join('; ')}`);
    this.name = 'LedgerIntegrityError';
    this.issues = Object.freeze([...issues]);
    this.brokenAt = brokenAt;
  }
}

/** Reference to the norm a snapshot captured. */
export interface NormReference {
  /** Identifier of the registry the norm was published in. */
  readonly registryId: string;
  /** Version of the registry release the norm was published in. */
  readonly registryVersion: string;
  /** Identifier of the published schema. */
  readonly schemaId: string;
  /** Version of the published schema. */
  readonly schemaVersion: string;
  /** Jurisdiction the norm belongs to. */
  readonly jurisdiction: string;
  /** Title of the published schema. */
  readonly title: string;
}

/** An immutable snapshot of the norm that was applied. */
export interface NormSnapshot {
  /** Identifier of the snapshot. */
  readonly id: string;
  /** Instant the norm was captured, as an ISO 8601 string with a timezone. */
  readonly capturedAt: string;
  /** The norm the snapshot captured. */
  readonly norm: NormReference;
  /** The content of the norm that was applied. */
  readonly payload: Readonly<Record<string, unknown>>;
  /** SHA-256 hash of the canonical form of the snapshot body. */
  readonly hash: string;
}

/** One record of the append-only evidence ledger. */
export interface EvidenceRecord {
  /** Identifier of the record. */
  readonly id: string;
  /** Instant the record was created, as an ISO 8601 string with a timezone. */
  readonly timestamp: string;
  /** Domain the evidence belongs to. */
  readonly domain: string;
  /** Identifier of the snapshot the record refers to. */
  readonly snapshotId: string;
  /** Hash of the snapshot the record refers to. */
  readonly snapshotHash: string;
  /** The evidence itself. */
  readonly payload: Readonly<Record<string, unknown>>;
  /** Hash of the record that precedes this one. */
  readonly prevHash: string;
  /** SHA-256 hash of the canonical form of the record body. */
  readonly hash: string;
}

/** The declaration of one record of the ledger. */
export interface EvidenceInput {
  /** Identifier of the record; a random one is used when it is missing. */
  readonly id?: string;
  /** Instant of the record; the current one is used when it is missing. */
  readonly timestamp?: string;
  /** Domain the evidence belongs to. */
  readonly domain: string;
  /** Identifier of the snapshot the record refers to. */
  readonly snapshotId: string;
  /** Hash of the snapshot the record refers to. */
  readonly snapshotHash: string;
  /** The evidence itself. */
  readonly payload: Readonly<Record<string, unknown>>;
}

/** The result of an integrity verification. */
export interface IntegrityReport {
  /** Whether the ledger holds no broken rule. */
  readonly valid: boolean;
  /** Number of records the ledger holds. */
  readonly recordCount: number;
  /** Index of the first record that breaks a rule. */
  readonly brokenAt: number | undefined;
  /** Every issue found, in the order they were found. */
  readonly issues: readonly string[];
}

/** The result of storing a snapshot. */
export interface SnapshotWriteResult {
  /** Path of the stored snapshot. */
  readonly path: string;
  /** Whether the bytes were written; a repeated write writes nothing. */
  readonly written: boolean;
  /** Hash of the stored snapshot. */
  readonly hash: string;
}

/** The result of reading a stored document. */
export interface ParseResult<T> {
  /** The document that was read, when it holds every field. */
  readonly value: T | undefined;
  /** Every issue found in the document. */
  readonly issues: readonly string[];
}

/** Hash algorithm the ledger uses. */
export const HASH_ALGORITHM = 'sha256';

/** Hash the record that precedes the first one carries: 64 zeroes. */
export const GENESIS_HASH = '0'.repeat(64);

/** Instant an ISO 8601 string with a timezone must match. */
const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

/** Shape a SHA-256 hex digest must have. */
const HASH_PATTERN = /^[0-9a-f]{64}$/;

/** Tells whether a value is an ISO 8601 instant with a timezone. */
export function isCanonicalTimestamp(value: string): boolean {
  return ISO_TIMESTAMP_PATTERN.test(value);
}

/** Tells whether a value is a SHA-256 digest in lowercase hexadecimal. */
export function isHashDigest(value: string): boolean {
  return HASH_PATTERN.test(value);
}

/**
 * Serializes a value in canonical form.
 *
 * The canonical form is the JSON text of a document: an object or an array at
 * the top level, with the keys of every object sorted by code unit, without
 * any blank, and with the entries of an array kept in order. Two documents
 * that carry the same content always serialize the same way, whatever the
 * order their keys were written in.
 *
 * The values JSON cannot carry without loss are refused: `undefined`, the
 * numbers that are not finite, and everything that is not a plain object, an
 * array, a string, a finite number, a boolean or `null`.
 */
export function canonicalJson(value: unknown): string {
  if (!isPlainObject(value) && !Array.isArray(value)) {
    throw new CanonicalizationError('$', 'the canonical form describes an object or an array');
  }

  return serializeValue(value, '$', new WeakSet<object>());
}

/**
 * Returns the SHA-256 digest of a text, in lowercase hexadecimal.
 *
 * Every call builds its own hash object, because a digest cannot be taken
 * twice from the same one.
 */
export function sha256Hex(text: string): string {
  const hash = createHash(HASH_ALGORITHM);
  hash.update(text, 'utf8');

  return hash.digest('hex');
}

/**
 * Returns the hash of a snapshot body.
 *
 * The hash covers the canonical form of the identifier, the capture time, the
 * norm reference and the payload of the snapshot. The hash of the snapshot is
 * not part of its own body.
 */
export function snapshotHash(snapshot: Omit<NormSnapshot, 'hash'>): string {
  return sha256Hex(
    canonicalJson({
      capturedAt: snapshot.capturedAt,
      id: snapshot.id,
      norm: snapshot.norm,
      payload: snapshot.payload,
    }),
  );
}

/**
 * Returns the hash of an evidence record body.
 *
 * The hash covers the canonical form of every field of the record but its own
 * hash, including the hash of the record that precedes it.
 */
export function evidenceHash(record: Omit<EvidenceRecord, 'hash'>): string {
  return sha256Hex(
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
}

/** Serializes a snapshot into the bytes that are stored on disk. */
export function serializeSnapshot(snapshot: NormSnapshot): string {
  return canonicalJson({
    capturedAt: snapshot.capturedAt,
    hash: snapshot.hash,
    id: snapshot.id,
    norm: snapshot.norm,
    payload: snapshot.payload,
  });
}

/** Serializes an evidence record into the line that is stored on disk. */
export function serializeEvidence(record: EvidenceRecord): string {
  return canonicalJson({
    domain: record.domain,
    hash: record.hash,
    id: record.id,
    payload: record.payload,
    prevHash: record.prevHash,
    snapshotHash: record.snapshotHash,
    snapshotId: record.snapshotId,
    timestamp: record.timestamp,
  });
}

/** Reads a stored snapshot and checks that its hash matches its content. */
export function parseSnapshot(text: string): ParseResult<NormSnapshot> {
  const parsed = parseJson(text);

  if (parsed === undefined) {
    return { value: undefined, issues: ['the snapshot is not valid JSON'] };
  }

  if (!isPlainObject(parsed)) {
    return { value: undefined, issues: ['the snapshot must be an object'] };
  }

  const issues: string[] = [];
  const id = readText(parsed, 'id', issues, 'the snapshot');
  const capturedAt = readText(parsed, 'capturedAt', issues, 'the snapshot');

  if (capturedAt !== '' && !isCanonicalTimestamp(capturedAt)) {
    issues.push('the snapshot capture time must be an ISO 8601 instant with a timezone');
  }

  const hash = readHash(parsed, 'hash', issues, 'the snapshot');
  const norm = readNormReference(parsed['norm'], issues, 'the snapshot norm');
  const payload = readPayload(parsed['payload'], issues, 'the snapshot payload');

  if (issues.length > 0) {
    return { value: undefined, issues };
  }

  const body = { id, capturedAt, norm, payload };
  const expected = snapshotHash(body);

  if (expected !== hash) {
    return {
      value: undefined,
      issues: [
        `the snapshot hash does not match its content (the content hashes ${expected} and the snapshot holds ${hash})`,
      ],
    };
  }

  return { value: { ...body, hash }, issues: [] };
}

/** Reads one stored line of the ledger and checks the shape of the record. */
export function parseEvidence(text: string): ParseResult<EvidenceRecord> {
  const parsed = parseJson(text);

  if (parsed === undefined) {
    return { value: undefined, issues: ['the record is not valid JSON'] };
  }

  if (!isPlainObject(parsed)) {
    return { value: undefined, issues: ['the record must be an object'] };
  }

  const issues: string[] = [];
  const id = readText(parsed, 'id', issues, 'the record');
  const timestamp = readText(parsed, 'timestamp', issues, 'the record');

  if (timestamp !== '' && !isCanonicalTimestamp(timestamp)) {
    issues.push('the record timestamp must be an ISO 8601 instant with a timezone');
  }

  const domain = readText(parsed, 'domain', issues, 'the record');
  const snapshotId = readText(parsed, 'snapshotId', issues, 'the record');
  const snapshotHash = readHash(parsed, 'snapshotHash', issues, 'the record');
  const prevHash = readHash(parsed, 'prevHash', issues, 'the record');
  const hash = readHash(parsed, 'hash', issues, 'the record');
  const payload = readPayload(parsed['payload'], issues, 'the record payload');

  if (issues.length > 0) {
    return { value: undefined, issues };
  }

  return {
    value: { id, timestamp, domain, snapshotId, snapshotHash, payload, prevHash, hash },
    issues: [],
  };
}

/**
 * Validates an evidence declaration and returns every issue it finds.
 *
 * The declaration is checked before anything is read or written, so a
 * malformed record never reaches the persisted state.
 */
export function validateEvidenceInput(input: EvidenceInput): readonly string[] {
  const issues: string[] = [];

  if (typeof input.id !== 'undefined' && (typeof input.id !== 'string' || input.id.trim() === '')) {
    issues.push('the evidence id must be a non-empty string');
  }

  if (typeof input.timestamp !== 'undefined' && !isCanonicalTimestamp(input.timestamp)) {
    issues.push('the evidence timestamp must be an ISO 8601 instant with a timezone');
  }

  if (typeof input.domain !== 'string' || input.domain.trim() === '') {
    issues.push('the evidence domain must be a non-empty string');
  }

  if (typeof input.snapshotId !== 'string' || input.snapshotId.trim() === '') {
    issues.push('the evidence snapshot identifier must be a non-empty string');
  }

  if (typeof input.snapshotHash !== 'string' || !isHashDigest(input.snapshotHash)) {
    issues.push('the evidence snapshot hash must be 64 hexadecimal characters');
  }

  readPayload(input.payload, issues, 'the evidence payload');

  return issues;
}

/**
 * Builds an evidence record and chains it to the record that precedes it.
 *
 * The declaration is validated first; a malformed one is refused and no
 * record is built.
 */
export function createEvidenceRecord(input: EvidenceInput, prevHash: string): EvidenceRecord {
  const issues = validateEvidenceInput(input);

  if (issues.length > 0) {
    throw new InvalidEvidenceError(issues);
  }

  const body = {
    id: input.id ?? randomUUID(),
    timestamp: input.timestamp ?? new Date().toISOString(),
    domain: (input.domain ?? '').trim(),
    snapshotId: (input.snapshotId ?? '').trim(),
    snapshotHash: input.snapshotHash ?? '',
    payload: input.payload,
    prevHash,
  };

  return { ...body, hash: evidenceHash(body) };
}

/**
 * Checks the chain rules of the records of a ledger.
 *
 * Every record must carry the hash of its own content and must link to the
 * hash of the record that precedes it; the first record links to the genesis
 * hash.
 */
export function verifyChain(records: readonly EvidenceRecord[]): IntegrityReport {
  return buildReport(records.length, collectChainIssues(records));
}

/**
 * Checks a ledger and the snapshots its records refer to.
 *
 * The reader returns the stored bytes of a snapshot, or `undefined` when the
 * snapshot is not stored. The verification never writes and never repairs:
 * it only reports what it finds.
 */
export function verifyLedgerText(
  text: string,
  readSnapshot: (id: string) => string | undefined,
): IntegrityReport {
  const issues: Issue[] = [];
  const records: EvidenceRecord[] = [];

  for (const [lineIndex, line] of text.split('\n').entries()) {
    if (line.trim() === '') {
      continue;
    }

    const parsed = parseEvidence(line);

    if (parsed.value === undefined) {
      for (const issue of parsed.issues) {
        issues.push({ index: records.length, message: `line ${lineIndex + 1}: ${issue}` });
      }

      continue;
    }

    records.push(parsed.value);
  }

  issues.push(...collectChainIssues(records));

  for (const [index, record] of records.entries()) {
    const stored = readSnapshot(record.snapshotId);

    if (stored === undefined) {
      issues.push({
        index,
        message: `record ${index} refers to a snapshot that is not stored ("${record.snapshotId}")`,
      });

      continue;
    }

    const parsed = parseSnapshot(stored);

    if (parsed.value === undefined) {
      for (const issue of parsed.issues) {
        issues.push({
          index,
          message: `record ${index} refers to a snapshot that fails verification: ${issue}`,
        });
      }

      continue;
    }

    if (parsed.value.hash !== record.snapshotHash) {
      issues.push({
        index,
        message: `record ${index} refers to a snapshot whose hash is not the one the record holds`,
      });
    }
  }

  return buildReport(records.length, issues);
}

/**
 * Checks the ledger stored in a directory.
 *
 * The directory holds the snapshots under `snapshots/` and the ledger under
 * `evidence/chain.jsonl`. The verification never writes and never repairs.
 */
export function verifyLedgerDirectory(root: string): IntegrityReport {
  if (!existsSync(root)) {
    return buildReport(0, [
      { index: undefined, message: `ledger directory does not exist ("${root}")` },
    ]);
  }

  if (!statSync(root).isDirectory()) {
    return buildReport(0, [
      { index: undefined, message: `ledger path is not a directory ("${root}")` },
    ]);
  }

  return verifyLedgerText(readTextFile(ledgerFilePath(root)) ?? '', (id) =>
    readTextFile(snapshotFilePath(root, id)),
  );
}

/** Directory the snapshots of a ledger are stored in. */
export function snapshotsDirectory(root: string): string {
  return join(root, 'snapshots');
}

/** Path of the ledger of a directory. */
export function ledgerFilePath(root: string): string {
  return join(root, 'evidence', 'chain.jsonl');
}

/** Path of the stored snapshot of a directory. */
export function snapshotFilePath(root: string, id: string): string {
  return join(snapshotsDirectory(root), `${encodeURIComponent(id)}.json`);
}

/**
 * Reads a file as text.
 *
 * Returns `undefined` when the file does not exist, so a caller can tell an
 * absent document from a malformed one.
 */
export function readTextFile(path: string): string | undefined {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    if (isMissingFileError(error)) {
      return undefined;
    }

    throw error;
  }
}

/** One issue found by a verification, with the record it belongs to. */
interface Issue {
  /** Index of the record the issue belongs to, when it belongs to one. */
  readonly index: number | undefined;
  /** Message that describes the issue. */
  readonly message: string;
}

/** Collects the issues the chain rules break. */
function collectChainIssues(records: readonly EvidenceRecord[]): Issue[] {
  const issues: Issue[] = [];

  for (const [index, record] of records.entries()) {
    if (evidenceHash(record) !== record.hash) {
      issues.push({ index, message: `record ${index} hash does not match its content` });
    }

    const previous = index === 0 ? GENESIS_HASH : records[index - 1]?.hash;

    if (record.prevHash !== previous) {
      issues.push({ index, message: `record ${index} does not link to the previous record` });
    }
  }

  return issues;
}

/** Builds the report of a verification from the issues it found. */
function buildReport(recordCount: number, issues: readonly Issue[]): IntegrityReport {
  let brokenAt: number | undefined;

  for (const issue of issues) {
    if (issue.index === undefined) {
      continue;
    }

    brokenAt = brokenAt === undefined ? issue.index : Math.min(brokenAt, issue.index);
  }

  return {
    valid: issues.length === 0,
    recordCount,
    brokenAt,
    issues: Object.freeze(issues.map((issue) => issue.message)),
  };
}

/** Parses a JSON document, returning `undefined` when it is not valid JSON. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** Narrows a value to a plain object, excluding arrays and null. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Reads a non-empty string field of a document. */
function readText(
  source: Record<string, unknown>,
  key: string,
  issues: string[],
  label: string,
): string {
  const value = source[key];

  if (typeof value !== 'string' || value.trim() === '') {
    issues.push(`${label}.${key} must be a non-empty string`);

    return '';
  }

  return value;
}

/** Reads a SHA-256 digest field of a document. */
function readHash(
  source: Record<string, unknown>,
  key: string,
  issues: string[],
  label: string,
): string {
  const value = source[key];

  if (typeof value !== 'string' || !isHashDigest(value)) {
    issues.push(`${label}.${key} must be 64 hexadecimal characters`);

    return '';
  }

  return value;
}

/** Reads the norm reference of a document. */
function readNormReference(raw: unknown, issues: string[], label: string): NormReference {
  if (!isPlainObject(raw)) {
    issues.push(`${label} must be an object`);

    return {
      registryId: '',
      registryVersion: '',
      schemaId: '',
      schemaVersion: '',
      jurisdiction: '',
      title: '',
    };
  }

  return {
    registryId: readText(raw, 'registryId', issues, label),
    registryVersion: readText(raw, 'registryVersion', issues, label),
    schemaId: readText(raw, 'schemaId', issues, label),
    schemaVersion: readText(raw, 'schemaVersion', issues, label),
    jurisdiction: readText(raw, 'jurisdiction', issues, label),
    title: readText(raw, 'title', issues, label),
  };
}

/** Reads the payload of a document and checks that it can be serialized. */
function readPayload(
  raw: unknown,
  issues: string[],
  label: string,
): Readonly<Record<string, unknown>> {
  if (!isPlainObject(raw)) {
    issues.push(`${label} must be an object`);

    return {};
  }

  try {
    canonicalJson(raw);
  } catch (error) {
    issues.push(`${label} cannot be serialized in canonical form: ${(error as Error).message}`);
  }

  return raw;
}

/** Serializes one value of the canonical form. */
function serializeValue(value: unknown, path: string, seen: WeakSet<object>): string {
  if (value === null) {
    return 'null';
  }

  switch (typeof value) {
    case 'string':
      return JSON.stringify(value);
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      if (!Number.isFinite(value)) {
        throw new CanonicalizationError(path, 'numbers must be finite');
      }

      return JSON.stringify(value);
    case 'undefined':
      throw new CanonicalizationError(path, 'undefined cannot be represented, use null instead');
    case 'bigint':
      throw new CanonicalizationError(path, 'bigint cannot be represented');
    case 'function':
      throw new CanonicalizationError(path, 'functions cannot be represented');
    case 'symbol':
      throw new CanonicalizationError(path, 'symbols cannot be represented');
    default:
      break;
  }

  if (seen.has(value)) {
    throw new CanonicalizationError(path, 'circular references cannot be represented');
  }

  seen.add(value);

  const serialized = Array.isArray(value)
    ? `[${value.map((entry, index) => serializeValue(entry, `${path}[${index}]`, seen)).join(',')}]`
    : serializeObject(value as Record<string, unknown>, path, seen);

  seen.delete(value);

  return serialized;
}

/** Serializes one object of the canonical form, with its keys sorted. */
function serializeObject(
  value: Record<string, unknown>,
  path: string,
  seen: WeakSet<object>,
): string {
  const prototype = Object.getPrototypeOf(value);

  if (prototype !== Object.prototype && prototype !== null) {
    throw new CanonicalizationError(path, 'only plain objects can be represented');
  }

  const keys = Object.keys(value).sort();
  const entries = keys.map(
    (key) => `${JSON.stringify(key)}:${serializeValue(value[key], `${path}.${key}`, seen)}`,
  );

  return `{${entries.join(',')}}`;
}

/** Tells whether an error reports a file that does not exist. */
function isMissingFileError(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT';
}
