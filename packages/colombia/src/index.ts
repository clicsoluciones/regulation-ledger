/**
 * Public entry point of the Colombian normative package.
 *
 * The package publishes the first Colombian registry release: the minimum
 * labour compliance checklist and the personal data handling record of
 * Colombian Law 1581, both scoped to the small PyME audience the release
 * serves, together with the breaking-change detection that compares the
 * release with an earlier one.
 *
 * The schemas hold data and cite the norms this repository records. They
 * state no legal duty the repository cannot source.
 */

import { corePackage, type CorePackageDescriptor } from '@regulation-ledger/core';

export { detectColombiaBreakingChanges } from './breaking.js';
export { COLOMBIA_REGISTRY_ID, COLOMBIA_REGISTRY_VERSION, colombiaRegistry } from './registry.js';

/** Scoped name of the Colombian package inside the workspace. */
export const COLOMBIA_PACKAGE_NAME = '@regulation-ledger/colombia';

/** Immutable descriptor of the Colombian package public surface. */
export interface ColombiaPackageDescriptor {
  /** Scoped package name. */
  readonly name: string;
  /** Entry points the package advertises to its consumers. */
  readonly entryPoints: readonly string[];
  /** Workspace packages this package depends on. */
  readonly dependsOn: readonly CorePackageDescriptor[];
}

/** Descriptor of the Colombian package, frozen to prevent accidental mutation. */
export const colombiaPackage: ColombiaPackageDescriptor = Object.freeze({
  name: COLOMBIA_PACKAGE_NAME,
  entryPoints: Object.freeze([
    'COLOMBIA_PACKAGE_NAME',
    'COLOMBIA_REGISTRY_ID',
    'COLOMBIA_REGISTRY_VERSION',
    'colombiaPackage',
    'colombiaRegistry',
    'detectColombiaBreakingChanges',
  ]),
  dependsOn: Object.freeze([corePackage]),
});
