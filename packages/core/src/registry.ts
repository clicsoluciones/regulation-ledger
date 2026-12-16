/**
 * The versioned registry of published JSON Schemas.
 *
 * A registry release carries its own semantic version and, for every schema it
 * publishes, the criteria that decide whether the schema applies to a given
 * company profile. The registry holds data only: it states what each schema
 * declares about itself, and the applicability engine reads those criteria.
 * It never asserts on its own that a schema is legally required.
 */

import { InvalidRegistryError } from './errors.js';
import { isRiskClass, type RiskClass } from './profile.js';
import { isPlainObject, normalizeToken, normalizeVersion } from './normalize.js';

/** Sector value that matches every sector of a jurisdiction. */
export const ANY_SECTOR = 'all';

/** JSON Schema document published in the registry. */
export interface JsonSchema {
  /** Dialect the document is written against. */
  readonly $schema?: string;
  /** Identifier of the document. */
  readonly $id?: string;
  /** Human readable title. */
  readonly title?: string;
  /** Type the document describes. */
  readonly type?: string;
  /** Properties the document declares. */
  readonly properties?: Readonly<Record<string, unknown>>;
  /** Properties the document requires. */
  readonly required?: readonly string[];
  /** Any other JSON Schema keyword. */
  readonly [keyword: string]: unknown;
}

/** Criteria that decide whether a published schema applies to a company. */
export interface SchemaApplicability {
  /** Jurisdiction the schema belongs to, for example `CO`. */
  readonly jurisdiction: string;
  /** Risk classes the schema declares for itself. */
  readonly riskClasses: readonly RiskClass[];
  /** CIIU sector codes the schema declares for itself, or `ANY_SECTOR`. */
  readonly sectors: readonly string[];
  /** Minimum number of employees the schema applies to, inclusive. */
  readonly minEmployees: number;
  /** Maximum number of employees the schema applies to, inclusive. */
  readonly maxEmployees?: number;
}

/** A JSON Schema published in the registry. */
export interface SchemaDefinition {
  /** Stable identifier of the schema. */
  readonly id: string;
  /** Semantic version of the schema document. */
  readonly version: string;
  /** Human readable title. */
  readonly title: string;
  /** Criteria that decide whether the schema applies to a company. */
  readonly applicability: SchemaApplicability;
  /** The JSON Schema document itself. */
  readonly jsonSchema: JsonSchema;
}

/** A versioned release of the registry. */
export interface SchemaRegistry {
  /** Stable identifier of the registry. */
  readonly id: string;
  /** Semantic version of the registry release. */
  readonly version: string;
  /** Published schemas, in publication order. */
  readonly schemas: readonly SchemaDefinition[];
}

/**
 * Validates a registry release and returns it normalized and frozen.
 *
 * Every issue found in the declaration is reported at once through
 * `InvalidRegistryError`, and no partially valid registry is ever returned.
 */
export function createSchemaRegistry(input: SchemaRegistry): SchemaRegistry {
  if (!isPlainObject(input)) {
    throw new InvalidRegistryError(['registry must be an object']);
  }

  const issues: string[] = [];

  if (typeof input.id !== 'string' || input.id.trim() === '') {
    issues.push('registry.id must be a non-empty string');
  }

  const registryVersion = normalizeVersion(input.version);
  if (registryVersion === null) {
    issues.push('registry.version must be a semantic version (MAJOR.MINOR.PATCH)');
  }

  const rawSchemas: readonly unknown[] = Array.isArray(input.schemas) ? input.schemas : [];
  if (rawSchemas.length === 0) {
    issues.push('registry.schemas must be a non-empty array');
  }

  const seenIds = new Set<string>();
  const schemas: SchemaDefinition[] = [];

  for (const [index, rawSchema] of rawSchemas.entries()) {
    const schema = normalizeSchema(rawSchema, `schemas[${index}]`, issues, seenIds);

    if (schema !== null) {
      schemas.push(schema);
    }
  }

  if (issues.length > 0 || registryVersion === null) {
    throw new InvalidRegistryError(issues);
  }

  return Object.freeze({
    id: input.id.trim(),
    version: registryVersion,
    schemas: Object.freeze(schemas),
  });
}

/**
 * Looks a published schema up by its identifier.
 *
 * Returns `undefined` when the registry holds no schema under that name.
 */
export function getRegisteredSchema(
  registry: SchemaRegistry,
  id: string,
): SchemaDefinition | undefined {
  if (!isPlainObject(registry) || !Array.isArray(registry.schemas)) {
    throw new InvalidRegistryError(['registry must be an object with a schemas array']);
  }

  if (typeof id !== 'string') {
    return undefined;
  }

  const wanted = normalizeToken(id);

  return registry.schemas.find((schema) => normalizeToken(schema.id) === wanted);
}

