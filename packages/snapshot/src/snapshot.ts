/**
 * The creation of the immutable snapshots of the norms that were applied.
 *
 * A snapshot carries the norm the company was held to, the content of that
 * norm at the moment it was applied, and the hash of that content. The
 * snapshot is frozen: nothing that holds it can change it afterwards.
 */

import type { SchemaDefinition } from '@regulation-ledger/core';

import {
  InvalidSnapshotError,
  canonicalJson,
  isCanonicalTimestamp,
  snapshotHash,
} from './integrity.js';
import type { NormReference, NormSnapshot } from './integrity.js';

/** The declaration of a snapshot. */
export interface NormSnapshotInput {
  /** Identifier of the snapshot. */
  readonly id: string;
  /** Instant the norm was captured, as an ISO 8601 string with a timezone. */
  readonly capturedAt: string;
  /** The norm the snapshot captures. */
  readonly norm: NormReference;
  /** The content of the norm that was applied. */
  readonly payload: Readonly<Record<string, unknown>>;
}

/** The options of a snapshot taken from a published schema. */
export interface SnapshotFromSchemaOptions {
  /** Identifier of the snapshot; the schema and its version are used by default. */
  readonly id?: string;
  /** Instant of the capture; the current one is used by default. */
  readonly capturedAt?: string;
  /** Identifier of the registry the schema was published in. */
  readonly registryId: string;
  /** Version of the registry release the schema was published in. */
  readonly registryVersion: string;
}

/**
 * Builds a snapshot of a norm and freezes it.
 *
 * The declaration is validated first: a malformed one is refused and no
 * snapshot is built. The hash of the snapshot covers the canonical form of
 * its body, so the same content always produces the same hash.
 */
export function createNormSnapshot(input: NormSnapshotInput): NormSnapshot {
  const issues: string[] = [];

  const id = typeof input.id === 'string' ? input.id.trim() : '';

  if (id === '') {
    issues.push('the snapshot id must be a non-empty string');
  }

  const capturedAt = typeof input.capturedAt === 'string' ? input.capturedAt.trim() : '';

  if (!isCanonicalTimestamp(capturedAt)) {
    issues.push('the snapshot capture time must be an ISO 8601 instant with a timezone');
  }

  const norm = validateNormReference(input.norm, issues);
  const payload = validatePayload(input.payload, issues);

  if (issues.length > 0) {
    throw new InvalidSnapshotError(issues);
  }

  const body = { id, capturedAt, norm, payload };

  return Object.freeze({
    ...body,
    norm: Object.freeze(norm),
    payload: freezeDeep(payload),
    hash: snapshotHash(body),
  });
}

/**
 * Builds a snapshot of a published schema and freezes it.
 *
 * The snapshot carries the reference of the schema that was applied and the
 * schema document itself as the content that was applied.
 */
export function createSnapshotFromSchema(
  schema: SchemaDefinition,
  options: SnapshotFromSchemaOptions,
): NormSnapshot {
  const issues: string[] = [];
  const registryId = typeof options.registryId === 'string' ? options.registryId.trim() : '';

  if (registryId === '') {
    issues.push('the registry id must be a non-empty string');
  }

  const registryVersion =
    typeof options.registryVersion === 'string' ? options.registryVersion.trim() : '';

  if (registryVersion === '') {
    issues.push('the registry version must be a non-empty string');
  }

  if (issues.length > 0) {
    throw new InvalidSnapshotError(issues);
  }

  return createNormSnapshot({
    id: options.id ?? `${schema.id}@${schema.version}`,
    capturedAt: options.capturedAt ?? new Date().toISOString(),
    norm: {
      registryId,
      registryVersion,
      schemaId: schema.id,
      schemaVersion: schema.version,
      jurisdiction: schema.applicability.jurisdiction,
      title: schema.title,
    },
    payload: schema.jsonSchema,
  });
}

/** Validates the norm reference of a snapshot declaration. */
function validateNormReference(raw: NormReference, issues: string[]): NormReference {
  const reference: NormReference = {
    registryId: readText(raw.registryId, 'the registry id', issues),
    registryVersion: readText(raw.registryVersion, 'the registry version', issues),
    schemaId: readText(raw.schemaId, 'the schema id', issues),
    schemaVersion: readText(raw.schemaVersion, 'the schema version', issues),
    jurisdiction: readText(raw.jurisdiction, 'the jurisdiction', issues),
    title: readText(raw.title, 'the title', issues),
  };

  return reference;
}

/** Validates the payload of a snapshot declaration. */
function validatePayload(
  raw: Readonly<Record<string, unknown>>,
  issues: string[],
): Readonly<Record<string, unknown>> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    issues.push('the snapshot payload must be an object');

    return {};
  }

  try {
    canonicalJson(raw);
  } catch (error) {
    issues.push(
      `the snapshot payload cannot be serialized in canonical form: ${(error as Error).message}`,
    );
  }

  return raw;
}

/** Reads a non-empty string of a declaration. */
function readText(value: unknown, label: string, issues: string[]): string {
  if (typeof value !== 'string' || value.trim() === '') {
    issues.push(`${label} must be a non-empty string`);

    return '';
  }

  return value.trim();
}

/** Freezes a value and everything it holds. */
function freezeDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    for (const entry of value) {
      freezeDeep(entry);
    }

    return Object.freeze(value) as T;
  }

  if (typeof value === 'object' && value !== null) {
    for (const entry of Object.values(value)) {
      freezeDeep(entry);
    }

    return Object.freeze(value) as T;
  }

  return value;
}
