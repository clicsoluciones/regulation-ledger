/**
 * Shared primitives used by the registry and the profile model.
 *
 * They stay internal to the package: the public surface is re-exported from
 * `index.ts`, which is the only entry point consumers see.
 */

/** Shape of a semantic version accepted by the registry: MAJOR.MINOR.PATCH. */
const SEMANTIC_VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

/** Leading `v` some registries use in front of a semantic version. */
const VERSION_PREFIX_PATTERN = /^v/i;

/** Narrows an unknown value to a plain object, excluding arrays and null. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Normalizes a code-like token: surrounding blanks are removed and the token
 * is uppercased, so `co`, ` CO ` and `Co` all denote the same jurisdiction.
 */
export function normalizeToken(value: string): string {
  return value.trim().toUpperCase();
}

/**
 * Normalizes a version string, dropping the optional `v` prefix.
 *
 * Returns `null` when the value is not a semantic version, so the caller can
 * report it as a validation issue instead of storing a malformed version.
 */
export function normalizeVersion(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const normalized = value.trim().replace(VERSION_PREFIX_PATTERN, '');

  return SEMANTIC_VERSION_PATTERN.test(normalized) ? normalized : null;
}