/** Validates one published schema and returns it normalized and frozen. */
function normalizeSchema(
  raw: unknown,
  label: string,
  issues: string[],
  seenIds: Set<string>,
): SchemaDefinition | null {
  if (!isPlainObject(raw)) {
    issues.push(`${label} must be an object`);
    return null;
  }

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (id === '') {
    issues.push(`${label}.id must be a non-empty string`);
  } else if (seenIds.has(normalizeToken(id))) {
    issues.push(`${label}.id "${id}" is declared more than once in the registry`);
  } else {
    seenIds.add(normalizeToken(id));
  }

  const version = normalizeVersion(raw.version);
  if (version === null) {
    issues.push(`${label}.version must be a semantic version (MAJOR.MINOR.PATCH)`);
  }

  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (title === '') {
    issues.push(`${label}.title must be a non-empty string`);
  }

  const applicability = normalizeApplicability(raw.applicability, `${label}.applicability`, issues);
  const jsonSchema = normalizeJsonSchema(raw.jsonSchema, `${label}.jsonSchema`, issues);

  if (
    id === '' ||
    version === null ||
    title === '' ||
    applicability === null ||
    jsonSchema === null
  ) {
    return null;
  }

  return Object.freeze({ id, version, title, applicability, jsonSchema });
}

/** Validates the applicability criteria of one published schema. */
function normalizeApplicability(
  raw: unknown,
  label: string,
  issues: string[],
): SchemaApplicability | null {
  if (!isPlainObject(raw)) {
    issues.push(`${label} must be an object`);
    return null;
  }

  const before = issues.length;

  const jurisdiction = typeof raw.jurisdiction === 'string' ? raw.jurisdiction.trim() : '';
  if (jurisdiction === '') {
    issues.push(`${label}.jurisdiction must be a non-empty string`);
  }

  const riskClasses: RiskClass[] = [];
  if (!Array.isArray(raw.riskClasses) || raw.riskClasses.length === 0) {
    issues.push(`${label}.riskClasses must list at least one risk class`);
  } else {
    for (const riskClass of raw.riskClasses) {
      if (isRiskClass(riskClass)) {
        riskClasses.push(riskClass);
      } else {
        issues.push(
          `${label}.riskClasses contains an unsupported risk class "${String(riskClass)}"`,
        );
      }
    }
  }

  const sectors: string[] = [];
  if (!Array.isArray(raw.sectors) || raw.sectors.length === 0) {
    issues.push(`${label}.sectors must list at least one sector`);
  } else {
    for (const sector of raw.sectors) {
      if (typeof sector === 'string' && sector.trim() !== '') {
        sectors.push(normalizeToken(sector));
      } else {
        issues.push(`${label}.sectors must list only non-empty sector codes`);
      }
    }
  }

  const minEmployees =
    typeof raw.minEmployees === 'number' &&
    Number.isInteger(raw.minEmployees) &&
    raw.minEmployees >= 0
      ? raw.minEmployees
      : null;
  if (minEmployees === null) {
    issues.push(`${label}.minEmployees must be a non-negative integer`);
  }

  let maxEmployees: number | undefined;
  if (raw.maxEmployees !== undefined) {
    const candidate = raw.maxEmployees;
    if (typeof candidate === 'number' && Number.isInteger(candidate)) {
      maxEmployees = candidate;
    } else {
      issues.push(`${label}.maxEmployees must be an integer greater than or equal to minEmployees`);
    }
  }
  if (maxEmployees !== undefined && minEmployees !== null && maxEmployees < minEmployees) {
    issues.push(`${label}.maxEmployees must be an integer greater than or equal to minEmployees`);
  }

  if (issues.length > before || minEmployees === null) {
    return null;
  }

  const applicability: SchemaApplicability =
    maxEmployees === undefined
      ? {
          jurisdiction: normalizeToken(jurisdiction),
          riskClasses: Object.freeze(riskClasses),
          sectors: Object.freeze(sectors),
          minEmployees,
        }
      : {
          jurisdiction: normalizeToken(jurisdiction),
          riskClasses: Object.freeze(riskClasses),
          sectors: Object.freeze(sectors),
          minEmployees,
          maxEmployees,
        };

  return Object.freeze(applicability);
}

/** Validates the JSON Schema document of one published schema. */
function normalizeJsonSchema(raw: unknown, label: string, issues: string[]): JsonSchema | null {
  if (!isPlainObject(raw)) {
    issues.push(`${label} must be a JSON Schema object`);
    return null;
  }

  const before = issues.length;

  if (Object.keys(raw).length === 0) {
    issues.push(`${label} must declare at least one JSON Schema keyword`);
  }

  if (raw.type !== undefined && typeof raw.type !== 'string') {
    issues.push(`${label}.type must be a string`);
  }

  if (
    raw.required !== undefined &&
    (!Array.isArray(raw.required) || raw.required.some((entry) => typeof entry !== 'string'))
  ) {
    issues.push(`${label}.required must be an array of strings`);
  }

  if (raw.properties !== undefined && !isPlainObject(raw.properties)) {
    issues.push(`${label}.properties must be an object`);
  }

  if (issues.length > before) {
    return null;
  }

  return Object.freeze({ ...raw }) as JsonSchema;
}
