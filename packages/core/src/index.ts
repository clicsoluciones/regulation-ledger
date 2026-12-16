/**
 * Public entry point of the core package.
 *
 * The core package owns the versioned schema registry, the small-business
 * (PyME) profile model, and the engine that filters a registry release down to
 * the schemas applicable to a given profile.
 */

export { InvalidProfileError, InvalidRegistryError, RegulationLedgerError } from './errors.js';
export { RISK_CLASSES, createPymeProfile } from './profile.js';
export type { PymeProfile, RiskClass } from './profile.js';
export { ANY_SECTOR, createSchemaRegistry, getRegisteredSchema } from './registry.js';
export type {
  JsonSchema,
  SchemaApplicability,
  SchemaDefinition,
  SchemaRegistry,
} from './registry.js';
export { filterApplicableSchemas, isSchemaApplicable } from './applicability.js';
export { detectBreakingChanges } from './breaking.js';
export type { BreakingChangeReport } from './breaking.js';

/** Scoped name of the core package inside the workspace. */
export const CORE_PACKAGE_NAME = '@regulation-ledger/core';

/** Immutable descriptor of the core package public surface. */
export interface CorePackageDescriptor {
  /** Scoped package name. */
  readonly name: string;
  /** Entry points the package advertises to its consumers. */
  readonly entryPoints: readonly string[];
}

/** Descriptor of the core package, frozen to prevent accidental mutation. */
export const corePackage: CorePackageDescriptor = Object.freeze({
  name: CORE_PACKAGE_NAME,
  entryPoints: Object.freeze([
    'ANY_SECTOR',
    'CORE_PACKAGE_NAME',
    'InvalidProfileError',
    'InvalidRegistryError',
    'RISK_CLASSES',
    'RegulationLedgerError',
    'corePackage',
    'createPymeProfile',
    'createSchemaRegistry',
    'detectBreakingChanges',
    'filterApplicableSchemas',
    'getRegisteredSchema',
    'isSchemaApplicable',
  ]),
});
