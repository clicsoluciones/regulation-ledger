/**
 * The minimal small-business (PyME) profile the registry engine filters on.
 *
 * The profile carries exactly the four facts that decide which published
 * schemas apply to a company: its sector, its size, its risk class and the
 * jurisdiction it operates in. It holds no legal claim of its own; every
 * applicability decision comes from the criteria the registry declares.
 */

import { InvalidProfileError } from './errors.js';
import { isPlainObject, normalizeToken } from './normalize.js';

/** Risk classes the applicability engine understands. */
export const RISK_CLASSES = Object.freeze(['I', 'II', 'III', 'IV', 'V'] as const);

/** Risk class carried by a company profile. */
export type RiskClass = (typeof RISK_CLASSES)[number];

/** Minimal small-business profile the registry engine filters on. */
export interface PymeProfile {
  /** CIIU sector code of the company. */
  readonly sector: string;
  /** Number of employees the company declares. */
  readonly numEmployees: number;
  /** Risk class the company is classified under. */
  readonly riskClass: RiskClass;
  /** Jurisdiction the company operates in, for example `CO`. */
  readonly jurisdiction: string;
}

/** Narrows an unknown value to a supported risk class. */
export function isRiskClass(value: unknown): value is RiskClass {
  return typeof value === 'string' && (RISK_CLASSES as readonly string[]).includes(value);
}

/**
 * Validates a profile and returns it normalized and frozen.
 *
 * Normalization trims and uppercases the sector and jurisdiction codes, so
 * the same company always compares equal against a registry.
 */
export function normalizeProfile(input: PymeProfile): PymeProfile {
  if (!isPlainObject(input)) {
    throw new InvalidProfileError(['profile must be an object']);
  }

  const issues: string[] = [];

  if (typeof input.sector !== 'string' || input.sector.trim() === '') {
    issues.push('profile.sector must be a non-empty CIIU code');
  }

  if (!Number.isInteger(input.numEmployees) || input.numEmployees < 0) {
    issues.push('profile.numEmployees must be a non-negative integer');
  }

  if (!isRiskClass(input.riskClass)) {
    issues.push(`profile.riskClass must be one of ${RISK_CLASSES.join(', ')}`);
  }

  if (typeof input.jurisdiction !== 'string' || input.jurisdiction.trim() === '') {
    issues.push('profile.jurisdiction must be a non-empty jurisdiction code');
  }

  if (issues.length > 0) {
    throw new InvalidProfileError(issues);
  }

  return Object.freeze({
    sector: normalizeToken(input.sector),
    numEmployees: input.numEmployees,
    riskClass: input.riskClass,
    jurisdiction: normalizeToken(input.jurisdiction),
  });
}

/**
 * Builds a validated, normalized and frozen PyME profile.
 *
 * The registry engine validates the profile on its own, so this helper is the
 * way to surface a bad profile at the moment it is collected.
 */
export function createPymeProfile(input: PymeProfile): PymeProfile {
  return normalizeProfile(input);
}
