/**
 * The applicability engine.
 *
 * It takes a registry release and a minimal PyME profile, and returns the
 * published schemas whose declared criteria the profile satisfies. The engine
 * only compares the criteria the registry declares: it adds no requirement of
 * its own and draws no conclusion beyond that comparison.
 */

import { InvalidRegistryError } from './errors.js';
import { normalizeProfile, type PymeProfile } from './profile.js';
import { ANY_SECTOR, type SchemaDefinition, type SchemaRegistry } from './registry.js';
import { normalizeToken } from './normalize.js';

/** Normalized token of the sector value that matches every sector. */
const ANY_SECTOR_TOKEN = normalizeToken(ANY_SECTOR);

/**
 * Answers whether one published schema applies to an already normalized
 * profile.
 */
function matchesProfile(schema: SchemaDefinition, profile: PymeProfile): boolean {
  if (!schema || typeof schema !== 'object') {
    throw new InvalidRegistryError(['every schema in the registry must be an object']);
  }

  const applicability = schema.applicability;

  if (!applicability || typeof applicability !== 'object') {
    throw new InvalidRegistryError([
      'every schema in the registry must declare an applicability object',
    ]);
  }

  if (normalizeToken(applicability.jurisdiction) !== profile.jurisdiction) {
    return false;
  }

  if (!applicability.riskClasses.includes(profile.riskClass)) {
    return false;
  }

  const sectorMatches = applicability.sectors.some((sector) => {
    const token = normalizeToken(sector);

    return token === ANY_SECTOR_TOKEN || token === profile.sector;
  });

  if (!sectorMatches) {
    return false;
  }

  if (profile.numEmployees < applicability.minEmployees) {
    return false;
  }

  if (
    applicability.maxEmployees !== undefined &&
    profile.numEmployees > applicability.maxEmployees
  ) {
    return false;
  }

  return true;
}

/**
 * Answers whether one published schema applies to a company profile.
 *
 * The profile is validated and normalized first, so an unusable profile is
 * reported instead of silently matching nothing.
 */
export function isSchemaApplicable(schema: SchemaDefinition, profile: PymeProfile): boolean {
  return matchesProfile(schema, normalizeProfile(profile));
}

/**
 * Filters a registry release down to the schemas that apply to a profile.
 *
 * The result keeps the publication order of the registry and is frozen, so the
 * same registry and profile always produce the same list.
 */
export function filterApplicableSchemas(
  registry: SchemaRegistry,
  profile: PymeProfile,
): readonly SchemaDefinition[] {
  if (!registry || typeof registry !== 'object' || !Array.isArray(registry.schemas)) {
    throw new InvalidRegistryError(['registry must be an object with a schemas array']);
  }

  const normalized = normalizeProfile(profile);

  return Object.freeze(registry.schemas.filter((schema) => matchesProfile(schema, normalized)));
}
