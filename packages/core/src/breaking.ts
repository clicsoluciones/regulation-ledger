/**
 * Basic breaking-change detection between two registry releases.
 *
 * A registry release is consumed by other systems: the form menu, the
 * compliance report, the snapshot. When a release changes, the consumers can
 * break. This module compares two releases and reports what a consumer would
 * notice: a schema that disappeared, a field that became required, a field
 * that was removed, a type that changed and applicability criteria that
 * narrowed.
 *
 * It compares what the two releases declare and nothing else. It draws no
 * conclusion about the law behind them, and it never states that a change is
 * correct: a change is breaking for the consumers of the previous release,
 * whoever wrote it.
 */

import { InvalidRegistryError } from './errors.js';
import { isPlainObject, normalizeToken } from './normalize.js';
import type { JsonSchema, SchemaDefinition, SchemaRegistry } from './registry.js';

/** Report of what changed between two registry releases. */
export interface BreakingChangeReport {
  /** Identifiers of the schemas whose presence or shape differs between the releases. */
  readonly affectedSchemas: readonly string[];
  /** Description of every breaking change found between the releases. */
  readonly breakingChanges: readonly string[];
  /** Whether the new release breaks the consumers of the previous one. */
  readonly isBreaking: boolean;
}

/** Outcome of comparing one schema across two releases. */
interface SchemaComparison {
  /** Whether the schema differs between the two releases in any way. */
  readonly affected: boolean;
  /** Description of every breaking change found in the schema. */
  readonly breaking: readonly string[];
}

/**
 * Compares two registry releases and reports the breaking changes between them.
 *
 * A change is breaking when it removes something a consumer relied on: a
 * schema, a property, a type, or the applicability that told the consumer the
 * schema applied to it. A change that only adds something is reported as
 * affected but is not breaking: the previous documents keep validating.
 */
export function detectBreakingChanges(
  previous: SchemaRegistry,
  next: SchemaRegistry,
): BreakingChangeReport {
  const previousSchemas = readSchemaMap(previous, 'previous');
  const nextSchemas = readSchemaMap(next, 'next');

  const affectedSchemas: string[] = [];
  const breakingChanges: string[] = [];

  for (const [key, previousSchema] of previousSchemas) {
    const nextSchema = nextSchemas.get(key);

    if (nextSchema === undefined) {
      affectedSchemas.push(previousSchema.id);
      breakingChanges.push(`schema "${previousSchema.id}" was removed from the registry`);
      continue;
    }

    const comparison = compareSchema(previousSchema, nextSchema);

    if (comparison.affected) {
      affectedSchemas.push(previousSchema.id);
    }

    breakingChanges.push(...comparison.breaking);
  }

  for (const [key, nextSchema] of nextSchemas) {
    if (!previousSchemas.has(key)) {
      affectedSchemas.push(nextSchema.id);
    }
  }

  return Object.freeze({
    affectedSchemas: Object.freeze(affectedSchemas),
    breakingChanges: Object.freeze(breakingChanges),
    isBreaking: breakingChanges.length > 0,
  });
}

/** Reads the schemas of a release, indexed by their normalized identifier. */
function readSchemaMap(registry: SchemaRegistry, label: string): Map<string, SchemaDefinition> {
  if (typeof registry !== 'object' || registry === null || Array.isArray(registry)) {
    throw new InvalidRegistryError([`${label} registry must be an object with a schemas array`]);
  }

  const schemas = registry.schemas;

  if (!Array.isArray(schemas)) {
    throw new InvalidRegistryError([`${label} registry must be an object with a schemas array`]);
  }

  const indexed = new Map<string, SchemaDefinition>();

  for (const schema of schemas) {
    if (typeof schema !== 'object' || schema === null || Array.isArray(schema)) {
      throw new InvalidRegistryError(['every schema in the registry must be an object']);
    }

    if (typeof schema.id !== 'string' || schema.id.trim() === '') {
      throw new InvalidRegistryError([
        'every schema in the registry must declare a non-empty string identifier',
      ]);
    }

    const applicability = schema.applicability;

    if (
      typeof applicability !== 'object' ||
      applicability === null ||
      Array.isArray(applicability)
    ) {
      throw new InvalidRegistryError([
        'every schema in the registry must declare an applicability object',
      ]);
    }

    indexed.set(normalizeToken(schema.id), schema);
  }

  return indexed;
}

/** Compares one schema across two releases. */
function compareSchema(previous: SchemaDefinition, next: SchemaDefinition): SchemaComparison {
  const id = previous.id;
  const breaking: string[] = [];
  let affected = false;

  const previousType = readType(previous.jsonSchema);
  const nextType = readType(next.jsonSchema);

  if (previousType !== nextType) {
    affected = true;
    breaking.push(
      `schema "${id}" changed its type from "${describeType(previousType)}" to "${describeType(nextType)}"`,
    );
  }

  const previousRequired = readRequired(previous.jsonSchema);
  const nextRequired = readRequired(next.jsonSchema);

  for (const property of nextRequired) {
    if (!previousRequired.includes(property)) {
      affected = true;
      breaking.push(`schema "${id}" now requires the property "${property}"`);
    }
  }

  for (const property of previousRequired) {
    if (!nextRequired.includes(property)) {
      affected = true;
    }
  }

  const previousProperties = readProperties(previous.jsonSchema);
  const nextProperties = readProperties(next.jsonSchema);

  for (const [property, previousProperty] of Object.entries(previousProperties)) {
    const nextProperty = nextProperties[property];

    if (nextProperty === undefined) {
      affected = true;
      breaking.push(`schema "${id}" removed the property "${property}"`);
      continue;
    }

    const previousPropertyType = readType(previousProperty);
    const nextPropertyType = readType(nextProperty);

    if (previousPropertyType !== nextPropertyType) {
      affected = true;
      breaking.push(
        `schema "${id}" changed the type of the property "${property}" from "${describeType(previousPropertyType)}" to "${describeType(nextPropertyType)}"`,
      );
    }
  }

  for (const property of Object.keys(nextProperties)) {
    if (!(property in previousProperties)) {
      affected = true;
    }
  }

  const applicabilityChanges = compareApplicability(previous, next);

  affected = affected || applicabilityChanges.affected;
  breaking.push(...applicabilityChanges.breaking);

  if (affected && previous.version === next.version) {
    breaking.push(`schema "${id}" changed its shape without a version bump`);
  }

  return { affected, breaking };
}

/** Compares the applicability criteria of one schema across two releases. */
function compareApplicability(
  previous: SchemaDefinition,
  next: SchemaDefinition,
): SchemaComparison {
  const id = previous.id;
  const breaking: string[] = [];
  let affected = false;

  const previousApplicability = previous.applicability;
  const nextApplicability = next.applicability;

  if (previousApplicability.jurisdiction !== nextApplicability.jurisdiction) {
    affected = true;
    breaking.push(
      `schema "${id}" changed its jurisdiction from "${previousApplicability.jurisdiction}" to "${nextApplicability.jurisdiction}"`,
    );
  }

  for (const riskClass of previousApplicability.riskClasses) {
    if (!nextApplicability.riskClasses.includes(riskClass)) {
      affected = true;
      breaking.push(
        `schema "${id}" narrowed its applicability: removed the risk class "${riskClass}"`,
      );
    }
  }

  for (const riskClass of nextApplicability.riskClasses) {
    if (!previousApplicability.riskClasses.includes(riskClass)) {
      affected = true;
    }
  }

  for (const sector of previousApplicability.sectors) {
    if (!nextApplicability.sectors.includes(sector)) {
      affected = true;
      breaking.push(`schema "${id}" narrowed its applicability: removed the sector "${sector}"`);
    }
  }

  for (const sector of nextApplicability.sectors) {
    if (!previousApplicability.sectors.includes(sector)) {
      affected = true;
    }
  }

  if (nextApplicability.minEmployees > previousApplicability.minEmployees) {
    affected = true;
    breaking.push(
      `schema "${id}" narrowed its applicability: minimum employees raised from ${previousApplicability.minEmployees} to ${nextApplicability.minEmployees}`,
    );
  } else if (nextApplicability.minEmployees < previousApplicability.minEmployees) {
    affected = true;
  }

  const previousMax = previousApplicability.maxEmployees;
  const nextMax = nextApplicability.maxEmployees;

  if (previousMax === undefined && nextMax !== undefined) {
    affected = true;
    breaking.push(
      `schema "${id}" narrowed its applicability: maximum employees lowered from no upper bound to ${nextMax}`,
    );
  } else if (previousMax !== undefined && nextMax !== undefined && nextMax < previousMax) {
    affected = true;
    breaking.push(
      `schema "${id}" narrowed its applicability: maximum employees lowered from ${previousMax} to ${nextMax}`,
    );
  } else if (previousMax !== undefined && nextMax !== undefined && nextMax > previousMax) {
    affected = true;
  } else if (previousMax !== undefined && nextMax === undefined) {
    affected = true;
  }

  return { affected, breaking };
}

/** Reads the `type` keyword of a JSON Schema document or property. */
function readType(value: unknown): string | undefined {
  if (!isPlainObject(value)) {
    return undefined;
  }

  return typeof value.type === 'string' ? value.type : undefined;
}

/** Describes a type keyword that is not declared. */
function describeType(type: string | undefined): string {
  return type ?? 'none';
}

/** Reads the `required` keyword of a JSON Schema document. */
function readRequired(schema: JsonSchema): readonly string[] {
  if (!Array.isArray(schema.required)) {
    return [];
  }

  return schema.required.filter((entry): entry is string => typeof entry === 'string');
}

/** Reads the `properties` keyword of a JSON Schema document. */
function readProperties(schema: JsonSchema): Record<string, unknown> {
  if (!isPlainObject(schema.properties)) {
    return {};
  }

  return schema.properties;
}
